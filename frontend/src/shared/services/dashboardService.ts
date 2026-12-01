/**
 * ResQNet Firestore Dashboard Service (Phase 4D)
 *
 * Computes live operations statistics directly from Cloud Firestore collections:
 * - `cases` (incident counts, priorities, lifecycle states, verification status)
 * - `resources` (availability counts, rechecks, total inventory)
 *
 * Invariants & Architecture Compliance:
 * 1. Zero hardcoded / fabricated sample numbers.
 * 2. An empty database strictly returns 0 for all metrics.
 * 3. Never silently substitutes localStorage or demoDataService data.
 * 4. Error states surface structured errors for clean UI presentation.
 * 5. Architectural limitation documented: On Firebase Spark free tier (no Cloud Functions),
 *    aggregations are calculated from client-side collection snapshots.
 */
import {
  collection,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  limit as firestoreLimit,
  Unsubscribe,
  FirestoreError,
} from "firebase/firestore";

/** Maximum recent documents watched for real-time Spark-tier dashboard stats. */
export const DEFAULT_DASHBOARD_WINDOW_LIMIT = 200;
import { db } from "../api/firebase";
import { FirestoreCase } from "../types/case";
import { FirestoreResource } from "../types/resource";

export interface DashboardStats {
  total: number;
  active: number;
  critical: number;
  resolved: number;
  pendingVerification: number;
  inProgress: number;
  underReview: number;
  submitted: number;
  availableResources: number;
  totalResources: number;
  recheckResources: number;
}

export interface DashboardServiceError {
  code: string;
  message: string;
}

export function mapFirestoreDashboardError(error: unknown): DashboardServiceError {
  if (typeof error === "object" && error !== null && "code" in error) {
    const err = error as FirestoreError;
    switch (err.code) {
      case "permission-denied":
        return {
          code: "permission-denied",
          message:
            "Dashboard metrics restricted by security rules. Staff or coordinator credentials required.",
        };
      case "unavailable":
        return {
          code: "unavailable",
          message:
            "Firestore service is currently unavailable. Check your network connection.",
        };
      default:
        return {
          code: err.code,
          message: err.message || "A Firestore error occurred while computing metrics.",
        };
    }
  }

  if (error instanceof Error) {
    return { code: "error", message: error.message };
  }

  return { code: "unknown", message: "An unknown dashboard error occurred." };
}

/**
 * Pure calculation function: computes structured stats from raw Firestore case and resource arrays.
 * Returns strictly 0 for all metrics if collections are empty.
 */
export function calculateDashboardStats(
  cases: FirestoreCase[],
  resources: FirestoreResource[]
): DashboardStats {
  if (cases.length === 0 && resources.length === 0) {
    return {
      total: 0,
      active: 0,
      critical: 0,
      resolved: 0,
      pendingVerification: 0,
      inProgress: 0,
      underReview: 0,
      submitted: 0,
      availableResources: 0,
      totalResources: 0,
      recheckResources: 0,
    };
  }

  let criticalCount = 0;
  let activeCount = 0;
  let resolvedCount = 0;
  let pendingVerificationCount = 0;
  let inProgressCount = 0;
  let underReviewCount = 0;
  let submittedCount = 0;

  for (const c of cases) {
    if (c.priority === "CRITICAL") {
      criticalCount++;
    }

    // Active cases: not closed or cancelled
    if (
      c.status !== "CLOSED" &&
      c.status !== "CANCELLED"
    ) {
      activeCount++;
    }

    if (
      c.status === "ASSISTANCE_DELIVERED" ||
      c.status === "CLOSED"
    ) {
      resolvedCount++;
    }

    if (c.verification === "UNVERIFIED") {
      pendingVerificationCount++;
    }

    if (c.status === "IN_PROGRESS") {
      inProgressCount++;
    }

    if (c.status === "UNDER_REVIEW" || c.status === "REVIEW_REQUIRED") {
      underReviewCount++;
    }

    if (c.status === "SUBMITTED") {
      submittedCount++;
    }
  }

  let availableResCount = 0;
  let recheckResCount = 0;

  for (const r of resources) {
    if (r.status === "CONFIRMED") {
      availableResCount++;
    } else if (r.status === "RECHECK") {
      recheckResCount++;
    }
  }

  return {
    total: cases.length,
    active: activeCount,
    critical: criticalCount,
    resolved: resolvedCount,
    pendingVerification: pendingVerificationCount,
    inProgress: inProgressCount,
    underReview: underReviewCount,
    submitted: submittedCount,
    availableResources: availableResCount,
    totalResources: resources.length,
    recheckResources: recheckResCount,
  };
}

