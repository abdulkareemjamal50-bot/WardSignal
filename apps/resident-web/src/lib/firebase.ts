import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
} from 'firebase/auth';

// Public Firebase client configuration for Fix9ja (`fix9ja-f451b`).
// All values may be overridden via NEXT_PUBLIC_FIREBASE_* environment variables.
// `appId` is intentionally read from NEXT_PUBLIC_FIREBASE_APP_ID rather than invented.
const firebaseConfig: FirebaseOptions = {
  apiKey:
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
    'AIzaSyDgYKwirkWhZVxdqSPrnYDVz1WLh5s6CEg',
  authDomain:
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ||
    'fix9ja-f451b.firebaseapp.com',
  projectId:
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'fix9ja-f451b',
  storageBucket:
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    'fix9ja-f451b.firebasestorage.app',
  messagingSenderId:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '810544538190',
  ...(process.env.NEXT_PUBLIC_FIREBASE_APP_ID
    ? { appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID }
    : {}),
};

let cachedAuth: Auth | null = null;

export function getFirebaseWebAuth(): Auth | null {
  if (typeof window === 'undefined') return null;
  if (cachedAuth) return cachedAuth;
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  cachedAuth = getAuth(app);
  return cachedAuth;
}

function buildGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.addScope('email');
  provider.addScope('profile');
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

/**
 * Signs in with Google via Firebase Auth on Web and returns the verified
 * Firebase ID token to exchange with Fix9ja Django (`/api/auth/firebase/`).
 * Returns `null` if user cancelled or if a redirect flow was triggered.
 */
export async function signInWithGoogleWeb(): Promise<string | null> {
  const auth = getFirebaseWebAuth();
  if (!auth) {
    throw new Error('Google Sign-In is only available in the browser.');
  }

  const provider = buildGoogleProvider();
  try {
    const result = await signInWithPopup(auth, provider);
    const idToken = await result.user.getIdToken(true);
    if (!idToken) {
      throw new Error('Unable to obtain Firebase ID token from Google Sign-In.');
    }
    return idToken;
  } catch (err: any) {
    const code = err?.code || '';
    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request'
    ) {
      return null;
    }
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, provider);
      return null;
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error(
        `This domain (${window.location.hostname}) is not authorized in Firebase Authentication. Add it under Firebase Console → Authentication → Settings → Authorized domains.`
      );
    }
    throw new Error(err?.message || 'Google Sign-In failed. Please try again.');
  }
}

export async function consumeGoogleRedirectIdToken(): Promise<string | null> {
  const auth = getFirebaseWebAuth();
  if (!auth) return null;
  try {
    const res = await getRedirectResult(auth);
    if (res?.user) {
      return await res.user.getIdToken(true);
    }
  } catch {
    // Ignore when no redirect result is pending
  }
  return null;
}

export async function signOutFirebaseWeb(): Promise<void> {
  try {
    const auth = getFirebaseWebAuth();
    if (auth && auth.currentUser) {
      await signOut(auth);
    }
  } catch {}
}
