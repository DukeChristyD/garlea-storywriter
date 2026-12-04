import {
  doc,
  onSnapshot,
  setDoc,
} from 'firebase/firestore';
import {
  child,
  get,
  onChildAdded,
  onDisconnect,
  onValue,
  push,
  ref,
  remove,
  set,
  update,
} from 'firebase/database';
import * as Y from 'yjs';
import { UserProfile } from '../types/story';
import { getFirebaseInstances } from './firebase';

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
  initialContent: string;
  onContentChange: (content: string) => void;
}

export class ChapterCollaboration {
  readonly doc = new Y.Doc();
  readonly text: Y.Text;
  readonly undoManager: Y.UndoManager;
  private saveTimer: number | null = null;
  private stopped = false;
  private unsubscribeRemote: (() => void) | null = null;
  private unsubscribeRealtimeUpdates: (() => void) | null = null;
  private unsubscribeRealtimeSnapshot: (() => void) | null = null;
  private applyingRemoteUpdate = false;
  private relayRef: ReturnType<typeof ref> | null = null;
  private initialized = false;

  constructor(private options: ChapterCollaborationOptions) {
    this.text = this.doc.getText('content');
    this.undoManager = new Y.UndoManager(this.text, {
      captureTimeout: 400,
      trackedOrigins: new Set([null]),
    });
    this.doc.on('update', (updateBytes: Uint8Array, origin: unknown) => {
      if (this.stopped) return;
      options.onContentChange(this.text.toString());
      if (origin !== 'remote') this.publishRealtimeUpdate(updateBytes);
      this.scheduleSnapshot();
    });

    this.subscribeToRemoteSnapshot();
    this.subscribeToRealtimeUpdates();
  }

  undo(): boolean {
    if (!this.undoManager.canUndo()) return false;
    this.undoManager.undo();
    return true;
  }

  redo(): boolean {
    if (!this.undoManager.canRedo()) return false;
    this.undoManager.redo();
    return true;
  }

  canUndo(): boolean {
    return this.undoManager.canUndo();
  }

  canRedo(): boolean {
    return this.undoManager.canRedo();
  }

  setText(content: string): void {
    const current = this.text.toString();
    if (current === content) return;

    let prefixLength = 0;
    while (
      prefixLength < current.length &&
      prefixLength < content.length &&
      current[prefixLength] === content[prefixLength]
    ) {
      prefixLength += 1;
    }

    let suffixLength = 0;
    while (
      suffixLength < current.length - prefixLength &&
      suffixLength < content.length - prefixLength &&
      current[current.length - 1 - suffixLength] === content[content.length - 1 - suffixLength]
    ) {
      suffixLength += 1;
    }

    this.doc.transact(() => {
      const deleteLength = current.length - prefixLength - suffixLength;
      if (deleteLength > 0) this.text.delete(prefixLength, deleteLength);
      const inserted = content.slice(prefixLength, content.length - suffixLength);
      if (inserted) this.text.insert(prefixLength, inserted);
    });
  }

  private subscribeToRemoteSnapshot(): void {
    const { db } = getFirebaseInstances();
    if (!db) return;

    const snapshotRef = doc(db, 'stories', this.options.storyId, 'chapters', this.options.chapterId);
    this.unsubscribeRemote = onSnapshot(
      snapshotRef,
      (snapshot) => {
        if (this.stopped) return;
        if (snapshot.exists()) {
          const state = snapshot.data().yjsState;
          if (state instanceof Uint8Array && state.length > 0) {
            Y.applyUpdate(this.doc, state, 'remote');
          }
        } else if (!this.initialized && this.options.initialContent) {
          this.doc.transact(() => this.text.insert(0, this.options.initialContent), 'init');
        }
        this.initialized = true;
        this.options.onContentChange(this.text.toString());
      },
      (error) => console.error('Collaborative chapter snapshot sync failed:', error)
    );
  }

