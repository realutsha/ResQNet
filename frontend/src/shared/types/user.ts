import { Timestamp, FieldValue } from "firebase/firestore";

export type UserRole = "citizen" | "coordinator";

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
  role: UserRole;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

/**
 * Data payload when creating a new user profile document in Firestore.
 * Role is strictly locked to 'citizen' by type definition.
 */
export interface CreateUserProfilePayload {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
  role: "citizen";
  createdAt: FieldValue;
  updatedAt: FieldValue;
}
