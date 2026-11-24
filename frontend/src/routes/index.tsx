import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { DashboardPage } from "../pages/DashboardPage";
import { ReportsPage } from "../pages/ReportsPage";
import { ReportEmergencyPage } from "../pages/ReportEmergencyPage";
import { MapPage } from "../pages/MapPage";
import { TrackCasePage } from "../pages/TrackCasePage";
import { ResourcesPage } from "../pages/ResourcesPage";
import { LoginPage } from "../pages/LoginPage";
import { AccessDeniedPage } from "../pages/AccessDeniedPage";
import { CoordinatorDashboardPage } from "../pages/CoordinatorDashboardPage";
import { RequireCoordinator } from "../components/guards/RequireCoordinator";

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Public Visitor & Citizen Routes */}
      <Route path="/" element={<DashboardPage />} />
      <Route path="/reports" element={<ReportsPage />} />
      <Route path="/report" element={<ReportEmergencyPage />} />
      <Route path="/map" element={<MapPage />} />
      <Route path="/track" element={<TrackCasePage />} />
      <Route path="/resources" element={<ResourcesPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/access-denied" element={<AccessDeniedPage />} />

      {/* Protected Coordinator Routes */}
      <Route
        path="/coordinator"
        element={
          <RequireCoordinator>
            <CoordinatorDashboardPage />
          </RequireCoordinator>
        }
      />
      <Route
        path="/ops"
        element={
          <RequireCoordinator>
            <CoordinatorDashboardPage />
          </RequireCoordinator>
        }
      />
      <Route path="/ops/*" element={<Navigate to="/coordinator" replace />} />

      {/* Fallback to Dashboard */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default AppRoutes;
