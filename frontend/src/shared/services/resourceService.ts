/**
 * ResQNet Firestore Resource Service (Phase 4C)
 *
 * Manages the `resources` collection for relief boats, ambulances,
 * medical equipment, relief supplies, rescue teams, etc.
 *
 * Invariants (from docs/SPEC.md §7 & docs/FIREBASE_SPARK_ARCHITECTURE.md §5.5):
 * - Committed quantity cannot exceed total quantity: 0 <= committed <= total.
 * - New resources start with status = 'RECHECK' until confirmed.
 * - Confirming availability updates lastConfirmedAt and lastConfirmedBy.
 * - Real Firestore operations only; zero hardcoded/mock data.
 */
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit as firestoreLimit,
  startAfter,
  onSnapshot,
  serverTimestamp,
  QueryConstraint,
  QueryDocumentSnapshot,
  DocumentData,
  Unsubscribe,
  FirestoreError,
} from "firebase/firestore";
import { db } from "../api/firebase";
import {
  FirestoreResource,
  CreateResourceInput,
  ResourceFilters,
  ResourceStatus,
} from "../types/resource";

export interface ResourceServiceError {
  code: string;
  message: string;
}

export function mapFirestoreResourceError(error: unknown): ResourceServiceError {
  if (typeof error === "object" && error !== null && "code" in error) {
    const err = error as FirestoreError;
    switch (err.code) {
      case "permission-denied":
        return {
          code: "permission-denied",
          message:
            "Resource access restricted. Only authorized NGO coordinators or resource managers can perform this operation.",
        };
      case "unavailable":
        return {
          code: "unavailable",
          message:
            "Firestore service is currently unavailable. Check your network connection.",
        };
      case "not-found":
        return {
          code: "not-found",
          message: "The requested resource document was not found.",
        };
      default:
        return {
          code: err.code,
          message: err.message || "A Firestore resource error occurred.",
        };
    }
  }

  if (error instanceof Error) {
    return { code: "error", message: error.message };
  }

  return { code: "unknown", message: "An unknown resource error occurred." };
}

export const DEFAULT_RESOURCE_QUERY_LIMIT = 50;
export const MAX_RESOURCE_QUERY_LIMIT = 200;

function resolveResourceQueryLimit(requested?: number): number {
  if (typeof requested !== "number" || !Number.isFinite(requested)) {
    return DEFAULT_RESOURCE_QUERY_LIMIT;
  }
  return Math.min(Math.max(Math.floor(requested), 1), MAX_RESOURCE_QUERY_LIMIT);
}

function buildResourceConstraints(filters?: ResourceFilters): QueryConstraint[] {
  const constraints: QueryConstraint[] = [];

  if (filters?.category) {
    constraints.push(where("category", "==", filters.category));
  }
  if (filters?.status) {
    constraints.push(where("status", "==", filters.status));
  }

  constraints.push(orderBy("createdAt", "desc"));

  if (filters?.startAfterDoc) {
    constraints.push(startAfter(filters.startAfterDoc));
  }

  constraints.push(firestoreLimit(resolveResourceQueryLimit(filters?.limit)));
  return constraints;
}

export interface ResourcePageResult {
  items: FirestoreResource[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export const resourceService = {
  /**
   * Create a new resource in Firestore.
   * New resources initialize with status = 'RECHECK' and quantityCommitted = 0.
   */
  async createResource(
    input: CreateResourceInput,
    actorId = "anonymous"
  ): Promise<FirestoreResource> {
    if (!input.name || input.name.trim() === "") {
      throw new Error("Resource name is required.");
    }
    if (input.quantityTotal < 0) {
      throw new Error("Total quantity must be greater than or equal to 0.");
    }

    try {
      const resourceRef = doc(collection(db, "resources"));
      const newId = resourceRef.id;

      const newResourceData = {
        id: newId,
        name: input.name.trim(),
        category: input.category,
        quantityTotal: input.quantityTotal,
        quantityCommitted: 0,
        unit: input.unit || "units",
        status: "RECHECK" as ResourceStatus,
        location: input.location,
        lastConfirmedAt: serverTimestamp(),
        lastConfirmedBy: actorId,
        responsibleOrgId: input.responsibleOrgId || "general",
        isDemo: Boolean(input.isDemo),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(resourceRef, newResourceData);

      return {
        ...newResourceData,
        lastConfirmedAt: null,
        createdAt: null,
        updatedAt: null,
      };
    } catch (error) {
      if (error instanceof Error && !("code" in error)) {
        throw error;
      }
      throw mapFirestoreResourceError(error);
    }
  },

  /**
   * Retrieve resources with optional filters and bounded limit.
   */
  async getResources(filters?: ResourceFilters): Promise<FirestoreResource[]> {
    const page = await this.getResourcesPage(filters);
    return page.items;
  },

  /**
   * Retrieve a paginated slice of resources with cursor metadata.
   */
  async getResourcesPage(
    filters?: ResourceFilters
  ): Promise<ResourcePageResult> {
    try {
      const pageSize = resolveResourceQueryLimit(filters?.limit);
      const constraints = buildResourceConstraints({ ...filters, limit: pageSize });
      const q = query(collection(db, "resources"), ...constraints);
      const snapshot = await getDocs(q);

      const items: FirestoreResource[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<FirestoreResource, "id">),
      }));

      return {
        items,
        lastDoc: snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : null,
        hasMore: snapshot.docs.length === pageSize,
      };
    } catch (error) {
      throw mapFirestoreResourceError(error);
    }
  },

