import {
  child,
  get,
  onChildAdded,
  onChildRemoved,
  onDisconnect,
  onValue,
  push,
  ref,
  remove,
  runTransaction,
  serverTimestamp,
  set,
  update,
  DatabaseReference,
} from 'firebase/database';
import * as Y from 'yjs';
import { UserProfile } from '../types/story';
import { getFirebaseInstances } from './firebase';

/*
 * Realtime chapter sync (Firebase Realtime Database + Yjs)
 * --------------------------------------------------------
 * collaboration/{storyId}/{chapterId}/
 *   state    base64 Yjs snapshot (the compacted document)
 *   updates  append-only log of base64 Yjs updates since `state`
 *   lock     short-lived compaction lease { s: sessionId, until: ms }
 *
 * Joining = read `updates` (listener) + read `state` once. Edits are batched for
 * ~50ms and pushed as one merged update. When the log grows, one client takes the
 * lease, writes a fresh `state` and deletes exactly the log entries it has merged,
 * in a single atomic multi-path update. That keeps join downloads small and RTDB
 * storage flat, while Yjs merging makes concurrent edits conflict-free.
 */

const REMOTE = 'remote';
const SEED = 'seed';
const LOCAL_BATCH_MS = 50;
const COMPACT_IDLE_MS = 6_000;
const COMPACT_MIN_UPDATES = 25;
const COMPACT_FORCE_UPDATES = 300;
const LOCK_LEASE_MS = 20_000;

export interface CollaboratorPresence {
  uid: string;
  name: string;
  photoURL: string;
  chapterId: string;
  updatedAt: number;
  sessionId: string;
  cursorOffset?: number;
  pointerX?: number;
  pointerY?: number;
  isEditing?: boolean;
  activeLineIdx?: number;
  pointerVisible?: boolean;
}

interface ChapterCollaborationOptions {
  storyId: string;
  chapterId: string;
  sessionId: string;
  initialContent: string;
  /** Fired after every change once the document is loaded. `local` is true for this user's edits. */
  onContentChange: (content: string, local: boolean) => void;
  onReady?: () => void;
}

/** Deterministic seed so two clients seeding identical text produce identical Yjs items. */
function buildSeedUpdate(content: string): Uint8Array {
  const seed = new Y.Doc();
  seed.clientID = 1;
  if (content) seed.getText('content').insert(0, content);
  const update = Y.encodeStateAsUpdate(seed);
  seed.destroy();
  return update;
}

export class ChapterCollaboration {
  readonly doc = new Y.Doc();
  readonly text: Y.Text;
  readonly undoManager: Y.UndoManager;
  private stopped = false;
  private ready = false;
  private pendingLocalText: string | null = null;
  private root: DatabaseReference | null = null;
  private updatesRef: DatabaseReference | null = null;
  private unsubscribers: Array<() => void> = [];
  private outbox: Uint8Array[] = [];
  private outboxTimer: number | null = null;
  private compactTimer: number | null = null;
  private liveKeys = new Set<string>();
  private compactionDisabled = false;
  private compacting = false;

  constructor(private options: ChapterCollaborationOptions) {
    this.text = this.doc.getText('content');
    this.undoManager = new Y.UndoManager(this.text, {
      captureTimeout: 500,
      trackedOrigins: new Set([null]),
    });
    this.doc.on('update', (updateBytes: Uint8Array, origin: unknown) => {
      if (this.stopped) return;
      const local = origin !== REMOTE && origin !== SEED;
      if (local && this.root) this.queueLocalUpdate(updateBytes);
      if (this.ready) options.onContentChange(this.text.toString(), local);
    });
    void this.connect();
  }

  get isReady(): boolean {
    return this.ready;
  }

  undo(): boolean {
    if (!this.ready || !this.undoManager.canUndo()) return false;
    this.undoManager.undo();
    return true;
  }

  redo(): boolean {
    if (!this.ready || !this.undoManager.canRedo()) return false;
    this.undoManager.redo();
    return true;
  }

  canUndo(): boolean {
    return this.ready && this.undoManager.canUndo();
  }

  canRedo(): boolean {
    return this.ready && this.undoManager.canRedo();
  }

  getText(): string {
    return this.text.toString();
  }

