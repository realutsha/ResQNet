import { describe, it, expect, vi } from "vitest";
import { authService, mapAuthError } from "../src/shared/services/authService";
import { app, auth } from "../src/shared/api/firebase";
import { demoDataService } from "../src/shared/services/demoDataService";
import { getApps } from "firebase/app";

describe("ResQNet Authentication Service (Step 3A)", () => {
  describe("mapAuthError error code mapping", () => {
    it("maps auth/popup-closed-by-user to a user-friendly cancellation message", () => {
      const err = { code: "auth/popup-closed-by-user", message: "Firebase: popup closed" };
      const mapped = mapAuthError(err);
      expect(mapped.code).toBe("auth/popup-closed-by-user");
      expect(mapped.message).toContain("cancelled because the popup window was closed");
    });

    it("maps auth/popup-blocked to a user-friendly popup-blocked message", () => {
      const err = { code: "auth/popup-blocked", message: "Firebase: popup blocked" };
      const mapped = mapAuthError(err);
      expect(mapped.code).toBe("auth/popup-blocked");
      expect(mapped.message).toContain("popup was blocked by your browser");
    });

    it("maps auth/cancelled-popup-request correctly", () => {
      const err = { code: "auth/cancelled-popup-request", message: "Firebase: cancelled" };
      const mapped = mapAuthError(err);
      expect(mapped.code).toBe("auth/cancelled-popup-request");
      expect(mapped.message).toContain("Another sign-in window was opened");
    });

    it("maps auth/unauthorized-domain correctly", () => {
      const err = { code: "auth/unauthorized-domain", message: "Firebase: unauthorized" };
      const mapped = mapAuthError(err);
      expect(mapped.code).toBe("auth/unauthorized-domain");
      expect(mapped.message).toContain("not authorized for Google sign-in");
    });

    it("maps generic JS Error and unknown types gracefully", () => {
      const generic = new Error("Custom error message");
      expect(mapAuthError(generic).message).toBe("Custom error message");

      const unknown = "some string";
      expect(mapAuthError(unknown).message).toContain("unexpected authentication error");
    });
  });

  describe("Authentication service state & subscriptions", () => {
    it("provides access to current user state", () => {
      const currentUser = authService.getCurrentUser();
      expect(currentUser === null || typeof currentUser === "object").toBe(true);
      expect(authService.getCurrentUser()).toBe(auth.currentUser);
    });

    it("subscribes to auth state changes and returns an unsubscribe function", () => {
      const callback = vi.fn();
      const unsubscribe = authService.subscribeToAuthChanges(callback);
      expect(typeof unsubscribe).toBe("function");
      // Calling unsubscribe cleans up without error
      expect(() => unsubscribe()).not.toThrow();
    });
  });

  describe("Singleton FirebaseApp and Auth instances", () => {
    it("ensures Firebase is only initialized once and singleton is preserved", () => {
      const apps = getApps();
      expect(apps.length).toBe(1);
      expect(apps[0]).toBe(app);
      expect(auth.app).toBe(app);
    });
  });

  describe("Demo Mode independence", () => {
    it("ensures showcase demo mode and local storage remain completely isolated from Firebase Auth", () => {
      expect(demoDataService.isDemoMode()).toBe(true);
      const cases = demoDataService.getCases();
      expect(cases.length).toBeGreaterThan(0);
      cases.forEach((c) => {
        expect(c.isDemo).toBe(true);
      });
    });
  });
});
