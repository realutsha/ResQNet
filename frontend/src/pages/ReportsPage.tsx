import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { QueryDocumentSnapshot, DocumentData } from "firebase/firestore";
import {
  Search,
  Filter,
  MapPin,
  ExternalLink,
  X,
  User,
  Phone,
  FileText,
  CheckCircle,
  AlertTriangle,
  Shield,
} from "lucide-react";
import {
  caseService,
  DEFAULT_CASE_QUERY_LIMIT,
  VALID_STATUS_TRANSITIONS,
} from "../shared/services/caseService";
import {
  FirestoreCase,
  PublicCaseDoc,
  CaseStatus,
  PriorityLevel,
  VerificationStatus,
  StaffRole,
} from "../shared/types/case";
import { PriorityBadge, StatusBadge } from "../components/StatusBadge";
import { AiAdvisoryPanel } from "../components/AiAdvisoryPanel";
import { toBanglaDigits } from "../shared/i18n";
import { useAuth } from "../shared/contexts/useAuth";
import { isValidTrackingToken } from "../shared/utils/sanitize";

const ALL_STATUSES: CaseStatus[] = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "REVIEW_REQUIRED",
  "VERIFIED",
  "ASSIGNED",
  "IN_PROGRESS",
  "ASSISTANCE_DELIVERED",
  "CLOSED",
  "REOPENED",
  "CANCELLED",
];

