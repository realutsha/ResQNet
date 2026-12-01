/**
 * Unit Tests for ResQNet Dashboard Service (Step 1)
 *
 * Invariants tested:
 * - Empty database strictly returns zero for all metrics (never fabricates demo data)
 * - Accurate aggregation of active, critical, resolved, and unverified cases
 * - Accurate aggregation of available vs recheck resources
 * - Error mapping for permission-denied, unavailable, and unknown errors
 */
import { describe, it, expect } from "vitest";
import {
  calculateDashboardStats,
  mapFirestoreDashboardError,
} from "../src/shared/services/dashboardService";
import { FirestoreCase } from "../src/shared/types/case";
import { FirestoreResource } from "../src/shared/types/resource";

describe("ResQNet Dashboard Service (Step 1)", () => {
  describe("Empty Database Invariant", () => {
    it("strictly returns 0 for all metrics when both cases and resources collections are empty", () => {
      const stats = calculateDashboardStats([], []);

      expect(stats.total).toBe(0);
      expect(stats.active).toBe(0);
      expect(stats.critical).toBe(0);
      expect(stats.resolved).toBe(0);
      expect(stats.pendingVerification).toBe(0);
      expect(stats.inProgress).toBe(0);
      expect(stats.underReview).toBe(0);
      expect(stats.submitted).toBe(0);
      expect(stats.availableResources).toBe(0);
      expect(stats.totalResources).toBe(0);
      expect(stats.recheckResources).toBe(0);
    });
  });

  describe("Metrics Calculation Accuracy", () => {
    const mockCases: FirestoreCase[] = [
      {
        id: "case-1",
        reference: "RQ-7K3M9X",
        clientSubmissionId: "sub-1",
        trackingToken: "tok123456789012345678901",
        disasterType: "flood",
        originalMessage: "Stranded on roof",
        status: "SUBMITTED",
        priority: "CRITICAL",
        priorityOrigin: "HUMAN",
        priorityReason: "",
        verification: "UNVERIFIED",
        location: {
          lat: 23.8,
          lng: 90.4,
          geohash: "wh0",
          source: "GPS",
          accuracy_m: 5,
          division: "Dhaka",
          district: "Dhaka",
          upazila: "Mirpur",
          union: "",
          address_text: "Mirpur 10",
          landmark: "Near stadium",
        },
        peopleAffected: { total: 4, children: 1, elderly: 1, disabled: 0, medical_details: "" },
        helpNeeded: ["rescue"],
        contact: { name: "Rahim", phone: "01711223344", alternate_contact: "" },
        isDemo: false,
        createdAt: null,
        updatedAt: null,
      },
      {
        id: "case-2",
        reference: "RQ-4D8N2Y",
        clientSubmissionId: "sub-2",
        trackingToken: "tok123456789012345678902",
        disasterType: "cyclone",
        originalMessage: "High surge",
        status: "IN_PROGRESS",
        priority: "HIGH",
        priorityOrigin: "HUMAN",
        priorityReason: "",
        verification: "VERIFIED",
        location: {
          lat: 21.4,
          lng: 92.0,
          geohash: "wew",
          source: "MAP_PIN",
          accuracy_m: null,
          division: "Chittagong",
          district: "Cox's Bazar",
          upazila: "Teknaf",
          union: "",
          address_text: "Teknaf beach",
          landmark: "",
        },
        peopleAffected: { total: 10, children: 3, elderly: 2, disabled: 0, medical_details: "" },
        helpNeeded: ["rescue", "shelter"],
        contact: { name: "Karim", phone: "01811223344", alternate_contact: "" },
        isDemo: false,
        createdAt: null,
        updatedAt: null,
      },
      {
        id: "case-3",
        reference: "RQ-9P1W6V",
        clientSubmissionId: "sub-3",
        trackingToken: "tok123456789012345678903",
        disasterType: "fire",
        originalMessage: "Kitchen fire",
        status: "CLOSED",
        priority: "LOW",
        priorityOrigin: "HUMAN",
        priorityReason: "Resolved by local volunteers",
        verification: "VERIFIED",
        location: {
          lat: 24.9,
          lng: 91.8,
          geohash: "wh6",
          source: "ADDRESS_ONLY",
          accuracy_m: null,
          division: "Sylhet",
          district: "Sylhet",
          upazila: "Companyganj",
          union: "",
          address_text: "Bazaar road",
          landmark: "",
        },
        peopleAffected: { total: 2, children: 0, elderly: 0, disabled: 0, medical_details: "" },
        helpNeeded: ["medical"],
        contact: { name: "Fatima", phone: "01911223344", alternate_contact: "" },
        isDemo: false,
        createdAt: null,
        updatedAt: null,
      },
      {
        id: "case-4",
        reference: "RQ-3B5E8K",
        clientSubmissionId: "sub-4",
        trackingToken: "tok123456789012345678904",
        disasterType: "medical",
        originalMessage: "Urgent medicine needed",
        status: "UNDER_REVIEW",
        priority: "CRITICAL",
        priorityOrigin: "HUMAN",
        priorityReason: "",
        verification: "UNVERIFIED",
        location: {
          lat: 25.8,
          lng: 89.6,
          geohash: "wh9",
          source: "GPS",
          accuracy_m: 10,
          division: "Rangpur",
          district: "Kurigram",
          upazila: "Roumari",
          union: "",
          address_text: "Embankment road",
          landmark: "",
        },
        peopleAffected: { total: 1, children: 0, elderly: 1, disabled: 0, medical_details: "Insulin" },
        helpNeeded: ["medicine"],
        contact: { name: "Jamal", phone: "01611223344", alternate_contact: "" },
        isDemo: false,
        createdAt: null,
        updatedAt: null,
      },
    ];

    const mockResources: FirestoreResource[] = [
      {
        id: "res-1",
        name: "Speedboat Bravo-1",
        category: "rescue_boat",
        quantityTotal: 2,
        quantityCommitted: 1,
        unit: "boats",
        status: "CONFIRMED",
        location: { lat: 24.8, lng: 91.8, geohash: "wh6", operatingArea: "Sylhet" },
        lastConfirmedAt: null,
        lastConfirmedBy: "coord-1",
        responsibleOrgId: "org-1",
        isDemo: false,
        createdAt: null,
        updatedAt: null,
      },
      {
        id: "res-2",
        name: "Emergency Ambulance Unit",
        category: "ambulance",
        quantityTotal: 1,
        quantityCommitted: 0,
        unit: "vehicles",
        status: "RECHECK",
        location: { lat: 23.8, lng: 90.4, geohash: "wh0", operatingArea: "Dhaka" },
        lastConfirmedAt: null,
        lastConfirmedBy: "coord-1",
        responsibleOrgId: "org-1",
        isDemo: false,
        createdAt: null,
        updatedAt: null,
      },
    ];

    it("correctly computes totals and status breakdowns", () => {
      const stats = calculateDashboardStats(mockCases, mockResources);

      expect(stats.total).toBe(4);
      expect(stats.critical).toBe(2); // case-1 and case-4
      expect(stats.active).toBe(3); // case-1 (SUBMITTED), case-2 (IN_PROGRESS), case-4 (UNDER_REVIEW). case-3 is CLOSED.
      expect(stats.resolved).toBe(1); // case-3 is CLOSED
      expect(stats.pendingVerification).toBe(2); // case-1 and case-4
      expect(stats.inProgress).toBe(1); // case-2
      expect(stats.underReview).toBe(1); // case-4
      expect(stats.submitted).toBe(1); // case-1
      expect(stats.totalResources).toBe(2);
      expect(stats.availableResources).toBe(1); // res-1 is CONFIRMED
      expect(stats.recheckResources).toBe(1); // res-2 is RECHECK
    });
  });

  describe("Error Mapping", () => {
    it("maps permission-denied to staff credentials required message", () => {
      const err = { code: "permission-denied", message: "Missing permissions" };
      const mapped = mapFirestoreDashboardError(err);
      expect(mapped.code).toBe("permission-denied");
      expect(mapped.message).toContain("Staff or coordinator credentials required");
    });

    it("maps unavailable to network error message", () => {
      const err = { code: "unavailable", message: "Service unavailable" };
      const mapped = mapFirestoreDashboardError(err);
      expect(mapped.code).toBe("unavailable");
      expect(mapped.message).toContain("network connection");
    });

    it("maps standard Error instance", () => {
      const err = new Error("Query timeout");
      const mapped = mapFirestoreDashboardError(err);
      expect(mapped.code).toBe("error");
      expect(mapped.message).toBe("Query timeout");
    });
  });
});
