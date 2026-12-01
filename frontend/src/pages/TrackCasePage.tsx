import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Search,
  CheckCircle2,
  Clock,
  Shield,
  MapPin,
  AlertCircle,
  ArrowRight,
} from "lucide-react";
import { caseService } from "../shared/services/caseService";
import { PublicTrackingDoc, CaseStatus } from "../shared/types/case";
import { StatusBadge } from "../components/StatusBadge";

const TIMELINE_STAGES: CaseStatus[] = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "VERIFIED",
  "IN_PROGRESS",
  "CLOSED",
];

export const TrackCasePage: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialToken = searchParams.get("token") || searchParams.get("id") || "";

  const [inputToken, setInputToken] = useState(initialToken);
  const [searchedRecord, setSearchedRecord] = useState<PublicTrackingDoc | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const performSearch = useCallback(
    async (tokenToSearch: string) => {
      const cleanToken = tokenToSearch.trim();
      if (!cleanToken) {
        setSearchedRecord(null);
        setHasSearched(false);
        setSearchError(null);
        return;
      }

      setLoading(true);
      setHasSearched(true);
      setSearchError(null);

      try {
        const found = await caseService.getPublicTracking(cleanToken);
        setSearchedRecord(found);
        setSearchParams({ token: cleanToken });
      } catch (err) {
        console.error("[TrackCasePage] Search error:", err);
        setSearchedRecord(null);
        setSearchError(
          err instanceof Error
            ? err.message
            : "Failed to retrieve public tracking record from Cloud Firestore."
        );
      } finally {
        setLoading(false);
      }
    },
    [setSearchParams]
  );

  useEffect(() => {
    if (initialToken) {
      setInputToken(initialToken);
      performSearch(initialToken);
    }
  }, [initialToken, performSearch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performSearch(inputToken);
  };

  // Determine stage progression
  const getStageStatus = (stage: CaseStatus, currentStatus: CaseStatus) => {
    const stageIdx = TIMELINE_STAGES.indexOf(stage);
    const currentIdx = TIMELINE_STAGES.indexOf(currentStatus);

    if (currentStatus === "CANCELLED") {
      return stage === "SUBMITTED" ? "completed" : "unreached";
    }

    if (stageIdx < currentIdx) return "completed";
    if (stageIdx === currentIdx) return "current";
    return "unreached";
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="border-b border-border pb-4">
        <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
          {t("track.title")}
        </h1>
        <p className="text-xs sm:text-sm text-ink-muted mt-1">
          {t("track.subtitle")}
        </p>
      </div>

      {/* Tracking Input Card */}
      <div className="bg-surface border border-border p-4 sm:p-5 rounded-[6px] space-y-3">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint"
            />
            <input
              type="text"
              value={inputToken}
              onChange={(e) => setInputToken(e.target.value)}
              placeholder="Enter your 24-character tracking token..."
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm font-mono bg-bg border border-border rounded text-ink font-semibold tracking-wider focus:border-navy-900"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 bg-navy-900 text-surface px-4 py-2 rounded text-xs sm:text-sm font-semibold hover:bg-navy-700 transition disabled:opacity-50"
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-surface border-t-transparent rounded-full animate-spin" />
            ) : (
              <span>{t("track.button")}</span>
            )}
          </button>
        </form>

        <p className="text-[11px] text-ink-faint">
          Enter the secure 24-character token provided when your emergency report was submitted.
        </p>
      </div>

      {/* Privacy Notice Banner — Non-negotiable Invariant: Zero PII Exposed */}
      <div className="bg-surface border border-border p-3.5 rounded flex items-start gap-2.5 text-xs text-ink-muted">
        <Shield size={16} className="text-navy-700 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          {t("track.privacyNotice")}
        </p>
      </div>

      {/* Search Error Notice */}
      {searchError && (
        <div className="bg-critical/10 border border-critical/30 p-3.5 rounded flex items-start gap-2.5 text-xs text-critical">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span>{searchError}</span>
        </div>
      )}

      {/* Results Section */}
      {hasSearched && !loading && (
        <>
          {searchedRecord ? (
            <div className="bg-surface border border-border rounded-[6px] overflow-hidden space-y-6 p-5 sm:p-6">
              {/* Overview Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
                <div>
                  <span className="text-xs text-ink-faint uppercase font-bold tracking-wider">
                    {t("track.caseOverview")}
                  </span>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="font-mono font-bold text-xl text-navy-900">
                      {searchedRecord.reference}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={searchedRecord.status} />
                </div>
              </div>

              {/* Sanitized Public Details (Zero PII - Name, Phone, Medical Details strictly omitted) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-ink-faint block">{t("reports.colCategory")}</span>
                  <span className="font-semibold text-ink mt-0.5 block">
                    {t(`category.${searchedRecord.disasterType}`, searchedRecord.disasterType)}
                  </span>
                </div>
                <div>
                  <span className="text-ink-faint block">{t("reports.colLocation")}</span>
                  <span className="font-semibold text-ink mt-0.5 flex items-center gap-1">
                    <MapPin size={12} className="text-ink-faint" />
                    <span>{searchedRecord.district || "Bangladesh"}</span>
                  </span>
                </div>
                <div>
                  <span className="text-ink-faint block">Current Status</span>
                  <span className="font-semibold text-navy-900 mt-0.5 block">
                    {searchedRecord.status}
                  </span>
                </div>
              </div>

              {/* Public Timeline Progress */}
              <div className="pt-2 border-t border-border space-y-4">
                <h2 className="text-xs font-bold text-navy-900 uppercase tracking-wider">
                  {t("track.timelineTitle")}
                </h2>

                <div className="space-y-4">
                  {TIMELINE_STAGES.map((stage, idx) => {
                    const stageState = getStageStatus(stage, searchedRecord.status);
                    const matchingHistory = searchedRecord.timeline?.find(
                      (h) => h.status === stage
                    );

                    return (
                      <div key={stage} className="flex items-start gap-3 relative">
                        {/* Connecting Line */}
                        {idx < TIMELINE_STAGES.length - 1 && (
                          <div
                            className={`absolute left-3 top-6 w-0.5 h-8 -ml-px ${
                              stageState === "completed"
                                ? "bg-navy-900"
                                : "bg-border"
                            }`}
                          />
                        )}

                        {/* Icon Node */}
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 z-10 text-xs font-semibold ${
                            stageState === "completed"
                              ? "bg-navy-900 text-surface"
                              : stageState === "current"
                              ? "bg-action-orange text-surface ring-4 ring-action-orange/20"
                              : "bg-bg text-ink-faint border border-border"
                          }`}
                        >
                          {stageState === "completed" ? (
                            <CheckCircle2 size={14} />
                          ) : (
                            <Clock size={12} />
                          )}
                        </div>

                        {/* Content */}
                        <div className="flex-1 text-xs">
                          <div className="flex items-center justify-between">
                            <span
                              className={`font-semibold ${
                                stageState === "current"
                                  ? "text-action-orange"
                                  : stageState === "completed"
                                  ? "text-navy-900"
                                  : "text-ink-faint"
                              }`}
                            >
                              {t(`status.${stage}`, stage)}
                            </span>
                            {matchingHistory?.timestamp && (
                              <span className="text-[10px] font-mono text-ink-faint">
                                {new Date(
                                  matchingHistory.timestamp.toMillis()
                                ).toLocaleString([], {
                                  month: "short",
                                  day: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Footer Timestamp */}
              <div className="pt-3 border-t border-border flex items-center justify-between text-[11px] text-ink-faint">
                <span>
                  {t("track.lastUpdated")}:{" "}
                  {searchedRecord.lastUpdatedAt
                    ? new Date(searchedRecord.lastUpdatedAt.toMillis()).toLocaleString()
                    : "Recent"}
                </span>
                <Link to="/map" className="text-navy-700 hover:text-navy-900 underline flex items-center gap-1">
                  <span>View on Incident Map</span>
                  <ArrowRight size={11} />
                </Link>
              </div>
            </div>
          ) : (
            <div className="bg-surface border border-border p-8 rounded-[6px] text-center space-y-3">
              <div className="w-10 h-10 bg-warning/20 text-warning rounded-full flex items-center justify-center mx-auto">
                <AlertCircle size={22} />
              </div>
              <h2 className="text-sm font-bold text-navy-900">
                {t("track.notFoundTitle")}
              </h2>
              <p className="text-xs text-ink-muted max-w-sm mx-auto leading-relaxed">
                {t("track.notFoundMessage")}
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default TrackCasePage;
