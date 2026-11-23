import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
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
  private saveTimer: number | null = null;
  private stopped = false;
  private unsubscribeRemote: (() => void) | null = null;
  private initialized = false;

  constructor(private options: ChapterCollaborationOptions) {
    this.text = this.doc.getText('content');
    this.text.observe(() => {
      if (this.stopped) return;
      options.onContentChange(this.text.toString());
      this.scheduleSnapshot();
    });

    this.subscribeToRemoteSnapshot();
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
            Y.applyUpdate(this.doc, state);
          }
        } else if (!this.initialized && this.options.initialContent) {
          this.doc.transact(() => this.text.insert(0, this.options.initialContent));
        }
        this.initialized = true;
        this.options.onContentChange(this.text.toString());
      },
      (error) => console.error('Collaborative chapter snapshot sync failed:', error)
    );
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
  cursorOffset = 0
): Promise<void> {
  const { db } = getFirebaseInstances();
  if (!db) return;

  await setDoc(
    doc(db, 'stories', storyId, 'presence', sessionId),
    {
      uid: user.uid,
      name: user.displayName || 'Writer',
      photoURL: user.photoURL || '',
      chapterId,
      sessionId,
      cursorOffset,
      updatedAt: Timestamp.now(),
    },
    { merge: true }
  );
}

export async function removeCollaboratorPresence(
  storyId: string,
  sessionId: string
): Promise<void> {
  const { db } = getFirebaseInstances();
  if (!db) return;
  await deleteDoc(doc(db, 'stories', storyId, 'presence', sessionId));
}

export function subscribeToCollaboratorPresence(
  storyId: string,
  onPresence: (users: CollaboratorPresence[]) => void,
  onError?: (error: Error) => void
): () => void {
  const { db } = getFirebaseInstances();
  if (!db) return () => {};

  return onSnapshot(
    collection(db, 'stories', storyId, 'presence'),
    (snapshot) => {
      const cutoff = Date.now() - 45_000;
      const users: CollaboratorPresence[] = [];
      snapshot.forEach((presenceDoc) => {
        const data = presenceDoc.data();
        const updatedAt = data.updatedAt instanceof Timestamp
          ? data.updatedAt.toMillis()
          : typeof data.updatedAt === 'number'
            ? data.updatedAt
            : 0;
        if (updatedAt >= cutoff) {
          users.push({
            uid: data.uid,
            name: data.name || 'Writer',
            photoURL: data.photoURL || '',
            chapterId: data.chapterId,
            sessionId: data.sessionId || presenceDoc.id,
            cursorOffset: data.cursorOffset,
            updatedAt,
          });
        }
      });
      onPresence(users);
    },
    (error) => onError?.(error)
  );
}
