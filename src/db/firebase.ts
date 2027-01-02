import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  clearIndexedDbPersistence,
  initializeFirestore,
  persistentLocalCache,
  persistentSingleTabManager,
  terminate,
} from 'firebase/firestore';
import { clearCopies } from './localCopy';

// Where Google sign-in runs. On the live site that's the site's own address:
// vercel.json forwards /__/auth/* to Firebase, so sign-in never leaves the
// app's domain and browsers that block cross-site storage (Safari, Firefox,
// home-screen apps) can still finish a full-page sign-in. In development
// there's no forwarding, so sign-in runs on Firebase's own domain.
const authDomain = import.meta.env.PROD && typeof window !== 'undefined'
  ? window.location.host
  : import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

// Offline-first: cache reads in IndexedDB and queue writes while offline so
// the PWA keeps working on flaky mobile connections. Writes sync when back
// online. One tab keeps the offline copy; any other tab open at the same time
// falls back to working straight from the server. (Sharing one copy between
// tabs meant only one tab talked to the server, and a stuck tab left the rest
// showing old data with saves that never went out.)
export const firestore = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentSingleTabManager(undefined),
  }),
});

/**
 * Drops this device's offline copies (Firestore's and the app's own) and
 * reloads, so everything comes fresh from the server. Changes that never
 * reached the server are lost.
 */
export async function reloadFromServer() {
  await clearCopies();
  await terminate(firestore);
  await clearIndexedDbPersistence(firestore).catch((err) => console.warn('Could not clear the offline copy', err));
  location.reload();
}
