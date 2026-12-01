/**
 * ResQNet Firestore Case Service
 *
 * Manages the `cases` and `public_tracking` collections.
 * Implements atomic batch writes, append-only event logging,
 * unguessable tracking tokens, and enforced status transitions.
 *
 * Invariants (from AGENTS.md):
 * - Never report a submission as successful until Firestore has committed it.
 * - Never auto-reject a case for being unverified or uncertain.
 * - Priority, verification, and status are three independent fields.
 * - Every status change writes an append-only event AND an audit log row.
 * - Overrides, cancellations, reopens require a reason.
 * - Victim PII never appears in public_tracking documents.
 */
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit as firestoreLimit,
  startAfter,
  writeBatch,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  QueryConstraint,
  QuerySnapshot,
  DocumentData,
  Unsubscribe,
  FirestoreError,
} from "firebase/firestore";
import { db } from "../api/firebase";
import {
  CaseStatus,
  PriorityLevel,
  VerificationStatus,
  DisasterCategory,
  PriorityOrigin,
  LocationSource,
  StaffRole,
  CaseLocation,
  PeopleAffected,
  CaseContact,
  FirestoreCase,
  PublicTrackingDoc,
  PublicTimelineEntry,
  PublicCaseDoc,
  StatusHistoryEntry,
  CreateCaseInput,
  CreateCaseInput as CreateCasePayload,
  CaseFilters,
  VALID_STATUS_TRANSITIONS,
} from "../types/case";

// Re-export shared types for callers of caseService
export type {
  CaseStatus,
  PriorityLevel,
  VerificationStatus,
  DisasterCategory,
  PriorityOrigin,
  LocationSource,
  StaffRole,
  CaseLocation,
  PeopleAffected,
  CaseContact,
  FirestoreCase,
  PublicTrackingDoc,
  PublicTimelineEntry,
  PublicCaseDoc,
  StatusHistoryEntry,
  CreateCaseInput,
  CreateCaseInput as CreateCasePayload,
  CaseFilters,
};

export { VALID_STATUS_TRANSITIONS };

/** Default & maximum bounded query sizes to protect Spark free-tier quotas. */
export const DEFAULT_CASE_QUERY_LIMIT = 50;
export const MAX_CASE_QUERY_LIMIT = 200;

function resolveCaseQueryLimit(requested?: number): number {
  if (typeof requested !== "number" || !Number.isFinite(requested)) {
    return DEFAULT_CASE_QUERY_LIMIT;
  }
  return Math.min(Math.max(Math.floor(requested), 1), MAX_CASE_QUERY_LIMIT);
}

function buildCaseQueryConstraints(
  filters?: CaseFilters,
  includeReporterUid = true
): QueryConstraint[] {
  const constraints: QueryConstraint[] = [];

  if (filters?.status) {
    constraints.push(where("status", "==", filters.status));
  }
  if (filters?.priority) {
    constraints.push(where("priority", "==", filters.priority));
  }
  if (filters?.disasterType) {
    constraints.push(where("disasterType", "==", filters.disasterType));
  }
  if (includeReporterUid && filters?.reporterUid) {
    constraints.push(where("reporterUid", "==", filters.reporterUid));
  }

  constraints.push(orderBy("createdAt", "desc"));

  if (filters?.startAfterDoc) {
    constraints.push(startAfter(filters.startAfterDoc));
  }

  constraints.push(firestoreLimit(resolveCaseQueryLimit(filters?.limit)));
  return constraints;
}

/** Statuses that require a reason when transitioning to them. */
const REASON_REQUIRED_TARGETS: Set<CaseStatus> = new Set([
  "REOPENED",
  "CANCELLED",
  "CLOSED",
]);

// ─── Error Mapping ──────────────────────────────────────────────────────────

export interface CaseServiceError {
  code: string;
  message: string;
}

