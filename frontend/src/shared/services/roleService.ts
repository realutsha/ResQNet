/**
 * ResQNet Role Authorization Service (Step 3C)
 * 
 * Centralized, fail-closed role verification logic.
 * 
 * Non-negotiable Invariants:
 * 1. Role is verified ONLY when Firebase Auth identifies current user,
 *    Firestore profile belongs to that UID, and profile contains recognized role.
 * 2. Never infer a role from email, display name, URL parameters,
 *    localStorage, or client-provided form data.
 * 3. Fails closed (denies coordinator access) when profile is missing,
 *    loading, null, permission-denied, or UID mismatched.
 */
import { UserProfile, UserRole } from "../types/user";

export interface MinimalUserIdentity {
  uid: string;
}

export const roleService = {
  /**
   * Strictly verifies if the user is an authorized Coordinator.
   * Returns true ONLY if all 4 invariants pass:
   * 1. User identity is present and has a valid UID.
   * 2. Profile is present and loaded.
   * 3. Profile UID matches user UID exactly.
   * 4. Profile role is strictly 'coordinator'.
   */
  isCoordinator(user: MinimalUserIdentity | null, profile: UserProfile | null): boolean {
    if (!user || !user.uid || typeof user.uid !== "string") {
      return false;
    }
    if (!profile || !profile.uid || typeof profile.uid !== "string") {
      return false;
    }
    if (user.uid !== profile.uid) {
      return false;
    }
    return profile.role === "coordinator";
  },

  /**
   * Checks if the authenticated user has the 'citizen' role.
   * Returns true ONLY if all 4 invariants pass:
   * 1. User identity is present and has a valid UID.
   * 2. Profile is present and loaded.
   * 3. Profile UID matches user UID exactly.
   * 4. Profile role is strictly 'citizen'.
   */
  isCitizen(user: MinimalUserIdentity | null, profile: UserProfile | null): boolean {
    if (!user || !user.uid || typeof user.uid !== "string") {
      return false;
    }
    if (!profile || !profile.uid || typeof profile.uid !== "string") {
      return false;
    }
    if (user.uid !== profile.uid) {
      return false;
    }
    return profile.role === "citizen";
  },

  /**
   * Returns verified user role or null if unverified / unauthenticated.
   */
  getVerifiedRole(user: MinimalUserIdentity | null, profile: UserProfile | null): UserRole | null {
    if (!user || !user.uid || !profile || !profile.uid) {
      return null;
    }
    if (user.uid !== profile.uid) {
      return null;
    }
    if (profile.role === "coordinator") {
      return "coordinator";
    }
    if (profile.role === "citizen") {
      return "citizen";
    }
    return null;
  },
};

export default roleService;