  /** Replaces the text with `content` using a minimal prefix/suffix diff. */
  setText(content: string): void {
    if (!this.ready) {
      // Keep the latest local text and replay it once the shared state has loaded.
      this.pendingLocalText = content;
      return;
    }
    const current = this.text.toString();
    if (current === content) return;

    let prefix = 0;
    const maxPrefix = Math.min(current.length, content.length);
    while (prefix < maxPrefix && current.charCodeAt(prefix) === content.charCodeAt(prefix)) prefix += 1;
    let suffix = 0;
    while (
      suffix < current.length - prefix &&
      suffix < content.length - prefix &&
      current.charCodeAt(current.length - 1 - suffix) === content.charCodeAt(content.length - 1 - suffix)
    ) suffix += 1;

    this.doc.transact(() => {
      const deleteLength = current.length - prefix - suffix;
      if (deleteLength > 0) this.text.delete(prefix, deleteLength);
      const inserted = content.slice(prefix, content.length - suffix);
      if (inserted) this.text.insert(prefix, inserted);
    });
  }

  /** Encodes a position that survives concurrent edits (for comment anchors & caret tracking). */
  encodeAnchor(index: number, assoc = 0): string | null {
    if (!this.ready) return null;
    const clamped = Math.max(0, Math.min(index, this.text.length));
    const rel = Y.createRelativePositionFromTypeIndex(this.text, clamped, assoc);
    return bytesToBase64(Y.encodeRelativePosition(rel));
  }

  resolveAnchor(encoded: string | undefined | null): number | null {
    if (!this.ready || !encoded) return null;
    try {
      const rel = Y.decodeRelativePosition(base64ToBytes(encoded));
      const abs = Y.createAbsolutePositionFromRelativePosition(rel, this.doc);
      return abs && abs.type === this.text ? abs.index : null;
    } catch {
      return null;
    }
  }

  /** Waits until the shared state is loaded (or `timeoutMs` passes). */
  whenReady(timeoutMs = 8000): Promise<boolean> {
    if (this.ready) return Promise.resolve(true);
    return new Promise((resolve) => {
      const started = Date.now();
      const tick = () => {
        if (this.ready) resolve(true);
        else if (this.stopped || Date.now() - started > timeoutMs) resolve(false);
        else window.setTimeout(tick, 50);
      };
      tick();
    });
  }

  private markReady(): void {
    if (this.ready || this.stopped) return;
    this.ready = true;
    if (this.pendingLocalText !== null) {
      const text = this.pendingLocalText;
      this.pendingLocalText = null;
      this.setText(text);
    }
    this.undoManager.clear();
    this.options.onContentChange(this.text.toString(), false);
    this.options.onReady?.();
  }

  private async connect(): Promise<void> {
    const { realtimeDb } = getFirebaseInstances();
    if (!realtimeDb) {
      // Offline / unconfigured: behave as a local document with undo history.
      Y.applyUpdate(this.doc, buildSeedUpdate(this.options.initialContent), SEED);
      this.markReady();
      return;
    }

    const rootPath = `collaboration/${this.options.storyId}/${this.options.chapterId}`;
    this.root = ref(realtimeDb, rootPath);
    this.updatesRef = ref(realtimeDb, `${rootPath}/updates`);

    // 1) Subscribe to the log first, so nothing compacted after this point can be missed.
    this.unsubscribers.push(
      onChildAdded(this.updatesRef, (snap) => {
        if (this.stopped || !snap.key) return;
        const isNew = !this.liveKeys.has(snap.key);
        this.liveKeys.add(snap.key);
        const encoded = snap.val()?.update;
        if (isNew && typeof encoded === 'string') {
          try {
            Y.applyUpdate(this.doc, base64ToBytes(encoded), REMOTE);
          } catch (error) {
            console.error('Could not apply realtime update:', error);
          }
        }
        if (this.ready) this.scheduleCompaction();
      }),
      onChildRemoved(this.updatesRef, (snap) => {
        if (snap.key) this.liveKeys.delete(snap.key);
      })
    );

    try {
      // 2) Value events fire after the initial child_added batch, sharing the same download.
      const hasUpdates = await new Promise<boolean>((resolve, reject) => {
        const unsubscribe = onValue(
          this.updatesRef!,
          (snap) => resolve(snap.exists()),
          (error) => reject(error),
          { onlyOnce: true }
        );
        this.unsubscribers.push(unsubscribe);
      });
      if (this.stopped) return;

      // 3) Load the compacted state. If the chapter has never been shared, seed it
      //    atomically so two people opening at once can't both insert the text.
      const stateRef = ref(realtimeDb, `${rootPath}/state`);
      let stateValue: unknown;
      if (hasUpdates) {
        stateValue = (await get(stateRef)).val();
      } else {
        const seed = bytesToBase64(buildSeedUpdate(this.options.initialContent));
        try {
          const result = await runTransaction(
            stateRef,
            (current) => (current === null ? seed : undefined),
            { applyLocally: false }
          );
          stateValue = result.snapshot.val();
        } catch (error) {
          // Older database rules only allow writes under /updates; fall back to a logged seed.
          console.warn('Could not seed shared chapter state (deploy database.rules.json):', error);
          this.compactionDisabled = true;
          Y.applyUpdate(this.doc, buildSeedUpdate(this.options.initialContent));
          stateValue = null;
        }
      }
      if (this.stopped) return;
      if (typeof stateValue === 'string' && stateValue) {
        Y.applyUpdate(this.doc, base64ToBytes(stateValue), SEED);
      }
      this.markReady();
      this.scheduleCompaction();
    } catch (error) {
      console.error('Realtime chapter sync unavailable, editing locally:', error);
      if (!this.stopped && !this.ready) {
        Y.applyUpdate(this.doc, buildSeedUpdate(this.options.initialContent), SEED);
        this.root = null;
        this.markReady();
      }
    }
  }

