import React from "react";
import { Navigate, useLocation, Outlet } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Shield } from "lucide-react";
import { useAuth } from "../../shared/contexts/useAuth";

interface RequireCoordinatorProps {
  children?: React.ReactNode;
}

export const RequireCoordinator: React.FC<RequireCoordinatorProps> = ({ children }) => {
  const { loading, profileLoading, isAuthenticated, isCoordinator } = useAuth();
  const location = useLocation();
  const { t } = useTranslation();

  // If auth state or profile is currently resolving, render fail-closed accessible loading state
  if (loading || profileLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-[50vh] flex flex-col items-center justify-center p-6 text-center space-y-3"
      >
        <div className="w-8 h-8 border-2 border-navy-700 border-t-action-orange rounded-full animate-spin" />
        <p className="text-xs text-ink-muted flex items-center gap-1.5">
          <Shield size={14} className="text-navy-700" />
          <span>{t("auth.loadingPermissions")}</span>
        </p>
      </div>
    );
  }

  // Not authenticated: send to login, preserving intended destination
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Authenticated, but role is citizen or profile is unavailable / deny-all: FAIL CLOSED
  if (!isCoordinator) {
    return <Navigate to="/access-denied" replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};

export default RequireCoordinator;
