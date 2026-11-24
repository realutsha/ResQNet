import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Search,
  Filter,
  MapPin,
  ExternalLink,
  X,
  Clock,
  User,
  Phone,
  FileText,
  CheckCircle,
} from "lucide-react";
import { demoDataService } from "../shared/services/demoDataService";
import {
  EmergencyCase,
  CaseStatus,
  PriorityLevel,
} from "../shared/types/demo";
import { PriorityBadge, StatusBadge } from "../components/StatusBadge";
import { toBanglaDigits } from "../shared/i18n";

export const ReportsPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [cases, setCases] = useState<EmergencyCase[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [selectedCase, setSelectedCase] = useState<EmergencyCase | null>(null);
  const [statusUpdateMessage, setStatusUpdateMessage] = useState<string | null>(null);
  const [priorityUpdateMessage, setPriorityUpdateMessage] = useState<string | null>(null);

  const loadData = () => {
    setCases(demoDataService.getCases());
  };

  useEffect(() => {
    loadData();
    const handleReset = () => loadData();
    window.addEventListener("resqnet-demo-reset", handleReset);
    return () => window.removeEventListener("resqnet-demo-reset", handleReset);
  }, []);

  const formatDigits = (val: number | string) => toBanglaDigits(val, i18n.language);

  // Filtered cases
  const filteredCases = useMemo(() => {
    return cases.filter((c) => {
      // Search
      const searchMatch =
        searchTerm === "" ||
        c.trackingId.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.locationName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.description.toLowerCase().includes(searchTerm.toLowerCase());

      // Status
      const statusMatch = statusFilter === "ALL" || c.status === statusFilter;

      // Priority
      const priorityMatch = priorityFilter === "ALL" || c.priority === priorityFilter;

      // Category
      const categoryMatch = categoryFilter === "ALL" || c.category === categoryFilter;

      return searchMatch && statusMatch && priorityMatch && categoryMatch;
    });
  }, [cases, searchTerm, statusFilter, priorityFilter, categoryFilter]);

  const handleStatusChange = (newStatus: CaseStatus) => {
    if (!selectedCase) return;
    const updated = demoDataService.updateCaseStatus(
      selectedCase.id,
      newStatus,
      selectedCase.priority,
      `Status updated to ${newStatus} via Showcase Coordinator`
    );
    if (updated) {
      setSelectedCase(updated);
      loadData();
      setStatusUpdateMessage(t(`status.${newStatus}`));
      setTimeout(() => setStatusUpdateMessage(null), 2500);
    }
  };

  const handlePriorityChange = (newPriority: PriorityLevel) => {
    if (!selectedCase) return;
    const updated = demoDataService.updateCaseStatus(
      selectedCase.id,
      selectedCase.status,
      newPriority,
      `Priority updated to ${newPriority} via Showcase Coordinator`
    );
    if (updated) {
      setSelectedCase(updated);
      loadData();
      setPriorityUpdateMessage(t(`priority.${newPriority}`));
      setTimeout(() => setPriorityUpdateMessage(null), 2500);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
            {t("reports.title")}
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted mt-1">
            {t("reports.subtitle")}
          </p>
        </div>
        <Link
          to="/report"
          className="inline-flex items-center justify-center gap-1.5 bg-action-orange text-surface px-4 py-2 rounded text-xs sm:text-sm font-semibold hover:opacity-95 transition"
        >
          <span>{t("nav.reportEmergency")}</span>
        </Link>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-surface border border-border p-4 rounded-panel space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search Box */}
          <div className="relative">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t("reports.searchPlaceholder")}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-bg border border-border rounded focus:border-navy-900 text-ink"
            />
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-2">
            <Filter size={14} className="text-ink-muted" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full py-1.5 px-2 text-xs bg-bg border border-border rounded text-ink"
              aria-label={t("reports.filterStatus")}
            >
              <option value="ALL">{t("reports.filterStatus")}: {t("reports.all")}</option>
              <option value="SUBMITTED">{t("status.SUBMITTED")}</option>
              <option value="UNDER_REVIEW">{t("status.UNDER_REVIEW")}</option>
              <option value="VERIFIED">{t("status.VERIFIED")}</option>
              <option value="IN_PROGRESS">{t("status.IN_PROGRESS")}</option>
              <option value="RESOLVED">{t("status.RESOLVED")}</option>
            </select>
          </div>

          {/* Priority Filter */}
          <div>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="w-full py-1.5 px-2 text-xs bg-bg border border-border rounded text-ink"
              aria-label={t("reports.filterPriority")}
            >
              <option value="ALL">{t("reports.filterPriority")}: {t("reports.all")}</option>
              <option value="CRITICAL">{t("priority.CRITICAL")}</option>
              <option value="HIGH">{t("priority.HIGH")}</option>
              <option value="MEDIUM">{t("priority.MEDIUM")}</option>
              <option value="LOW">{t("priority.LOW")}</option>
            </select>
          </div>

          {/* Category Filter */}
          <div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full py-1.5 px-2 text-xs bg-bg border border-border rounded text-ink"
              aria-label={t("reports.filterCategory")}
            >
              <option value="ALL">{t("reports.filterCategory")}: {t("reports.all")}</option>
              <option value="flood">{t("category.flood")}</option>
              <option value="fire">{t("category.fire")}</option>
              <option value="cyclone">{t("category.cyclone")}</option>
              <option value="landslide">{t("category.landslide")}</option>
              <option value="medical">{t("category.medical")}</option>
              <option value="building_collapse">{t("category.building_collapse")}</option>
              <option value="other">{t("category.other")}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Case Count Indicator */}
      <div className="flex items-center justify-between text-xs text-ink-muted">
        <span>
          Showing {formatDigits(filteredCases.length)} of {formatDigits(cases.length)} emergency reports
        </span>
        {(searchTerm || statusFilter !== "ALL" || priorityFilter !== "ALL" || categoryFilter !== "ALL") && (
          <button
            type="button"
            onClick={() => {
              setSearchTerm("");
              setStatusFilter("ALL");
              setPriorityFilter("ALL");
              setCategoryFilter("ALL");
            }}
            className="text-navy-700 underline hover:text-navy-900"
          >
            {t("common.reset")} {t("common.filter")}
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-surface border border-border rounded-panel overflow-hidden">
        {filteredCases.length === 0 ? (
          <div className="p-8 text-center text-xs text-ink-muted">
            <FileText size={24} className="mx-auto mb-2 text-ink-faint" />
            <p>{t("reports.noReportsFound")}</p>
          </div>
        ) : (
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
                {filteredCases.map((item) => (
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
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => setSelectedCase(item)}
                        className="inline-flex items-center gap-1 text-navy-700 hover:text-navy-900 font-medium underline"
                      >
                        <span>{t("reports.viewDetails")}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Case Details Drawer / Modal */}
      {selectedCase && (
        <div className="fixed inset-0 z-50 bg-navy-900/40 flex items-center justify-center p-4">
          <div className="bg-surface border border-border w-full max-w-lg rounded-panel p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-sm text-navy-900">
                  {selectedCase.trackingId}
                </span>
                <PriorityBadge priority={selectedCase.priority} />
              </div>
              <button
                type="button"
                onClick={() => setSelectedCase(null)}
                className="text-ink-muted hover:text-navy-900 p-1"
                aria-label={t("reports.closeModal")}
              >
                <X size={18} />
              </button>
            </div>

            {/* Quick Status & Priority Updater */}
            <div className="bg-navy-100 p-3 rounded space-y-3 border border-border">
              {/* Status Row */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-navy-900">
                    {t("reports.updateStatus")}
                  </span>
                  {statusUpdateMessage && (
                    <span className="text-[11px] font-medium text-success inline-flex items-center gap-1">
                      <CheckCircle size={12} />
                      <span>{statusUpdateMessage}</span>
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(["SUBMITTED", "UNDER_REVIEW", "VERIFIED", "IN_PROGRESS", "RESOLVED"] as CaseStatus[]).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleStatusChange(st)}
                        className={`text-xs px-2.5 py-1 rounded transition border ${
                          selectedCase.status === st
                            ? "bg-navy-900 text-surface border-navy-900 font-bold"
                            : "bg-surface text-ink hover:bg-bg border-border"
                        }`}
                      >
                        {t(`status.${st}`)}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Priority Row */}
              <div className="space-y-1.5 pt-2 border-t border-border">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-navy-900">
                    {t("reports.filterPriority")} Triage
                  </span>
                  {priorityUpdateMessage && (
                    <span className="text-[11px] font-medium text-success inline-flex items-center gap-1">
                      <CheckCircle size={12} />
                      <span>{priorityUpdateMessage}</span>
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(["CRITICAL", "HIGH", "MEDIUM", "LOW"] as PriorityLevel[]).map(
                    (pr) => (
                      <button
                        key={pr}
                        type="button"
                        onClick={() => handlePriorityChange(pr)}
                        className={`text-xs px-2.5 py-1 rounded transition border ${
                          selectedCase.priority === pr
                            ? "bg-navy-900 text-surface border-navy-900 font-bold"
                            : "bg-surface text-ink hover:bg-bg border-border"
                        }`}
                      >
                        {t(`priority.${pr}`)}
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>

            {/* Case Details Body */}
            <div className="space-y-3 text-xs">
              <div>
                <span className="text-ink-faint block">{t("reports.colCategory")}</span>
                <span className="font-medium text-ink">{t(`category.${selectedCase.category}`)}</span>
              </div>

              <div>
                <span className="text-ink-faint block">{t("reports.colLocation")}</span>
                <span className="font-medium text-ink">{selectedCase.locationName}</span>
              </div>

              <div>
                <span className="text-ink-faint block">{t("reports.colAffected")}</span>
                <span className="font-medium font-mono text-ink tabular-nums">
                  {formatDigits(selectedCase.peopleAffected)}
                </span>
              </div>

              <div>
                <span className="text-ink-faint block">{t("form.description")}</span>
                <p className="mt-1 p-2.5 bg-bg rounded text-ink leading-relaxed border border-border">
                  {selectedCase.description}
                </p>
              </div>

              {/* Ops Contact (Only visible in Ops triage) */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border">
                <div>
                  <span className="text-ink-faint flex items-center gap-1">
                    <User size={12} />
                    <span>{t("reports.reporter")}</span>
                  </span>
                  <span className="font-medium text-ink">{selectedCase.reporterName}</span>
                </div>
                <div>
                  <span className="text-ink-faint flex items-center gap-1">
                    <Phone size={12} />
                    <span>{t("reports.contact")}</span>
                  </span>
                  <span className="font-medium font-mono text-ink">{selectedCase.contactNumber}</span>
                </div>
              </div>

              {/* Status History Timeline */}
              <div className="pt-2 border-t border-border">
                <span className="text-ink-faint flex items-center gap-1 mb-2">
                  <Clock size={12} />
                  <span>Timeline</span>
                </span>
                <div className="space-y-2 pl-2 border-l border-border">
                  {selectedCase.statusHistory.map((hist, idx) => (
                    <div key={idx} className="text-[11px] relative">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-navy-900">{hist.status}</span>
                        <span className="text-ink-faint font-mono text-[10px]">
                          {new Date(hist.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                      {hist.note && <p className="text-ink-muted">{hist.note}</p>}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="pt-3 border-t border-border flex items-center justify-between">
              <Link
                to={`/track?id=${selectedCase.trackingId}`}
                className="inline-flex items-center gap-1 text-xs text-navy-700 hover:text-navy-900 underline"
              >
                <ExternalLink size={12} />
                <span>Open Public Tracking View</span>
              </Link>
              <button
                type="button"
                onClick={() => setSelectedCase(null)}
                className="bg-navy-900 text-surface px-3 py-1.5 rounded text-xs font-medium hover:bg-navy-700 transition"
              >
                {t("reports.closeModal")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportsPage;