  private queueLocalUpdate(updateBytes: Uint8Array): void {
    this.outbox.push(updateBytes);
    if (this.outboxTimer === null) {
      this.outboxTimer = window.setTimeout(() => this.flushOutbox(), LOCAL_BATCH_MS);
    }
  }

  private flushOutbox(): void {
    if (this.outboxTimer !== null) window.clearTimeout(this.outboxTimer);
    this.outboxTimer = null;
    if (!this.updatesRef || this.outbox.length === 0) return;
    const merged = this.outbox.length === 1 ? this.outbox[0] : Y.mergeUpdates(this.outbox);
    this.outbox = [];
    const entryRef = push(this.updatesRef);
    if (entryRef.key) this.liveKeys.add(entryRef.key);
    void set(entryRef, { update: bytesToBase64(merged), timestamp: serverTimestamp() }).catch((error) => {
      console.error('Realtime update failed:', error);
    });
    this.scheduleCompaction();
  }

  private scheduleCompaction(): void {
    if (this.compactionDisabled || this.stopped || !this.ready) return;
    if (this.compactTimer !== null) window.clearTimeout(this.compactTimer);
    if (this.liveKeys.size >= COMPACT_FORCE_UPDATES) {
      this.compactTimer = null;
      void this.compact();
      return;
    }
    if (this.liveKeys.size < COMPACT_MIN_UPDATES) {
      this.compactTimer = null;
      return;
    }
    // Small random jitter so idle clients don't all race for the lease at once.
    this.compactTimer = window.setTimeout(() => void this.compact(), COMPACT_IDLE_MS + Math.random() * 3000);
  }

  private async compact(): Promise<void> {
    this.compactTimer = null;
    if (this.compacting || this.compactionDisabled || this.stopped || !this.ready || !this.root) return;
    if (this.liveKeys.size < COMPACT_MIN_UPDATES) return;
    this.compacting = true;
    try {
      const sessionId = this.options.sessionId;
      const lockRef = child(this.root, 'lock');
      const now = Date.now();
      const lease = await runTransaction(
        lockRef,
        (current) => {
          if (current && typeof current.until === 'number' && current.until > now && current.s !== sessionId) return undefined;
          return { s: sessionId, until: now + LOCK_LEASE_MS };
        },
        { applyLocally: false }
      );
      if (!lease.committed || this.stopped) return;

      this.flushOutbox();
      const keys = [...this.liveKeys];
      const patch: Record<string, unknown> = {
        state: bytesToBase64(Y.encodeStateAsUpdate(this.doc)),
        stateAt: serverTimestamp(),
        lock: null,
      };
      keys.forEach((key) => { patch[`updates/${key}`] = null; });
      await update(this.root, patch);
    } catch (error) {
      console.warn('Chapter log compaction skipped:', error);
      this.compactionDisabled = true;
    } finally {
      this.compacting = false;
    }
  }

  destroy(): void {
    if (this.stopped) return;
    this.flushOutbox();
    this.stopped = true;
    if (this.compactTimer !== null) window.clearTimeout(this.compactTimer);
    this.unsubscribers.forEach((unsubscribe) => unsubscribe());
    this.unsubscribers = [];
    this.undoManager.destroy();
    this.doc.destroy();
  }
}

/**
 * Writes `content` into a chapter that isn't open in the editor (find & replace across
 * chapters, version rollback), through Yjs so every open editor receives it.
 */
export async function replaceChapterContentRemotely(
  storyId: string,
  chapterId: string,
  sessionId: string,
  currentContent: string,
  nextContent: string
): Promise<void> {
  const { realtimeDb } = getFirebaseInstances();
  if (!realtimeDb) return;
  const collab = new ChapterCollaboration({
    storyId,
    chapterId,
    sessionId,
    initialContent: currentContent,
    onContentChange: () => undefined,
  });
  try {
    if (await collab.whenReady()) collab.setText(nextContent);
  } finally {
    collab.destroy();
  }
}

