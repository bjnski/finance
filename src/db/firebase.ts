import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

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
// online. Multi-tab manager keeps the cache consistent across open tabs.
export const firestore = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager(),
  }),
});
