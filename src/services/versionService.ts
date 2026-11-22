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
      const versionsRef = collection(db, 'stories', storyId, 'versions');
      const snap = await getDocs(query(versionsRef, orderBy('timestamp', 'desc')));
      const validRemote: StoryVersion[] = [];
      for (const d of snap.docs) {
        const data = d.data() as StoryVersion;
        if (data.timestamp < cutoff) {
          await deleteDoc(doc(db, 'stories', storyId, 'versions', d.id));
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

/**
 * Creates a new version snapshot and enforces the 7-day retention policy.
 */
export async function createStoryVersionSnapshot(
  story: Story,
  user: UserProfile,
  summary: string
): Promise<StoryVersion[]> {
  const now = Date.now();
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
  const existing = allLocal[story.id] || [];
  allLocal[story.id] = [snapshot, ...existing];
  writeLocalVersions(allLocal);

  // Save to Firestore subcollection if connected
  const { db } = getFirebaseInstances();
  if (db && !user.isDemo) {
    try {
      await setDoc(doc(db, 'stories', story.id, 'versions', versionId), snapshot);
    } catch (err) {
      console.warn('Firestore version snapshot write warning:', err);
    }
  }

  return purgeExpiredVersions(story.id);
}

export async function getStoryVersions(storyId: string): Promise<StoryVersion[]> {
  return purgeExpiredVersions(storyId);
}
