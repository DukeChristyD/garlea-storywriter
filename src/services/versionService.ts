import { collection, doc, getDocs, setDoc, deleteDoc, query, where, writeBatch } from 'firebase/firestore';
import { Story, StoryVersion, UserProfile } from '../types/story';
import { getFirebaseInstances } from './firebase';
import { stripUndefined } from './firestoreUtils';

export const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const LOCAL_VERSIONS_KEY = 'garlea_story_versions_v1';
const LAST_PURGE_KEY = 'garlea_versions_last_purge_v1';
type VersionMap = Record<string, StoryVersion[]>;

function readLocalVersions(): VersionMap {
  try { return JSON.parse(localStorage.getItem(LOCAL_VERSIONS_KEY) || '{}'); } catch { return {}; }
}
function writeLocalVersions(map: VersionMap): void {
  try { localStorage.setItem(LOCAL_VERSIONS_KEY, JSON.stringify(map)); } catch (e) { console.warn('Could not persist versions:', e); }
}
function decodeVersion(raw: any): StoryVersion {
  const createdAt = typeof raw.createdAt === 'number' ? raw.createdAt : raw.timestamp || 0;
  return {
    id: raw.versionId || raw.id,
    versionId: raw.versionId || raw.id,
    storyId: raw.storyId,
    timestamp: createdAt,
    authorName: raw.author?.name || raw.authorName || 'Writer',
    authorEmail: raw.author?.email || raw.authorEmail || '',
    summary: raw.summary || '',
    title: raw.payload?.title || raw.title || 'Untitled Story',
    synopsis: raw.payload?.synopsis || raw.synopsis || '',
    chapters: raw.payload?.chapters || raw.chapters || [],
    characters: raw.payload?.characters || raw.characters || [],
    suggestions: raw.payload?.suggestions || raw.suggestions || [],
  };
}

function pruneLocal(versionKey: string): StoryVersion[] {
  const cutoff = Date.now() - ONE_WEEK_MS;
  const local = readLocalVersions();
  for (const key of Object.keys(local)) {
    local[key] = (local[key] || []).filter((v) => v.timestamp >= cutoff);
    if (local[key].length === 0) delete local[key];
  }
  writeLocalVersions(local);
  return (local[versionKey] || []).sort((a, b) => b.timestamp - a.timestamp);
}

/**
 * Deletes expired cloud snapshots at most once a day per browser.
 * Only expired docs are read (single-field range query, no composite index needed).
 */
async function purgeExpiredCloudVersions(guildId: string): Promise<void> {
  const { db } = getFirebaseInstances();
  if (!db) return;
  try {
    const last = Number(localStorage.getItem(LAST_PURGE_KEY) || 0);
    if (Date.now() - last < 24 * 60 * 60 * 1000) return;
    localStorage.setItem(LAST_PURGE_KEY, String(Date.now()));
  } catch {
    // Storage unavailable: still purge.
  }
  const cutoff = Date.now() - ONE_WEEK_MS;
  const expired = await getDocs(query(collection(db, 'servers', guildId, 'versions'), where('createdAt', '<', cutoff)));
  if (expired.empty) return;
  const batch = writeBatch(db);
  expired.docs.slice(0, 450).forEach((item) => batch.delete(item.ref));
  await batch.commit();
}

/** Loads history for one story. Called only when the history modal opens. */
export async function getStoryVersions(versionKey: string): Promise<StoryVersion[]> {
  const [guildId, storyId] = versionKey.split(':', 2);
  const localList = pruneLocal(versionKey);
  const { db } = getFirebaseInstances();
  if (!db || !guildId || !storyId || guildId === 'local') return localList;
  try {
    void purgeExpiredCloudVersions(guildId).catch((err) => console.warn('Version purge skipped:', err));
    const snapshot = await getDocs(query(collection(db, 'servers', guildId, 'versions'), where('storyId', '==', storyId)));
    const cutoff = Date.now() - ONE_WEEK_MS;
    const remote = snapshot.docs
      .map((item) => decodeVersion(item.data()))
      .filter((v) => v.timestamp >= cutoff)
      .sort((a, b) => b.timestamp - a.timestamp);
    if (remote.length) {
      const local = readLocalVersions();
      local[versionKey] = remote;
      writeLocalVersions(local);
      return remote;
    }
  } catch (error) {
    console.warn('Could not load Firestore version history; using local snapshots.', error);
  }
  return localList;
}

/** One write per publish. Returns the locally known history without re-reading the cloud. */
export async function createStoryVersionSnapshot(story: Story, user: UserProfile, summary: string): Promise<StoryVersion[]> {
  const createdAt = Date.now();
  const guildId = user.discordServerId || 'local';
  const versionKey = `${guildId}:${story.id}`;
  const versionId = `ver_${createdAt}_${crypto.randomUUID().slice(0, 8)}`;
  const snapshot: StoryVersion = {
    id: versionId, versionId, storyId: story.id, timestamp: createdAt,
    authorName: user.displayName, authorEmail: user.email, summary,
    title: story.title, synopsis: story.synopsis,
    chapters: structuredClone(story.chapters), characters: structuredClone(story.characters || []),
    suggestions: structuredClone(story.suggestions || []),
  };
  const local = readLocalVersions();
  local[versionKey] = [snapshot, ...(local[versionKey] || [])].slice(0, 50);
  writeLocalVersions(local);

  const { db } = getFirebaseInstances();
  if (db && user.discordServerId) {
    await setDoc(doc(db, 'servers', guildId, 'versions', versionId), stripUndefined({
      versionId, storyId: story.id, createdAt,
      author: { id: user.uid, name: user.displayName, email: user.email },
      summary,
      payload: {
        title: story.title, synopsis: story.synopsis,
        chapters: story.chapters, characters: story.characters || [], suggestions: story.suggestions || [],
      },
    }));
  }
  return pruneLocal(versionKey);
}

/** Removes all cloud snapshots of a deleted story. */
export async function deleteStoryVersions(guildId: string | undefined, storyId: string): Promise<void> {
  const { db } = getFirebaseInstances();
  if (!db || !guildId) return;
  try {
    const snapshot = await getDocs(query(collection(db, 'servers', guildId, 'versions'), where('storyId', '==', storyId)));
    await Promise.all(snapshot.docs.map((item) => deleteDoc(item.ref)));
  } catch (error) {
    console.warn('Could not delete story versions:', error);
  }
}
