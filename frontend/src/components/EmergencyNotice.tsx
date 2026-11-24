import React from "react";
import { useTranslation } from "react-i18next";
import { PhoneCall } from "lucide-react";

export const EmergencyNotice: React.FC = () => {
  const { t } = useTranslation();

  return (
    <footer className="border-t border-border bg-surface py-3 px-4 text-center text-xs text-ink-muted flex items-center justify-center gap-2">
      <PhoneCall size={16} strokeWidth={1.5} className="text-action-orange" aria-hidden="true" />
      <span>{t("app.emergencyNotice")}</span>
    </footer>
  );
};

export default EmergencyNotice;
