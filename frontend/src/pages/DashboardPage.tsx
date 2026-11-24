import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  Clock,
  CheckCircle2,
  Users,
  MapPin,
  ArrowRight,
  Map,
  Search,
  AlertTriangle,
} from "lucide-react";
import { demoDataService } from "../shared/services/demoDataService";
import { EmergencyCase } from "../shared/types/demo";
import { PriorityBadge, StatusBadge } from "../components/StatusBadge";
import { toBanglaDigits } from "../shared/i18n";

export const DashboardPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [cases, setCases] = useState<EmergencyCase[]>([]);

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
  const totalPeopleAffected = cases.reduce((acc, c) => acc + c.peopleAffected, 0);
  const recentCases = cases.slice(0, 5);

  const formatDigits = (val: number | string) => toBanglaDigits(val, i18n.language);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
            {t("dashboard.title")}
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted mt-1">
            {t("dashboard.subtitle")}
          </p>
        </div>

        {/* Quick CTA */}
        <div className="flex items-center gap-2">
          <Link
            to="/report"
            className="inline-flex items-center gap-2 bg-action-orange text-surface px-4 py-2 rounded text-xs sm:text-sm font-semibold hover:opacity-95 transition"
          >
            <AlertCircle size={16} strokeWidth={2} />
            <span>{t("nav.reportEmergency")}</span>
          </Link>
          <Link
            to="/map"
            className="inline-flex items-center gap-2 bg-surface border border-border text-navy-900 px-3 py-2 rounded text-xs sm:text-sm font-medium hover:bg-bg transition"
          >
            <Map size={16} strokeWidth={1.75} />
            <span className="hidden sm:inline">{t("dashboard.openMap")}</span>
          </Link>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Incidents */}
        <div className="bg-surface border border-border p-4 rounded-panel">
          <div className="flex items-center justify-between text-ink-muted text-xs font-medium">
            <span>{t("dashboard.stats.total")}</span>
            <AlertCircle size={16} className="text-navy-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold font-mono text-navy-900 tabular-nums">
              {formatDigits(stats.total)}
            </span>
          </div>
        </div>

        {/* Critical Priority */}
        <div className="bg-surface border border-critical/30 p-4 rounded-panel">
          <div className="flex items-center justify-between text-critical text-xs font-medium">
            <span>{t("dashboard.stats.critical")}</span>
            <AlertTriangle size={16} />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold font-mono text-critical tabular-nums">
              {formatDigits(stats.critical)}
            </span>
          </div>
        </div>

        {/* In Progress */}
        <div className="bg-surface border border-action-orange/30 p-4 rounded-panel">
          <div className="flex items-center justify-between text-action-orange text-xs font-medium">
            <span>{t("dashboard.stats.inProgress")}</span>
            <Clock size={16} />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold font-mono text-action-orange tabular-nums">
              {formatDigits(stats.inProgress)}
            </span>
          </div>
        </div>

        {/* Resolved */}
        <div className="bg-surface border border-success/30 p-4 rounded-panel">
          <div className="flex items-center justify-between text-success text-xs font-medium">
            <span>{t("dashboard.stats.resolved")}</span>
            <CheckCircle2 size={16} />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold font-mono text-success tabular-nums">
              {formatDigits(stats.resolved)}
            </span>
          </div>
        </div>
      </div>

      {/* People Affected Highlight Banner */}
      <div className="bg-navy-100 border border-border p-4 rounded-panel flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-surface rounded text-navy-900">
            <Users size={20} />
          </div>
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-navy-900">
              {t("dashboard.stats.peopleAffected")}
            </h2>
            <p className="text-xl font-bold font-mono text-navy-900 tabular-nums">
              {formatDigits(totalPeopleAffected)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/reports"
            className="text-xs font-semibold text-navy-700 hover:text-navy-900 flex items-center gap-1"
          >
            <span>{t("dashboard.viewAllReports")}</span>
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {/* Recent Incidents Table / Cards */}
      <div className="bg-surface border border-border rounded-panel overflow-hidden">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h2 className="text-sm font-bold text-navy-900">
            {t("dashboard.recentTitle")}
          </h2>
          <Link
            to="/reports"
            className="text-xs font-medium text-navy-700 hover:text-navy-900 flex items-center gap-1"
          >
            <span>{t("dashboard.viewAllReports")}</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-bg border-b border-border text-ink-muted uppercase font-semibold text-[11px]">
                <th className="py-2.5 px-4">{t("reports.colTrackingId")}</th>
                <th className="py-2.5 px-4">{t("reports.colCategory")}</th>
                <th className="py-2.5 px-4">{t("reports.colLocation")}</th>
                <th className="py-2.5 px-4 text-center">{t("reports.colAffected")}</th>
                <th className="py-2.5 px-4">{t("reports.colPriority")}</th>
                <th className="py-2.5 px-4">{t("reports.colStatus")}</th>
                <th className="py-2.5 px-4 text-right">{t("reports.colActions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {recentCases.map((item) => (
                <tr key={item.id} className="hover:bg-bg/60 transition">
                  <td className="py-3 px-4 font-mono font-semibold text-navy-900">
                    {item.trackingId}
                  </td>
                  <td className="py-3 px-4 font-medium">
                    {t(`category.${item.category}`)}
                  </td>
                  <td className="py-3 px-4 text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={12} className="text-ink-faint" />
                      <span>{item.locationName}</span>
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center font-mono font-medium tabular-nums">
                    {formatDigits(item.peopleAffected)}
                  </td>
                  <td className="py-3 px-4">
                    <PriorityBadge priority={item.priority} />
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge status={item.status} />
                  </td>
                  <td className="py-3 px-4 text-right">
                    <Link
                      to={`/track?id=${item.trackingId}`}
                      className="inline-flex items-center gap-1 text-navy-700 hover:text-navy-900 font-medium underline"
                    >
                      <Search size={12} />
                      <span>{t("reports.viewDetails")}</span>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
