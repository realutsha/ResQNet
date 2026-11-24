import React, { useEffect, useState, useMemo } from "react";
import { User } from "firebase/auth";
import { authService, AuthErrorDetails } from "../services/authService";
import { userProfileService, ProfileServiceError } from "../services/userProfileService";
import { roleService } from "../services/roleService";
import { UserProfile } from "../types/user";
import { AuthContext, AuthContextType } from "./authContextDef";

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    let activeUid: string | null = null;

    // 1. Process redirect result if app opened from a redirect flow
    authService
      .handleRedirectResult()
      .then((redirectUser) => {
        if (redirectUser) {
          setUser(redirectUser);
        }
      })
      .catch((err: AuthErrorDetails) => {
        setError(err.message);
      });

    // 2. Subscribe to Firebase auth state changes
    const unsubscribe = authService.subscribeToAuthChanges(async (firebaseUser) => {
      const currentUid = firebaseUser ? firebaseUser.uid : null;
      activeUid = currentUid;

      setUser(firebaseUser);
      setLoading(false);

      if (!firebaseUser) {
        setProfile(null);
        setProfileLoading(false);
        setProfileError(null);
        return;
      }

      // User is authenticated, retrieve or create their profile
      setProfileLoading(true);
      setProfileError(null);

      try {
        const userProfile = await userProfileService.getOrCreateUserProfile(firebaseUser);
        // Prevent stale updates if account switched or signed out during async await
        if (activeUid === currentUid) {
          setProfile(userProfile);
          setProfileError(null);
        }
      } catch (err) {
        if (activeUid === currentUid) {
          const profErr = err as ProfileServiceError;
          setProfile(null);
          setProfileError(profErr.message);
          console.warn("[ResQNet AuthContext] Profile access notice:", profErr.message);
        }
      } finally {
        if (activeUid === currentUid) {
          setProfileLoading(false);
        }
      }
    });

    return () => {
      activeUid = null;
      unsubscribe();
    };
  }, []);

  const signInWithGoogle = async () => {
    setLoading(true);
    setError(null);
    try {
      const signedInUser = await authService.signInWithGoogle();
      setUser(signedInUser);
    } catch (err) {
      const authErr = err as AuthErrorDetails;
      setError(authErr.message || "Failed to sign in with Google.");
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    setLoading(true);
    setError(null);
    setProfile(null);
    setProfileError(null);
    setProfileLoading(false);
    try {
      await authService.signOutUser();
      setUser(null);
    } catch (err) {
      const authErr = err as AuthErrorDetails;
      setError(authErr.message || "Failed to sign out.");
    } finally {
      setLoading(false);
    }
  };

  const clearError = () => {
    setError(null);
  };

  const clearProfileError = () => {
    setProfileError(null);
  };

  const isCoordinator = useMemo(
    () => roleService.isCoordinator(user, profile),
    [user, profile]
  );

  const isCitizen = useMemo(
    () => roleService.isCitizen(user, profile),
    [user, profile]
  );

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      profile,
      loading,
      profileLoading,
      isAuthenticated: Boolean(user),
      isCoordinator,
      isCitizen,
      error,
      profileError,
      signInWithGoogle,
      signOut,
      clearError,
      clearProfileError,
    }),
    [user, profile, loading, profileLoading, isCoordinator, isCitizen, error, profileError]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
