import { createContext } from "react";
import { User } from "firebase/auth";
import { UserProfile } from "../types/user";

export interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  profileLoading: boolean;
  isAuthenticated: boolean;
  isCoordinator: boolean;
  isCitizen: boolean;
  error: string | null;
  profileError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  clearError: () => void;
  clearProfileError: () => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);
