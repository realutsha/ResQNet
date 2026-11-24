import React from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ShieldAlert,
  ArrowLeft,
  AlertCircle,
  Search,
  CheckCircle2,
  Lock,
} from "lucide-react";
import { useAuth } from "../shared/contexts/useAuth";

export const AccessDeniedPage: React.FC = () => {
  const { t } = useTranslation();
  const { user, profile } = useAuth();

  return (
    <div className="max-w-2xl mx-auto py-8 px-4">
      <div className="bg-surface border border-border rounded-panel p-6 sm:p-8 space-y-6">
        {/* Warning Icon & Title */}
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded bg-critical/10 border border-critical/30 flex items-center justify-center text-critical shrink-0">
            <ShieldAlert size={26} strokeWidth={2} />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
              {t("auth.accessDeniedTitle")}
            </h1>
            <p className="text-xs sm:text-sm text-ink-muted mt-1 leading-relaxed">
              {t("auth.accessDeniedMessage")}
            </p>
          </div>
        </div>

        {/* User Account Context Banner */}
        {user && (
          <div className="bg-bg border border-border rounded p-4 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-ink-muted font-medium flex items-center gap-1.5">
                <Lock size={13} className="text-ink-muted" />
                <span>{t("auth.authenticatedAs")}:</span>
              </span>
              <span className="font-mono font-medium text-navy-900 truncate max-w-[200px]">
                {user.email || user.displayName || user.uid}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-muted font-medium">{t("auth.role")}:</span>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold uppercase tracking-wider bg-navy-100 text-navy-900">
                {profile?.role ? t(`auth.role${profile.role.charAt(0).toUpperCase() + profile.role.slice(1)}`) : t("auth.roleCitizen")}
              </span>
            </div>
          </div>
        )}

        {/* Public Notice */}
        <div className="border-l-2 border-action-orange/60 bg-action-orange/5 p-4 rounded-r text-xs text-ink space-y-1">
          <div className="font-semibold text-navy-900 flex items-center gap-1.5">
            <CheckCircle2 size={14} className="text-action-orange" />
            <span>{t("auth.accessDeniedPublicNotice")}</span>
          </div>
          <p className="text-ink-muted leading-relaxed">
            {t("auth.whySignInText")}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
          <Link
            to="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-navy-900 text-surface px-4 py-2.5 rounded text-xs sm:text-sm font-semibold hover:bg-navy-800 transition"
          >
            <ArrowLeft size={16} />
            <span>{t("auth.accessDeniedBack")}</span>
          </Link>
          <Link
            to="/report"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-action-orange text-surface px-4 py-2.5 rounded text-xs sm:text-sm font-semibold hover:opacity-95 transition"
          >
            <AlertCircle size={16} />
            <span>{t("nav.reportEmergency")}</span>
          </Link>
          <Link
            to="/track"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-surface border border-border text-navy-900 px-4 py-2.5 rounded text-xs sm:text-sm font-medium hover:bg-bg transition"
          >
            <Search size={16} />
            <span>{t("nav.track")}</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default AccessDeniedPage;
