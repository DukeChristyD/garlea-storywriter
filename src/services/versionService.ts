import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  orderBy,
} from 'firebase/firestore';
import { Story, StoryVersion, UserProfile } from '../types/story';
import { getFirebaseInstances } from './firebase';

// Strict 1-week (7-day) retention window in milliseconds
export const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const LOCAL_VERSIONS_KEY = 'garlea_story_versions_v1';

function readLocalVersions(): Record<string, StoryVersion[]> {
  try {
    const raw = localStorage.getItem(LOCAL_VERSIONS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeLocalVersions(map: Record<string, StoryVersion[]>) {
  try {
    localStorage.setItem(LOCAL_VERSIONS_KEY, JSON.stringify(map));
  } catch (e) {
    console.warn('Could not persist local versions:', e);
  }
}

/**
 * Purges any version snapshot older than 7 days (1 week) both locally and in Firestore.
 */
export async function purgeExpiredVersions(storyId: string): Promise<StoryVersion[]> {
  const cutoff = Date.now() - ONE_WEEK_MS;

  // 1. Purge local cache
  const allLocal = readLocalVersions();
  const currentLocal = allLocal[storyId] || [];
  const validLocal = currentLocal.filter((v) => v.timestamp >= cutoff);
  allLocal[storyId] = validLocal;
  writeLocalVersions(allLocal);

  // 2. Purge Firestore subcollection if connected
  const { db } = getFirebaseInstances();
  if (db) {
    try {
      const guildId = storyId.split(':')[0];
      const versionsRef = collection(db, 'servers', guildId, 'versions');
      const snap = await getDocs(query(versionsRef, orderBy('createdAt', 'desc')));
      const validRemote: StoryVersion[] = [];
      for (const d of snap.docs) {
        const raw = d.data();
        const data = fromFirestore(raw, storyId);
        if (data.timestamp < cutoff) {
          await deleteDoc(doc(db, 'servers', guildId, 'versions', d.id));
        } else {
          validRemote.push(data);
        }
      }
      if (validRemote.length > 0) {
        allLocal[storyId] = validRemote;
        writeLocalVersions(allLocal);
        return validRemote;
      }
    } catch (err) {
      console.warn('Firestore version cleanup warning:', err);
    }
  }

  return validLocal.sort((a, b) => b.timestamp - a.timestamp);
}

function fromFirestore(raw: any, storyId: string): StoryVersion {
  return {
    id: raw.versionId, versionId: raw.versionId, storyId,
    timestamp: raw.createdAt, authorName: raw.author?.name || 'Writer', authorEmail: '',
    summary: raw.summary || '', title: raw.payload?.title || 'Story', synopsis: raw.payload?.synopsis || '',
    chapters: raw.payload?.chapters || [], suggestions: raw.payload?.suggestions || [],
  };
}

/**
 * Creates a new version snapshot and enforces the 7-day retention policy.
 */
export async function createStoryVersionSnapshot(
  story: Story,
  user: UserProfile,
  summary: string
): Promise<StoryVersion[]> {
  const now = Date.now();
  const guildId = user.discordServerId || 'local';
  const versionKey = `${guildId}:${story.id}`;
  const versionId = `ver_${now}_${Math.random().toString(36).slice(2, 7)}`;

  const snapshot: StoryVersion = {
    id: versionId,
    versionId,
    storyId: story.id,
    timestamp: now,
    authorName: user.displayName,
    authorEmail: user.email,
    summary,
    title: story.title,
    synopsis: story.synopsis,
    chapters: JSON.parse(JSON.stringify(story.chapters)),
    suggestions: JSON.parse(JSON.stringify(story.suggestions || [])),
  };

  // Save locally first
  const allLocal = readLocalVersions();
  const existing = allLocal[versionKey] || [];
  allLocal[versionKey] = [snapshot, ...existing];
  writeLocalVersions(allLocal);

  // Save to Firestore subcollection if connected
  const { db } = getFirebaseInstances();
  if (db && !user.isDemo) {
    try {
      await setDoc(doc(db, 'servers', guildId, 'versions', versionId), {
        versionId,
        createdAt: now,
        author: { id: user.uid, name: user.displayName },
        summary,
        payload: { title: story.title, synopsis: story.synopsis, chapters: story.chapters, suggestions: story.suggestions || [] },
      });
    } catch (err) {
      console.warn('Firestore version snapshot write warning:', err);
    }
  }

  return purgeExpiredVersions(versionKey);
}

export async function getStoryVersions(storyId: string): Promise<StoryVersion[]> {
  return purgeExpiredVersions(storyId);
}
