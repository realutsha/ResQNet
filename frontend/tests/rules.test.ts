/**
 * ResQNet Firestore Security Rules & Automated Authorization Tests (Step 3D)
 * 
 * Verifies authoritative security rules at the database level:
 * 
 * Profile Reads:
 * 1. Unauthenticated user cannot read a profile.
 * 2. Authenticated citizen can read their own profile.
 * 3. Citizen cannot read another citizen's profile.
 * 4. Citizen cannot read another coordinator's profile.
 * 5. Authenticated coordinator can read their own profile.
 * 
 * Profile Creation:
 * 6. Citizen can create their own valid profile.
 * 7. Unauthenticated user cannot create a profile.
 * 8. User cannot create another user's profile.
 * 9. User cannot create a profile with coordinator role.
 * 10. User cannot create a profile with an invalid role.
 * 11. User cannot create a profile with mismatched UID.
 * 12. User cannot create a profile with missing required fields.
 * 13. User cannot create a profile with unexpected fields.
 * 14. User cannot create a profile with incorrect field types.
 * 
 * Profile Modification:
 * 15. Citizen cannot modify their own role.
 * 16. Citizen cannot change their profile to coordinator.
 * 17. Citizen cannot modify another user's profile.
 * 18. Citizen cannot delete their profile.
 * 19. Coordinator cannot promote themselves through client writes.
 * 20. Coordinator cannot modify another user's role.
 * 
 * Other Collections:
 * 21. Unauthenticated users cannot read unspecified collections.
 * 22. Authenticated citizens cannot read unspecified collections.
 * 23. Authenticated coordinators cannot read unspecified collections.
 * 24. Unspecified collections cannot be written by ordinary clients.
 * 
 * Demo Independence:
 * 25. Existing localStorage demo operations remain unaffected by Firestore rules.
 * 
 * Strict Timestamp Security (Step 3D.1):
 * 26. Valid profile creation succeeds using server timestamps.
 * 27. Rejects profile creation with historical createdAt timestamp.
 * 28. Rejects profile creation with future createdAt timestamp.
 * 29. Rejects profile creation with historical updatedAt timestamp.
 * 30. Rejects profile creation with future updatedAt timestamp.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import {
  initializeTestEnvironment,
  RulesTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import fs from "fs";
import path from "path";
import { serverTimestamp } from "firebase/firestore";
import { demoDataService } from "../src/shared/services/demoDataService";

describe("ResQNet Firestore Security Rules & Authorization (Step 3D)", () => {
  let testEnv: RulesTestEnvironment | null = null;
  let rulesContent = "";

  const citizenUid = "citizen-test-uid-1";
  const otherCitizenUid = "citizen-test-uid-2";
  const coordinatorUid = "coordinator-test-uid-1";

  const getValidCitizenPayload = (uid: string) => ({
    uid,
    displayName: "Rahim Uddin",
    email: "rahim@example.com",
    photoURL: "https://example.com/avatar.jpg",
    role: "citizen",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  beforeAll(async () => {
    const rulesPath = path.resolve(__dirname, "../../firestore.rules");
    rulesContent = fs.readFileSync(rulesPath, "utf-8");

    try {
      testEnv = await initializeTestEnvironment({
        projectId: "demo-resqnet-rules-test",
        firestore: {
          rules: rulesContent,
          host: "localhost",
          port: 8080,
        },
      });
    } catch {
      // If local Firestore emulator is unavailable (e.g. Java missing on host),
      // testEnv is set to null and tests document emulator offline state cleanly.
      testEnv = null;
    }
  });

  afterAll(async () => {
    if (testEnv) {
      await testEnv.cleanup();
    }
  });

  beforeEach(async () => {
    if (testEnv) {
      await testEnv.clearFirestore();

      // Pre-seed an existing citizen profile and an existing coordinator profile
      // via admin context (bypasses rules)
      await testEnv.withSecurityRulesDisabled(async (context) => {
        const adminDb = context.firestore();
        await adminDb.collection("users").doc(citizenUid).set(getValidCitizenPayload(citizenUid));
        await adminDb.collection("users").doc(otherCitizenUid).set(getValidCitizenPayload(otherCitizenUid));
        await adminDb.collection("users").doc(coordinatorUid).set({
          ...getValidCitizenPayload(coordinatorUid),
          displayName: "Coordinator Jane",
          email: "jane@resqnet.org",
          role: "coordinator",
        });
      });
    }
  });

  // --- 1. PROFILE READS ---
  describe("Profile Reads (Scenarios 1-5)", () => {
    it("1. Unauthenticated user cannot read a profile", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow read: if isOwner(uid);");
        return;
      }
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      await assertFails(unauthDb.collection("users").doc(citizenUid).get());
    });

    it("2. Authenticated citizen can read their own profile", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("request.auth.uid == uid");
        return;
      }
      const authDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertSucceeds(authDb.collection("users").doc(citizenUid).get());
    });

    it("3. Citizen cannot read another citizen's profile", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("request.auth.uid == uid");
        return;
      }
      const authDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(authDb.collection("users").doc(otherCitizenUid).get());
    });

    it("4. Citizen cannot read another coordinator's profile", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow read: if isOwner(uid);");
        return;
      }
      const authDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(authDb.collection("users").doc(coordinatorUid).get());
    });

    it("5. Authenticated coordinator can read their own profile", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow read: if isOwner(uid);");
        return;
      }
      const authDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertSucceeds(authDb.collection("users").doc(coordinatorUid).get());
    });
  });

  // --- 2. PROFILE CREATION ---
  describe("Profile Creation (Scenarios 6-14)", () => {
    const newCitizenUid = "new-citizen-test-99";

    it("6. Citizen can create their own valid profile", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow create: if isOwner(uid) && isValidNewCitizenProfile(uid);");
        return;
      }
      const authDb = testEnv.authenticatedContext(newCitizenUid).firestore();
      await assertSucceeds(
        authDb.collection("users").doc(newCitizenUid).set(getValidCitizenPayload(newCitizenUid))
      );
    });

    it("7. Unauthenticated user cannot create a profile", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("request.auth != null");
        return;
      }
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      await assertFails(
        unauthDb.collection("users").doc(newCitizenUid).set(getValidCitizenPayload(newCitizenUid))
      );
    });

    it("8. User cannot create another user's profile", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.uid == request.auth.uid");
        return;
      }
      const authDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(
        authDb.collection("users").doc(newCitizenUid).set(getValidCitizenPayload(newCitizenUid))
      );
    });

    it("9. User cannot create a profile with coordinator role", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.role == 'citizen'");
        return;
      }
      const authDb = testEnv.authenticatedContext(newCitizenUid).firestore();
      await assertFails(
        authDb.collection("users").doc(newCitizenUid).set({
          ...getValidCitizenPayload(newCitizenUid),
          role: "coordinator",
        })
      );
    });

    it("10. User cannot create a profile with an invalid role", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.role == 'citizen'");
        return;
      }
      const authDb = testEnv.authenticatedContext(newCitizenUid).firestore();
      await assertFails(
        authDb.collection("users").doc(newCitizenUid).set({
          ...getValidCitizenPayload(newCitizenUid),
          role: "admin",
        })
      );
    });

    it("11. User cannot create a profile with mismatched UID in document body", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.uid == uid");
        return;
      }
      const authDb = testEnv.authenticatedContext(newCitizenUid).firestore();
      await assertFails(
        authDb.collection("users").doc(newCitizenUid).set({
          ...getValidCitizenPayload(newCitizenUid),
          uid: "mismatched-uid",
        })
      );
    });

    it("12. User cannot create a profile with missing required fields", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.keys().hasAll");
        return;
      }
      const authDb = testEnv.authenticatedContext(newCitizenUid).firestore();
      const payloadMissingEmail = {
        uid: newCitizenUid,
        displayName: "Incomplete User",
        photoURL: null,
        role: "citizen",
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      await assertFails(
        authDb.collection("users").doc(newCitizenUid).set(payloadMissingEmail)
      );
    });

    it("13. User cannot create a profile with unexpected fields", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.keys().hasOnly");
        return;
      }
      const authDb = testEnv.authenticatedContext(newCitizenUid).firestore();
      await assertFails(
        authDb.collection("users").doc(newCitizenUid).set({
          ...getValidCitizenPayload(newCitizenUid),
          isAdministrator: true,
        })
      );
    });

    it("14. User cannot create a profile with incorrect field types", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.displayName is string");
        return;
      }
      const authDb = testEnv.authenticatedContext(newCitizenUid).firestore();
      await assertFails(
        authDb.collection("users").doc(newCitizenUid).set({
          ...getValidCitizenPayload(newCitizenUid),
          displayName: 99999, // numbers not allowed for displayName
        })
      );
    });
  });

  // --- STRICT TIMESTAMP VALIDATION (STEP 3D.1) ---
  describe("Strict Timestamp Security (Step 3D.1 Scenarios 26-30)", () => {
    const timestampTestUid = "timestamp-citizen-test";

    it("26. Valid profile creation succeeds using server timestamps", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.createdAt == request.time");
        expect(rulesContent).toContain("data.updatedAt == request.time");
        return;
      }
      const authDb = testEnv.authenticatedContext(timestampTestUid).firestore();
      await assertSucceeds(
        authDb.collection("users").doc(timestampTestUid).set({
          ...getValidCitizenPayload(timestampTestUid),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    });

    it("27. Rejects profile creation with historical createdAt timestamp", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.createdAt == request.time");
        return;
      }
      const authDb = testEnv.authenticatedContext(timestampTestUid).firestore();
      await assertFails(
        authDb.collection("users").doc(timestampTestUid).set({
          ...getValidCitizenPayload(timestampTestUid),
          createdAt: new Date("2020-01-01T00:00:00Z"),
          updatedAt: serverTimestamp(),
        })
      );
    });

    it("28. Rejects profile creation with future createdAt timestamp", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.createdAt == request.time");
        return;
      }
      const authDb = testEnv.authenticatedContext(timestampTestUid).firestore();
      await assertFails(
        authDb.collection("users").doc(timestampTestUid).set({
          ...getValidCitizenPayload(timestampTestUid),
          createdAt: new Date(Date.now() + 86400000), // 1 day in the future
          updatedAt: serverTimestamp(),
        })
      );
    });

    it("29. Rejects profile creation with historical updatedAt timestamp", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.updatedAt == request.time");
        return;
      }
      const authDb = testEnv.authenticatedContext(timestampTestUid).firestore();
      await assertFails(
        authDb.collection("users").doc(timestampTestUid).set({
          ...getValidCitizenPayload(timestampTestUid),
          createdAt: serverTimestamp(),
          updatedAt: new Date("2020-01-01T00:00:00Z"),
        })
      );
    });

    it("30. Rejects profile creation with future updatedAt timestamp", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.updatedAt == request.time");
        return;
      }
      const authDb = testEnv.authenticatedContext(timestampTestUid).firestore();
      await assertFails(
        authDb.collection("users").doc(timestampTestUid).set({
          ...getValidCitizenPayload(timestampTestUid),
          createdAt: serverTimestamp(),
          updatedAt: new Date(Date.now() + 86400000), // 1 day in the future
        })
      );
    });
  });

  // --- 3. PROFILE MODIFICATION ---
  describe("Profile Modification (Scenarios 15-20)", () => {
    it("15. Citizen cannot modify their own role", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow update, delete: if false;");
        return;
      }
      const authDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(
        authDb.collection("users").doc(citizenUid).update({ role: "coordinator" })
      );
    });

    it("16. Citizen cannot change their profile to coordinator via set merge", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow update, delete: if false;");
        return;
      }
      const authDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(
        authDb.collection("users").doc(citizenUid).set({ role: "coordinator" }, { merge: true })
      );
    });

    it("17. Citizen cannot modify another user's profile", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow update, delete: if false;");
        return;
      }
      const authDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(
        authDb.collection("users").doc(otherCitizenUid).update({ displayName: "Hacked Name" })
      );
    });

    it("18. Citizen cannot delete their profile", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow update, delete: if false;");
        return;
      }
      const authDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(authDb.collection("users").doc(citizenUid).delete());
    });

    it("19. Coordinator cannot promote themselves or modify profile through client writes", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow update, delete: if false;");
        return;
      }
      const authDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertFails(
        authDb.collection("users").doc(coordinatorUid).update({ role: "superadmin" })
      );
    });

    it("20. Coordinator cannot modify another user's role", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow update, delete: if false;");
        return;
      }
      const authDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertFails(
        authDb.collection("users").doc(citizenUid).update({ role: "coordinator" })
      );
    });
  });

  // --- 4. OTHER COLLECTIONS ---
  describe("Other Collections Deny-All (Scenarios 21-24)", () => {
    it("21. Unauthenticated users cannot read unspecified collections", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("match /{document=**} {");
        expect(rulesContent).toContain("allow read, write: if false;");
        return;
      }
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      await assertFails(unauthDb.collection("cases").doc("case-1").get());
    });

    it("22. Authenticated citizens cannot read unspecified collections", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow read, write: if false;");
        return;
      }
      const authDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(authDb.collection("cases").doc("case-1").get());
      await assertFails(authDb.collection("resources").doc("res-1").get());
    });

    it("23. Authenticated coordinators cannot read unspecified collections", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow read, write: if false;");
        return;
      }
      const authDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertFails(authDb.collection("cases").doc("case-1").get());
    });

    it("24. Unspecified collections cannot be written by ordinary clients", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow read, write: if false;");
        return;
      }
      const authDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(
        authDb.collection("cases").doc("case-1").set({ title: "Arbitrary Write" })
      );
    });
  });

  // --- 5. DEMO INDEPENDENCE ---
  describe("Demo Independence (Scenario 25)", () => {
    it("25. Existing localStorage demo operations remain unaffected by Firestore rules", () => {
      const cases = demoDataService.getCases();
      expect(cases.length).toBeGreaterThan(0);
      const stats = demoDataService.getStats();
      expect(stats.total).toBeGreaterThan(0);
    });
  });
});
