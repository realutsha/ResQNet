/**
 * ResQNet Firestore User Profile Service (Step 3B)
 * 
 * Manages user profile documents at `users/{firebaseAuthUid}`.
 * 
 * Invariants & Security Rules:
 * - Document ID must strictly equal Firebase Auth UID.
 * - New profiles always receive role: 'citizen'.
 * - Existing profiles are NEVER overwritten (preserves coordinator role if already set).
 * - No method is exposed for clients to alter or promote their own role.
 * - Concurrency-safe create-if-missing using Firestore transactions.
 * - Graceful error handling for permission-denied without crashing auth or demo mode.
 */
import { User } from "firebase/auth";
import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  FirestoreError,
} from "firebase/firestore";
import { db } from "../api/firebase";
import { UserProfile, CreateUserProfilePayload } from "../types/user";

export interface ProfileServiceError {
  code: string;
  message: string;
}

/**
 * Maps Firestore errors into clear user-facing messages.
 */
export function mapFirestoreProfileError(error: unknown): ProfileServiceError {
  if (typeof error === "object" && error !== null && "code" in error) {
    const err = error as FirestoreError;
    if (err.code === "permission-denied") {
      return {
        code: "permission-denied",
        message: "Firestore profile access is restricted by security rules. Profile persistence requires Step 3D authorization rules.",
      };
    }
    if (err.code === "unavailable") {
      return {
        code: "unavailable",
        message: "Firestore service is currently unavailable. Check your local emulator or network connection.",
      };
    }
    return {
      code: err.code,
      message: err.message || "A Firestore error occurred while loading user profile.",
    };
  }

  if (error instanceof Error) {
    return {
      code: "error",
      message: error.message,
    };
  }

  return {
    code: "unknown",
    message: "An unknown error occurred while retrieving user profile.",
  };
}

export const userProfileService = {
  /**
   * Retrieve an existing user profile from `users/{uid}`.
   * Returns null if document does not exist.
   */
  async getUserProfile(uid: string): Promise<UserProfile | null> {
    if (!uid || typeof uid !== "string") {
      throw new Error("Invalid UID provided to getUserProfile.");
    }

    try {
      const userDocRef = doc(db, "users", uid);
      const snapshot = await getDoc(userDocRef);

      if (!snapshot.exists()) {
        return null;
      }

      const data = snapshot.data();
      return {
        uid,
        displayName: data.displayName || "User",
        email: data.email || "",
        photoURL: data.photoURL ?? null,
        role: data.role === "coordinator" ? "coordinator" : "citizen",
        createdAt: data.createdAt || null,
        updatedAt: data.updatedAt || null,
      };
    } catch (error) {
      throw mapFirestoreProfileError(error);
    }
  },

  /**
   * Creates a user profile if missing, strictly assigning the 'citizen' role.
   * Concurrency-safe via Firestore transaction.
   * Preserves existing profile data and roles if already present.
   */
  async createUserProfileIfMissing(firebaseUser: User): Promise<UserProfile> {
    if (!firebaseUser || !firebaseUser.uid) {
      throw new Error("A valid authenticated Firebase User must be provided.");
    }

    const uid = firebaseUser.uid;
    const userDocRef = doc(db, "users", uid);

    try {
      return await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(userDocRef);

        if (snapshot.exists()) {
          const data = snapshot.data();
          // Profile already exists: preserve all existing fields and roles!
          return {
            uid,
            displayName: data.displayName || firebaseUser.displayName || "User",
            email: data.email || firebaseUser.email || "",
            photoURL: data.photoURL ?? firebaseUser.photoURL ?? null,
            role: data.role === "coordinator" ? "coordinator" : "citizen",
            createdAt: data.createdAt || null,
            updatedAt: data.updatedAt || null,
          };
        }

        // Profile missing: create new document with default citizen role
        const newPayload: CreateUserProfilePayload = {
          uid,
          displayName: firebaseUser.displayName || "User",
          email: firebaseUser.email || "",
          photoURL: firebaseUser.photoURL || null,
          role: "citizen",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        transaction.set(userDocRef, newPayload);

        return {
          uid,
          displayName: newPayload.displayName,
          email: newPayload.email,
          photoURL: newPayload.photoURL,
          role: "citizen",
          createdAt: null,
          updatedAt: null,
        };
      });
    } catch (error) {
      throw mapFirestoreProfileError(error);
    }
  },

  /**
   * High-level helper: Retrieves profile if existing, or creates with 'citizen' role if missing.
   */
  async getOrCreateUserProfile(firebaseUser: User): Promise<UserProfile> {
    return this.createUserProfileIfMissing(firebaseUser);
  },
};
