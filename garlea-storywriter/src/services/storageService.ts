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
      id: 'story_clockwork_harbor',
      title: 'The Clockwork Harbor of Aethel',
      synopsis:
        'An interactive mystery set in a fog-shrouded port where brass automatons keep the tides.',
      accentColor: 'amber',
      createdAt: now - 3600_000 * 5,
      createdBy: { uid: user.uid, name: user.displayName, email: user.email },
      updatedAt: now - 3600_000 * 2,
      lastEditedBy: { uid: user.uid, name: user.displayName, email: user.email },
      revision: 1,
      chapters: [
        {
          id: 'chap_1',
          title: 'Chapter 1: Brass & Salt',
          order: 0,
          updatedAt: now - 3600_000 * 2,
          updatedBy: user.displayName,
          content: `=== start ===
The harbor bell struck thirteen times through the silver fog. Inspector Mira adjusted her brass monocle and stared at the motionless clockwork lighthouse.

"Someone stopped the mainspring," she murmured. "And they left the harbor gate unlocked."

* [Inspect the lighthouse doorway] -> lighthouse_door
* [Question the night watchman on Pier 4] -> watchman_pier
* [Check the tide ledger in the harbormaster's office] -> tide_ledger

=== lighthouse_door ===
The heavy oak door hung ajar. Scratch marks—fresh and metallic—scored the threshold. Inside, a single blue lantern flickered beside a dropped pocket watch.

* [Pick up the pocket watch and ascend the spiral stairs] -> start
* [Return to the pier to alert the watchman] -> watchman_pier

=== watchman_pier ===
Old Barnaby sat hunched over a tin mug of tea, his mechanical hound whimpering softly at his feet.

"Heard gears grinding just past midnight, Inspector," he whispered. "Heading toward the harbormaster's vault."

* [Head straight to the harbormaster's office] -> tide_ledger

=== tide_ledger ===
On the mahogany desk lay the Tide Ledger, open to tonight's date. Someone had circled the midnight high tide in crimson ink—and sketched an unfamiliar airship crest in the margin.

-> END`,
        },
        {
          id: 'chap_2',
          title: 'Chapter 2: The Crimson Crest',
          order: 1,
          updatedAt: now - 3600_000,
          updatedBy: user.displayName,
          content: `=== start ===
Dawn broke pale gold over the drydocks as Mira traced the crimson crest to the Seventh Foundry.

* [Enter through the smelter vents] -> vents
* [Knock boldly at the Guildmaster's gate] -> gate

=== vents ===
Heat radiated from the iron grates. Below, three hooded figures were loading a humming brass sphere onto a skiff.
-> END

=== gate ===
Two clockwork sentinels crossed their halberds before the iron gate. "State your Guild charter," a resonant voice demanded.
-> END`,
        },
      ],
      characters: [
        {
          id: 'char_mira',
          name: 'Inspector Mira Vance',
          role: 'Protagonist • Clockwork Investigator',
          traits: ['Observant', 'Dry-witted', 'Relentless'],
          bio: 'Former horologist turned Harbor Inspector. Carries a custom lens capable of seeing residual aether-heat.',
          accentColor: 'amber',
          createdBy: user.displayName,
          updatedAt: now - 3600_000 * 3,
        },
        {
          id: 'char_barnaby',
          name: 'Watchman Barnaby',
          role: 'Ally • Pier 4 Keeper',
          traits: ['Loyal', 'Superstitious', 'Sharp-eared'],
          bio: 'Has guarded Pier 4 for thirty winters alongside his brass retriever, Cog.',
          accentColor: 'sky',
          createdBy: user.displayName,
          updatedAt: now - 3600_000 * 2,
        },
      ],
      suggestions: [
        {
          id: 'sug_1',
          authorName: 'Co-Writer (Alex)',
          chapterId: 'chap_1',
          chapterTitle: 'Chapter 1: Brass & Salt',
          text: 'Add a clue on the pocket watch engraving so the player can unlock a secret dialogue option in Chapter 2!',
          status: 'open',
          createdAt: now - 1800_000,
        },
      ],
    },
  ];
}

export function loadLocalStories(): Story[] {
  try {
    const raw = localStorage.getItem(STORIES_KEY);
    return raw ? JSON.parse(raw) : [];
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
