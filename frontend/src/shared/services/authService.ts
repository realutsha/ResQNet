/**
 * ResQNet Authentication Service (Step 3A)
 * 
 * Provides Google Authentication foundation using Firebase Authentication SDK:
 * - signInWithGoogle (popup with redirect fallback)
 * - signOutUser
 * - getCurrentUser
 * - subscribeToAuthChanges
 * - handleRedirectResult
 * 
 * Invariants:
 * - Uses singleton `auth` from `firebase.ts`
 * - No manual password, token, or secret storage in localStorage
 * - Clear error mapping for user-friendly error messages
 * - Strictly typed (zero `any`)
 */
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged,
  User,
  AuthError,
  Unsubscribe,
} from "firebase/auth";
import { auth } from "../api/firebase";

export interface AuthErrorDetails {
  code: string;
  message: string;
}

/**
 * Maps Firebase Auth error codes to user-friendly error descriptions.
 */
export function mapAuthError(error: unknown): AuthErrorDetails {
  if (typeof error === "object" && error !== null && "code" in error) {
    const authErr = error as AuthError;
    switch (authErr.code) {
      case "auth/popup-closed-by-user":
        return {
          code: authErr.code,
          message: "Sign-in was cancelled because the popup window was closed.",
        };
      case "auth/popup-blocked":
        return {
          code: authErr.code,
          message: "Sign-in popup was blocked by your browser. Please allow popups for this site.",
        };
      case "auth/cancelled-popup-request":
        return {
          code: authErr.code,
          message: "Another sign-in window was opened. Please complete sign-in in that window.",
        };
      case "auth/network-request-failed":
        return {
          code: authErr.code,
          message: "Network error occurred during authentication. Check your internet connection.",
        };
      case "auth/unauthorized-domain":
        return {
          code: authErr.code,
          message: "This domain is not authorized for Google sign-in in Firebase configuration.",
        };
      case "auth/operation-not-allowed":
        return {
          code: authErr.code,
          message: "Google sign-in is not enabled in Firebase configuration.",
        };
      case "auth/account-exists-with-different-credential":
        return {
          code: authErr.code,
          message: "An account already exists with the same email address using different sign-in credentials.",
        };
      default:
        return {
          code: authErr.code,
          message: authErr.message || "An authentication error occurred. Please try again.",
        };
    }
  }

  if (error instanceof Error) {
    return {
      code: "auth/unknown",
      message: error.message,
    };
  }

  return {
    code: "auth/unknown",
    message: "An unexpected authentication error occurred.",
  };
}

/**
 * Creates and configures a GoogleAuthProvider instance.
 */
function createGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({
    prompt: "select_account",
  });
  return provider;
}

export const authService = {
  /**
   * Sign in with Google using popup as default, falling back to redirect if popup is blocked.
   */
  async signInWithGoogle(): Promise<User> {
    const provider = createGoogleProvider();

    try {
      const result = await signInWithPopup(auth, provider);
      return result.user;
    } catch (error) {
      const mapped = mapAuthError(error);

      // If popup is blocked by browser, attempt redirect fallback
      if (mapped.code === "auth/popup-blocked") {
        console.warn("[ResQNet Auth] Popup was blocked. Attempting redirect fallback...");
        try {
          await signInWithRedirect(auth, provider);
          // Redirect triggers full-page reload; return a pending promise
          return new Promise<User>(() => {});
        } catch (redirectError) {
          throw mapAuthError(redirectError);
        }
      }

      throw mapped;
    }
  },

  /**
   * Handle redirect sign-in result when returning from redirect flow on app startup.
   */
  async handleRedirectResult(): Promise<User | null> {
    try {
      const result = await getRedirectResult(auth);
      return result ? result.user : null;
    } catch (error) {
      console.error("[ResQNet Auth] Redirect sign-in error:", error);
      throw mapAuthError(error);
    }
  },

  /**
   * Sign out the currently authenticated user.
   */
  async signOutUser(): Promise<void> {
    try {
      await signOut(auth);
    } catch (error) {
      throw mapAuthError(error);
    }
  },

  /**
   * Get the currently authenticated user or null.
   */
  getCurrentUser(): User | null {
    return auth.currentUser;
  },

  /**
   * Subscribe to Firebase authentication state changes.
   */
  subscribeToAuthChanges(callback: (user: User | null) => void): Unsubscribe {
    return onAuthStateChanged(auth, callback);
  },
};
