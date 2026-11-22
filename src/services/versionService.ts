import { collection, doc, getDocs, setDoc, deleteDoc, query, where } from 'firebase/firestore';
import { Story, StoryVersion, UserProfile } from '../types/story';
import { getFirebaseInstances } from './firebase';
import { stripUndefined } from './firestoreUtils';

export const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const LOCAL_VERSIONS_KEY = 'garlea_story_versions_v1';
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

export async function purgeExpiredVersions(versionKey: string): Promise<StoryVersion[]> {
  const [guildId, storyId] = versionKey.split(':', 2);
  const cutoff = Date.now() - ONE_WEEK_MS;
  const local = readLocalVersions();
  const validLocal = (local[versionKey] || []).filter((v) => v.timestamp >= cutoff);
  local[versionKey] = validLocal;
  const { db } = getFirebaseInstances();
  if (db && guildId && storyId) {
    try {
      const ref = collection(db, 'servers', guildId, 'versions');
      const docs = await getDocs(query(ref, where('storyId', '==', storyId)));
      const remote: StoryVersion[] = [];
      for (const item of docs.docs) {
        const raw = item.data();
        const version = decodeVersion(raw);
        if (version.timestamp < cutoff) await deleteDoc(doc(db, 'servers', guildId, 'versions', item.id));
        else remote.push(version);
      }
      remote.sort((a, b) => b.timestamp - a.timestamp);
      const versions = remote.length ? remote : validLocal.sort((a, b) => b.timestamp - a.timestamp);
      local[versionKey] = versions;
      writeLocalVersions(local);
      return versions;
    } catch (error) {
      console.warn('Could not load Firestore version history; using local snapshots.', error);
    }
  }
  writeLocalVersions(local);
  return validLocal.sort((a, b) => b.timestamp - a.timestamp);
}

export async function createStoryVersionSnapshot(story: Story, user: UserProfile, summary: string): Promise<StoryVersion[]> {
  const createdAt = Date.now();
  const guildId = user.discordServerId || 'local';
  const versionKey = `${guildId}:${story.id}`;
  const versionId = `ver_${createdAt}_${crypto.randomUUID()}`;
  const snapshot: StoryVersion = {
    id: versionId, versionId, storyId: story.id, timestamp: createdAt,
    authorName: user.displayName, authorEmail: user.email, summary,
    title: story.title, synopsis: story.synopsis,
    chapters: structuredClone(story.chapters), characters: structuredClone(story.characters || []),
    suggestions: structuredClone(story.suggestions || []),
  };
  const local = readLocalVersions();
  local[versionKey] = [snapshot, ...(local[versionKey] || [])];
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
  return purgeExpiredVersions(versionKey);
}

export async function getStoryVersions(versionKey: string): Promise<StoryVersion[]> {
  return purgeExpiredVersions(versionKey);
}
