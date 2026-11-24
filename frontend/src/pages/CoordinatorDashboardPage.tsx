import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Shield,
  FileSpreadsheet,
  AlertTriangle,
  AlertCircle,
  Clock,
  CheckCircle2,
  Users,
  MapPin,
  Map,
  Package,
  ArrowRight,
  Database,
  Search,
} from "lucide-react";
import { demoDataService } from "../shared/services/demoDataService";
import { EmergencyCase, CaseStatus, PriorityLevel } from "../shared/types/demo";
import { PriorityBadge, StatusBadge } from "../components/StatusBadge";
import { toBanglaDigits } from "../shared/i18n";

export const CoordinatorDashboardPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [cases, setCases] = useState<EmergencyCase[]>([]);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const loadData = () => {
    setCases(demoDataService.getCases());
  };

  useEffect(() => {
    loadData();
    const handleReset = () => loadData();
    window.addEventListener("resqnet-demo-reset", handleReset);
    return () => window.removeEventListener("resqnet-demo-reset", handleReset);
  }, []);

  const stats = demoDataService.getStats();
  const formatDigits = (val: number | string) => toBanglaDigits(val, i18n.language);

  // Status breakdown
  const statusCounts: Record<CaseStatus, number> = {
    SUBMITTED: cases.filter((c) => c.status === "SUBMITTED").length,
    UNDER_REVIEW: cases.filter((c) => c.status === "UNDER_REVIEW").length,
    VERIFIED: cases.filter((c) => c.status === "VERIFIED").length,
    IN_PROGRESS: cases.filter((c) => c.status === "IN_PROGRESS").length,
    RESOLVED: cases.filter((c) => c.status === "RESOLVED").length,
    REJECTED: cases.filter((c) => c.status === "REJECTED").length,
  };

  // Priority breakdown
  const priorityCounts: Record<PriorityLevel, number> = {
    CRITICAL: cases.filter((c) => c.priority === "CRITICAL").length,
    HIGH: cases.filter((c) => c.priority === "HIGH").length,
    MEDIUM: cases.filter((c) => c.priority === "MEDIUM").length,
    LOW: cases.filter((c) => c.priority === "LOW").length,
  };

  // Urgent triage cases (Critical or High, and not yet resolved/rejected)
  const urgentCases = cases
    .filter(
      (c) =>
        (c.priority === "CRITICAL" || c.priority === "HIGH") &&
        c.status !== "RESOLVED" &&
        c.status !== "REJECTED"
    )
    .slice(0, 5);

  const handleQuickStatusUpdate = (caseId: string, newStatus: CaseStatus) => {
    const updated = demoDataService.updateCaseStatus(
      caseId,
      newStatus,
      undefined,
      `Coordinator triaged status to ${newStatus}`
    );
    if (updated) {
      loadData();
      setActionMessage(`${updated.trackingId}: ${t(`status.${newStatus}`)}`);
      setTimeout(() => setActionMessage(null), 3000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Coordinator Demo Safety Notice */}
      <div className="bg-amber-500/10 border border-amber-500/30 rounded p-4 text-xs text-amber-900 flex items-start gap-3">
        <Database size={16} className="text-action-orange shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-action-orange">
            {t("coordinator.demoNotice")}
          </p>
          <p className="text-ink-muted">
            {t("status.offline")} • {t("auth.demoNotice")}
          </p>
        </div>
      </div>

      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Shield size={20} className="text-action-orange" strokeWidth={2.2} />
            <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
              {t("coordinator.title")}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-ink-muted mt-1">
            {t("coordinator.subtitle")}
          </p>
        </div>

        {/* Header Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/reports"
            className="inline-flex items-center gap-1.5 bg-navy-900 text-surface px-3 py-2 rounded text-xs sm:text-sm font-semibold hover:bg-navy-800 transition"
          >
            <FileSpreadsheet size={15} />
            <span>{t("coordinator.manageReports")}</span>
          </Link>
          <Link
            to="/map"
            className="inline-flex items-center gap-1.5 bg-surface border border-border text-navy-900 px-3 py-2 rounded text-xs sm:text-sm font-medium hover:bg-bg transition"
          >
            <Map size={15} />
            <span>{t("coordinator.openMap")}</span>
          </Link>
          <Link
            to="/resources"
            className="inline-flex items-center gap-1.5 bg-surface border border-border text-navy-900 px-3 py-2 rounded text-xs sm:text-sm font-medium hover:bg-bg transition"
          >
            <Package size={15} />
            <span>{t("coordinator.openResources")}</span>
          </Link>
        </div>
      </div>

      {/* Feedback Toast */}
      {actionMessage && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 px-4 py-2 rounded text-xs font-medium flex items-center justify-between">
          <span>{actionMessage}</span>
        </div>
      )}

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface border border-border p-4 rounded-panel">
          <div className="text-ink-muted text-xs font-medium">
            {t("dashboard.stats.total")}
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono text-navy-900 tabular-nums">
            {formatDigits(stats.total)}
          </div>
        </div>

        <div className="bg-surface border border-critical/30 p-4 rounded-panel">
          <div className="text-critical text-xs font-medium flex items-center gap-1">
            <AlertTriangle size={14} />
            <span>{t("dashboard.stats.critical")}</span>
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono text-critical tabular-nums">
            {formatDigits(stats.critical)}
          </div>
        </div>

        <div className="bg-surface border border-action-orange/30 p-4 rounded-panel">
          <div className="text-action-orange text-xs font-medium flex items-center gap-1">
            <Clock size={14} />
            <span>{t("dashboard.stats.inProgress")}</span>
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono text-action-orange tabular-nums">
            {formatDigits(stats.inProgress)}
          </div>
        </div>

        <div className="bg-surface border border-border p-4 rounded-panel">
          <div className="text-ink-muted text-xs font-medium flex items-center gap-1">
            <CheckCircle2 size={14} className="text-emerald-600" />
            <span>{t("dashboard.stats.resolved")}</span>
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold font-mono text-emerald-700 tabular-nums">
            {formatDigits(stats.resolved)}
          </div>
        </div>
      </div>

      {/* Priority & Status Breakdown Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Priority Breakdown */}
        <div className="bg-surface border border-border rounded-panel p-5 space-y-4">
          <h2 className="text-sm font-semibold text-navy-900 flex items-center gap-2">
            <AlertTriangle size={16} className="text-action-orange" />
            <span>{t("coordinator.priorityBreakdown")}</span>
          </h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="border border-critical/30 bg-critical/5 rounded p-3 flex items-center justify-between">
              <PriorityBadge priority="CRITICAL" />
              <span className="font-mono font-bold text-sm text-critical">
                {formatDigits(priorityCounts.CRITICAL)}
              </span>
            </div>
            <div className="border border-action-orange/30 bg-action-orange/5 rounded p-3 flex items-center justify-between">
              <PriorityBadge priority="HIGH" />
              <span className="font-mono font-bold text-sm text-action-orange">
                {formatDigits(priorityCounts.HIGH)}
              </span>
            </div>
            <div className="border border-amber-500/30 bg-amber-500/5 rounded p-3 flex items-center justify-between">
              <PriorityBadge priority="MEDIUM" />
              <span className="font-mono font-bold text-sm text-amber-700">
                {formatDigits(priorityCounts.MEDIUM)}
              </span>
            </div>
            <div className="border border-border bg-bg rounded p-3 flex items-center justify-between">
              <PriorityBadge priority="LOW" />
              <span className="font-mono font-bold text-sm text-navy-900">
                {formatDigits(priorityCounts.LOW)}
              </span>
            </div>
          </div>
        </div>

        {/* Status Breakdown */}
        <div className="bg-surface border border-border rounded-panel p-5 space-y-4">
          <h2 className="text-sm font-semibold text-navy-900 flex items-center gap-2">
            <Clock size={16} className="text-navy-700" />
            <span>{t("coordinator.statusSummary")}</span>
          </h2>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="border border-border rounded p-3 flex items-center justify-between">
              <StatusBadge status="SUBMITTED" />
              <span className="font-mono font-bold text-sm text-navy-900">
                {formatDigits(statusCounts.SUBMITTED)}
              </span>
            </div>
            <div className="border border-border rounded p-3 flex items-center justify-between">
              <StatusBadge status="UNDER_REVIEW" />
              <span className="font-mono font-bold text-sm text-navy-900">
                {formatDigits(statusCounts.UNDER_REVIEW)}
              </span>
            </div>
            <div className="border border-border rounded p-3 flex items-center justify-between">
              <StatusBadge status="VERIFIED" />
              <span className="font-mono font-bold text-sm text-navy-900">
                {formatDigits(statusCounts.VERIFIED)}
              </span>
            </div>
            <div className="border border-border rounded p-3 flex items-center justify-between">
              <StatusBadge status="IN_PROGRESS" />
              <span className="font-mono font-bold text-sm text-action-orange">
                {formatDigits(statusCounts.IN_PROGRESS)}
              </span>
            </div>
            <div className="border border-border rounded p-3 flex items-center justify-between">
              <StatusBadge status="RESOLVED" />
              <span className="font-mono font-bold text-sm text-emerald-700">
                {formatDigits(statusCounts.RESOLVED)}
              </span>
            </div>
            <div className="border border-border rounded p-3 flex items-center justify-between">
              <StatusBadge status="REJECTED" />
              <span className="font-mono font-bold text-sm text-ink-muted">
                {formatDigits(statusCounts.REJECTED)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Urgent Cases Requiring Triage */}
      <div className="bg-surface border border-border rounded-panel overflow-hidden">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="text-critical" />
            <h2 className="text-sm font-semibold text-navy-900">
              {t("coordinator.urgentActionRequired")}
            </h2>
          </div>
          <Link
            to="/reports"
            className="text-xs text-navy-700 hover:text-navy-900 font-medium inline-flex items-center gap-1"
          >
            <span>{t("dashboard.viewAllReports")}</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        <div className="divide-y divide-border text-xs">
          {urgentCases.length === 0 ? (
            <div className="p-6 text-center text-ink-muted">
              {t("reports.noReportsFound")}
            </div>
          ) : (
            urgentCases.map((c) => (
              <div
                key={c.id}
                className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-bg/50 transition"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-navy-900 text-xs">
                      {c.trackingId}
                    </span>
                    <PriorityBadge priority={c.priority} />
                    <StatusBadge status={c.status} />
                  </div>
                  <div className="flex items-center gap-3 text-ink-muted">
                    <span className="flex items-center gap-1">
                      <MapPin size={12} />
                      <span>{c.locationName}</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <Users size={12} />
                      <span>
                        {formatDigits(c.peopleAffected)} {t("reports.colAffected")}
                      </span>
                    </span>
                  </div>
                  <p className="text-ink line-clamp-1">{c.description}</p>
                </div>

                {/* Quick Coordinator Triage Buttons */}
                <div className="flex items-center gap-2 shrink-0">
                  {c.status !== "VERIFIED" && c.status !== "IN_PROGRESS" && (
                    <button
                      type="button"
                      onClick={() => handleQuickStatusUpdate(c.id, "VERIFIED")}
                      className="px-2.5 py-1 bg-surface border border-border text-navy-900 rounded hover:bg-bg transition text-xs font-medium"
                    >
                      {t("status.VERIFIED")}
                    </button>
                  )}
                  {c.status !== "IN_PROGRESS" && (
                    <button
                      type="button"
                      onClick={() => handleQuickStatusUpdate(c.id, "IN_PROGRESS")}
                      className="px-2.5 py-1 bg-action-orange text-surface rounded hover:opacity-95 transition text-xs font-semibold"
                    >
                      {t("status.IN_PROGRESS")}
                    </button>
                  )}
                  <Link
                    to="/reports"
                    className="p-1 text-ink-muted hover:text-navy-900"
                    title={t("reports.viewDetails")}
                  >
                    <Search size={15} />
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default CoordinatorDashboardPage;
