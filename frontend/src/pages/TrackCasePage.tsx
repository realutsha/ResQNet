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
import { demoDataService } from "../shared/services/demoDataService";
import { EmergencyCase, CaseStatus } from "../shared/types/demo";
import { PriorityBadge, StatusBadge } from "../components/StatusBadge";
import { toBanglaDigits } from "../shared/i18n";

const TIMELINE_STAGES: CaseStatus[] = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "VERIFIED",
  "IN_PROGRESS",
  "RESOLVED",
];

export const TrackCasePage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialId = searchParams.get("id") || "";

  const [inputTrackingId, setInputTrackingId] = useState(initialId);
  const [searchedCase, setSearchedCase] = useState<EmergencyCase | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const performSearch = useCallback(
    (code: string) => {
      const clean = code.trim().toUpperCase();
      if (!clean) {
        setSearchedCase(null);
        setHasSearched(false);
        return;
      }
      setHasSearched(true);
      const found = demoDataService.getCaseByTrackingId(clean);
      setSearchedCase(found || null);
      setSearchParams({ id: clean });
    },
    [setSearchParams]
  );

  useEffect(() => {
    if (initialId) {
      setInputTrackingId(initialId);
      performSearch(initialId);
    }
  }, [initialId, performSearch]);

  useEffect(() => {
    const handleReset = () => {
      if (inputTrackingId) {
        performSearch(inputTrackingId);
      }
    };
    window.addEventListener("resqnet-demo-reset", handleReset);
    return () => window.removeEventListener("resqnet-demo-reset", handleReset);
  }, [inputTrackingId, performSearch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performSearch(inputTrackingId);
  };

  const sampleCodes = ["RQ-7K3M9X", "RQ-4D8N2Y", "RQ-9P1W6V", "RQ-3B5E8K"];

  const formatDigits = (val: number | string) => toBanglaDigits(val, i18n.language);

  // Determine stage index
  const getStageStatus = (stage: CaseStatus, currentStatus: CaseStatus) => {
    const stageIdx = TIMELINE_STAGES.indexOf(stage);
    const currentIdx = TIMELINE_STAGES.indexOf(currentStatus);

    if (currentStatus === "REJECTED") {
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
      <div className="bg-surface border border-border p-4 sm:p-5 rounded-panel space-y-3">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint"
            />
            <input
              type="text"
              value={inputTrackingId}
              onChange={(e) => setInputTrackingId(e.target.value.toUpperCase())}
              placeholder={t("track.inputPlaceholder")}
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm font-mono uppercase bg-bg border border-border rounded text-ink font-semibold tracking-wider focus:border-navy-900"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 bg-navy-900 text-surface px-4 py-2 rounded text-xs sm:text-sm font-semibold hover:bg-navy-700 transition"
          >
            <span>{t("track.button")}</span>
          </button>
        </form>

        {/* Sample Codes for Showcase Evaluators */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-ink-muted">
          <span className="text-[11px] font-medium">{t("track.samplePrompt")}</span>
          {sampleCodes.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setInputTrackingId(code);
                performSearch(code);
              }}
              className="font-mono text-[11px] bg-navy-100 hover:bg-navy-700 hover:text-surface text-navy-900 px-2 py-0.5 rounded transition font-semibold"
            >
              {code}
            </button>
          ))}
        </div>
      </div>

      {/* Privacy Notice Banner */}
      <div className="bg-surface border border-border p-3.5 rounded flex items-start gap-2.5 text-xs text-ink-muted">
        <Shield size={16} className="text-navy-700 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          {t("track.privacyNotice")}
        </p>
      </div>

      {/* Results Section */}
      {hasSearched && (
        <>
          {searchedCase ? (
            <div className="bg-surface border border-border rounded-panel overflow-hidden space-y-6 p-5 sm:p-6">
              {/* Overview Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
                <div>
                  <span className="text-xs text-ink-faint uppercase font-bold tracking-wider">
                    {t("track.caseOverview")}
                  </span>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="font-mono font-bold text-xl text-navy-900">
                      {searchedCase.trackingId}
                    </span>
                    <PriorityBadge priority={searchedCase.priority} />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={searchedCase.status} />
                </div>
              </div>

              {/* Sanitized Public Details (No PII) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-ink-faint block">{t("reports.colCategory")}</span>
                  <span className="font-semibold text-ink mt-0.5 block">
                    {t(`category.${searchedCase.category}`)}
                  </span>
                </div>
                <div>
                  <span className="text-ink-faint block">{t("reports.colLocation")}</span>
                  <span className="font-semibold text-ink mt-0.5 flex items-center gap-1">
                    <MapPin size={12} className="text-ink-faint" />
                    <span>{searchedCase.locationName}</span>
                  </span>
                </div>
                <div>
                  <span className="text-ink-faint block">{t("reports.colAffected")}</span>
                  <span className="font-semibold font-mono text-ink mt-0.5 block tabular-nums">
                    {formatDigits(searchedCase.peopleAffected)}
                  </span>
                </div>
              </div>

              {/* Timeline Progress */}
              <div className="pt-2 border-t border-border space-y-4">
                <h2 className="text-xs font-bold text-navy-900 uppercase tracking-wider">
                  {t("track.timelineTitle")}
                </h2>

                <div className="space-y-4">
                  {TIMELINE_STAGES.map((stage, idx) => {
                    const stageState = getStageStatus(stage, searchedCase.status);
                    const matchingHistory = searchedCase.statusHistory.find(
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
                              {t(`status.${stage}`)}
                            </span>
                            {matchingHistory && (
                              <span className="text-[10px] font-mono text-ink-faint">
                                {new Date(matchingHistory.timestamp).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            )}
                          </div>
                          {matchingHistory?.note && (
                            <p className="text-ink-muted text-[11px] mt-0.5">
                              {matchingHistory.note}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Footer Timestamp */}
              <div className="pt-3 border-t border-border flex items-center justify-between text-[11px] text-ink-faint">
                <span>
                  {t("track.lastUpdated")}: {new Date(searchedCase.updatedAt).toLocaleString()}
                </span>
                <Link to="/map" className="text-navy-700 hover:text-navy-900 underline flex items-center gap-1">
                  <span>View on Incident Map</span>
                  <ArrowRight size={11} />
                </Link>
              </div>
            </div>
          ) : (
            <div className="bg-surface border border-border p-8 rounded-panel text-center space-y-3">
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
