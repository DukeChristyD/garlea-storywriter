export type ThemeMode =
  | 'light'
  | 'sepia'
  | 'sage'
  | 'dark'
  | 'midnight'
  | 'nord'
  | 'forest'
  | 'plum';

export type StoryAccentColor =
  | 'default'
  | 'amber'
  | 'orange'
  | 'emerald'
  | 'teal'
  | 'cyan'
  | 'sky'
  | 'indigo'
  | 'violet'
  | 'fuchsia'
  | 'rose'
  | 'pink';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  discordUserId?: string;
  discordUsername?: string;
  discordServerName?: string;
  discordServerId?: string;
}

export interface Chapter {
  id: string;
  title: string;
  content: string;
  order: number;
  updatedAt: number;
  updatedBy: string;
}

export interface CharacterProfile {
  id: string;
  name: string;
  role: string;
  persona?: string;
  traits: string[];
  bio: string;
  accentColor: StoryAccentColor;
  createdBy: string;
  updatedAt: number;
}

export interface StorySuggestion {
  id: string;
  authorName: string;
  authorPhoto?: string;
  chapterId?: string;
  chapterTitle?: string;
  text: string;
  status: 'open' | 'resolved';
  createdAt: number;
  selectedText?: string;
  lineIdx?: number;
  // Absolute character offsets in the chapter source, used to anchor this comment exactly.
  startIndex?: number;
  endIndex?: number;
}

export interface StoryVersion {
  id: string;
  versionId?: string;
  storyId: string;
  timestamp: number;
  authorName: string;
  authorEmail: string;
  summary: string;
  title: string;
  synopsis: string;
  chapters: Chapter[];
  characters?: CharacterProfile[];
  nodes?: Record<string, any>;
  suggestions?: StorySuggestion[];
  rawPayload?: Record<string, any>;
}

export interface Story {
  id: string;
  title: string;
  synopsis: string;
  accentColor: StoryAccentColor;
  chapters: Chapter[];
  characters: CharacterProfile[];
  suggestions: StorySuggestion[];
  createdAt: number;
  createdBy: {
    uid: string;
    name: string;
    email: string;
  };
  updatedAt: number;
  lastEditedBy: {
    uid: string;
    name: string;
    email: string;
  };
  revision: number;
}

export interface FirebaseCustomConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  databaseURL?: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export interface AppSettings {
  theme: ThemeMode;
  fontFamily: 'sans' | 'serif' | 'mono';
  fontSize: number;
  lineHeight: number;
  autoSaveSeconds: number;
  discordWebhookUrl: string;
  notifyOnUpload: boolean;
  notifyOnEdit: boolean;
  customApiEndpoint: string;
  customApiKey: string;
  customApiModel: string;
  firebaseConfig: FirebaseCustomConfig;
}
