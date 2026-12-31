import { useState, useEffect } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  GoogleAuthProvider,
  type User,
} from 'firebase/auth';
import { auth } from '@/db/firebase';

const PENDING_KEY = 'pendingSignIn';

// Google accounts allowed to sign in, from VITE_ALLOWED_EMAILS (comma-separated).
// Empty = no restriction. This is a UX gate only; actual data access is enforced
// by household membership in firestore.rules.
const ALLOWED_EMAILS = (import.meta.env.VITE_ALLOWED_EMAILS ?? '')
  .split(',')
  .map((e: string) => e.trim().toLowerCase())
  .filter(Boolean);

function isAllowed(u: User): boolean {
  if (ALLOWED_EMAILS.length === 0) return true;
  return !!u.email && ALLOWED_EMAILS.includes(u.email.toLowerCase());
}

const NOT_ALLOWED_MESSAGE =
  'This account is not authorized to use this app. Please sign in with an approved account.';

export function useAuth() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [authError, setAuthError] = useState<string | null>(null);
  const [pendingRedirect, setPendingRedirect] = useState(
    () => localStorage.getItem(PENDING_KEY) === 'true',
  );

  useEffect(() => {
    // If a redirect sign-in was started, wait for it to resolve
    if (localStorage.getItem(PENDING_KEY) === 'true') {
      getRedirectResult(auth)
        .then((result) => {
          localStorage.removeItem(PENDING_KEY);
          setPendingRedirect(false);
          if (!result) {
            // Redirect result lost — typical on iOS Safari
            setAuthError(
              'Sign-in could not complete after redirect. On iPhone, open this page in Safari (not the home screen app) and try again.',
            );
            setUser(null);
          }
          // If result is present, onAuthStateChanged will fire with the user
        })
        .catch((err: Error) => {
          localStorage.removeItem(PENDING_KEY);
          setPendingRedirect(false);
          setAuthError(err.message);
          setUser(null);
        });
    }

    return onAuthStateChanged(auth, (u) => {
      if (localStorage.getItem(PENDING_KEY) === 'true') return;

      if (u && !isAllowed(u)) {
        // Signed in with a non-approved account — reject and sign back out.
        setAuthError(NOT_ALLOWED_MESSAGE);
        setUser(null);
        localStorage.removeItem(PENDING_KEY);
        signOut(auth);
        return;
      }

      setUser(u);
    });
  }, []);

  // A full-page sign-in: for browsers that can't open a pop-up.
  async function signInByRedirect() {
    try {
      localStorage.setItem(PENDING_KEY, 'true');
      setPendingRedirect(true);
      await signInWithRedirect(auth, new GoogleAuthProvider());
    } catch (err) {
      localStorage.removeItem(PENDING_KEY);
      setPendingRedirect(false);
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed');
    }
  }

  async function signIn() {
    setAuthError(null);
    // Some browsers can't open windows at all (an app's built-in browser, some
    // home-screen apps): go straight to the full-page sign-in there.
    if (typeof window.open !== 'function') {
      await signInByRedirect();
      return;
    }
    try {
      // A pop-up keeps the page as it is; it works in desktop browsers and Safari.
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (err) {
      const code = (err as { code?: string }).code;
      // Closing the pop-up isn't an error.
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
      // A refused sign-in is final; anything else means the pop-up couldn't do
      // its job (blocked, unsupported, or no window), so try the full page.
      if (code === 'auth/user-disabled' || code === 'auth/unauthorized-domain') {
        setAuthError(err instanceof Error ? err.message : 'Sign-in failed');
        return;
      }
      await signInByRedirect();
    }
  }

  async function signOutUser() {
    localStorage.removeItem(PENDING_KEY);
    await signOut(auth);
  }

  return { user, signIn, signOut: signOutUser, authError, pendingRedirect };
}
