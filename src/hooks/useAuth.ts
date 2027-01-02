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
import { forgetExpenseCopies } from '@/db/expenseSync';
import { t } from '@/i18n/t';

const PENDING_KEY = 'pendingSignIn';

// Any Google account can sign in. What it can see is decided by household
// membership in firestore.rules.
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
          // The sign-in change was heard while the redirect was still pending,
          // and ignored then; it won't come again, so take the user from here.
          const signedIn = result?.user ?? auth.currentUser;
          if (signedIn) {
            setUser(signedIn);
            return;
          }
          // Redirect result lost — typical on iOS Safari
          setAuthError(
            t('Sign-in could not complete after the redirect. Try again, or open this page in Safari or Chrome.'),
          );
          setUser(null);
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
      setAuthError(err instanceof Error ? err.message : t('Sign-in failed'));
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
        setAuthError(err instanceof Error ? err.message : t('Sign-in failed'));
        return;
      }
      await signInByRedirect();
    }
  }

  async function signOutUser() {
    localStorage.removeItem(PENDING_KEY);
    await signOut(auth);
    // The household's entries stay on a device only while someone is signed in.
    await forgetExpenseCopies();
  }

  return { user, signIn, signOut: signOutUser, authError, pendingRedirect };
}
