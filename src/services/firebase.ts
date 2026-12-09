import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  Auth,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  Firestore,
} from 'firebase/firestore';
import {
  getDatabase,
  Database,
} from 'firebase/database';
import { FirebaseCustomConfig, UserProfile } from '../types/story';

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let realtimeDbInstance: Database | null = null;

export function getEnvFirebaseConfig(): FirebaseCustomConfig {
  return {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
    databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL || '',
  };
}

export function isFirebaseConfigured(config?: FirebaseCustomConfig): boolean {
  const cfg = config || getEnvFirebaseConfig();
  return Boolean(cfg.apiKey && cfg.projectId && cfg.authDomain);
}

export async function initFirebase(customConfig?: FirebaseCustomConfig): Promise<{
  auth: Auth | null;
  db: Firestore | null;
  realtimeDb: Database | null;
}> {
  const cfg = customConfig && isFirebaseConfigured(customConfig)
    ? customConfig
    : getEnvFirebaseConfig();

  if (!isFirebaseConfigured(cfg)) {
    return { auth: null, db: null, realtimeDb: null };
  }

  try {
    appInstance = getApps().length ? getApps()[0] : initializeApp(cfg);
    authInstance = getAuth(appInstance);
    if (!dbInstance) {
      try {
        // IndexedDB cache: on reload, listeners resume and Firestore only bills reads for
        // documents that changed, instead of re-reading every story.
        dbInstance = initializeFirestore(appInstance, {
          localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
        });
      } catch {
        dbInstance = getFirestore(appInstance);
      }
    }
    realtimeDbInstance = cfg.databaseURL ? getDatabase(appInstance, cfg.databaseURL) : getDatabase(appInstance);
    return { auth: authInstance, db: dbInstance, realtimeDb: realtimeDbInstance };
  } catch (err) {
    console.error('Firebase initialization failed:', err);
    return { auth: null, db: null, realtimeDb: null };
  }
}

export async function signInAnonymouslyWithFirebase() {
  if (!authInstance) await initFirebase();
  if (!authInstance) throw new Error('Firebase is not configured. Check the VITE_FIREBASE_* environment variables.');
  return signInAnonymously(authInstance);
}

export function getFirebaseInstances() {
  return { app: appInstance, auth: authInstance, db: dbInstance, realtimeDb: realtimeDbInstance };
}

export async function signOutCurrentUser(): Promise<void> {
  if (authInstance) {
    await firebaseSignOut(authInstance);
  }
}

export function subscribeToAuth(callback: (user: UserProfile | null) => void): () => void {
  if (!authInstance) {
    return () => {};
  }
  return onAuthStateChanged(authInstance, (firebaseUser) => {
    if (!firebaseUser) {
      callback(null);
      return;
    }
    callback({
      uid: firebaseUser.uid,
      displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Writer',
      email: firebaseUser.email || '',
      photoURL: firebaseUser.photoURL || '',
    });
  });
}
