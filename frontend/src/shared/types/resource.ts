/**
 * ResQNet — Firestore-backed Resource types
 *
 * Matches the architecture specification in docs/FIREBASE_SPARK_ARCHITECTURE.md §5.5.
 * TypeScript strict, zero `any`.
 */
import { Timestamp, FieldValue, QueryDocumentSnapshot, DocumentData } from "firebase/firestore";

// ---------------------------------------------------------------------------
// Enums / union types
// ---------------------------------------------------------------------------

/**
 * Resource categories matching the architecture spec.
 */
export type ResourceCategory =
  | "rescue_boat"
  | "vehicle"
  | "ambulance"
  | "rescue_team"
  | "volunteer_group"
  | "food"
  | "water"
  | "medicine"
  | "medical_equipment"
  | "rescue_equipment"
  | "shelter"
  | "other";

/**
 * Resource availability statuses.
 */
export type ResourceStatus =
  | "CONFIRMED"
  | "RECHECK"
  | "UNAVAILABLE"
  | "ASSIGNED";

// ---------------------------------------------------------------------------
// Sub-document maps
// ---------------------------------------------------------------------------

export interface ResourceLocation {
  lat: number;
  lng: number;
  geohash: string;
  operatingArea: string;
}

// ---------------------------------------------------------------------------
// Main Firestore document
// ---------------------------------------------------------------------------

/**
 * Full Firestore document for /resources/{resourceId}.
 */
export interface FirestoreResource {
  id: string;
  name: string;
  category: ResourceCategory;
  quantityTotal: number;
  quantityCommitted: number;
  unit: string;
  status: ResourceStatus;
  location: ResourceLocation;
  lastConfirmedAt: Timestamp | null;
  lastConfirmedBy: string;
  responsibleOrgId: string;
  isDemo: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CreateResourceInput {
  name: string;
  category: ResourceCategory;
  quantityTotal: number;
  unit: string;
  location: ResourceLocation;
  responsibleOrgId?: string;
  isDemo?: boolean;
}

export interface ResourceFilters {
  category?: ResourceCategory;
  status?: ResourceStatus;
  limit?: number;
  startAfterDoc?: QueryDocumentSnapshot<DocumentData>;
}

// ---------------------------------------------------------------------------
// Write payloads
// ---------------------------------------------------------------------------

/**
 * Payload for creating a new resource document.
 * Uses FieldValue for server-set timestamps.
 */
export interface CreateResourcePayload {
  name: string;
  category: ResourceCategory;
  quantityTotal: number;
  quantityCommitted: number;
  unit: string;
  status: ResourceStatus;
  location: ResourceLocation;
  lastConfirmedAt: FieldValue;
  lastConfirmedBy: string;
  responsibleOrgId: string;
  isDemo: boolean;
  createdAt: FieldValue;
  updatedAt: FieldValue;
}
