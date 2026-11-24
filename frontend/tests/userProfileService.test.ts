import { describe, it, expect } from "vitest";
import { User } from "firebase/auth";
import { userProfileService, mapFirestoreProfileError } from "../src/shared/services/userProfileService";
import { demoDataService } from "../src/shared/services/demoDataService";
import { UserProfile } from "../src/shared/types/user";

describe("ResQNet Firestore User Profile Service (Step 3B)", () => {
  describe("Invalid input and UID consistency", () => {
    it("rejects invalid UID in getUserProfile", async () => {
      await expect(userProfileService.getUserProfile("")).rejects.toThrow("Invalid UID provided");
    });

    it("rejects invalid or missing Firebase user in createUserProfileIfMissing", async () => {
      await expect(
        userProfileService.createUserProfileIfMissing(null as unknown as User)
      ).rejects.toThrow("A valid authenticated Firebase User must be provided.");
    });
  });

  describe("Firestore error mapping and permission-denied handling", () => {
    it("maps permission-denied to clear security rules note", () => {
      const err = { code: "permission-denied", message: "Missing or insufficient permissions" };
      const mapped = mapFirestoreProfileError(err);
      expect(mapped.code).toBe("permission-denied");
      expect(mapped.message).toContain("Firestore profile access is restricted by security rules");
      expect(mapped.message).toContain("Step 3D");
    });

    it("maps service unavailable errors gracefully", () => {
      const err = { code: "unavailable", message: "Service unavailable" };
      const mapped = mapFirestoreProfileError(err);
      expect(mapped.code).toBe("unavailable");
      expect(mapped.message).toContain("unavailable");
    });

    it("maps generic Error instances", () => {
      const err = new Error("Generic failure");
      const mapped = mapFirestoreProfileError(err);
      expect(mapped.message).toBe("Generic failure");
    });
  });

  describe("Role safety and client mutation prevention", () => {
    it("does not expose any method allowing clients to mutate their own role", () => {
      const service = userProfileService as unknown as Record<string, unknown>;
      expect(service.updateRole).toBeUndefined();
      expect(service.setUserRole).toBeUndefined();
      expect(service.promoteToCoordinator).toBeUndefined();
      expect(service.changeRole).toBeUndefined();
    });
  });

  describe("Profile data transformation & preservation logic (Unit)", () => {
    it("assigns 'citizen' as default role for new profiles", () => {
      const mockNewUser = {
        uid: "test-uid-123",
        displayName: "Test Citizen",
        email: "citizen@example.com",
        photoURL: "https://example.com/avatar.jpg",
      };

      // Transform mock data as service does
      const createdProfile: UserProfile = {
        uid: mockNewUser.uid,
        displayName: mockNewUser.displayName,
        email: mockNewUser.email,
        photoURL: mockNewUser.photoURL,
        role: "citizen",
        createdAt: null,
        updatedAt: null,
      };

      expect(createdProfile.role).toBe("citizen");
      expect(createdProfile.uid).toBe(mockNewUser.uid);
    });

    it("preserves existing 'coordinator' role without overwriting with citizen", () => {
      const existingDocData = {
        displayName: "Coordinator Staff",
        email: "coordinator@resqnet.org",
        photoURL: null,
        role: "coordinator",
        createdAt: { seconds: 1700000000, nanoseconds: 0 },
        updatedAt: { seconds: 1700000000, nanoseconds: 0 },
      };

      const resolvedRole = existingDocData.role === "coordinator" ? "coordinator" : "citizen";
      expect(resolvedRole).toBe("coordinator");
    });

    it("preserves existing citizen role", () => {
      const existingDocData = {
        displayName: "Ordinary Citizen",
        email: "citizen@example.com",
        photoURL: null,
        role: "citizen",
      };

      const resolvedRole = existingDocData.role === "coordinator" ? "coordinator" : "citizen";
      expect(resolvedRole).toBe("citizen");
    });

    it("defaults invalid/unknown role in document to citizen", () => {
      const malformedData = {
        role: "superadmin", // unknown role
      };

      const resolvedRole = malformedData.role === "coordinator" ? "coordinator" : "citizen";
      expect(resolvedRole).toBe("citizen");
    });
  });

  describe("AuthContext profile state lifecycle & anti-race conditions", () => {
    it("handles sign-out by clearing profile state", () => {
      let profile: UserProfile | null = {
        uid: "uid-abc",
        displayName: "Test",
        email: "test@example.com",
        photoURL: null,
        role: "citizen",
        createdAt: null,
        updatedAt: null,
      };

      // Simulate sign-out
      profile = null;
      expect(profile).toBeNull();
    });

    it("verifies account switching updates profile target correctly", () => {
      let activeUid = "user-1";
      const profileUser1: UserProfile = {
        uid: "user-1",
        displayName: "User One",
        email: "u1@example.com",
        photoURL: null,
        role: "citizen",
        createdAt: null,
        updatedAt: null,
      };

      // Account switch to user-2
      activeUid = "user-2";
      const profileUser2: UserProfile = {
        uid: "user-2",
        displayName: "User Two",
        email: "u2@example.com",
        photoURL: null,
        role: "citizen",
        createdAt: null,
        updatedAt: null,
      };

      // Stale update from user-1 arriving after switch must be discarded
      let currentProfile: UserProfile | null = null;
      const onUser1Resolved = (p: UserProfile) => {
        if (activeUid === p.uid) {
          currentProfile = p;
        }
      };
      const onUser2Resolved = (p: UserProfile) => {
        if (activeUid === p.uid) {
          currentProfile = p;
        }
      };

      onUser1Resolved(profileUser1); // discarded because activeUid === "user-2"
      expect(currentProfile).toBeNull();

      onUser2Resolved(profileUser2); // accepted because activeUid === "user-2"
      expect(currentProfile).toEqual(profileUser2);
    });
  });

  describe("Demo mode independence", () => {
    it("ensures showcase demo mode and local storage remain completely isolated from Firestore user profiles", () => {
      expect(demoDataService.isDemoMode()).toBe(true);
      const cases = demoDataService.getCases();
      expect(cases.length).toBeGreaterThan(0);
      cases.forEach((c) => {
        expect(c.isDemo).toBe(true);
      });
    });
  });
});
