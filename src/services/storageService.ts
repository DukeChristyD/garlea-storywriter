import {
  arrayUnion,
  collection,
  deleteField,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  getDoc,
} from 'firebase/firestore';
import { AppSettings, Chapter, CharacterProfile, Story, StorySuggestion } from '../types/story';
import { getEnvFirebaseConfig, getFirebaseInstances } from './firebase';
import { stripUndefined } from './firestoreUtils';

const STORIES_KEY = 'garlea_stories_v1';
const SETTINGS_KEY = 'garlea_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  fontFamily: 'sans',
  fontSize: 16,
  lineHeight: 1.75,
  autoSaveSeconds: 30,
  discordWebhookUrl: import.meta.env.VITE_GARLEA_WEBHOOK_URL || '',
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

export function loadLocalStories(): Story[] {
  try {
    const raw = localStorage.getItem(STORIES_KEY);
    if (!raw) return [];
    const parsed: Story[] = JSON.parse(raw);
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

let localSaveTimer: number | null = null;
let pendingLocalStories: Story[] | null = null;

/** Local cache for instant paint on reload. Debounced: serializing every story per keystroke is wasteful. */
export function saveLocalStories(stories: Story[]): void {
  pendingLocalStories = stories;
  if (localSaveTimer !== null) return;
  localSaveTimer = window.setTimeout(flushLocalStories, 1000);
}

function flushLocalStories(): void {
  if (localSaveTimer !== null) window.clearTimeout(localSaveTimer);
  localSaveTimer = null;
  if (!pendingLocalStories) return;
  try {
    localStorage.setItem(STORIES_KEY, JSON.stringify(pendingLocalStories));
  } catch (e) {
    console.error('Error saving stories locally:', e);
  }
  pendingLocalStories = null;
}

/* -------------------------------------------------------------------------- */
/* Firestore document codec                                                   */
/* -------------------------------------------------------------------------- */
// Stories are stored as one document, but chapters / characters / comments live in
// maps keyed by id. That lets each mutation write only the field it touched
// (`suggestionMap.sug_x.status`) so two collaborators editing different things never
// overwrite each other, and a write is a few bytes instead of the whole story.

const SCHEMA_VERSION = 2;

type StoryDoc = Record<string, any>;

export function encodeStory(story: Story): StoryDoc {
  const { chapters, characters, suggestions, ...meta } = story;
  return stripUndefined({
    ...meta,
    schema: SCHEMA_VERSION,
    chapterMap: Object.fromEntries(chapters.map((c) => [c.id, c])),
    characterMap: Object.fromEntries(characters.map((c) => [c.id, c])),
    suggestionMap: Object.fromEntries(suggestions.map((s) => [s.id, s])),
  });
}

export function decodeStory(raw: StoryDoc): Story {
  const chapters: Chapter[] = raw.chapterMap
    ? Object.values(raw.chapterMap as Record<string, Chapter>)
    : Array.isArray(raw.chapters) ? raw.chapters : [];
  const characters: CharacterProfile[] = raw.characterMap
    ? Object.values(raw.characterMap as Record<string, CharacterProfile>)
    : Array.isArray(raw.characters) ? raw.characters : [];
  const suggestions: StorySuggestion[] = raw.suggestionMap
    ? Object.values(raw.suggestionMap as Record<string, StorySuggestion>)
    : Array.isArray(raw.suggestions) ? raw.suggestions : [];

  const { chapterMap, characterMap, suggestionMap, schema, ...meta } = raw;
  void chapterMap; void characterMap; void suggestionMap; void schema;
  return {
    ...(meta as Story),
    title: raw.title ?? 'Untitled Story',
    synopsis: raw.synopsis ?? '',
    accentColor: raw.accentColor ?? 'default',
    revision: typeof raw.revision === 'number' ? raw.revision : 1,
    chapters: chapters
      .filter((c) => c && c.id)
      .map((c, i) => ({ ...c, content: c.content ?? '', order: typeof c.order === 'number' ? c.order : i }))
      .sort((a, b) => a.order - b.order),
    characters: characters
      .filter((c) => c && c.id)
      .sort((a, b) => (b.createdAt ?? b.updatedAt ?? 0) - (a.createdAt ?? a.updatedAt ?? 0)),
    suggestions: suggestions
      .filter((s) => s && s.id)
      .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)),
  };
}

function isLegacyDoc(raw: StoryDoc): boolean {
  return raw.schema !== SCHEMA_VERSION;
}

/* -------------------------------------------------------------------------- */
/* Field patches                                                              */
/* -------------------------------------------------------------------------- */

export const DELETE = Symbol('delete-field');
export type PatchValue = unknown | typeof DELETE;

const UNION_KEY = '__garleaArrayUnion';
type UnionMarker = { [UNION_KEY]: unknown[] };
/** Appends items to an array field atomically (Firestore arrayUnion), e.g. comment replies. */
export function appendToArray(...items: unknown[]): UnionMarker {
  return { [UNION_KEY]: items };
}
function isUnion(value: unknown): value is UnionMarker {
  return Boolean(value && typeof value === 'object' && UNION_KEY in (value as object));
}
function unionInto(existing: unknown, items: unknown[]): unknown[] {
  const base = Array.isArray(existing) ? [...existing] : [];
  for (const item of items) {
    const key = JSON.stringify(item);
    if (!base.some((entry) => JSON.stringify(entry) === key)) base.push(item);
  }
  return base;
}
/** Firestore dot-path → value. Ids never contain dots, so paths are safe. */
export type StoryPatch = Record<string, PatchValue>;