export const dashboardService = {
  /**
   * One-time retrieval of dashboard metrics from live Firestore.
   */
  async getDashboardStats(): Promise<DashboardStats> {
    try {
      const casesQuery = query(
        collection(db, "public_cases"),
        orderBy("createdAt", "desc"),
        firestoreLimit(DEFAULT_DASHBOARD_WINDOW_LIMIT)
      );
      const resourcesQuery = query(
        collection(db, "resources"),
        orderBy("createdAt", "desc"),
        firestoreLimit(DEFAULT_DASHBOARD_WINDOW_LIMIT)
      );

      const [casesSnap, resourcesSnap] = await Promise.all([
        getDocs(casesQuery),
        getDocs(resourcesQuery),
      ]);

      const cases: FirestoreCase[] = casesSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FirestoreCase, "id">),
      }));

      const resources: FirestoreResource[] = resourcesSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FirestoreResource, "id">),
      }));

      return calculateDashboardStats(cases, resources);
    } catch (error) {
      throw mapFirestoreDashboardError(error);
    }
  },

  /**
   * Subscribes to real-time changes in both public_cases and resources collections,
   * emitting recalculated DashboardStats whenever either collection updates.
   *
   * Note on Real-Time Aggregation & Privacy:
   * Uses dual snapshot listeners on /public_cases and /resources.
   * Ensures public visitors can view dashboard statistics without requiring
   * read access to private victim reports in /cases.
   */
  subscribeToDashboardStats(
    callback: (stats: DashboardStats) => void,
    onError?: (error: DashboardServiceError) => void
  ): Unsubscribe {
    let latestCases: FirestoreCase[] = [];
    let latestResources: FirestoreResource[] = [];
    let casesLoaded = false;
    let resourcesLoaded = false;

    const emit = () => {
      // Once both collections have loaded at least once, emit calculated stats
      if (casesLoaded && resourcesLoaded) {
        callback(calculateDashboardStats(latestCases, latestResources));
      }
    };

    const casesQuery = query(
      collection(db, "public_cases"),
      orderBy("createdAt", "desc"),
      firestoreLimit(DEFAULT_DASHBOARD_WINDOW_LIMIT)
    );
    const resourcesQuery = query(
      collection(db, "resources"),
      orderBy("createdAt", "desc"),
      firestoreLimit(DEFAULT_DASHBOARD_WINDOW_LIMIT)
    );

    const unsubscribeCases = onSnapshot(
      casesQuery,
      (snapshot) => {
        latestCases = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FirestoreCase, "id">),
        }));
        casesLoaded = true;
        emit();
      },
      (err) => {
        console.error("[dashboardService] public_cases subscription error:", err);
        if (onError) {
          onError(mapFirestoreDashboardError(err));
        }
      }
    );

    const unsubscribeResources = onSnapshot(
      resourcesQuery,
      (snapshot) => {
        latestResources = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FirestoreResource, "id">),
        }));
        resourcesLoaded = true;
        emit();
      },
      (err) => {
        console.error("[dashboardService] resources subscription error:", err);
        if (onError) {
          onError(mapFirestoreDashboardError(err));
        }
      }
    );

    return () => {
      unsubscribeCases();
      unsubscribeResources();
    };
  },
};
