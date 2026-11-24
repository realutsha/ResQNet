import { describe, it, expect, beforeEach } from "vitest";
import {
  demoDataService,
  SEED_CASES,
  SEED_RESOURCES,
  generateTrackingId,
} from "../src/shared/services/demoDataService";

describe("Demo Data Service & Showcase MVP Invariants", () => {
  beforeEach(() => {
    localStorage.clear();
    demoDataService.resetDemoData();
  });

  it("enforces showcase demo mode indicator", () => {
    expect(demoDataService.isDemoMode()).toBe(true);
  });

  it("seeds realistic Bangladesh emergency cases with valid tracking IDs", () => {
    const cases = demoDataService.getCases();
    expect(cases.length).toBeGreaterThanOrEqual(SEED_CASES.length);
    cases.forEach((c) => {
      expect(c.isDemo).toBe(true);
      expect(c.trackingId).toMatch(/^RQ-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
      expect(c.peopleAffected).toBeGreaterThan(0);
      expect(c.locationName).toBeTruthy();
      expect(c.statusHistory.length).toBeGreaterThanOrEqual(1);
    });
  });

  it("retrieves cases by tracking ID case-insensitively", () => {
    const sample = SEED_CASES[0];
    const foundLower = demoDataService.getCaseByTrackingId(sample.trackingId.toLowerCase());
    const foundUpper = demoDataService.getCaseByTrackingId(sample.trackingId.toUpperCase());
    expect(foundLower?.id).toBe(sample.id);
    expect(foundUpper?.id).toBe(sample.id);
  });

  it("creates a new emergency case with an unguessable tracking ID and initial status history", () => {
    const newCase = demoDataService.createCase({
      reporterName: "Test Volunteer",
      contactNumber: "01700112233",
      category: "flood",
      locationName: "Feni Sadar",
      peopleAffected: 5,
      priority: "CRITICAL",
      description: "Stranded on roof waiting for rescue",
    });

    expect(newCase.trackingId).toMatch(/^RQ-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
    expect(newCase.status).toBe("SUBMITTED");
    expect(newCase.isDemo).toBe(true);
    expect(newCase.statusHistory).toHaveLength(1);
    expect(newCase.statusHistory[0].status).toBe("SUBMITTED");

    // Can be retrieved immediately
    const retrieved = demoDataService.getCaseByTrackingId(newCase.trackingId);
    expect(retrieved?.id).toBe(newCase.id);
  });

  it("updates case status and appends to status history", () => {
    const sample = SEED_CASES[0];
    const initialHistoryLength = sample.statusHistory.length;

    const updated = demoDataService.updateCaseStatus(
      sample.id,
      "RESOLVED",
      undefined,
      "All victims safely relocated"
    );

    expect(updated?.status).toBe("RESOLVED");
    expect(updated?.statusHistory.length).toBe(initialHistoryLength + 1);
    expect(updated?.statusHistory[updated.statusHistory.length - 1].note).toBe(
      "All victims safely relocated"
    );
  });

  it("provides seed resources for showcase preview", () => {
    const resources = demoDataService.getResources();
    expect(resources.length).toBe(SEED_RESOURCES.length);
    resources.forEach((r) => {
      expect(r.isDemo).toBe(true);
      expect(r.name).toBeTruthy();
      expect(["AVAILABLE", "ASSIGNED", "MAINTENANCE"]).toContain(r.status);
    });
  });

  it("generates unguessable tracking IDs using allowed character set", () => {
    for (let i = 0; i < 20; i++) {
      const code = generateTrackingId();
      expect(code).toMatch(/^RQ-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
    }
  });
});