export const paths = {
  chapter: (id: string) => `chapterMap.${id}`,
  chapterField: (id: string, field: keyof Chapter) => `chapterMap.${id}.${field}`,
  character: (id: string) => `characterMap.${id}`,
  suggestion: (id: string) => `suggestionMap.${id}`,
  suggestionField: (id: string, field: keyof StorySuggestion) => `suggestionMap.${id}.${field}`,
};

/** Merge `path = value` into a pending patch without creating overlapping paths
 *  (Firestore rejects a write that sets both `a.b` and `a.b.c`). */
function mergeIntoPatch(target: StoryPatch, path: string, value: PatchValue): void {
  for (const existing of Object.keys(target)) {
    if (existing === path) continue;
    if (path.startsWith(`${existing}.`)) {
      // An ancestor is already being written: fold this change into its value.
      const ancestor = target[existing];
      if (ancestor === DELETE || !ancestor || typeof ancestor !== 'object') return;
      const copy = structuredClone(ancestor) as Record<string, any>;
      setAtPath(copy, path.slice(existing.length + 1).split('.'), value);
      target[existing] = copy;
      return;
    }
    if (existing.startsWith(`${path}.`)) delete target[existing];
  }
  const previous = target[path];
  if (isUnion(value) && isUnion(previous)) {
    target[path] = appendToArray(...previous[UNION_KEY], ...value[UNION_KEY]);
    return;
  }
  if (isUnion(value) && Array.isArray(previous)) {
    target[path] = unionInto(previous, value[UNION_KEY]);
    return;
  }
  target[path] = value;
}

function setAtPath(obj: Record<string, any>, segments: string[], value: PatchValue): void {
  let cursor = obj;
  for (let i = 0; i < segments.length - 1; i += 1) {
    const key = segments[i];
    if (!cursor[key] || typeof cursor[key] !== 'object') cursor[key] = {};
    cursor = cursor[key];
  }
  const last = segments[segments.length - 1];
  if (value === DELETE) delete cursor[last];
  else if (isUnion(value)) cursor[last] = unionInto(cursor[last], value[UNION_KEY]);
  else cursor[last] = value;
}

/** Applies a patch to a raw Firestore doc (used to overlay not-yet-flushed local edits). */
function applyPatchToDoc(raw: StoryDoc, patch: StoryPatch): StoryDoc {
  const copy = structuredClone(raw);
  for (const [path, value] of Object.entries(patch)) setAtPath(copy, path.split('.'), value);
  return copy;
}