const PRIORITY_LEVELS: PriorityLevel[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const VERIFICATION_STATUSES: VerificationStatus[] = [
  "UNVERIFIED",
  "PARTIALLY_VERIFIED",
  "VERIFIED",
  "FLAGGED",
];

function mapPublicCaseDoc(id: string, data: PublicCaseDoc): FirestoreCase {
  return {
    id,
    reference: data.reference,
    clientSubmissionId: "",
    trackingToken: "",
    disasterType: data.disasterType,
    originalMessage: "",
    status: data.status,
    priority: data.priority,
    priorityOrigin: "SYSTEM",
    priorityReason: "",
    verification: data.verification,
    location: {
      lat: data.lat,
      lng: data.lng,
      geohash: null,
      source: "ADDRESS_ONLY",
      accuracy_m: null,
      division: data.division,
      district: data.district,
      upazila: "",
      union: "",
      address_text: data.district
        ? `${data.district}${data.division && data.division !== data.district ? `, ${data.division}` : ""}`
        : "",
      landmark: "",
    },
    peopleAffected: {
      total: data.peopleAffectedCount,
      children: 0,
      elderly: 0,
      disabled: 0,
      medical_details: "",
    },
    helpNeeded: [],
    contact: { name: "", phone: "", alternate_contact: "" },
    reporterUid: null,
    isDemo: data.isDemo ?? false,
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

export const ReportsPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { user, isAuthenticated, isCoordinator, loading: authLoading, profileLoading } = useAuth();
  const [liveCases, setLiveCases] = useState<FirestoreCase[]>([]);
  const [extraCases, setExtraCases] = useState<FirestoreCase[]>([]);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [selectedCase, setSelectedCase] = useState<FirestoreCase | null>(null);
  const [statusUpdateMessage, setStatusUpdateMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [triageReason, setTriageReason] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    if (authLoading || profileLoading) {
      return;
    }

    setLoading(true);
    setLoadError(null);
    setExtraCases([]);
    setLastDoc(null);
    setHasMore(false);

    if (isCoordinator) {
      // Verified coordinators read bounded real-time page of private cases
      const unsubscribe = caseService.subscribeToCases(
        (snapshot) => {
          const loaded: FirestoreCase[] = snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FirestoreCase, "id">),
          }));
          setLiveCases(loaded);
          if (snapshot.docs.length >= DEFAULT_CASE_QUERY_LIMIT) {
            setLastDoc(snapshot.docs[snapshot.docs.length - 1]);
            setHasMore(true);
          } else {
            setHasMore(false);
          }
          setLoading(false);
        },
        { limit: DEFAULT_CASE_QUERY_LIMIT },
        (err) => {
          setLoadError(err.message);
          setLoading(false);
        }
      );
      return () => unsubscribe();
    }

    if (isAuthenticated && user) {
      // Authenticated citizens read only their own submitted reports (bounded)
      const unsubscribe = caseService.subscribeToCases(
        (snapshot) => {
          const loaded: FirestoreCase[] = snapshot.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FirestoreCase, "id">),
          }));
          setLiveCases(loaded);
          if (snapshot.docs.length >= DEFAULT_CASE_QUERY_LIMIT) {
            setLastDoc(snapshot.docs[snapshot.docs.length - 1]);
            setHasMore(true);
          } else {
            setHasMore(false);
          }
          setLoading(false);
        },
        { reporterUid: user.uid, limit: DEFAULT_CASE_QUERY_LIMIT },
        (err) => {
          setLoadError(err.message);
          setLoading(false);
        }
      );
      return () => unsubscribe();
    }

    // Unauthenticated visitors read bounded sanitized public projections (Zero PII)
    const unsubscribe = caseService.subscribeToPublicCases(
      (snapshot) => {
        const loaded: FirestoreCase[] = snapshot.docs.map((d) =>
          mapPublicCaseDoc(d.id, d.data() as PublicCaseDoc)
        );
        setLiveCases(loaded);
        if (snapshot.docs.length >= DEFAULT_CASE_QUERY_LIMIT) {
          setLastDoc(snapshot.docs[snapshot.docs.length - 1]);
          setHasMore(true);
        } else {
          setHasMore(false);
        }
        setLoading(false);
      },
      { limit: DEFAULT_CASE_QUERY_LIMIT },
      (err) => {
        setLoadError(err.message);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [authLoading, profileLoading, isCoordinator, isAuthenticated, user]);

  const cases = useMemo(() => {
    if (extraCases.length === 0) return liveCases;
    const seen = new Set(liveCases.map((c) => c.id));
    return [...liveCases, ...extraCases.filter((c) => !seen.has(c.id))];
  }, [liveCases, extraCases]);

  const handleLoadMore = async () => {
    if (!lastDoc || loadingMore) return;
    setLoadingMore(true);
    setLoadError(null);
    try {
      const snapshot = isCoordinator
        ? await caseService.getCases({
            limit: DEFAULT_CASE_QUERY_LIMIT,
            startAfterDoc: lastDoc,
          })
        : isAuthenticated && user
        ? await caseService.getCases({
            reporterUid: user.uid,
            limit: DEFAULT_CASE_QUERY_LIMIT,
            startAfterDoc: lastDoc,
          })
        : await caseService.getPublicCases({
            limit: DEFAULT_CASE_QUERY_LIMIT,
            startAfterDoc: lastDoc,
          });

      const nextItems: FirestoreCase[] = snapshot.docs.map((d) =>
        isCoordinator || (isAuthenticated && user)
          ? { id: d.id, ...(d.data() as Omit<FirestoreCase, "id">) }
          : mapPublicCaseDoc(d.id, d.data() as PublicCaseDoc)
      );

      setExtraCases((prev) => [...prev, ...nextItems]);
      if (snapshot.docs.length >= DEFAULT_CASE_QUERY_LIMIT) {
        setLastDoc(snapshot.docs[snapshot.docs.length - 1]);
        setHasMore(true);
      } else {
        setHasMore(false);
      }
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Failed to load additional reports."
      );
    } finally {
      setLoadingMore(false);
    }
  };

  const formatDigits = (val: number | string) => toBanglaDigits(val, i18n.language);

  // Filtered cases
  const filteredCases = useMemo(() => {
    return cases.filter((c) => {
      // Search
      const searchMatch =
        searchTerm === "" ||
        c.reference.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (c.location?.address_text && c.location.address_text.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (c.originalMessage && c.originalMessage.toLowerCase().includes(searchTerm.toLowerCase()));

      // Status
      const statusMatch = statusFilter === "ALL" || c.status === statusFilter;

      // Priority
      const priorityMatch = priorityFilter === "ALL" || c.priority === priorityFilter;

      // Category
      const categoryMatch = categoryFilter === "ALL" || c.disasterType === categoryFilter;

      return searchMatch && statusMatch && priorityMatch && categoryMatch;
    });
  }, [cases, searchTerm, statusFilter, priorityFilter, categoryFilter]);

  const handleStatusChange = async (newStatus: CaseStatus) => {
    if (!selectedCase || !user || !isCoordinator) return;
    setIsUpdating(true);
    setActionError(null);
    try {
      const reason =
        triageReason.trim() || `Status updated to ${newStatus} via Operations Portal`;
      await caseService.updateCaseStatus(
        selectedCase.id,
        newStatus,
        user.uid,
        "COORDINATOR" as StaffRole,
        reason
      );
      setSelectedCase((prev) => (prev ? { ...prev, status: newStatus } : null));
      setTriageReason("");
      setStatusUpdateMessage(t(`status.${newStatus}`, newStatus));
      setTimeout(() => setStatusUpdateMessage(null), 2500);
    } catch (err: unknown) {
      const errObj = err as { message?: string };
      setActionError(errObj.message || "Failed to update status");
    } finally {
      setIsUpdating(false);
    }
  };

  const handlePriorityChange = async (newPriority: PriorityLevel) => {
    if (!selectedCase || !user || !isCoordinator) return;
    const reason = triageReason.trim();
    if (!reason) {
      setActionError("Please enter a reason before overriding priority.");
      return;
    }
    setIsUpdating(true);
    setActionError(null);
    try {
      await caseService.updateCasePriority(
        selectedCase.id,
        newPriority,
        user.uid,
        "COORDINATOR" as StaffRole,
        reason
      );
      setSelectedCase((prev) =>
        prev
          ? {
              ...prev,
              priority: newPriority,
              priorityOrigin: "HUMAN",
              priorityReason: reason,
            }
          : null
      );
      setTriageReason("");
      setStatusUpdateMessage(t(`priority.${newPriority}`, newPriority));
      setTimeout(() => setStatusUpdateMessage(null), 2500);
    } catch (err: unknown) {
      const errObj = err as { message?: string };
      setActionError(errObj.message || "Failed to update priority");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleVerificationChange = async (newVerification: VerificationStatus) => {
    if (!selectedCase || !user || !isCoordinator) return;
    setIsUpdating(true);
    setActionError(null);
    try {
      await caseService.updateCaseVerification(
        selectedCase.id,
        newVerification,
        user.uid,
        "COORDINATOR" as StaffRole,
        triageReason.trim() || `Verification set to ${newVerification}`
      );
      setSelectedCase((prev) =>
        prev ? { ...prev, verification: newVerification } : null
      );
      setTriageReason("");
      setStatusUpdateMessage(newVerification.replace(/_/g, " "));
      setTimeout(() => setStatusUpdateMessage(null), 2500);
    } catch (err: unknown) {
      const errObj = err as { message?: string };
      setActionError(errObj.message || "Failed to update verification");
    } finally {
      setIsUpdating(false);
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

      {/* Error banner if Firestore subscription failed */}
      {loadError && (
        <div className="bg-critical/10 border border-critical/30 rounded p-4 text-xs text-critical flex items-center gap-2">
          <AlertTriangle size={16} />
          <span>{loadError}</span>
        </div>
      )}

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
              {ALL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {t(`status.${st}`)}
                </option>
              ))}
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
        {loading ? (
          <div className="p-8 text-center text-xs text-ink-muted">
            <div className="animate-spin h-6 w-6 border-2 border-action-orange border-t-transparent rounded-full mx-auto mb-2" />
            <p>{t("common.loading")}</p>
          </div>
        ) : filteredCases.length === 0 ? (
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
                      {item.reference}
                    </td>
                    <td className="py-3 px-4 font-medium">
                      {t(`category.${item.disasterType}`)}
                    </td>
                    <td className="py-3 px-4 text-ink-muted">
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={12} className="text-ink-faint" />
                        <span>{item.location.address_text || (item.location.lat != null && item.location.lng != null ? `${item.location.lat.toFixed(4)}, ${item.location.lng.toFixed(4)}` : "—")}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center font-mono font-medium tabular-nums">
                      {formatDigits(item.peopleAffected?.total === "unknown" ? "—" : (item.peopleAffected?.total ?? 0))}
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
            {hasMore && (
              <div className="p-3 border-t border-border bg-bg/40 flex justify-center">
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="px-4 py-1.5 text-xs font-semibold bg-surface border border-border text-navy-900 rounded hover:bg-bg transition disabled:opacity-50"
                >
                  {loadingMore ? t("common.loadingMore") : t("common.loadMore")}
                </button>
              </div>
            )}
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
                  {selectedCase.reference}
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

            {/* Quick Triage Controls (Coordinators only) */}
            {isCoordinator ? (
              <div className="bg-navy-100 p-3 rounded space-y-3 border border-border">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-navy-900 flex items-center gap-1">
                      <Shield size={13} className="text-action-orange" />
                      <span>{t("reports.updateStatus")}</span>
                    </span>
                    {statusUpdateMessage && (
                      <span className="text-[11px] font-medium text-success inline-flex items-center gap-1">
                        <CheckCircle size={12} />
                        <span>{statusUpdateMessage}</span>
                      </span>
                    )}
                  </div>
                  {actionError && (
                    <div className="text-[11px] text-critical">{actionError}</div>
                  )}
                  <input
                    type="text"
                    value={triageReason}
                    onChange={(e) => setTriageReason(e.target.value)}
                    placeholder="Reason for status/priority change (required for priority override, close, cancel, reopen)"
                    className="w-full py-1 px-2 text-xs bg-surface border border-border rounded text-ink"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {(VALID_STATUS_TRANSITIONS[selectedCase.status] || []).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={isUpdating}
                        onClick={() => handleStatusChange(st)}
                        className="text-xs px-2.5 py-1 rounded transition border bg-surface text-ink hover:bg-bg border-border"
                      >
                        {t(`status.${st}`, st)}
                      </button>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-border/60 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-navy-900 mr-1">
                      {t("reports.colPriority")}:
                    </span>
                    {PRIORITY_LEVELS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        disabled={isUpdating || selectedCase.priority === p}
                        onClick={() => handlePriorityChange(p)}
                        className={`text-[11px] px-2 py-0.5 rounded border transition ${
                          selectedCase.priority === p
                            ? "bg-navy-900 text-surface border-navy-900 font-bold"
                            : "bg-surface text-ink hover:bg-bg border-border"
                        }`}
                      >
                        {t(`priority.${p}`, p)}
                      </button>
                    ))}
                  </div>
                  <div className="pt-1 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-navy-900 mr-1">
                      Verification:
                    </span>
                    {VERIFICATION_STATUSES.map((v) => (
                      <button
                        key={v}
                        type="button"
                        disabled={isUpdating || selectedCase.verification === v}
                        onClick={() => handleVerificationChange(v)}
                        className={`text-[11px] px-2 py-0.5 rounded border transition ${
                          selectedCase.verification === v
                            ? "bg-navy-900 text-surface border-navy-900 font-bold"
                            : "bg-surface text-ink hover:bg-bg border-border"
                        }`}
                      >
                        {v.replace(/_/g, " ")}
                      </button>
                    ))}
                  </div>
                </div>
                <AiAdvisoryPanel
                  caseItem={selectedCase}
                  user={user}
                  isCoordinator={isCoordinator}
                />
              </div>
            ) : null}

            {/* Case Details Body */}
            <div className="space-y-3 text-xs">
              <div>
                <span className="text-ink-faint block">{t("reports.colCategory")}</span>
                <span className="font-medium text-ink">{t(`category.${selectedCase.disasterType}`)}</span>
              </div>

              <div>
                <span className="text-ink-faint block">{t("reports.colLocation")}</span>
                <span className="font-medium text-ink">
                  {selectedCase.location.address_text || (selectedCase.location.lat != null && selectedCase.location.lng != null ? `${selectedCase.location.lat.toFixed(5)}, ${selectedCase.location.lng.toFixed(5)}` : "—")}
                </span>
              </div>

              <div>
                <span className="text-ink-faint block">{t("reports.colAffected")}</span>
                <span className="font-medium font-mono text-ink tabular-nums">
                  {formatDigits(selectedCase.peopleAffected?.total === "unknown" ? "—" : (selectedCase.peopleAffected?.total ?? 0))}
                </span>
              </div>

              <div>
                <span className="text-ink-faint block">{t("form.description")}</span>
                <p className="mt-1 p-2.5 bg-bg rounded text-ink leading-relaxed border border-border">
                  {selectedCase.originalMessage || "—"}
                </p>
              </div>

              {/* Ops Contact (Only visible if contact phone/name is present) */}
              {selectedCase.contact && (selectedCase.contact.name || selectedCase.contact.phone) && (
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border">
                  <div>
                    <span className="text-ink-faint flex items-center gap-1">
                      <User size={12} />
                      <span>{t("reports.reporter")}</span>
                    </span>
                    <span className="font-medium text-ink">{selectedCase.contact.name || t("common.anonymous")}</span>
                  </div>
                  <div>
                    <span className="text-ink-faint flex items-center gap-1">
                      <Phone size={12} />
                      <span>{t("reports.contact")}</span>
                    </span>
                    <span className="font-medium font-mono text-ink">{selectedCase.contact.phone}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="pt-3 border-t border-border flex items-center justify-between">
              {isValidTrackingToken(selectedCase.trackingToken) ? (
                <Link
                  to={`/track?token=${encodeURIComponent(selectedCase.trackingToken.trim())}`}
                  className="inline-flex items-center gap-1 text-xs text-navy-700 hover:text-navy-900 underline"
                >
                  <ExternalLink size={12} />
                  <span>Open Public Tracking View</span>
                </Link>
              ) : (
                <span className="text-[11px] text-ink-faint">
                  {t("track.privacyNotice")}
                </span>
              )}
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
