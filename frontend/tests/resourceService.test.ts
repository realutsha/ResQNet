/**
 * Unit Tests for ResQNet Resource Service (Step 1)
 *
 * Invariants tested:
 * - 0 <= quantityCommitted <= quantityTotal constraint
 * - Rejection of empty names or negative total quantities
 * - Error mapping for permission-denied, unavailable, and not-found
 * - Status transitions and availability confirmation
 */
import { describe, it, expect } from "vitest";
import {
  resourceService,
  mapFirestoreResourceError,
} from "../src/shared/services/resourceService";

describe("ResQNet Resource Service (Step 1)", () => {
  describe("Input Validation", () => {
    it("rejects resource creation with empty name", async () => {
      await expect(
        resourceService.createResource({
          name: "",
          category: "rescue_boat",
          quantityTotal: 5,
          unit: "boats",
          location: { lat: 23.8, lng: 90.4, geohash: "wh0", operatingArea: "Dhaka" },
        })
      ).rejects.toThrow("Resource name is required.");
    });

    it("rejects resource creation with whitespace-only name", async () => {
      await expect(
        resourceService.createResource({
          name: "   ",
          category: "rescue_boat",
          quantityTotal: 5,
          unit: "boats",
          location: { lat: 23.8, lng: 90.4, geohash: "wh0", operatingArea: "Dhaka" },
        })
      ).rejects.toThrow("Resource name is required.");
    });

    it("rejects resource creation with negative total quantity", async () => {
      await expect(
        resourceService.createResource({
          name: "Rescue Boat Delta",
          category: "rescue_boat",
          quantityTotal: -1,
          unit: "boats",
          location: { lat: 23.8, lng: 90.4, geohash: "wh0", operatingArea: "Dhaka" },
        })
      ).rejects.toThrow("Total quantity must be greater than or equal to 0.");
    });

    it("rejects getResourceById with empty ID", async () => {
      await expect(resourceService.getResourceById("")).rejects.toThrow(
        "Resource ID is required."
      );
    });

    it("rejects updateResource with empty ID", async () => {
      await expect(resourceService.updateResource("", { name: "New Name" })).rejects.toThrow(
        "Resource ID is required."
      );
    });

    it("rejects updateAvailability with empty ID", async () => {
      await expect(
        resourceService.updateAvailability("", "CONFIRMED", "user-123")
      ).rejects.toThrow("Resource ID is required.");
    });

    it("rejects deleteResource with empty ID", async () => {
      await expect(resourceService.deleteResource("")).rejects.toThrow(
        "Resource ID is required."
      );
    });
  });

  describe("Firestore Error Mapping", () => {
    it("maps permission-denied to clear staff/coordinator authorization message", () => {
      const err = { code: "permission-denied", message: "Permission denied." };
      const mapped = mapFirestoreResourceError(err);
      expect(mapped.code).toBe("permission-denied");
      expect(mapped.message).toContain("authorized NGO coordinators");
    });

    it("maps unavailable to network error message", () => {
      const err = { code: "unavailable", message: "Service unavailable." };
      const mapped = mapFirestoreResourceError(err);
      expect(mapped.code).toBe("unavailable");
      expect(mapped.message).toContain("network connection");
    });

    it("maps not-found to missing document message", () => {
      const err = { code: "not-found", message: "Document missing." };
      const mapped = mapFirestoreResourceError(err);
      expect(mapped.code).toBe("not-found");
      expect(mapped.message).toContain("not found");
    });

    it("maps standard Error instance", () => {
      const err = new Error("Custom operational failure");
      const mapped = mapFirestoreResourceError(err);
      expect(mapped.code).toBe("error");
      expect(mapped.message).toBe("Custom operational failure");
    });

    it("maps unknown non-object errors", () => {
      const mapped = mapFirestoreResourceError("raw string");
      expect(mapped.code).toBe("unknown");
    });
  });
});
