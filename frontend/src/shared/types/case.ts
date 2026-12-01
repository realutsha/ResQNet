/**
 * ResQNet — Firestore-backed Case types
 *
 * Matches the architecture specification in docs/FIREBASE_SPARK_ARCHITECTURE.md §5.
 * TypeScript strict, zero `any`.
 */
import { Timestamp, FieldValue, QueryDocumentSnapshot, DocumentData } from "firebase/firestore";

// ---------------------------------------------------------------------------
// Enums / union types
// ---------------------------------------------------------------------------

/**
 * All 10 case statuses from the architecture spec.
 */
export type CaseStatus =
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "REVIEW_REQUIRED"
  | "VERIFIED"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "ASSISTANCE_DELIVERED"
  | "CLOSED"
  | "REOPENED"
  | "CANCELLED";

export type PriorityLevel =
  | "UNASSESSED"
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "CRITICAL";

export type VerificationStatus =
  | "UNVERIFIED"
  | "PARTIALLY_VERIFIED"
  | "VERIFIED"
  | "FLAGGED";

export type DisasterCategory =
  | "flood"
  | "cyclone"
  | "storm"
  | "landslide"
  | "fire"
  | "building_collapse"
  | "medical"
  | "other";

export type PriorityOrigin = "HUMAN" | "SYSTEM";

export type LocationSource = "GPS" | "MAP_PIN" | "ADDRESS_ONLY";

export type StaffRole =
  | "VOLUNTEER"
  | "RESCUE_TEAM"
  | "COORDINATOR"
  | "RESOURCE_MANAGER"
  | "ADMIN";

export type HelpNeeded =
  | "rescue"
  | "medical"
  | "food"
  | "water"
  | "shelter"
  | "medicine"
  | "other";

// ---------------------------------------------------------------------------
// Sub-document maps
// ---------------------------------------------------------------------------

export interface CaseLocation {
  lat: number | null;
  lng: number | null;
  geohash: string | null;
  source: LocationSource;
  accuracy_m: number | null;
  division: string;
  district: string;
  upazila: string;
  union: string;
  address_text: string;
  landmark: string;
}

export interface PeopleAffected {
  total: number | "unknown";
  children: number;
  elderly: number;
  disabled: number;
  medical_details: string;
}

export interface CaseContact {
  name: string;
  phone: string;
  alternate_contact: string;
}

// ---------------------------------------------------------------------------
// Status history / event entry
// ---------------------------------------------------------------------------

export interface StatusHistoryEntry {
  eventType?: string;
  fromState?: string;
  toState?: string;
  status: CaseStatus;
  timestamp: Timestamp | null;
  actorId: string;
  actorRole: StaffRole | string;
  reason: string;
}

// ---------------------------------------------------------------------------
// Main Firestore document types
// ---------------------------------------------------------------------------

/**
 * Full Firestore document for /cases/{caseId}.
 */
export interface FirestoreCase {
  id: string;
  reference: string;
  clientSubmissionId: string;
  trackingToken: string;
  disasterType: DisasterCategory;
  originalMessage: string;
  status: CaseStatus;
  priority: PriorityLevel;
  priorityOrigin: PriorityOrigin;
  priorityReason: string;
  verification: VerificationStatus;
  location: CaseLocation;
  peopleAffected: PeopleAffected;
  helpNeeded: string[];
  contact: CaseContact;
  reporterUid?: string | null;
  isDemo: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

/**
 * Public-facing tracking document at /public_tracking/{trackingToken}.
 * Zero PII — never contains name, phone, medical details, or coordinates.
 */
export interface PublicTrackingDoc {
  reference: string;
  status: CaseStatus;
  disasterType: DisasterCategory;
  district: string;
  submittedAt: Timestamp | null;
  lastUpdatedAt: Timestamp | null;
  timeline: PublicTimelineEntry[];
}

export interface PublicTimelineEntry {
  status: CaseStatus;
  timestamp: Timestamp | null;
}

/**
 * Sanitized public case projection at /public_cases/{caseId}.
 * Strictly zero PII — allows unauthenticated public map and dashboard reads.
 */
export interface PublicCaseDoc {
  id: string;
  reference: string;
  disasterType: DisasterCategory;
  status: CaseStatus;
  priority: PriorityLevel;
  verification: VerificationStatus;
  lat: number | null;
  lng: number | null;
  district: string;
  division: string;
  peopleAffectedCount: number | "unknown";
  isDemo: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface CreateCaseInput {
  disasterType: DisasterCategory;
  originalMessage: string;
  location: CaseLocation;
  peopleAffected: PeopleAffected;
  helpNeeded: string[];
  contact: CaseContact;
  isDemo?: boolean;
}

export interface CaseFilters {
  status?: CaseStatus;
  priority?: PriorityLevel;
  disasterType?: DisasterCategory;
  reporterUid?: string;
  limit?: number;
  startAfterDoc?: QueryDocumentSnapshot<DocumentData>;
}

// ---------------------------------------------------------------------------
// Write payloads (using FieldValue for serverTimestamp)
// ---------------------------------------------------------------------------

/**
 * Payload for creating a new case document from the victim submission form.
 * Uses FieldValue for server-set timestamps.
 */
export interface CreateCasePayload {
  reference: string;
  clientSubmissionId: string;
  trackingToken: string;
  disasterType: DisasterCategory;
  originalMessage: string;
  status: "SUBMITTED";
  priority: "UNASSESSED";
  priorityOrigin: PriorityOrigin;
  priorityReason: string;
  verification: "UNVERIFIED";
  location: CaseLocation;
  peopleAffected: PeopleAffected;
  helpNeeded: string[];
  contact: CaseContact;
  reporterUid?: string | null;
  isDemo: boolean;
  createdAt: FieldValue;
  updatedAt: FieldValue;
}

// ---------------------------------------------------------------------------
// Valid status transitions map (SPEC.md §6)
// ---------------------------------------------------------------------------

/**
 * Maps each case status to the set of statuses it may transition to.
 * Enforced in client services and validated by Firestore Security Rules.
 */
export const VALID_STATUS_TRANSITIONS: Record<CaseStatus, CaseStatus[]> = {
  SUBMITTED: ["UNDER_REVIEW", "REVIEW_REQUIRED", "VERIFIED", "CANCELLED"],
  UNDER_REVIEW: ["REVIEW_REQUIRED", "VERIFIED", "CANCELLED"],
  REVIEW_REQUIRED: ["VERIFIED", "CANCELLED"],
  VERIFIED: ["ASSIGNED", "CANCELLED"],
  ASSIGNED: ["IN_PROGRESS", "VERIFIED", "CANCELLED"],
  IN_PROGRESS: ["ASSISTANCE_DELIVERED", "ASSIGNED", "CANCELLED"],
  ASSISTANCE_DELIVERED: ["CLOSED", "REOPENED"],
  CLOSED: ["REOPENED"],
  REOPENED: ["UNDER_REVIEW", "VERIFIED", "CANCELLED"],
  CANCELLED: ["REOPENED"],
};