export async function deleteChapterCollaboration(storyId: string, chapterId?: string): Promise<void> {
  const { realtimeDb } = getFirebaseInstances();
  if (!realtimeDb) return;
  const path = chapterId ? `collaboration/${storyId}/${chapterId}` : `collaboration/${storyId}`;
  await remove(ref(realtimeDb, path)).catch((error) => console.warn('Could not clean up realtime data:', error));
}

/* -------------------------------------------------------------------------- */
/* Presence                                                                   */
/* -------------------------------------------------------------------------- */

export function createPresenceSessionId(): string {
  return crypto.randomUUID().replace(/-/g, '');
}

let serverTimeOffset = 0;
let offsetSubscribed = false;

/** Server-clock "now", so presence staleness doesn't depend on each user's local clock. */
export function serverNow(): number {
  return Date.now() + serverTimeOffset;
}

function ensureServerOffset(): void {
  const { realtimeDb } = getFirebaseInstances();
  if (!realtimeDb || offsetSubscribed) return;
  offsetSubscribed = true;
  onValue(ref(realtimeDb, '.info/serverTimeOffset'), (snap) => {
    serverTimeOffset = typeof snap.val() === 'number' ? snap.val() : 0;
  });
}

export interface PresenceState {
  chapterId: string;
  cursorOffset: number;
  pointerX: number;
  pointerY: number;
  isEditing: boolean;
  activeLineIdx: number;
  pointerVisible: boolean;
}

export interface PresenceHandle {
  update: (state: Partial<PresenceState>) => void;
  stop: () => void;
}

/** Registers this session in `presence/{storyId}/{sessionId}`. onDisconnect is set once, not per update. */
export function startPresence(storyId: string, user: UserProfile, sessionId: string, initial: PresenceState): PresenceHandle {
  const { realtimeDb } = getFirebaseInstances();
  if (!realtimeDb) return { update: () => undefined, stop: () => undefined };
  ensureServerOffset();

  const presenceRef = ref(realtimeDb, `presence/${storyId}/${sessionId}`);
  let stopped = false;
  void onDisconnect(presenceRef).remove().catch(() => undefined);
  void set(presenceRef, {
    uid: user.uid,
    name: user.displayName || 'Writer',
    photoURL: user.photoURL || '',
    sessionId,
    ...initial,
    updatedAt: serverTimestamp(),
  }).catch((error) => console.warn('Presence unavailable:', error));

  return {
    update: (state) => {
      if (stopped) return;
      void update(presenceRef, { ...state, updatedAt: serverTimestamp() }).catch(() => undefined);
    },
    stop: () => {
      stopped = true;
      void remove(presenceRef).catch(() => undefined);
      void onDisconnect(presenceRef).cancel().catch(() => undefined);
    },
  };
}

export function subscribeToCollaboratorPresence(
  storyId: string,
  onPresence: (users: CollaboratorPresence[]) => void,
  onError?: (error: Error) => void
): () => void {
  const { realtimeDb } = getFirebaseInstances();
  if (!realtimeDb) return () => {};
  ensureServerOffset();

  return onValue(
    ref(realtimeDb, `presence/${storyId}`),
    (snapshot) => {
      const cutoff = serverNow() - 60_000;
      const users: CollaboratorPresence[] = [];
      snapshot.forEach((presenceSnapshot) => {
        const data = presenceSnapshot.val() || {};
        const updatedAt = typeof data.updatedAt === 'number' ? data.updatedAt : 0;
        if (updatedAt >= cutoff && data.uid) {
          users.push({
            uid: data.uid,
            name: data.name || 'Writer',
            photoURL: data.photoURL || '',
            chapterId: data.chapterId,
            sessionId: data.sessionId || presenceSnapshot.key || '',
            cursorOffset: data.cursorOffset,
            pointerX: data.pointerX,
            pointerY: data.pointerY,
            isEditing: data.isEditing === true,
            activeLineIdx: typeof data.activeLineIdx === 'number' ? data.activeLineIdx : 0,
            pointerVisible: data.pointerVisible !== false,
            updatedAt,
          });
        }
      });
      onPresence(users);
    },
    (error) => onError?.(error)
  );
}

/** Stable per-person color, identical in every view and on every client. */
export function collaboratorColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue} 75% 45%)`;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)));
  }
  return btoa(binary);
}

function base64ToBytes(encoded: string): Uint8Array {
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
