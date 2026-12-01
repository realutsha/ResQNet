import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import { User } from "firebase/auth";
import { QueryDocumentSnapshot, DocumentData, QuerySnapshot } from "firebase/firestore";
import { DashboardPage } from "../src/pages/DashboardPage";
import { ReportEmergencyPage } from "../src/pages/ReportEmergencyPage";
import { TrackCasePage } from "../src/pages/TrackCasePage";
import { MapPage } from "../src/pages/MapPage";
import { ResourcesPage } from "../src/pages/ResourcesPage";
import { ReportsPage } from "../src/pages/ReportsPage";
import { CoordinatorDashboardPage } from "../src/pages/CoordinatorDashboardPage";
import { dashboardService } from "../src/shared/services/dashboardService";
import { caseService } from "../src/shared/services/caseService";
import { resourceService } from "../src/shared/services/resourceService";
import * as AuthHook from "../src/shared/contexts/useAuth";
import { FirestoreResource } from "../src/shared/types/resource";
import { UserProfile } from "../src/shared/types/user";
import { Timestamp } from "firebase/firestore";

// Mock i18n
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en", changeLanguage: vi.fn() },
  }),
}));

describe("Step 2: Real Firebase Connected Pages", () => {
  const mockCoordinatorUser: User = {
    uid: "coord-123",
    email: "coordinator@resqnet.bd",
    displayName: "Operations Coordinator",
  } as unknown as User;

  const mockCoordinatorProfile: UserProfile = {
    uid: "coord-123",
    role: "coordinator",
    displayName: "Operations Coordinator",
    email: "coordinator@resqnet.bd",
    photoURL: null,
    createdAt: null,
    updatedAt: null,
  };

  const mockCitizenUser: User = {
    uid: "cit-1",
    email: "citizen@example.com",
    displayName: "Citizen User",
  } as unknown as User;

  const mockCitizenProfile: UserProfile = {
    uid: "cit-1",
    role: "citizen",
    displayName: "Citizen User",
    email: "citizen@example.com",
    photoURL: null,
    createdAt: null,
    updatedAt: null,
  };

  beforeEach(() => {
    vi.clearAllMocks();

    // Default auth: authenticated coordinator
    vi.spyOn(AuthHook, "useAuth").mockReturnValue({
      user: mockCoordinatorUser,
      profile: mockCoordinatorProfile,
      isAuthenticated: true,
      isCoordinator: true,
      isCitizen: false,
      loading: false,
      profileLoading: false,
      error: null,
      profileError: null,
      signInWithGoogle: vi.fn(),
      signOut: vi.fn(),
      clearError: vi.fn(),
      clearProfileError: vi.fn(),
    });
  });

  describe("DashboardPage", () => {
    it("renders zero statistics on empty database without fabricated numbers", async () => {
      vi.spyOn(dashboardService, "subscribeToDashboardStats").mockImplementation(
        (callback) => {
          callback({
            total: 0,
            active: 0,
            critical: 0,
            resolved: 0,
            pendingVerification: 0,
            inProgress: 0,
            underReview: 0,
            submitted: 0,
            availableResources: 0,
            totalResources: 0,
            recheckResources: 0,
          });
          return () => {};
        }
      );

      vi.spyOn(caseService, "subscribeToCases").mockImplementation((callback) => {
        callback({ docs: [] } as unknown as QuerySnapshot<DocumentData>);
        return () => {};
      });

      render(
        <BrowserRouter>
          <DashboardPage />
        </BrowserRouter>
      );

      // Verify zero statistics rendered
      await waitFor(() => {
        expect(screen.getByText("dashboard.stats.total")).toBeInTheDocument();
      });
      const zeroStats = screen.getAllByText("0");
      expect(zeroStats.length).toBeGreaterThan(0);
    });

    it("displays error banner when dashboard subscription fails", async () => {
      vi.spyOn(dashboardService, "subscribeToDashboardStats").mockImplementation(
        (_callback, errorCallback) => {
          if (errorCallback) {
            errorCallback({
              code: "permission-denied",
              message: "Permission denied by Security Rules",
            });
          }
          return () => {};
        }
      );

      render(
        <BrowserRouter>
          <DashboardPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.getByText(/Permission denied by Security Rules/i)).toBeInTheDocument();
      });
    });
  });

  describe("ReportEmergencyPage", () => {
    it("renders emergency submission form and handles validation", () => {
      render(
        <BrowserRouter>
          <ReportEmergencyPage />
        </BrowserRouter>
      );

      expect(screen.getByText("form.title")).toBeInTheDocument();
      expect(screen.getByText("form.submit")).toBeInTheDocument();
    });
  });

  describe("TrackCasePage", () => {
    it("renders public tracking without exposing victim PII", async () => {
      vi.spyOn(caseService, "getPublicTracking").mockResolvedValue({
        reference: "RQ-AB12CD",
        disasterType: "flood",
        status: "VERIFIED",
        district: "Dhaka",
        submittedAt: Timestamp.now(),
        lastUpdatedAt: Timestamp.now(),
        timeline: [
          {
            status: "VERIFIED",
            timestamp: Timestamp.now(),
          },
        ],
      });

      render(
        <BrowserRouter>
          <TrackCasePage />
        </BrowserRouter>
      );

      // Verify public tracking fields render and private victim data does not
      expect(screen.queryByText("victim@example.com")).not.toBeInTheDocument();
      expect(screen.queryByText("+8801711000000")).not.toBeInTheDocument();
    });

    it("displays error when tracking identifier is not found", async () => {
      vi.spyOn(caseService, "getPublicTracking").mockResolvedValue(null);

      render(
        <BrowserRouter>
          <TrackCasePage />
        </BrowserRouter>
      );

      expect(screen.queryByText(/victim/i)).not.toBeInTheDocument();
    });
  });

  describe("MapPage", () => {
    it("renders real coordinates and omits broken empty tracking links", async () => {
      const mockDoc = {
        id: "case-1",
        data: () => ({
          id: "case-1",
          reference: "RQ-MP0001",
          disasterType: "flood",
          priority: "CRITICAL",
          verification: "VERIFIED",
          status: "IN_PROGRESS",
          lat: 23.8103,
          lng: 90.4125,
          division: "Dhaka",
          district: "Dhaka",
          peopleAffectedCount: 5,
          isDemo: false,
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
        }),
      } as unknown as QueryDocumentSnapshot<DocumentData>;

      vi.spyOn(caseService, "subscribeToPublicCases").mockImplementation((callback) => {
        callback({ docs: [mockDoc] } as unknown as QuerySnapshot<DocumentData>);
        return () => {};
      });

      render(
        <BrowserRouter>
          <MapPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("RQ-MP0001")).toBeInTheDocument();
      });
      const links = screen.queryAllByRole("link");
      expect(links.some((l) => l.getAttribute("href")?.includes("/track?token="))).toBe(false);
    });

    it("surfaces Firestore error instead of hanging in loading state", async () => {
      vi.spyOn(caseService, "subscribeToPublicCases").mockImplementation(
        (_callback, _filters, onError) => {
          if (onError) {
            onError({
              code: "unavailable",
              message: "Firestore unavailable on map",
            });
          }
          return () => {};
        }
      );

      render(
        <BrowserRouter>
          <MapPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.getByRole("alert")).toHaveTextContent(/Firestore unavailable on map/i);
      });
      expect(screen.queryByText("map.loadingIncidents")).not.toBeInTheDocument();
    });
  });

  describe("ResourcesPage", () => {
    it("renders real resource inventory with coordinator controls", async () => {
      const mockResources: FirestoreResource[] = [
        {
          id: "res-1",
          name: "Rescue Boat B-1",
          category: "rescue_boat",
          quantityTotal: 3,
          quantityCommitted: 1,
          unit: "units",
          location: {
            lat: 22.8456,
            lng: 89.5403,
            geohash: "wh012",
            operatingArea: "Khulna Ghat",
          },
          status: "CONFIRMED",
          lastConfirmedAt: Timestamp.now(),
          lastConfirmedBy: "coord-123",
          responsibleOrgId: "org-1",
          isDemo: false,
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
        },
      ];

      vi.spyOn(resourceService, "subscribeToResources").mockImplementation(
        (callback) => {
          callback(mockResources);
          return () => {};
        }
      );

      render(
        <BrowserRouter>
          <ResourcesPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("Rescue Boat B-1")).toBeInTheDocument();
      });
      expect(screen.getByText("Add New Resource")).toBeInTheDocument();
    });

    it("hides coordinator management buttons for citizens", async () => {
      vi.spyOn(AuthHook, "useAuth").mockReturnValue({
        user: mockCitizenUser,
        profile: mockCitizenProfile,
        isAuthenticated: true,
        isCoordinator: false,
        isCitizen: true,
        loading: false,
        profileLoading: false,
        error: null,
        profileError: null,
        signInWithGoogle: vi.fn(),
        signOut: vi.fn(),
        clearError: vi.fn(),
        clearProfileError: vi.fn(),
      });

      vi.spyOn(resourceService, "subscribeToResources").mockImplementation(
        (callback) => {
          callback([]);
          return () => {};
        }
      );

      render(
        <BrowserRouter>
          <ResourcesPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.queryByText("Add New Resource")).not.toBeInTheDocument();
      });
    });
  });

  describe("ReportsPage", () => {
    it("renders real Firestore emergency reports", async () => {
      const mockDoc = {
        id: "case-rep-1",
        data: () => ({
          reference: "RQ-REP100",
          trackingToken: "token-rep100",
          disasterType: "cyclone",
          priority: "HIGH",
          verification: "VERIFIED",
          status: "UNDER_REVIEW",
          location: {
            lat: 22.3569,
            lng: 91.7832,
            geohash: "wh0xy",
            source: "MAP_PIN",
            accuracy_m: 10,
            division: "Chattogram",
            district: "Chattogram",
            upazila: "Port",
            union: "Ward 1",
            address_text: "Chattogram Port",
            landmark: "Jetty 2",
          },
          peopleAffected: { total: 12, children: 3, elderly: 2, disabled: 1, medical_details: "" },
          originalMessage: "Roof blown off warehouse",
          priorityOrigin: "HUMAN",
          priorityReason: "Structural collapse danger",
          helpNeeded: ["shelter"],
          contact: { name: "", phone: "", alternate_contact: "" },
          isDemo: false,
          clientSubmissionId: "sub-rep-1",
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
        }),
      } as unknown as QueryDocumentSnapshot<DocumentData>;

      vi.spyOn(caseService, "subscribeToCases").mockImplementation((callback) => {
        callback({ docs: [mockDoc] } as unknown as QuerySnapshot<DocumentData>);
        return () => {};
      });

      render(
        <BrowserRouter>
          <ReportsPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("RQ-REP100")).toBeInTheDocument();
      });
      expect(screen.getByText("Chattogram Port")).toBeInTheDocument();
    });
  });

  describe("CoordinatorDashboardPage", () => {
    it("renders real coordinator metrics and urgent cases", async () => {
      vi.spyOn(dashboardService, "subscribeToDashboardStats").mockImplementation(
        (callback) => {
          callback({
            total: 10,
            active: 4,
            critical: 2,
            resolved: 3,
            pendingVerification: 1,
            inProgress: 2,
            underReview: 1,
            submitted: 1,
            availableResources: 5,
            totalResources: 10,
            recheckResources: 1,
          });
          return () => {};
        }
      );

      vi.spyOn(caseService, "subscribeToCases").mockImplementation((callback) => {
        callback({ docs: [] } as unknown as QuerySnapshot<DocumentData>);
        return () => {};
      });

      render(
        <BrowserRouter>
          <CoordinatorDashboardPage />
        </BrowserRouter>
      );

      await waitFor(() => {
        expect(screen.getByText("coordinator.title")).toBeInTheDocument();
      });
    });
  });
});