export function mapFirestoreCaseError(error: unknown): CaseServiceError {
  if (typeof error === "object" && error !== null && "code" in error) {
    const err = error as FirestoreError;
    switch (err.code) {
      case "permission-denied":
        return {
          code: "permission-denied",
          message:
            "Access denied. You do not have permission to perform this operation.",
        };
      case "not-found":
        return {
          code: "not-found",
          message: "The requested case was not found.",
        };
      case "unavailable":
        return {
          code: "unavailable",
          message:
            "Firestore is currently unavailable. Please check your connection.",
        };
      case "already-exists":
        return {
          code: "already-exists",
          message: "A case with this submission ID already exists.",
        };
      default:
        return {
          code: err.code,
          message: err.message || "A Firestore error occurred.",
        };
    }
  }

  if (error instanceof Error) {
    return { code: "error", message: error.message };
  }

  return { code: "unknown", message: "An unknown error occurred." };
}

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Characters excluding 0, O, 1, I to avoid ambiguity. */
const UNAMBIGUOUS_CHARS = "2345679ABCDEFGHJKLMNPQRSTUVWXYZ";

/**
 * Generate a reference code like "RQ-7K3M9X".
 * Uses 6 characters from the unambiguous set for ~900M combinations.
 */
function generateReferenceCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += UNAMBIGUOUS_CHARS[bytes[i] % UNAMBIGUOUS_CHARS.length];
  }
  return `RQ-${code}`;
}

/**
 * Generate a cryptographically secure 24-character tracking token.
 * Uses base62 (a-z, A-Z, 0-9) for URL safety.
 */
function generateTrackingToken(): string {
  const BASE62 =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  let token = "";
  for (let i = 0; i < 24; i++) {
    token += BASE62[bytes[i] % BASE62.length];
  }
  return token;
}

/**
 * Generate a UUID v4 for client submission IDs.
 * Falls back to crypto.getRandomValues if crypto.randomUUID unavailable.
 */
