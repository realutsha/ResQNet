import { describe, it, expect } from "vitest";
import { validateEmulatorConnection } from "../src/shared/api/firebase";

describe("Firebase Project-ID and Emulator Safety Guards", () => {
  it("rejects non-demo project IDs in development mode with emulators enabled", () => {
    const result = validateEmulatorConnection({
      isDev: true,
      isProd: false,
      useEmulators: true,
      projectId: "resqnet-live-production",
      alreadyConnected: false,
    });

    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("Safety Block: Refusing to connect emulators");
    expect(result.reason).toContain("does not start with 'demo-'");
  });

  it("accepts valid demo-* project IDs in development mode with emulators enabled", () => {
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

  it("strictly blocks emulator connection in production builds regardless of project ID", () => {
    const result = validateEmulatorConnection({
      isDev: false,
      isProd: true,
      useEmulators: true,
      projectId: "demo-resqnet",
      alreadyConnected: false,
    });

    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("Safety Block: Emulator connection is strictly disabled in production builds.");
  });

  it("blocks emulator connection when VITE_USE_FIREBASE_EMULATORS is false", () => {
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

  it("blocks redundant emulator reconnection if already connected", () => {
    const result = validateEmulatorConnection({
      isDev: true,
      isProd: false,
      useEmulators: true,
      projectId: "demo-resqnet",
      alreadyConnected: true,
    });

    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("Emulators are already connected.");
  });
});
