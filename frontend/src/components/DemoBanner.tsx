import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, RefreshCw, Check } from "lucide-react";
import { demoDataService } from "../shared/services/demoDataService";

interface DemoBannerProps {
  show?: boolean;
  onReset?: () => void;
}

export const DemoBanner: React.FC<DemoBannerProps> = ({ show = true, onReset }) => {
  const { t } = useTranslation();
  const [resetSuccess, setResetSuccess] = useState(false);

  if (!show) {
    return null;
  }

  const handleReset = () => {
    demoDataService.resetDemoData();
    window.dispatchEvent(new CustomEvent("resqnet-demo-reset"));
    if (onReset) {
      onReset();
    }
    setResetSuccess(true);
    setTimeout(() => {
      setResetSuccess(false);
    }, 2500);
  };

  return (
    <div
      role="banner"
      className="bg-navy-900 text-surface text-xs font-medium py-1.5 px-4 flex flex-wrap items-center justify-between gap-2 border-b border-navy-700"
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center gap-1 bg-action-orange text-surface px-1.5 py-0.5 rounded font-bold uppercase tracking-wider text-[10px]">
          <AlertTriangle size={12} strokeWidth={2} aria-hidden="true" />
          <span>Demo</span>
        </span>
        <span className="text-surface font-normal">
          {t("status.demoBanner")}
        </span>
      </div>

      <div className="flex items-center gap-2">
        {resetSuccess ? (
          <span className="inline-flex items-center gap-1 text-success bg-surface px-2 py-0.5 rounded text-[11px] font-medium">
            <Check size={12} strokeWidth={2.5} />
            {t("status.resetSuccess")}
          </span>
        ) : (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 bg-surface/10 hover:bg-surface/20 text-surface border border-surface/30 px-2 py-0.5 rounded transition text-[11px]"
            title="Reset demo cases and resources to initial state"
          >
            <RefreshCw size={11} strokeWidth={2} />
            <span>{t("status.resetDemoData")}</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default DemoBanner;
