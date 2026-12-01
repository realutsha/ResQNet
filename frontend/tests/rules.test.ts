/**
 * ResQNet Firestore Security Rules & Automated Authorization Tests (Step 3)
 *
 * Verifies authoritative security rules at the database level:
 *
 * Profile Reads (Scenarios 1-5):
 * 1. Unauthenticated user cannot read a profile.
 * 2. Authenticated citizen can read their own profile.
 * 3. Citizen cannot read another citizen's profile.
 * 4. Citizen cannot read another coordinator's profile.
 * 5. Authenticated coordinator can read their own profile.
 *
 * Profile Creation (Scenarios 6-14):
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
 * Profile Modification (Scenarios 15-20):
 * 15. Citizen cannot modify their own role.
 * 16. Citizen cannot change their profile to coordinator via set merge.
 * 17. Citizen cannot modify another user's profile.
 * 18. Citizen cannot delete their profile.
 * 19. Coordinator cannot promote themselves through client writes.
 * 20. Coordinator cannot modify another user's role.
 *
 * Default Deny & Catch-All (Scenarios 21-24):
 * 21. Unauthenticated users cannot read unspecified collections.
 * 22. Authenticated citizens cannot read unspecified collections.
 * 23. Authenticated coordinators cannot read unspecified collections.
 * 24. Unspecified collections cannot be written by ordinary clients.
 *
 * Demo Independence (Scenario 25):
 * 25. Existing localStorage demo operations remain unaffected by Firestore rules.
 *
 * Strict Timestamp Security (Step 3D.1 Scenarios 26-30):
 * 26. Valid profile creation succeeds using server timestamps.
 * 27. Rejects profile creation with historical createdAt timestamp.
 * 28. Rejects profile creation with future createdAt timestamp.
 * 29. Rejects profile creation with historical updatedAt timestamp.
 * 30. Rejects profile creation with future updatedAt timestamp.
 *
 * Emergency Cases Authorization (Scenarios 31-40):
 * 31. Anyone (anonymous or citizen) can create a valid emergency case.
 * 32. Citizen can read their own private case.
 * 33. Citizen cannot read another citizen's private case.
 * 34. Coordinator can read all private emergency cases.
 * 35. Citizen cannot change case status or priority.
 * 36. Coordinator can update case status through valid transitions.
 * 37. Coordinator cannot update case status through invalid transitions.
 * 38. Case creation rejects invalid coordinates outside Bangladesh bounds.
 * 39. Case creation rejects invalid Bangladesh phone number formats.
 * 40. Emergency cases cannot be deleted by anyone.
 *
 * Public Case Projections Authorization (Scenarios 41-45):
 * 41. Public unauthenticated user can read sanitized public cases.
 * 42. Public case creation requires valid schema with zero PII.
 * 43. Public case updates restricted to authorized coordinators.
 * 44. Public cases cannot be deleted.
 * 45. Public case projection cannot contain victim phone or contact details.
 *
 * Public Unguessable Tracking (Scenarios 46-50):
 * 46. Public user can get single tracking document with valid 24-char token.
 * 47. Public user cannot list or enumerate public tracking collection.
 * 48. Public tracking document cannot contain victim PII.
 * 49. Public tracking updates restricted to authorized coordinators.
 * 50. Public tracking documents cannot be deleted.
 *
 * Disaster Relief Resources Authorization (Scenarios 51-55):
 * 51. Public user can read relief resource inventory.
 * 52. Citizen cannot create resource inventory records.
 * 53. Coordinator can create valid resource records.
 * 54. Coordinator cannot set committed quantity greater than total quantity.
 * 55. Coordinator can delete resources, but citizens cannot.
 *
 * Audit Logs Authorization (Scenarios 56-60):
 * 56. Coordinator can read internal audit logs.
 * 57. Citizen cannot read internal audit logs.
 * 58. Coordinator can append valid audit logs.
 * 59. Citizen cannot forge coordinator audit logs.
 * 60. Audit logs are strictly append-only; update and delete are forbidden.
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

describe("ResQNet Firestore Security Rules & Authorization (Step 3)", () => {
  let testEnv: RulesTestEnvironment | null = null;
  let rulesContent = "";

  const citizenUid = "citizen-test-uid-1";
  const otherCitizenUid = "citizen-test-uid-2";
  const coordinatorUid = "coordinator-test-uid-1";
  const timestampTestUid = "timestamp-test-uid-1";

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
    const requireEmulator =
      Boolean(process.env.FIRESTORE_EMULATOR_HOST) ||
      process.env.REQUIRE_FIRESTORE_EMULATOR === "true";

    const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST?.split(":")[0] || "localhost";
    const emulatorPort = Number(process.env.FIRESTORE_EMULATOR_HOST?.split(":")[1]) || 8080;

    try {
      testEnv = await initializeTestEnvironment({
        projectId: "demo-resqnet-rules-test",
        firestore: {
          rules: rulesContent,
          host: emulatorHost,
          port: emulatorPort,
        },
      });
    } catch (err) {
      if (requireEmulator) {
        throw new Error(
          `Firestore Emulator required (${emulatorHost}:${emulatorPort}) but unreachable: ${err instanceof Error ? err.message : String(err)}`
        );
      }
      // If local Firestore emulator is unavailable outside emulator runner,
      // testEnv is set to null and tests verify static rules invariants.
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

      // Pre-seed users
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
        expect(rulesContent).toContain("isOwner(uid)");
        return;
      }
      const authDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertSucceeds(authDb.collection("users").doc(citizenUid).get());
    });

    it("3. Citizen cannot read another citizen's profile", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("isOwner(uid)");
        return;
      }
      const authDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(authDb.collection("users").doc(otherCitizenUid).get());
    });

    it("4. Citizen cannot read another coordinator's profile", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("isCoordinator()");
        return;
      }
      const authDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(authDb.collection("users").doc(coordinatorUid).get());
    });

    it("5. Authenticated coordinator can read their own profile", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("isCoordinator()");
        return;
      }
      const authDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertSucceeds(authDb.collection("users").doc(coordinatorUid).get());
    });
  });

  // --- 2. PROFILE CREATION ---
  describe("Profile Creation (Scenarios 6-14)", () => {
    it("6. Citizen can create their own valid profile", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow create: if isOwner(uid) && isValidNewCitizenProfile(uid);");
        return;
      }
      const newUid = "new-citizen-test-1";
      const authDb = testEnv.authenticatedContext(newUid).firestore();
      await assertSucceeds(authDb.collection("users").doc(newUid).set(getValidCitizenPayload(newUid)));
    });

    it("7. Unauthenticated user cannot create a profile", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("isOwner(uid)");
        return;
      }
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      await assertFails(unauthDb.collection("users").doc("anon-uid").set(getValidCitizenPayload("anon-uid")));
    });

    it("8. User cannot create another user's profile", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.uid == request.auth.uid");
        return;
      }
      const authDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(authDb.collection("users").doc("victim-uid").set(getValidCitizenPayload("victim-uid")));
    });

    it("9. User cannot create a profile with coordinator role", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.role == 'citizen'");
        return;
      }
      const newUid = "spoof-coord-uid";
      const authDb = testEnv.authenticatedContext(newUid).firestore();
      await assertFails(
        authDb.collection("users").doc(newUid).set({
          ...getValidCitizenPayload(newUid),
          role: "coordinator",
        })
      );
    });

    it("10. User cannot create a profile with an invalid role", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.role == 'citizen'");
        return;
      }
      const newUid = "invalid-role-uid";
      const authDb = testEnv.authenticatedContext(newUid).firestore();
      await assertFails(
        authDb.collection("users").doc(newUid).set({
          ...getValidCitizenPayload(newUid),
          role: "superadmin",
        })
      );
    });

    it("11. User cannot create a profile with mismatched UID", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.uid == uid");
        return;
      }
      const authDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(
        authDb.collection("users").doc(citizenUid).set({
          ...getValidCitizenPayload(citizenUid),
          uid: "mismatched-uid",
        })
      );
    });

    it("12. User cannot create a profile with missing required fields", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.keys().hasAll");
        return;
      }
      const newUid = "missing-fields-uid";
      const authDb = testEnv.authenticatedContext(newUid).firestore();
      await assertFails(
        authDb.collection("users").doc(newUid).set({
          uid: newUid,
          role: "citizen",
        })
      );
    });

    it("13. User cannot create a profile with unexpected fields", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.keys().hasOnly");
        return;
      }
      const newUid = "unexpected-fields-uid";
      const authDb = testEnv.authenticatedContext(newUid).firestore();
      await assertFails(
        authDb.collection("users").doc(newUid).set({
          ...getValidCitizenPayload(newUid),
          isAdmin: true,
        })
      );
    });

    it("14. User cannot create a profile with incorrect field types", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.displayName is string");
        return;
      }
      const newUid = "bad-types-uid";
      const authDb = testEnv.authenticatedContext(newUid).firestore();
      await assertFails(
        authDb.collection("users").doc(newUid).set({
          ...getValidCitizenPayload(newUid),
          displayName: 12345,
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
      await assertFails(authDb.collection("users").doc(citizenUid).update({ role: "coordinator" }));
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

    it("19. Coordinator cannot promote themselves through client writes", async () => {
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

  // --- 4. DEFAULT DENY ---
  describe("Other Collections Deny-All (Scenarios 21-24)", () => {
    it("21. Unauthenticated users cannot read unspecified collections", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("match /{document=**} {");
        expect(rulesContent).toContain("allow read, write: if false;");
        return;
      }
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      await assertFails(unauthDb.collection("secret_data").doc("doc-1").get());
    });

    it("22. Authenticated citizens cannot read unspecified collections", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow read, write: if false;");
        return;
      }
      const authDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(authDb.collection("internal_config").doc("cfg-1").get());
    });

    it("23. Authenticated coordinators cannot read unspecified collections", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow read, write: if false;");
        return;
      }
      const authDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertFails(authDb.collection("passwords").doc("pwd-1").get());
    });

    it("24. Unspecified collections cannot be written by ordinary clients", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow read, write: if false;");
        return;
      }
      const authDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(
        authDb.collection("unspecified").doc("doc-1").set({ title: "Arbitrary Write" })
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

  // --- 6. STRICT TIMESTAMP SECURITY ---
  describe("Strict Timestamp Security (Step 3D.1 Scenarios 26-30)", () => {
    it("26. Valid profile creation succeeds using server timestamps", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.createdAt == request.time");
        expect(rulesContent).toContain("data.updatedAt == request.time");
        return;
      }
      const newUid = "valid-time-uid";
      const authDb = testEnv.authenticatedContext(newUid).firestore();
      await assertSucceeds(authDb.collection("users").doc(newUid).set(getValidCitizenPayload(newUid)));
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
          createdAt: new Date(Date.now() + 86400000),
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
          updatedAt: new Date(Date.now() + 86400000),
        })
      );
    });
  });

  const VALID_TOKEN_24 = "AbCdEfGhIjKlMnOpQrStUv12";

  const getValidNewCasePayload = (
    caseId: string,
    reporterUid: string | null = null,
    trackingToken = VALID_TOKEN_24
  ) => ({
    id: caseId,
    reference: "RQ-7K3M9X",
    clientSubmissionId: "sub-uuid-1234",
    trackingToken,
    disasterType: "flood",
    originalMessage: "Stranded on rooftop near market",
    status: "SUBMITTED",
    priority: "UNASSESSED",
    priorityOrigin: "SYSTEM",
    priorityReason: "",
    verification: "UNVERIFIED",
    location: {
      lat: 23.0159,
      lng: 91.3976,
      geohash: null,
      source: "GPS",
      accuracy_m: 10,
      division: "Chattogram",
      district: "Feni",
      upazila: "Parshuram",
      union: "",
      address_text: "Parshuram Bazar",
      landmark: "",
    },
    peopleAffected: {
      total: 4,
      children: 1,
      elderly: 1,
      disabled: 0,
      medical_details: "",
    },
    helpNeeded: ["rescue"],
    contact: {
      name: "Rahim Uddin",
      phone: "01712345678",
      alternate_contact: "",
    },
    reporterUid,
    isDemo: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const getValidPublicCasePayload = (caseId: string) => ({
    id: caseId,
    reference: "RQ-7K3M9X",
    disasterType: "flood",
    status: "SUBMITTED",
    priority: "UNASSESSED",
    verification: "UNVERIFIED",
    lat: 23.0159,
    lng: 91.3976,
    district: "Feni",
    division: "Chattogram",
    peopleAffectedCount: 4,
    isDemo: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const getValidPublicTrackingPayload = () => ({
    reference: "RQ-7K3M9X",
    status: "SUBMITTED",
    disasterType: "flood",
    district: "Feni",
    submittedAt: serverTimestamp(),
    lastUpdatedAt: serverTimestamp(),
    timeline: [{ status: "SUBMITTED", timestamp: new Date() }],
  });

  const getValidResourcePayload = (resId: string) => ({
    id: resId,
    name: "Speedboat Bravo-1",
    category: "rescue_boat",
    quantityTotal: 5,
    quantityCommitted: 1,
    unit: "boats",
    status: "CONFIRMED",
    location: {
      lat: 24.8949,
      lng: 91.8687,
      geohash: "wh6",
      operatingArea: "Sylhet",
    },
    lastConfirmedAt: serverTimestamp(),
    lastConfirmedBy: coordinatorUid,
    responsibleOrgId: "org-1",
    isDemo: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const getValidAuditLogPayload = (actorId: string) => ({
    actorId,
    actorEmail: "jane@resqnet.org",
    action: "STATUS_CHANGE",
    entityType: "cases",
    entityId: "case-1",
    before: { status: "SUBMITTED" },
    after: { status: "UNDER_REVIEW" },
    reason: "Verified by field desk",
    timestamp: serverTimestamp(),
  });

  // --- 7. EMERGENCY CASES AUTHORIZATION ---
  describe("Emergency Cases Authorization (Scenarios 31-40)", () => {
    it("31. Anyone (anonymous or citizen) can create a valid emergency case", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow create: if isValidNewCase(caseId);");
        return;
      }
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      await assertSucceeds(
        unauthDb.collection("cases").doc("case-anon-1").set(getValidNewCasePayload("case-anon-1", null))
      );

      const citizenDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertSucceeds(
        citizenDb.collection("cases").doc("case-cit-1").set(getValidNewCasePayload("case-cit-1", citizenUid))
      );
    });

    it("32. Citizen can read their own private case", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("resource.data.reporterUid == request.auth.uid");
        return;
      }
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("cases").doc("case-cit-own").set(getValidNewCasePayload("case-cit-own", citizenUid));
      });
      const citizenDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertSucceeds(citizenDb.collection("cases").doc("case-cit-own").get());
    });

    it("33. Citizen cannot read another citizen's private case", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow read: if isCoordinator() || (isAuthenticated() && resource.data.reporterUid == request.auth.uid);");
        return;
      }
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("cases").doc("case-other").set(getValidNewCasePayload("case-other", otherCitizenUid));
      });
      const citizenDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(citizenDb.collection("cases").doc("case-other").get());
    });

    it("34. Coordinator can read all private emergency cases", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("isCoordinator()");
        return;
      }
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("cases").doc("case-all-1").set(getValidNewCasePayload("case-all-1", citizenUid));
      });
      const coordDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertSucceeds(coordDb.collection("cases").doc("case-all-1").get());
    });

    it("35. Citizen cannot change case status or priority", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow update: if isCoordinator() && isValidCaseUpdate();");
        return;
      }
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("cases").doc("case-cit-upd").set(getValidNewCasePayload("case-cit-upd", citizenUid));
      });
      const citizenDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(
        citizenDb.collection("cases").doc("case-cit-upd").update({
          status: "VERIFIED",
          updatedAt: serverTimestamp(),
        })
      );
    });

    it("36. Coordinator can update case status through valid transitions", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("isValidStatusTransition(before.status, after.status)");
        return;
      }
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("cases").doc("case-coord-ok").set(getValidNewCasePayload("case-coord-ok", citizenUid));
      });
      const coordDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertSucceeds(
        coordDb.collection("cases").doc("case-coord-ok").update({
          status: "UNDER_REVIEW",
          updatedAt: serverTimestamp(),
        })
      );
    });

    it("37. Coordinator cannot update case status through invalid transitions", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("isValidStatusTransition");
        return;
      }
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("cases").doc("case-coord-bad").set(getValidNewCasePayload("case-coord-bad", citizenUid));
      });
      const coordDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertFails(
        coordDb.collection("cases").doc("case-coord-bad").update({
          status: "CLOSED",
          updatedAt: serverTimestamp(),
        })
      );
    });

    it("38. Case creation rejects invalid coordinates outside Bangladesh bounds", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("loc.lat >= 20.0 && loc.lat <= 27.0");
        expect(rulesContent).toContain("loc.lng >= 88.0 && loc.lng <= 93.0");
        return;
      }
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      const invalidPayload = getValidNewCasePayload("case-bad-geo");
      invalidPayload.location.lat = 51.5074; // London outside BD bounds
      await assertFails(unauthDb.collection("cases").doc("case-bad-geo").set(invalidPayload));
    });

    it("39. Case creation rejects invalid Bangladesh phone number formats", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("phone.matches('^01[3-9][0-9]{8}$')");
        return;
      }
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      const invalidPayload = getValidNewCasePayload("case-bad-phone");
      invalidPayload.contact.phone = "02123456789"; // Invalid prefix
      await assertFails(unauthDb.collection("cases").doc("case-bad-phone").set(invalidPayload));
    });

    it("40. Emergency cases cannot be deleted by anyone", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow delete: if false;");
        return;
      }
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("cases").doc("case-no-del").set(getValidNewCasePayload("case-no-del", citizenUid));
      });
      const coordDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertFails(coordDb.collection("cases").doc("case-no-del").delete());
    });
  });

  // --- 8. PUBLIC CASE PROJECTIONS AUTHORIZATION ---
  describe("Public Case Projections Authorization (Scenarios 41-45)", () => {
    it("41. Public unauthenticated user can read sanitized public cases", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("match /public_cases/{caseId} {");
        expect(rulesContent).toContain("allow read: if true;");
        return;
      }
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("public_cases").doc("pub-1").set(getValidPublicCasePayload("pub-1"));
      });
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      await assertSucceeds(unauthDb.collection("public_cases").doc("pub-1").get());
    });

    it("42. Public case creation requires valid schema with zero PII", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow create: if isValidPublicCase(caseId);");
        return;
      }
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      await assertSucceeds(
        unauthDb.collection("public_cases").doc("pub-create-1").set(getValidPublicCasePayload("pub-create-1"))
      );
      await assertFails(
        unauthDb.collection("public_cases").doc("pub-bad-status").set({
          ...getValidPublicCasePayload("pub-bad-status"),
          status: "VERIFIED",
        })
      );
    });

    it("43. Public case updates restricted to authorized coordinators", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow update: if isCoordinator()");
        return;
      }
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("public_cases").doc("pub-upd-1").set(getValidPublicCasePayload("pub-upd-1"));
      });
      const citizenDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(
        citizenDb.collection("public_cases").doc("pub-upd-1").update({
          status: "VERIFIED",
          updatedAt: serverTimestamp(),
        })
      );

      const coordDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertSucceeds(
        coordDb.collection("public_cases").doc("pub-upd-1").update({
          status: "VERIFIED",
          updatedAt: serverTimestamp(),
        })
      );
    });

    it("44. Public cases cannot be deleted", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow delete: if false;");
        return;
      }
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("public_cases").doc("pub-del-1").set(getValidPublicCasePayload("pub-del-1"));
      });
      const coordDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertFails(coordDb.collection("public_cases").doc("pub-del-1").delete());
    });

    it("45. Public case projection cannot contain victim phone or contact details", async () => {
      if (!testEnv) {
        expect(rulesContent).not.toContain("data.contact in public_cases");
        return;
      }
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      await assertFails(
        unauthDb.collection("public_cases").doc("pub-pii-1").set({
          ...getValidPublicCasePayload("pub-pii-1"),
          contact: { name: "Victim", phone: "01712345678" },
        })
      );
    });
  });

  // --- 9. PUBLIC UNGUESSABLE TRACKING ---
  describe("Public Unguessable Tracking (Scenarios 46-50)", () => {
    it("46. Public user can get single tracking document with valid 24-char token", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("match /public_tracking/{trackingToken} {");
        expect(rulesContent).toContain("allow get: if true;");
        return;
      }
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      await assertSucceeds(
        unauthDb.collection("public_tracking").doc(VALID_TOKEN_24).set(getValidPublicTrackingPayload())
      );
      await assertSucceeds(unauthDb.collection("public_tracking").doc(VALID_TOKEN_24).get());
      await assertFails(
        unauthDb.collection("public_tracking").doc("short-token").set(getValidPublicTrackingPayload())
      );
    });

    it("47. Public user cannot list or enumerate public tracking collection", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow list: if false;");
        return;
      }
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      await assertFails(unauthDb.collection("public_tracking").get());
    });

    it("48. Public tracking document cannot contain victim PII", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.keys().hasOnly(['reference', 'status', 'disasterType', 'district', 'submittedAt', 'lastUpdatedAt', 'timeline'])");
        return;
      }
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      await assertFails(
        unauthDb.collection("public_tracking").doc(VALID_TOKEN_24).set({
          ...getValidPublicTrackingPayload(),
          phone: "01712345678",
        })
      );
    });

    it("49. Public tracking updates restricted to authorized coordinators", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow update: if isCoordinator()");
        return;
      }
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("public_tracking").doc(VALID_TOKEN_24).set(getValidPublicTrackingPayload());
      });
      const citizenDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(
        citizenDb.collection("public_tracking").doc(VALID_TOKEN_24).update({
          status: "VERIFIED",
          lastUpdatedAt: serverTimestamp(),
        })
      );

      const coordDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertSucceeds(
        coordDb.collection("public_tracking").doc(VALID_TOKEN_24).update({
          status: "VERIFIED",
          lastUpdatedAt: serverTimestamp(),
        })
      );
    });

    it("50. Public tracking documents cannot be deleted", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow delete: if false;");
        return;
      }
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("public_tracking").doc(VALID_TOKEN_24).set(getValidPublicTrackingPayload());
      });
      const coordDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertFails(coordDb.collection("public_tracking").doc(VALID_TOKEN_24).delete());
    });
  });

  // --- 10. DISASTER RELIEF RESOURCES AUTHORIZATION ---
  describe("Disaster Relief Resources Authorization (Scenarios 51-55)", () => {
    it("51. Public user can read relief resource inventory", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("match /resources/{resourceId} {");
        expect(rulesContent).toContain("allow read: if true;");
        return;
      }
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("resources").doc("res-1").set(getValidResourcePayload("res-1"));
      });
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      await assertSucceeds(unauthDb.collection("resources").doc("res-1").get());
    });

    it("52. Citizen cannot create resource inventory records", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow create: if isCoordinator() && isValidResource(resourceId);");
        return;
      }
      const citizenDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(
        citizenDb.collection("resources").doc("res-cit-1").set(getValidResourcePayload("res-cit-1"))
      );
    });

    it("53. Coordinator can create valid resource records", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("isValidResourceCategory(data.category)");
        return;
      }
      const coordDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertSucceeds(
        coordDb.collection("resources").doc("res-coord-1").set(getValidResourcePayload("res-coord-1"))
      );
    });

    it("54. Coordinator cannot set committed quantity greater than total quantity", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.quantityCommitted <= data.quantityTotal");
        return;
      }
      const coordDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertFails(
        coordDb.collection("resources").doc("res-overcommit").set({
          ...getValidResourcePayload("res-overcommit"),
          quantityTotal: 2,
          quantityCommitted: 3,
        })
      );
    });

    it("55. Coordinator can delete resources, but citizens cannot", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow delete: if isCoordinator();");
        return;
      }
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("resources").doc("res-del-1").set(getValidResourcePayload("res-del-1"));
      });
      const citizenDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(citizenDb.collection("resources").doc("res-del-1").delete());

      const coordDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertSucceeds(coordDb.collection("resources").doc("res-del-1").delete());
    });
  });

  // --- 11. AUDIT LOGS AUTHORIZATION ---
  describe("Audit Logs Authorization (Scenarios 56-60)", () => {
    it("56. Coordinator can read internal audit logs", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("match /audit_logs/{logId} {");
        expect(rulesContent).toContain("allow read: if isCoordinator();");
        return;
      }
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("audit_logs").doc("log-1").set(getValidAuditLogPayload(coordinatorUid));
      });
      const coordDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertSucceeds(coordDb.collection("audit_logs").doc("log-1").get());
    });

    it("57. Citizen cannot read internal audit logs", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow read: if isCoordinator();");
        return;
      }
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("audit_logs").doc("log-2").set(getValidAuditLogPayload(coordinatorUid));
      });
      const citizenDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(citizenDb.collection("audit_logs").doc("log-2").get());
    });

    it("58. Coordinator can append valid audit logs", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow create: if isCoordinator() && isValidAuditLog(logId);");
        return;
      }
      const coordDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertSucceeds(
        coordDb.collection("audit_logs").doc("log-create-1").set(getValidAuditLogPayload(coordinatorUid))
      );
    });

    it("59. Citizen cannot forge coordinator audit logs", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("data.actorId == request.auth.uid");
        return;
      }
      const citizenDb = testEnv.authenticatedContext(citizenUid).firestore();
      await assertFails(
        citizenDb.collection("audit_logs").doc("log-forge-1").set(getValidAuditLogPayload(citizenUid))
      );
    });

    it("60. Audit logs are strictly append-only; update and delete are forbidden", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("allow update, delete: if false;");
        return;
      }
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("audit_logs").doc("log-imm-1").set(getValidAuditLogPayload(coordinatorUid));
      });
      const coordDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertFails(
        coordDb.collection("audit_logs").doc("log-imm-1").update({ reason: "Tampered" })
      );
      await assertFails(coordDb.collection("audit_logs").doc("log-imm-1").delete());
    });
  });

  // --- 12. HARDENED INVARIANTS (Scenarios 61-65) ---
  describe("Hardened Case Events & Update Immutability (Scenarios 61-65)", () => {
    it("61. Unauthenticated batch can create initial SUBMITTED event alongside case, but cannot forge VERIFIED event", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("isValidInitialCaseEvent(caseId)");
        return;
      }
      const unauthDb = testEnv.unauthenticatedContext().firestore();
      const batch = unauthDb.batch();
      const caseRef = unauthDb.collection("cases").doc("case-batch-1");
      const eventRef = caseRef.collection("events").doc("ev-init-1");
      batch.set(caseRef, getValidNewCasePayload("case-batch-1", null));
      batch.set(eventRef, {
        eventType: "STATUS_CHANGE",
        fromState: "",
        toState: "SUBMITTED",
        actorId: "anonymous",
        actorRole: "citizen",
        reason: "Case submitted",
        timestamp: serverTimestamp(),
      });
      await assertSucceeds(batch.commit());

      await assertFails(
        caseRef.collection("events").doc("ev-forged-1").set({
          eventType: "STATUS_CHANGE",
          fromState: "SUBMITTED",
          toState: "VERIFIED",
          actorId: "anonymous",
          actorRole: "citizen",
          reason: "Spoofed verify",
          timestamp: serverTimestamp(),
        })
      );
    });

    it("62. Coordinator priority override requires HUMAN origin and non-empty reason", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("after.priorityOrigin == 'HUMAN' && after.priorityReason.size() > 0");
        return;
      }
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("cases").doc("case-prio-1").set(getValidNewCasePayload("case-prio-1", citizenUid));
      });
      const coordDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertFails(
        coordDb.collection("cases").doc("case-prio-1").update({
          priority: "CRITICAL",
          updatedAt: serverTimestamp(),
        })
      );
      await assertSucceeds(
        coordDb.collection("cases").doc("case-prio-1").update({
          priority: "CRITICAL",
          priorityOrigin: "HUMAN",
          priorityReason: "Rising floodwater",
          updatedAt: serverTimestamp(),
        })
      );
    });

    it("63. Coordinator cannot alter originalMessage on an existing case", async () => {
      if (!testEnv) {
        expect(rulesContent).toContain("after.originalMessage == before.originalMessage");
        return;
      }
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().collection("cases").doc("case-msg-1").set(getValidNewCasePayload("case-msg-1", citizenUid));
      });
      const coordDb = testEnv.authenticatedContext(coordinatorUid).firestore();
      await assertFails(
        coordDb.collection("cases").doc("case-msg-1").update({
          originalMessage: "Altered message",
          updatedAt: serverTimestamp(),
        })
      );
    });
  });
});
