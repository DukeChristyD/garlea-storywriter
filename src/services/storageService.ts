import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  getDoc,
} from 'firebase/firestore';
import { AppSettings, Story, UserProfile } from '../types/story';
import { getEnvFirebaseConfig, getFirebaseInstances } from './firebase';

const STORIES_KEY = 'garlea_stories_v1';
const SETTINGS_KEY = 'garlea_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  fontFamily: 'sans',
  fontSize: 16,
  lineHeight: 1.75,
  autoSaveSeconds: 30,
  discordWebhookUrl: import.meta.env.VITE_DISCORD_WEBHOOK_URL || '',
  notifyOnUpload: true,
  notifyOnEdit: true,
  customApiEndpoint: import.meta.env.VITE_CUSTOM_API_ENDPOINT || '',
  customApiKey: import.meta.env.VITE_CUSTOM_API_KEY || '',
  customApiModel: 'gpt-4o-mini',
  firebaseConfig: getEnvFirebaseConfig(),
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      firebaseConfig: {
        ...DEFAULT_SETTINGS.firebaseConfig,
        ...(parsed.firebaseConfig || {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (e) {
    console.error('Failed to save settings:', e);
  }
}

export function createStarterStories(user: UserProfile): Story[] {
  const now = Date.now();
  return [
    {
      id: `story_${now}`,
      title: 'Untitled Story',
      synopsis: '',
      accentColor: 'default',
      createdAt: now,
      createdBy: { uid: user.uid, name: user.displayName || 'Writer', email: user.email || '' },
      updatedAt: now,
      lastEditedBy: { uid: user.uid, name: user.displayName || 'Writer', email: user.email || '' },
      revision: 1,
      chapters: [
        {
          id: `chap_${now}`,
          title: 'Chapter 1',
          order: 0,
          updatedAt: now,
          updatedBy: user.displayName || 'Writer',
          content: `=== start ===
Write your story here...
-> END`,
        },
      ],
      characters: [],
      suggestions: [],
    },
  ];
}

export function loadLocalStories(): Story[] {
  try {
    const raw = localStorage.getItem(STORIES_KEY);
    if (!raw) return [];
    const parsed: Story[] = JSON.parse(raw);
    // Filter out any legacy dummy/placeholder stories
    return parsed.filter(
      (s) =>
        s.id !== 'story_clockwork_harbor' &&
        s.id !== 'story_cyberpunk_neon' &&
        !s.title?.includes('Clockwork Harbor') &&
        !s.title?.includes('Neon Protocol')
    );
  } catch {
    return [];
  }
}

export function saveLocalStories(stories: Story[]): void {
  try {
    localStorage.setItem(STORIES_KEY, JSON.stringify(stories));
  } catch (e) {
    console.error('Error saving stories locally:', e);
  }
}

export async function syncStoryToCloud(story: Story, isDemo?: boolean): Promise<void> {
  const { db } = getFirebaseInstances();
  if (!db || isDemo) return;
  await setDoc(doc(db, 'stories', story.id), story, { merge: true });
}

export async function fetchSingleStoryFromCloud(storyId: string): Promise<Story | null> {
  const { db } = getFirebaseInstances();
  if (!db) return null;
  const snap = await getDoc(doc(db, 'stories', storyId));
  return snap.exists() ? (snap.data() as Story) : null;
}

export async function deleteStoryFromCloud(storyId: string, isDemo?: boolean): Promise<void> {
  const { db } = getFirebaseInstances();
  if (!db || isDemo) return;
  await deleteDoc(doc(db, 'stories', storyId));
}

export function subscribeToCloudStories(
  onStoriesUpdate: (stories: Story[]) => void,
  onError?: (err: Error) => void
): () => void {
  const { db } = getFirebaseInstances();
  if (!db) return () => {};

  const q = query(collection(db, 'stories'), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Story[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as Story);
      });
      onStoriesUpdate(list);
    },
    (error) => {
      console.error('Firestore snapshot error:', error);
      if (onError) onError(error);
    }
  );
}
