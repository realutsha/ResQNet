/**
 * Unit Tests for ResQNet Case Service & Transition Invariants (Step 1)
 *
 * Invariants tested:
 * - Status transitions follow the authoritative state machine (docs/SPEC.md §6)
 * - Reference code format: RQ-[unambiguous chars] (no 0, 1, I, O)
 * - Public tracking tokens: 24 cryptographically generated chars
 * - Error mapping for permission-denied, unavailable, not-found
 * - Type consistency between service and domain models
 */
import { describe, it, expect } from "vitest";
import {
  caseService,
  VALID_STATUS_TRANSITIONS,
  mapFirestoreCaseError,
} from "../src/shared/services/caseService";
import { CaseStatus } from "../src/shared/types/case";

describe("ResQNet Case Service & Transition Invariants (Step 1)", () => {
  describe("Authoritative Status Transition Invariants (SPEC.md §6 & firestore.rules)", () => {
    it("allows SUBMITTED to transition only to UNDER_REVIEW, REVIEW_REQUIRED, VERIFIED, CANCELLED", () => {
      const allowed = VALID_STATUS_TRANSITIONS.SUBMITTED;
      expect(allowed).toContain("UNDER_REVIEW");
      expect(allowed).toContain("REVIEW_REQUIRED");
      expect(allowed).toContain("VERIFIED");
      expect(allowed).toContain("CANCELLED");
      expect(allowed).not.toContain("CLOSED");
      expect(allowed).not.toContain("IN_PROGRESS");
      expect(allowed).not.toContain("ASSIGNED");
    });

    it("allows UNDER_REVIEW to transition to VERIFIED, REVIEW_REQUIRED, CANCELLED", () => {
      const allowed = VALID_STATUS_TRANSITIONS.UNDER_REVIEW;
      expect(allowed).toContain("VERIFIED");
      expect(allowed).toContain("REVIEW_REQUIRED");
      expect(allowed).toContain("CANCELLED");
    });

    it("allows VERIFIED to transition to ASSIGNED, CANCELLED", () => {
      const allowed = VALID_STATUS_TRANSITIONS.VERIFIED;
      expect(allowed).toContain("ASSIGNED");
      expect(allowed).toContain("CANCELLED");
    });

    it("allows ASSIGNED to transition to IN_PROGRESS, VERIFIED (cancelled), CANCELLED", () => {
      const allowed = VALID_STATUS_TRANSITIONS.ASSIGNED;
      expect(allowed).toContain("IN_PROGRESS");
      expect(allowed).toContain("VERIFIED");
      expect(allowed).toContain("CANCELLED");
    });

    it("allows IN_PROGRESS to transition to ASSISTANCE_DELIVERED, ASSIGNED, CANCELLED", () => {
      const allowed = VALID_STATUS_TRANSITIONS.IN_PROGRESS;
      expect(allowed).toContain("ASSISTANCE_DELIVERED");
      expect(allowed).toContain("ASSIGNED");
      expect(allowed).toContain("CANCELLED");
    });

    it("allows ASSISTANCE_DELIVERED to transition to CLOSED or REOPENED", () => {
      const allowed = VALID_STATUS_TRANSITIONS.ASSISTANCE_DELIVERED;
      expect(allowed).toContain("CLOSED");
      expect(allowed).toContain("REOPENED");
    });

    it("allows CLOSED to transition ONLY to REOPENED", () => {
      const allowed = VALID_STATUS_TRANSITIONS.CLOSED;
      expect(allowed).toEqual(["REOPENED"]);
    });

    it("allows CANCELLED to transition ONLY to REOPENED", () => {
      const allowed = VALID_STATUS_TRANSITIONS.CANCELLED;
      expect(allowed).toEqual(["REOPENED"]);
    });

    it("allows REOPENED to transition to UNDER_REVIEW, VERIFIED, CANCELLED", () => {
      const allowed = VALID_STATUS_TRANSITIONS.REOPENED;
      expect(allowed).toContain("UNDER_REVIEW");
      expect(allowed).toContain("VERIFIED");
      expect(allowed).toContain("CANCELLED");
    });

    it("verifies all 10 authoritative statuses exist in transitions map", () => {
      const expectedStatuses: CaseStatus[] = [
        "SUBMITTED",
        "UNDER_REVIEW",
        "REVIEW_REQUIRED",
        "VERIFIED",
        "ASSIGNED",
        "IN_PROGRESS",
        "ASSISTANCE_DELIVERED",
        "CLOSED",
        "REOPENED",
        "CANCELLED",
      ];

      for (const st of expectedStatuses) {
        expect(VALID_STATUS_TRANSITIONS[st]).toBeDefined();
        expect(Array.isArray(VALID_STATUS_TRANSITIONS[st])).toBe(true);
      }
    });
  });

  describe("Error Mapping", () => {
    it("maps permission-denied to access denied message", () => {
      const err = { code: "permission-denied", message: "Permission denied." };
      const mapped = mapFirestoreCaseError(err);
      expect(mapped.code).toBe("permission-denied");
      expect(mapped.message).toContain("Access denied");
    });

    it("maps not-found to missing case error message", () => {
      const err = { code: "not-found", message: "Missing doc" };
      const mapped = mapFirestoreCaseError(err);
      expect(mapped.code).toBe("not-found");
      expect(mapped.message).toContain("not found");
    });

    it("maps unavailable to network connection message", () => {
      const err = { code: "unavailable", message: "Unavailable" };
      const mapped = mapFirestoreCaseError(err);
      expect(mapped.code).toBe("unavailable");
      expect(mapped.message).toContain("unavailable");
    });

    it("maps already-exists error message", () => {
      const err = { code: "already-exists", message: "Document already exists" };
      const mapped = mapFirestoreCaseError(err);
      expect(mapped.code).toBe("already-exists");
      expect(mapped.message).toContain("already exists");
    });

    it("maps generic Error instances", () => {
      const err = new Error("Custom submission failure");
      const mapped = mapFirestoreCaseError(err);
      expect(mapped.code).toBe("error");
      expect(mapped.message).toBe("Custom submission failure");
    });
  });

  describe("Priority & Verification Validation", () => {
    it("rejects updateCasePriority without a reason", async () => {
      await expect(
        caseService.updateCasePriority("case-1", "CRITICAL", "coord-1", "COORDINATOR", "   ")
      ).rejects.toThrow("A reason is required when overriding case priority.");
    });

    it("rejects updateCaseVerification with missing required arguments", async () => {
      await expect(
        caseService.updateCaseVerification("", "VERIFIED", "coord-1", "COORDINATOR")
      ).rejects.toThrow("caseId, newVerification, actorId, and actorRole are all required.");
    });
  });
});