function generateClientSubmissionId(): string {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // Manual UUID v4 generation
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 10xx
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// ─── Service ────────────────────────────────────────────────────────────────

interface CreateCaseUser {
  uid: string;
}

interface CreateCaseResult {
  caseData: FirestoreCase;
  trackingToken: string;
  reference: string;
}

export const caseService = {
  /**
   * Creates a new emergency case in Firestore with an atomic batch write.
   * Writes both the case document and the public_tracking companion.
   * Returns the created case with its trackingToken and reference code.
   */
  async createCase(
    payload: CreateCasePayload,
    user?: CreateCaseUser | null
  ): Promise<CreateCaseResult> {
    const reference = generateReferenceCode();
    const trackingToken = generateTrackingToken();
    const clientSubmissionId = generateClientSubmissionId();

    const caseRef = doc(collection(db, "cases"));
    const trackingRef = doc(db, "public_tracking", trackingToken);
    const publicCaseRef = doc(db, "public_cases", caseRef.id);

    const caseData: Omit<FirestoreCase, "id" | "createdAt" | "updatedAt"> & {
      createdAt: ReturnType<typeof serverTimestamp>;
      updatedAt: ReturnType<typeof serverTimestamp>;
      id: string;
    } = {
      id: caseRef.id,
      reference,
      clientSubmissionId,
      trackingToken,
      disasterType: payload.disasterType,
      originalMessage: payload.originalMessage,
      status: "SUBMITTED",
      priority: "UNASSESSED",
      priorityOrigin: "SYSTEM",
      priorityReason: "",
      verification: "UNVERIFIED",
      location: payload.location,
      peopleAffected: payload.peopleAffected,
      helpNeeded: payload.helpNeeded,
      contact: payload.contact,
      reporterUid: user?.uid ?? null,
      isDemo: payload.isDemo ?? false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const trackingData = {
      reference,
      status: "SUBMITTED" as CaseStatus,
      disasterType: payload.disasterType,
      district: payload.location.district,
      submittedAt: serverTimestamp(),
      lastUpdatedAt: serverTimestamp(),
      timeline: [
        {
          status: "SUBMITTED" as CaseStatus,
          timestamp: Timestamp.now(),
        },
      ],
    };

    // Public sanitized case projection for public dashboard & map (Strictly zero PII)
    const publicCaseData = {
      id: caseRef.id,
      reference,
      disasterType: payload.disasterType,
      status: "SUBMITTED" as CaseStatus,
      priority: "UNASSESSED" as PriorityLevel,
      verification: "UNVERIFIED" as VerificationStatus,
      lat: payload.location.lat,
      lng: payload.location.lng,
      district: payload.location.district,
      division: payload.location.division,
      peopleAffectedCount: payload.peopleAffected.total,
      isDemo: payload.isDemo ?? false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    // Also write the initial event in the events subcollection
    const eventRef = doc(collection(db, "cases", caseRef.id, "events"));
    const initialEvent = {
      eventType: "STATUS_CHANGE",
      fromState: "",
      toState: "SUBMITTED",
      actorId: user?.uid ?? "anonymous",
      actorRole: "citizen",
      reason: "Case submitted",
      timestamp: serverTimestamp(),
    };

    try {
      const batch = writeBatch(db);
      batch.set(caseRef, caseData);
      batch.set(trackingRef, trackingData);
      batch.set(publicCaseRef, publicCaseData);
      batch.set(eventRef, initialEvent);
      await batch.commit();
    } catch (error) {
      throw mapFirestoreCaseError(error);
    }

    // Return the data the caller needs. Timestamps are null locally since
    // serverTimestamp() is resolved on the server.
    const result: FirestoreCase = {
      ...caseData,
      createdAt: null,
      updatedAt: null,
    };

    return {
      caseData: result,
      trackingToken,
      reference,
    };
  },

  /**
   * Query cases with optional filters. Returns the QuerySnapshot for
   * callers who need full snapshot access (pagination cursors, metadata).
   */
  async getCases(
    filters?: CaseFilters
  ): Promise<QuerySnapshot<DocumentData>> {
    const constraints = buildCaseQueryConstraints(filters, true);

    try {
      const q = query(collection(db, "cases"), ...constraints);
      return await getDocs(q);
    } catch (error) {
      throw mapFirestoreCaseError(error);
    }
  },

  /**
   * Query sanitized public case projections with bounded limit and optional cursor pagination.
   */
  async getPublicCases(
    filters?: CaseFilters
  ): Promise<QuerySnapshot<DocumentData>> {
    const constraints = buildCaseQueryConstraints(filters, false);

    try {
      const q = query(collection(db, "public_cases"), ...constraints);
      return await getDocs(q);
    } catch (error) {
      throw mapFirestoreCaseError(error);
    }
  },

  /**
   * Get a single case document by its Firestore document ID.
   * Returns null if the document does not exist.
   */
  async getCaseById(caseId: string): Promise<FirestoreCase | null> {
    if (!caseId) {
      throw new Error("Case ID is required.");
    }

    try {
      const caseRef = doc(db, "cases", caseId);
      const snapshot = await getDoc(caseRef);

      if (!snapshot.exists()) {
        return null;
      }

      return { id: snapshot.id, ...snapshot.data() } as FirestoreCase;
    } catch (error) {
      throw mapFirestoreCaseError(error);
    }
  },

  /**
   * Update a case's status with full audit trail.
   * Uses writeBatch to atomically:
   *   1. Update the case document's status and updatedAt
   *   2. Append to cases/{id}/events subcollection
   *   3. Update the public_tracking companion document
   *   4. Write an audit_logs entry
   *
   * Validates:
   *   - Status transition is legal per SPEC.md §6
   *   - Reason is required for reopen/cancel/close
   */
  async updateCaseStatus(
    caseId: string,
    newStatus: CaseStatus,
    actorId: string,
    actorRole: StaffRole,
    reason?: string
  ): Promise<void> {
    if (!caseId || !newStatus || !actorId || !actorRole) {
      throw new Error(
        "caseId, newStatus, actorId, and actorRole are all required."
      );
    }

    // Require reason for specific transitions
    if (REASON_REQUIRED_TARGETS.has(newStatus) && !reason?.trim()) {
      throw new Error(
        `A reason is required when transitioning to ${newStatus}.`
      );
    }

    try {
      // Read current case to validate transition and get tracking token
      const caseRef = doc(db, "cases", caseId);
      const caseSnap = await getDoc(caseRef);

      if (!caseSnap.exists()) {
        throw new Error(`Case ${caseId} not found.`);
      }

      const caseData = caseSnap.data() as FirestoreCase;
      const currentStatus = caseData.status;

      // Validate status transition
      const allowedNextStatuses = VALID_STATUS_TRANSITIONS[currentStatus];
      if (!allowedNextStatuses || !allowedNextStatuses.includes(newStatus)) {
        throw new Error(
          `Invalid status transition: ${currentStatus} → ${newStatus}. ` +
            `Allowed transitions from ${currentStatus}: ${allowedNextStatuses?.join(", ") ?? "none"}.`
        );
      }

      const trackingToken = caseData.trackingToken;
      const batch = writeBatch(db);

      // 1. Update case document
      batch.update(caseRef, {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });

      // 1b. Update sanitized public projection: public_cases/{caseId}
      const publicCaseRef = doc(db, "public_cases", caseId);
      batch.update(publicCaseRef, {
        status: newStatus,
        updatedAt: serverTimestamp(),
      });

      // 2. Append to events subcollection
      const eventRef = doc(collection(db, "cases", caseId, "events"));
      batch.set(eventRef, {
        eventType: "STATUS_CHANGE",
        fromState: currentStatus,
        toState: newStatus,
        actorId,
        actorRole,
        reason: reason ?? "",
        timestamp: serverTimestamp(),
      });

      // 3. Update public_tracking companion
      if (trackingToken) {
        const trackingRef = doc(db, "public_tracking", trackingToken);
        const trackingSnap = await getDoc(trackingRef);
        if (trackingSnap.exists()) {
          const trackingData = trackingSnap.data() as PublicTrackingDoc;
          const updatedTimeline = [
            ...(trackingData.timeline || []),
            {
              status: newStatus,
              timestamp: Timestamp.now(),
            },
          ];
          batch.update(trackingRef, {
            status: newStatus,
            lastUpdatedAt: serverTimestamp(),
            timeline: updatedTimeline,
          });
        } else {
          batch.update(trackingRef, {
            status: newStatus,
            lastUpdatedAt: serverTimestamp(),
          });
        }
      }

      // 4. Write audit_logs entry
      const auditRef = doc(collection(db, "audit_logs"));
      batch.set(auditRef, {
        actorId,
        actorEmail: "",
        action: "STATUS_CHANGE",
        entityType: "cases",
        entityId: caseId,
        before: { status: currentStatus },
        after: { status: newStatus },
        reason: reason ?? "",
        timestamp: serverTimestamp(),
      });

      await batch.commit();
    } catch (error) {
      // Re-throw domain errors (validation) as-is
      if (error instanceof Error && !("code" in error)) {
        throw error;
      }
      throw mapFirestoreCaseError(error);
    }
  },

  /**
   * Update a case's priority with full audit trail.
   * Requires a non-empty reason for human priority overrides.
   */
  async updateCasePriority(
    caseId: string,
    newPriority: PriorityLevel,
    actorId: string,
    actorRole: StaffRole,
    reason: string
  ): Promise<void> {
    if (!caseId || !newPriority || !actorId || !actorRole) {
      throw new Error(
        "caseId, newPriority, actorId, and actorRole are all required."
      );
    }
    if (!reason || !reason.trim()) {
      throw new Error("A reason is required when overriding case priority.");
    }

    try {
      const caseRef = doc(db, "cases", caseId);
      const caseSnap = await getDoc(caseRef);
      if (!caseSnap.exists()) {
        throw new Error(`Case ${caseId} not found.`);
      }

      const caseData = caseSnap.data() as FirestoreCase;
      const currentPriority = caseData.priority;
      const cleanReason = reason.trim();

      const batch = writeBatch(db);

      batch.update(caseRef, {
        priority: newPriority,
        priorityOrigin: "HUMAN" as PriorityOrigin,
        priorityReason: cleanReason,
        updatedAt: serverTimestamp(),
      });

      const publicCaseRef = doc(db, "public_cases", caseId);
      batch.update(publicCaseRef, {
        priority: newPriority,
        updatedAt: serverTimestamp(),
      });

      const eventRef = doc(collection(db, "cases", caseId, "events"));
      batch.set(eventRef, {
        eventType: "PRIORITY_CHANGE",
        fromState: currentPriority,
        toState: newPriority,
        actorId,
        actorRole,
        reason: cleanReason,
        timestamp: serverTimestamp(),
      });

      const auditRef = doc(collection(db, "audit_logs"));
      batch.set(auditRef, {
        actorId,
        actorEmail: "",
        action: "PRIORITY_CHANGE",
        entityType: "cases",
        entityId: caseId,
        before: { priority: currentPriority, priorityOrigin: caseData.priorityOrigin },
        after: { priority: newPriority, priorityOrigin: "HUMAN" },
        reason: cleanReason,
        timestamp: serverTimestamp(),
      });

      await batch.commit();
    } catch (error) {
      if (error instanceof Error && !("code" in error)) {
        throw error;
      }
      throw mapFirestoreCaseError(error);
    }
  },

  /**
   * Update a case's verification status with full audit trail.
   */
  async updateCaseVerification(
    caseId: string,
    newVerification: VerificationStatus,
    actorId: string,
    actorRole: StaffRole,
    reason?: string
  ): Promise<void> {
    if (!caseId || !newVerification || !actorId || !actorRole) {
      throw new Error(
        "caseId, newVerification, actorId, and actorRole are all required."
      );
    }

    try {
      const caseRef = doc(db, "cases", caseId);
      const caseSnap = await getDoc(caseRef);
      if (!caseSnap.exists()) {
        throw new Error(`Case ${caseId} not found.`);
      }

      const caseData = caseSnap.data() as FirestoreCase;
      const currentVerification = caseData.verification;
      const cleanReason = reason?.trim() ?? "";

      const batch = writeBatch(db);

      batch.update(caseRef, {
        verification: newVerification,
        updatedAt: serverTimestamp(),
      });

      const publicCaseRef = doc(db, "public_cases", caseId);
      batch.update(publicCaseRef, {
        verification: newVerification,
        updatedAt: serverTimestamp(),
      });

      const eventRef = doc(collection(db, "cases", caseId, "events"));
      batch.set(eventRef, {
        eventType: "VERIFICATION_CHANGE",
        fromState: currentVerification,
        toState: newVerification,
        actorId,
        actorRole,
        reason: cleanReason,
        timestamp: serverTimestamp(),
      });

      const auditRef = doc(collection(db, "audit_logs"));
      batch.set(auditRef, {
        actorId,
        actorEmail: "",
        action: "VERIFICATION_CHANGE",
        entityType: "cases",
        entityId: caseId,
        before: { verification: currentVerification },
        after: { verification: newVerification },
        reason: cleanReason,
        timestamp: serverTimestamp(),
      });

      await batch.commit();
    } catch (error) {
      if (error instanceof Error && !("code" in error)) {
        throw error;
      }
      throw mapFirestoreCaseError(error);
    }
  },

  /**
   * Read from public_tracking/{trackingToken}.
   * No authentication required — the token itself is the credential.
   * Returns null if the token does not match any tracking document.
   */
  async getPublicTracking(
    trackingToken: string
  ): Promise<PublicTrackingDoc | null> {
    if (!trackingToken) {
      throw new Error("Tracking token is required.");
    }

    try {
      const trackingRef = doc(db, "public_tracking", trackingToken);
      const snapshot = await getDoc(trackingRef);

      if (!snapshot.exists()) {
        return null;
      }

      return snapshot.data() as PublicTrackingDoc;
    } catch (error) {
      throw mapFirestoreCaseError(error);
    }
  },

  /**
   * Subscribe to real-time case updates using a bounded onSnapshot query.
   * Defaults to DEFAULT_CASE_QUERY_LIMIT (50) to protect Spark quotas.
   */
  subscribeToCases(
    callback: (snapshot: QuerySnapshot<DocumentData>) => void,
    filters?: CaseFilters,
    onError?: (error: CaseServiceError) => void
  ): Unsubscribe {
    const constraints = buildCaseQueryConstraints(filters, true);
    const q = query(collection(db, "cases"), ...constraints);

    return onSnapshot(
      q,
      (snapshot) => {
        callback(snapshot);
      },
      (error) => {
        console.error("[caseService] subscribeToCases error:", error);
        if (onError) {
          onError(mapFirestoreCaseError(error));
        }
      }
    );
  },

  /**
   * Subscribe to sanitized public case projections from /public_cases.
   * Bounded to protect Spark quotas and safe for unauthenticated public viewers.
   */
  subscribeToPublicCases(
    callback: (snapshot: QuerySnapshot<DocumentData>) => void,
    filters?: CaseFilters,
    onError?: (error: CaseServiceError) => void
  ): Unsubscribe {
    const constraints = buildCaseQueryConstraints(filters, false);
    const q = query(collection(db, "public_cases"), ...constraints);

    return onSnapshot(
      q,
      (snapshot) => {
        callback(snapshot);
      },
      (error) => {
        console.error("[caseService] subscribeToPublicCases error:", error);
        if (onError) {
          onError(mapFirestoreCaseError(error));
        }
      }
    );
  },
};