  private subscribeToRealtimeUpdates(): void {
    const { realtimeDb } = getFirebaseInstances();
    if (!realtimeDb) return;

    this.relayRef = ref(
      realtimeDb,
      `collaboration/${this.options.storyId}/${this.options.chapterId}/updates`
    );
    this.unsubscribeRealtimeUpdates = onChildAdded(
      this.relayRef,
      (updateSnapshot) => {
        if (this.stopped) return;
        const encoded = updateSnapshot.val()?.update;
        if (typeof encoded !== 'string') return;
        try {
          const updateBytes = decodeBase64Update(encoded);
          this.applyingRemoteUpdate = true;
          Y.applyUpdate(this.doc, updateBytes, 'remote');
          this.applyingRemoteUpdate = false;
        } catch (error) {
          this.applyingRemoteUpdate = false;
          console.error('Could not apply realtime Yjs update:', error);
        }
      }
    );
  }

  private publishRealtimeUpdate(updateBytes: Uint8Array): void {
    if (!this.relayRef) return;
    void push(this.relayRef, {
      update: encodeBase64Update(updateBytes),
      timestamp: Date.now(),
    }).catch((error) => {
      console.error('Realtime Yjs update failed:', error);
    });
  }

  private scheduleSnapshot(): void {
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      void this.saveSnapshot();
    }, 3000);
  }

  async saveSnapshot(): Promise<void> {
    const { db } = getFirebaseInstances();
    if (!db || this.stopped) return;

    const snapshotRef = doc(db, 'stories', this.options.storyId, 'chapters', this.options.chapterId);
    const state = Y.encodeStateAsUpdate(this.doc);
    await setDoc(
      snapshotRef,
      {
        yjsState: state,
        content: this.text.toString(),
        updatedAt: Date.now(),
      },
      { merge: true }
    );
  }

  destroy(): void {
    if (!this.stopped) void this.saveSnapshot();
    this.stopped = true;
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    void this.saveSnapshot();
    this.unsubscribeRemote?.();
    this.unsubscribeRealtimeUpdates?.();
    this.undoManager.destroy();
    this.doc.destroy();
  }
}

export function createPresenceSessionId(): string {
  return crypto.randomUUID();
}

export async function setCollaboratorPresence(
  storyId: string,
  chapterId: string,
  user: UserProfile,
  sessionId: string,
  cursorOffset = 0,
  pointerX = 0,
  pointerY = 0,
  isEditing = false,
  activeLineIdx = 0,
  pointerVisible = true
): Promise<void> {
  const { realtimeDb } = getFirebaseInstances();
  if (!realtimeDb) return;

  const presenceRef = ref(realtimeDb, `presence/${storyId}/${sessionId}`);
  await onDisconnect(presenceRef).remove();
  await set(presenceRef, {
    uid: user.uid,
    name: user.displayName || 'Writer',
    photoURL: user.photoURL || '',
    chapterId,
    sessionId,
    cursorOffset,
    pointerX,
    pointerY,
    isEditing,
    activeLineIdx,
    pointerVisible,
    updatedAt: Date.now(),
  });
}

export async function removeCollaboratorPresence(
  storyId: string,
  sessionId: string
): Promise<void> {
  const { realtimeDb } = getFirebaseInstances();
  if (!realtimeDb) return;
  await remove(ref(realtimeDb, `presence/${storyId}/${sessionId}`));
}

export function subscribeToCollaboratorPresence(
  storyId: string,
  onPresence: (users: CollaboratorPresence[]) => void,
  onError?: (error: Error) => void
): () => void {
  const { realtimeDb } = getFirebaseInstances();
  if (!realtimeDb) return () => {};

  return onValue(
    ref(realtimeDb, `presence/${storyId}`),
    (snapshot) => {
      const cutoff = Date.now() - 45_000;
      const users: CollaboratorPresence[] = [];
      snapshot.forEach((presenceSnapshot) => {
        const data = presenceSnapshot.val();
        const updatedAt = typeof data.updatedAt === 'number' ? data.updatedAt : 0;
        if (updatedAt >= cutoff) {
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

function encodeBase64Update(updateBytes: Uint8Array): string {
  let binary = '';
  for (let index = 0; index < updateBytes.length; index += 1) {
    binary += String.fromCharCode(updateBytes[index]);
  }
  return btoa(binary);
}

function decodeBase64Update(encoded: string): Uint8Array {
  const binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}
