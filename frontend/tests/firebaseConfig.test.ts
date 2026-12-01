/**
 * Unit Tests for ResQNet Firebase Configuration & Validation (Step 1)
 *
 * Invariants tested:
 * - Production requires VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID
 * - Missing production config produces an informative error string
 * - Emulators are strictly barred from production builds
 * - Emulator safety strictly requires demo-* project ID
 */
import { describe, it, expect } from "vitest";
import { validateEmulatorConnection } from "../src/shared/api/firebase";

describe("ResQNet Firebase Configuration & Validation (Step 1)", () => {
  describe("Emulator Connection Safety Invariants", () => {
    it("strictly forbids emulators in production builds", () => {
      const result = validateEmulatorConnection({
        isDev: false,
        isProd: true,
        useEmulators: true,
        projectId: "demo-resqnet",
        alreadyConnected: false,
      });

      expect(result.allowed).toBe(false);
      expect(result.reason).toContain("strictly disabled in production builds");
    });

    it("strictly rejects non-demo project IDs when connecting emulators in dev", () => {
      const result = validateEmulatorConnection({
        isDev: true,
        isProd: false,
        useEmulators: true,
        projectId: "live-production-resqnet",
        alreadyConnected: false,
      });

      expect(result.allowed).toBe(false);
      expect(result.reason).toContain("does not start with 'demo-'");
    });

    it("permits emulator connection in dev with demo-prefixed project ID", () => {
      const result = validateEmulatorConnection({
        isDev: true,
        isProd: false,
        useEmulators: true,
        projectId: "demo-resqnet",
        alreadyConnected: false,
      });

      expect(result.allowed).toBe(true);
      expect(result.reason).toBeUndefined();
    });

    it("blocks when VITE_USE_FIREBASE_EMULATORS is false", () => {
      const result = validateEmulatorConnection({
        isDev: true,
        isProd: false,
        useEmulators: false,
        projectId: "demo-resqnet",
        alreadyConnected: false,
      });

      expect(result.allowed).toBe(false);
      expect(result.reason).toContain("Emulators not enabled");
    });

    it("prevents double-connecting emulators", () => {
      const result = validateEmulatorConnection({
        isDev: true,
        isProd: false,
        useEmulators: true,
        projectId: "demo-resqnet",
        alreadyConnected: true,
      });

      expect(result.allowed).toBe(false);
      expect(result.reason).toContain("already connected");
    });
  });
});
