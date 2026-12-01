import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Shield,
  PhoneCall,
  AlertCircle,
  LogOut,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  User as UserIcon,
} from "lucide-react";
import { useAuth } from "../shared/contexts/useAuth";
import { isDemoModeEnabled } from "../shared/api/firebase";

export const LoginPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    user,
    profile,
    loading,
    profileLoading,
    isAuthenticated,
    error,
    profileError,
    signInWithGoogle,
    signOut,
    clearError,
  } = useAuth();

  const handleSignIn = async () => {
    await signInWithGoogle();
  };

  const handleSignOut = async () => {
    await signOut();
  };

  return (
    <div className="max-w-lg mx-auto py-4 sm:py-8 space-y-6">
      {/* Back to Home Link */}
      <div className="flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs text-navy-700 hover:text-navy-900 font-medium transition"
        >
          <ArrowLeft size={14} />
          <span>{t("auth.backToDashboard")}</span>
        </Link>
      </div>

      {/* Main Login Card */}
      <div className="bg-surface border border-border rounded-panel p-6 sm:p-8 space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 bg-navy-100 text-navy-900 rounded flex items-center justify-center mx-auto">
            <Shield size={26} className="text-navy-900" strokeWidth={2} />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
            {isAuthenticated ? t("auth.account") : t("auth.loginTitle")}
          </h1>
          <p className="text-xs text-ink-muted max-w-sm mx-auto leading-relaxed">
            {isAuthenticated
              ? t("auth.authenticatedAs")
              : t("auth.loginSubtitle")}
          </p>
        </div>

        {/* Error Alert Banner */}
        {error && (
          <div className="bg-critical/10 border border-critical/30 p-3.5 rounded flex items-start justify-between gap-2 text-xs text-critical">
            <div className="flex items-start gap-2">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span className="leading-relaxed">{error}</span>
            </div>
            <button
              type="button"
              onClick={clearError}
              className="text-critical font-bold text-xs hover:opacity-80 ml-2"
              aria-label="Dismiss error"
            >
              &times;
            </button>
          </div>
        )}

        {/* Authenticated State */}
        {isAuthenticated && user ? (
          <div className="space-y-5 pt-2">
            <div className="bg-bg border border-border p-4 rounded flex items-center gap-4">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || "User Profile"}
                  className="w-12 h-12 rounded-full border border-border object-cover"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-navy-100 text-navy-900 flex items-center justify-center font-bold">
                  <UserIcon size={22} />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-navy-900 truncate">
                    {user.displayName || "Google User"}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] text-success font-medium bg-success/10 px-1.5 py-0.5 rounded">
                    <CheckCircle2 size={11} />
                    <span>Active</span>
                  </span>
                </div>
                <p className="text-xs text-ink-muted truncate font-mono mt-0.5">
                  {user.email || "No email provided"}
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  {profile ? (
                    <span className="text-[10px] bg-navy-100 text-navy-900 border border-border px-1.5 py-0.5 rounded font-medium">
                      {t("auth.role")}: {profile.role === "coordinator" ? t("auth.roleCoordinator") : t("auth.roleCitizen")}
                    </span>
                  ) : profileLoading ? (
                    <span className="text-[10px] text-ink-faint">Loading profile...</span>
                  ) : (
                    <span className="text-[10px] text-ink-faint" title={profileError || undefined}>
                      {t("auth.profilePendingRules")}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={handleSignOut}
                disabled={loading}
                className="flex-1 inline-flex items-center justify-center gap-2 bg-surface border border-border hover:bg-bg text-critical px-4 py-2.5 rounded text-xs font-semibold transition"
              >
                <LogOut size={15} />
                <span>{t("auth.signOut")}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate("/")}
                className="flex-1 inline-flex items-center justify-center gap-2 bg-navy-900 hover:bg-navy-700 text-surface px-4 py-2.5 rounded text-xs font-semibold transition"
              >
                <span>{t("auth.backToDashboard")}</span>
              </button>
            </div>
          </div>
        ) : (
          /* Unauthenticated State: Sign In Button */
          <div className="space-y-4 pt-2">
            <button
              type="button"
              onClick={handleSignIn}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 bg-surface hover:bg-bg border border-border-strong text-navy-900 px-4 py-3 rounded text-sm font-semibold transition focus-visible:outline-navy-900"
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-navy-900 border-t-transparent rounded-full animate-spin" />
                  <span>{t("auth.signingIn")}</span>
                </div>
              ) : (
                <>
                  <svg width="18" height="18" viewBox="0 0 24 24" className="shrink-0" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="currentColor"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                  <span>{t("auth.signInWithGoogle")}</span>
                </>
              )}
            </button>

            {/* Why Sign In Explanation */}
            <div className="bg-bg border border-border p-3.5 rounded space-y-1.5 text-xs">
              <span className="font-semibold text-navy-900 block">
                {t("auth.whySignIn")}
              </span>
              <p className="text-ink-muted leading-relaxed">
                {t("auth.whySignInText")}
              </p>
            </div>
          </div>
        )}

        {/* Notice for Victims: No account needed */}
        <div className="pt-2 border-t border-border text-center">
          <p className="text-xs text-ink-muted mb-2">
            {t("auth.noAccountRequiredForVictims")}
          </p>
          <Link
            to="/report"
            className="inline-flex items-center gap-1.5 bg-action-orange text-surface px-4 py-2 rounded text-xs font-semibold hover:opacity-95 transition"
          >
            <AlertTriangle size={14} />
            <span>{t("nav.reportEmergency")}</span>
          </Link>
        </div>

        {/* Demo Mode Separation Notice (only shown when VITE_DEMO_MODE=true) */}
        {isDemoModeEnabled() && (
          <div className="text-[11px] text-ink-faint text-center leading-relaxed">
            {t("auth.demoNotice")}
          </div>
        )}
      </div>

      {/* 999 Hotline Notice */}
      <div className="bg-critical/10 border border-critical/30 p-3.5 rounded flex items-start gap-2.5 text-xs text-critical">
        <PhoneCall size={16} className="shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          {t("app.emergencyNotice")}
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