  /**
   * Retrieve a single resource by document ID.
   */
  async getResourceById(id: string): Promise<FirestoreResource | null> {
    if (!id) {
      throw new Error("Resource ID is required.");
    }

    try {
      const resourceRef = doc(db, "resources", id);
      const snapshot = await getDoc(resourceRef);

      if (!snapshot.exists()) {
        return null;
      }

      return {
        id: snapshot.id,
        ...(snapshot.data() as Omit<FirestoreResource, "id">),
      };
    } catch (error) {
      throw mapFirestoreResourceError(error);
    }
  },

  /**
   * Update resource details.
   * Enforces the invariant: 0 <= quantityCommitted <= quantityTotal.
   */
  async updateResource(
    id: string,
    updates: Partial<Omit<FirestoreResource, "id" | "createdAt">>
  ): Promise<void> {
    if (!id) {
      throw new Error("Resource ID is required.");
    }

    try {
      const resourceRef = doc(db, "resources", id);

      if (
        updates.quantityTotal !== undefined ||
        updates.quantityCommitted !== undefined
      ) {
        const currentSnap = await getDoc(resourceRef);
        if (!currentSnap.exists()) {
          throw new Error("Resource not found.");
        }
        const currentData = currentSnap.data() as FirestoreResource;
        const total =
          updates.quantityTotal !== undefined
            ? updates.quantityTotal
            : currentData.quantityTotal;
        const committed =
          updates.quantityCommitted !== undefined
            ? updates.quantityCommitted
            : currentData.quantityCommitted;

        if (total < 0) {
          throw new Error("Total quantity must be greater than or equal to 0.");
        }
        if (committed < 0 || committed > total) {
          throw new Error(
            `Invalid quantity: committed (${committed}) cannot exceed total (${total}) or be negative.`
          );
        }
      }

      const safeUpdates: Record<string, unknown> = { ...updates };
      delete safeUpdates.id;
      delete safeUpdates.createdAt;

      await updateDoc(resourceRef, {
        ...safeUpdates,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      if (error instanceof Error && !("code" in error)) {
        throw error;
      }
      throw mapFirestoreResourceError(error);
    }
  },

  /**
   * Update the availability status of a resource.
   * If marking as CONFIRMED, updates lastConfirmedAt and lastConfirmedBy.
   */
  async updateAvailability(
    id: string,
    newStatus: ResourceStatus,
    actorId: string
  ): Promise<void> {
    if (!id) {
      throw new Error("Resource ID is required.");
    }

    try {
      const resourceRef = doc(db, "resources", id);

      const updatePayload: Record<string, unknown> = {
        status: newStatus,
        updatedAt: serverTimestamp(),
      };

      if (newStatus === "CONFIRMED") {
        updatePayload.lastConfirmedAt = serverTimestamp();
        updatePayload.lastConfirmedBy = actorId;
      }

      await updateDoc(resourceRef, updatePayload);
    } catch (error) {
      throw mapFirestoreResourceError(error);
    }
  },

  /**
   * Confirm resource availability. Shortcut for updateAvailability with status = 'CONFIRMED'.
   */
  async confirmResourceAvailability(id: string, actorId: string): Promise<void> {
    return this.updateAvailability(id, "CONFIRMED", actorId);
  },

  /**
   * Delete a resource document from Firestore.
   */
  async deleteResource(id: string): Promise<void> {
    if (!id) {
      throw new Error("Resource ID is required.");
    }

    try {
      const resourceRef = doc(db, "resources", id);
      await deleteDoc(resourceRef);
    } catch (error) {
      throw mapFirestoreResourceError(error);
    }
  },

  /**
   * Bounded real-time subscription to resources collection.
   */
  subscribeToResources(
    callback: (
      resources: FirestoreResource[],
      lastDoc?: QueryDocumentSnapshot<DocumentData> | null
    ) => void,
    filters?: ResourceFilters,
    onError?: (error: ResourceServiceError) => void
  ): Unsubscribe {
    const constraints = buildResourceConstraints(filters);
    const q = query(collection(db, "resources"), ...constraints);

    return onSnapshot(
      q,
      (snapshot) => {
        const resources: FirestoreResource[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FirestoreResource, "id">),
        }));
        const lastDoc =
          snapshot.docs.length > 0
            ? snapshot.docs[snapshot.docs.length - 1]
            : null;
        callback(resources, lastDoc);
      },
      (error) => {
        console.error("[resourceService] subscribeToResources error:", error);
        if (onError) {
          onError(mapFirestoreResourceError(error));
        }
      }
    );
  },
};
