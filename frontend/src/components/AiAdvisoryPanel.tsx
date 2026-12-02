import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Sparkles, AlertTriangle, Info, ShieldAlert } from "lucide-react";
import { User } from "firebase/auth";
import { FirestoreCase } from "../shared/types/case";
import {
  aiAdvisoryService,
  AiAdvisoryClientError,
  AiAdvisoryResult,
  AI_UNAVAILABLE_MESSAGE,
} from "../shared/services/aiAdvisoryService";

interface AiAdvisoryPanelProps {
  caseItem: Pick<FirestoreCase, "id" | "originalMessage">;
  user: User | null;
  isCoordinator: boolean;
}

export const AiAdvisoryPanel: React.FC<AiAdvisoryPanelProps> = ({
  caseItem,
  user,
  isCoordinator,
}) => {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AiAdvisoryResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setResult(null);
    setErrorMessage(null);
    setLoading(false);
  }, [caseItem.id]);

  if (!isCoordinator || !user) {
    return null;
  }

  const handleAnalyze = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const advisory = await aiAdvisoryService.analyzeCaseDescription(
        caseItem,
        user,
        isCoordinator
      );
      setResult(advisory);
    } catch (err) {
      setResult(null);
      if (err instanceof AiAdvisoryClientError && err.code === "DESCRIPTION_TOO_SHORT") {
        setErrorMessage(t("ai.descriptionTooShort", err.message));
      } else {
        setErrorMessage(t("ai.unavailable", AI_UNAVAILABLE_MESSAGE));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-bg border border-border rounded p-3 space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-navy-900">
          <Sparkles size={14} className="text-action-orange shrink-0" />
          <span>{t("ai.title")}</span>
        </div>
        <button
          type="button"
          onClick={handleAnalyze}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-navy-900 text-surface rounded text-[11px] font-semibold hover:bg-navy-700 transition disabled:opacity-50"
        >
          {loading ? (
            <>
              <span className="w-3 h-3 border-2 border-surface border-t-transparent rounded-full animate-spin" />
              <span>{t("ai.analyzing")}</span>
            </>
          ) : (
            <span>{t("ai.analyzeButton")}</span>
          )}
        </button>
      </div>

      <p className="text-[11px] text-ink-muted">{t("ai.privacyNote")}</p>

      {errorMessage && (
        <div
          role="status"
          className="bg-warning/10 border border-warning/30 p-2.5 rounded text-[11px] text-navy-900 flex items-start gap-2"
        >
          <AlertTriangle size={14} className="text-warning shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {result && (
        <div className="bg-surface border border-border rounded p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-action-orange">
              {t("ai.advisoryBadge")}
            </span>
            <span className="text-[10px] font-mono text-ink-faint">
              {result.model}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
            <div>
              <span className="text-ink-faint block">{t("ai.suggestedCategory")}</span>
              <span className="font-semibold text-navy-900">
                {result.suggested_category}
              </span>{" "}
              <span className="text-[10px] text-ink-muted font-mono">
                ({result.category_provenance})
              </span>
            </div>
            <div>
              <span className="text-ink-faint block">{t("ai.suggestedUrgency")}</span>
              <span className="font-semibold text-navy-900">
                {result.suggested_taxonomy.urgency_recommendation}
              </span>{" "}
              <span className="text-[10px] text-ink-muted font-mono">
                ({result.suggested_taxonomy.urgency_provenance})
              </span>
            </div>
            <div>
              <span className="text-ink-faint block">{t("ai.casualtyCount")}</span>
              <span className="font-semibold font-mono text-navy-900">
                {result.extracted_casualty_count.value === null
                  ? t("ai.unknownValue")
                  : result.extracted_casualty_count.value}
              </span>{" "}
              <span className="text-[10px] text-ink-muted font-mono">
                ({result.extracted_casualty_count.provenance})
              </span>
            </div>
          </div>

          <div>
            <span className="text-ink-faint text-[11px] block">{t("ai.summaryLabel")}</span>
            <p className="text-ink text-xs leading-relaxed mt-0.5">
              {result.incident_summary}
            </p>
          </div>

          {result.reasoning && (
            <div>
              <span className="text-ink-faint text-[11px] block">{t("ai.reasoningLabel")}</span>
              <p className="text-ink-muted text-[11px] leading-relaxed mt-0.5">
                {result.reasoning}
              </p>
            </div>
          )}

          {result.suggested_resources.length > 0 && (
            <div>
              <span className="text-ink-faint text-[11px] block">
                {t("ai.suggestedResources")}
              </span>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {result.suggested_resources.map((res) => (
                  <span
                    key={res}
                    className="px-2 py-0.5 bg-navy-100 text-navy-900 border border-border rounded text-[10px] font-medium"
                  >
                    {res.replace(/_/g, " ")}
                  </span>
                ))}
              </div>
            </div>
          )}

          {result.missing_information.length > 0 && (
            <div>
              <span className="text-ink-faint text-[11px] flex items-center gap-1">
                <Info size={11} />
                <span>{t("ai.missingInfoLabel")}</span>
              </span>
              <ul className="list-disc list-inside text-[11px] text-ink-muted mt-0.5">
                {result.missing_information.map((m, idx) => (
                  <li key={idx}>{m}</li>
                ))}
              </ul>
            </div>
          )}

          {result.uncertainty_indicators.length > 0 && (
            <div>
              <span className="text-ink-faint text-[11px] block">
                {t("ai.uncertaintyLabel")}
              </span>
              <ul className="list-disc list-inside text-[11px] text-ink-muted mt-0.5">
                {result.uncertainty_indicators.map((u, idx) => (
                  <li key={idx}>{u}</li>
                ))}
              </ul>
            </div>
          )}

          {result.safety_warnings.length > 0 && (
            <div className="bg-critical/10 border border-critical/30 p-2 rounded text-[11px] text-critical flex items-start gap-1.5">
              <ShieldAlert size={13} className="shrink-0 mt-0.5" />
              <div>
                {result.safety_warnings.map((w, idx) => (
                  <p key={idx}>{w}</p>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AiAdvisoryPanel;
