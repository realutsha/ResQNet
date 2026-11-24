import React from "react";
import { useTranslation } from "react-i18next";
import { CaseStatus, PriorityLevel, ResourceStatus } from "../shared/types/demo";

interface PriorityBadgeProps {
  priority: PriorityLevel;
}

export const PriorityBadge: React.FC<PriorityBadgeProps> = ({ priority }) => {
  const { t } = useTranslation();

  const styles: Record<PriorityLevel, string> = {
    CRITICAL: "bg-critical text-surface font-bold",
    HIGH: "bg-action-orange text-surface font-semibold",
    MEDIUM: "bg-warning text-surface font-medium",
    LOW: "bg-navy-100 text-navy-900 font-medium",
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs rounded uppercase tracking-wider ${styles[priority]}`}
    >
      {t(`priority.${priority}`)}
    </span>
  );
};

interface StatusBadgeProps {
  status: CaseStatus;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const { t } = useTranslation();

  const styles: Record<CaseStatus, string> = {
    SUBMITTED: "bg-navy-100 text-navy-900 border border-border-strong",
    UNDER_REVIEW: "bg-warning/20 text-warning border border-warning",
    VERIFIED: "bg-info/20 text-info border border-info",
    IN_PROGRESS: "bg-action-orange/20 text-action-orange border border-action-orange font-semibold",
    RESOLVED: "bg-success/20 text-success border border-success",
    REJECTED: "bg-ink-faint/20 text-ink-muted border border-border",
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 text-xs rounded font-medium ${styles[status]}`}
    >
      {t(`status.${status}`)}
    </span>
  );
};

interface ResourceStatusBadgeProps {
  status: ResourceStatus;
}

export const ResourceStatusBadge: React.FC<ResourceStatusBadgeProps> = ({ status }) => {
  const { t } = useTranslation();

  const styles: Record<ResourceStatus, string> = {
    AVAILABLE: "bg-success/20 text-success border border-success",
    ASSIGNED: "bg-action-orange/20 text-action-orange border border-action-orange",
    MAINTENANCE: "bg-warning/20 text-warning border border-warning",
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 text-xs rounded font-medium ${styles[status]}`}
    >
      {t(`resourceStatus.${status}`)}
    </span>
  );
};
