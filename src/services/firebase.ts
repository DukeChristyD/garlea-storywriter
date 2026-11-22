import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  Auth,
} from 'firebase/auth';
import {
  getFirestore,
  Firestore,
} from 'firebase/firestore';
import { FirebaseCustomConfig, UserProfile } from '../types/story';

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

export function getEnvFirebaseConfig(): FirebaseCustomConfig {
  return {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  };
}

export function isFirebaseConfigured(config?: FirebaseCustomConfig): boolean {
  const cfg = config || getEnvFirebaseConfig();
  return Boolean(cfg.apiKey && cfg.projectId && cfg.authDomain);
}

export async function initFirebase(customConfig?: FirebaseCustomConfig): Promise<{
  auth: Auth | null;
  db: Firestore | null;
}> {
  const cfg = customConfig && isFirebaseConfigured(customConfig)
    ? customConfig
    : getEnvFirebaseConfig();

  if (!isFirebaseConfigured(cfg)) {
    return { auth: null, db: null };
  }

  try {
    appInstance = getApps().length ? getApps()[0] : initializeApp(cfg);
    authInstance = getAuth(appInstance);
    dbInstance = getFirestore(appInstance);
    return { auth: authInstance, db: dbInstance };
  } catch (err) {
    console.error('Firebase initialization failed:', err);
    return { auth: null, db: null };
  }
}

export async function signInAnonymouslyWithFirebase() {
  if (!authInstance) await initFirebase();
  if (!authInstance) throw new Error('Firebase is not configured. Check the VITE_FIREBASE_* environment variables.');
  const { signInAnonymously } = await import('firebase/auth');
  return signInAnonymously(authInstance);
}

export function getFirebaseInstances() {
  return { app: appInstance, auth: authInstance, db: dbInstance };
}

export async function signInWithGoogleOnly(): Promise<UserProfile> {
  if (!authInstance) {
    const initialized = await initFirebase();
    if (!initialized.auth) {
      throw new Error(
        'Firebase is not configured yet. Open Firebase Setup to paste your Google Firebase credentials, or use Sandbox Preview.'
      );
    }
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(authInstance!, provider);
  const user = result.user;
  return {
    uid: user.uid,
    displayName: user.displayName || user.email?.split('@')[0] || 'Garlea Writer',
    email: user.email || '',
    photoURL: user.photoURL || '',
    isDemo: false,
  };
}

export async function signOutGoogle(): Promise<void> {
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
      isDemo: false,
    });
  });
}