function toFirestorePatch(patch: StoryPatch): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [path, value] of Object.entries(patch)) {
    out[path] = value === DELETE
      ? deleteField()
      : isUnion(value)
      ? arrayUnion(...value[UNION_KEY].map((item) => stripUndefined(item)))
      : stripUndefined(value);
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/* Coalescing write queue                                                     */
/* -------------------------------------------------------------------------- */
// Every UI mutation enqueues a patch. Patches for the same story are merged and
// flushed together after a short idle window, so typing a title or toggling a few
// comments becomes one Firestore write instead of dozens.

export type SaveStatus = 'saved' | 'pending' | 'saving' | 'error';

const FLUSH_DELAY_MS = 1500;
const pendingPatches = new Map<string, StoryPatch>();
const flushTimers = new Map<string, number>();
const inFlight = new Map<string, Promise<void>>();
const statuses = new Map<string, SaveStatus>();
const statusListeners = new Set<(statuses: Record<string, SaveStatus>) => void>();
const errorListeners = new Set<(storyId: string, error: unknown) => void>();

function emitStatus(): void {
  const snapshot = Object.fromEntries(statuses);
  statusListeners.forEach((listener) => listener(snapshot));
}

function setStatus(storyId: string, status: SaveStatus): void {
  if (statuses.get(storyId) === status) return;
  statuses.set(storyId, status);
  emitStatus();
}

export function subscribeToSaveStatus(listener: (statuses: Record<string, SaveStatus>) => void): () => void {
  statusListeners.add(listener);
  listener(Object.fromEntries(statuses));
  return () => statusListeners.delete(listener);
}

export function subscribeToSaveErrors(listener: (storyId: string, error: unknown) => void): () => void {
  errorListeners.add(listener);
  return () => errorListeners.delete(listener);
}

export function enqueueStoryPatch(storyId: string, patch: StoryPatch, options: { immediate?: boolean } = {}): void {
  const target = pendingPatches.get(storyId) || {};
  for (const [path, value] of Object.entries(patch)) mergeIntoPatch(target, path, value);
  pendingPatches.set(storyId, target);
  setStatus(storyId, 'pending');

  const existing = flushTimers.get(storyId);
  if (existing !== undefined) window.clearTimeout(existing);
  if (options.immediate) {
    flushTimers.delete(storyId);
    void flushStory(storyId);
  } else {
    flushTimers.set(storyId, window.setTimeout(() => void flushStory(storyId), FLUSH_DELAY_MS));
  }
}

export async function flushStory(storyId: string): Promise<void> {
  const timer = flushTimers.get(storyId);
  if (timer !== undefined) window.clearTimeout(timer);
  flushTimers.delete(storyId);

  // Serialize writes per story so patches land in order.
  const previous = inFlight.get(storyId);
  if (previous) await previous.catch(() => undefined);

  const patch = pendingPatches.get(storyId);
  if (!patch || Object.keys(patch).length === 0) {
    if (statuses.get(storyId) === 'pending') setStatus(storyId, 'saved');
    return;
  }
  pendingPatches.delete(storyId);

  const { db } = getFirebaseInstances();
  if (!db) {
    setStatus(storyId, 'saved');
    return;
  }

  setStatus(storyId, 'saving');
  const write = updateDoc(doc(db, 'stories', storyId), toFirestorePatch(patch))
    .then(() => {
      if (!pendingPatches.has(storyId)) setStatus(storyId, 'saved');
    })
    .catch((error) => {
      console.error('Story sync failed:', error);
      // Put the patch back (under anything newer) so a retry sends it again.
      const newer = pendingPatches.get(storyId) || {};
      const merged: StoryPatch = { ...patch };
      for (const [path, value] of Object.entries(newer)) mergeIntoPatch(merged, path, value);
      pendingPatches.set(storyId, merged);
      setStatus(storyId, 'error');
      errorListeners.forEach((listener) => listener(storyId, error));
      throw error;
    })
    .finally(() => {
      if (inFlight.get(storyId) === write) inFlight.delete(storyId);
    });
  inFlight.set(storyId, write);
  return write;
}

export async function flushAllStories(): Promise<void> {
  const ids = new Set([...pendingPatches.keys(), ...inFlight.keys()]);
  await Promise.allSettled([...ids].map((id) => flushStory(id)));
}

export function discardPendingPatches(storyId: string): void {
  const timer = flushTimers.get(storyId);
  if (timer !== undefined) window.clearTimeout(timer);
  flushTimers.delete(storyId);
  pendingPatches.delete(storyId);
  statuses.delete(storyId);
  emitStatus();
}

if (typeof window !== 'undefined') {
  const flushOnLeave = () => {
    flushLocalStories();
    void flushAllStories();
  };
  window.addEventListener('pagehide', flushOnLeave);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushOnLeave();
  });
}

/* -------------------------------------------------------------------------- */
/* Whole-document operations                                                  */
/* -------------------------------------------------------------------------- */

/** Creates (or fully replaces) a story document. Used for new stories & migrations. */
export async function syncStoryToCloud(story: Story): Promise<void> {
  const { db } = getFirebaseInstances();
  if (!db) return;
  await setDoc(doc(db, 'stories', story.id), {
    ...encodeStory(story),
    // Transition only: the previously deployed build reads these arrays and crashes
    // without them. New clients ignore them (the maps win). Replace with deleteField()
    // once every client runs this version.
    ...stripUndefined({ chapters: story.chapters, characters: story.characters, suggestions: story.suggestions }),
  }, { merge: true });
}

export async function fetchSingleStoryFromCloud(storyId: string): Promise<Story | null> {
  const { db } = getFirebaseInstances();
  if (!db) return null;
  const snap = await getDoc(doc(db, 'stories', storyId));
  return snap.exists() ? decodeStory(snap.data()) : null;
}

export async function deleteStoryFromCloud(storyId: string): Promise<void> {
  discardPendingPatches(storyId);
  const { db } = getFirebaseInstances();
  if (!db) return;
  await deleteDoc(doc(db, 'stories', storyId));
}

const migratedIds = new Set<string>();

/**
 * One listener for the story list. Firestore only bills reads for documents that
 * changed (plus the initial load, which the persistent cache shortens on reload).
 * Local, not-yet-flushed patches are overlaid so remote snapshots never undo typing.
 */
export function subscribeToCloudStories(
  onStoriesUpdate: (stories: Story[], meta: { fromCache: boolean }) => void,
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
        let raw = docSnap.data();
        const pending = pendingPatches.get(docSnap.id);
        if (pending) raw = applyPatchToDoc(raw, pending);
        const story = decodeStory({ ...raw, id: raw.id || docSnap.id });
        list.push(story);
        if (isLegacyDoc(raw) && !snapshot.metadata.fromCache && !migratedIds.has(story.id)) {
          migratedIds.add(story.id);
          void syncStoryToCloud(story).catch((err) => console.warn('Story migration failed:', err));
        }
      });
      onStoriesUpdate(list, { fromCache: snapshot.metadata.fromCache });
    },
    (error) => {
      console.error('Firestore snapshot error:', error);
      if (onError) onError(error);
    }
  );
}

/** Exposed for unit tests only. */
export const __storageInternals = { mergeIntoPatch, applyPatchToDoc, toFirestorePatch };
