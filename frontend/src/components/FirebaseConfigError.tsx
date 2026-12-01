/**
 * FirebaseConfigError — displayed when Firebase env vars are missing.
 *
 * Follows DESIGN.md tokens: navy-900, ink, action-orange, 6px panel radius,
 * Lucide icons at 20px stroke 1.5, 2px navy-900 focus ring.
 */
import React from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle } from "lucide-react";

interface FirebaseConfigErrorProps {
  errorMessage: string;
}

export const FirebaseConfigError: React.FC<FirebaseConfigErrorProps> = ({
  errorMessage,
}) => {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg px-4 py-8">
      <div
        role="alert"
        className="max-w-lg w-full bg-surface border border-border-strong rounded-[6px] p-6"
      >
        {/* Header */}
        <div className="flex items-start gap-3 mb-4">
          <span className="flex-shrink-0 mt-0.5 text-critical">
            <AlertTriangle size={20} strokeWidth={1.5} aria-hidden="true" />
          </span>
          <h1 className="text-lg font-semibold text-ink leading-snug">
            {t("firebase.configErrorTitle")}
          </h1>
        </div>

        {/* Body */}
        <p className="text-sm text-ink-muted leading-relaxed mb-4">
          {t("firebase.configErrorBody")}
        </p>

        {/* Technical detail */}
        <div className="bg-bg rounded px-3 py-2 border border-border text-xs font-mono text-ink-muted break-all">
          {errorMessage}
        </div>

        {/* Help text */}
        <p className="text-xs text-ink-faint mt-4 leading-relaxed">
          {t("firebase.configErrorHelp")}
        </p>
      </div>
    </div>
  );
};

export default FirebaseConfigError;
