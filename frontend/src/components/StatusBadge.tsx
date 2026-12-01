import React from "react";
import { useTranslation } from "react-i18next";
import { CaseStatus, PriorityLevel } from "../shared/types/case";
import { ResourceStatus } from "../shared/types/resource";

interface PriorityBadgeProps {
  priority: PriorityLevel | string;
}

export const PriorityBadge: React.FC<PriorityBadgeProps> = ({ priority }) => {
  const { t } = useTranslation();

  const styles: Record<string, string> = {
    CRITICAL: "bg-critical text-surface font-bold",
    HIGH: "bg-action-orange text-surface font-semibold",
    MEDIUM: "bg-warning text-surface font-medium",
    LOW: "bg-navy-100 text-navy-900 font-medium",
    UNASSESSED: "bg-bg text-ink-muted border border-border border-dashed font-medium",
  };

  const style = styles[priority] || styles.UNASSESSED;

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs rounded uppercase tracking-wider ${style}`}
    >
      {t(`priority.${priority}`, priority)}
    </span>
  );
};

interface StatusBadgeProps {
  status: CaseStatus | string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const { t } = useTranslation();

  const styles: Record<string, string> = {
    SUBMITTED: "bg-navy-100 text-navy-900 border border-border-strong",
    UNDER_REVIEW: "bg-warning/20 text-warning border border-warning",
    REVIEW_REQUIRED: "bg-warning/30 text-warning border border-warning font-medium",
    VERIFIED: "bg-info/20 text-info border border-info",
    ASSIGNED: "bg-navy-100 text-navy-700 border border-navy-700/40 font-medium",
    IN_PROGRESS: "bg-action-orange/20 text-action-orange border border-action-orange font-semibold",
    ASSISTANCE_DELIVERED: "bg-success/20 text-success border border-success font-medium",
    CLOSED: "bg-bg text-ink-muted border border-border font-medium",
    REOPENED: "bg-action-orange/10 text-action-orange border border-action-orange/40 font-medium",
    CANCELLED: "bg-bg text-ink-faint border border-border line-through",
    RESOLVED: "bg-success/20 text-success border border-success",
    REJECTED: "bg-ink-faint/20 text-ink-muted border border-border",
  };

  const style = styles[status] || "bg-bg text-ink-muted border border-border";

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 text-xs rounded font-medium ${style}`}
    >
      {t(`status.${status}`, status)}
    </span>
  );
};

interface ResourceStatusBadgeProps {
  status: ResourceStatus | string;
}

export const ResourceStatusBadge: React.FC<ResourceStatusBadgeProps> = ({ status }) => {
  const { t } = useTranslation();

  const styles: Record<string, string> = {
    CONFIRMED: "bg-success/20 text-success border border-success",
    AVAILABLE: "bg-success/20 text-success border border-success",
    ASSIGNED: "bg-action-orange/20 text-action-orange border border-action-orange",
    RECHECK: "bg-warning/20 text-warning border border-warning",
    MAINTENANCE: "bg-warning/20 text-warning border border-warning",
    UNAVAILABLE: "bg-bg text-ink-faint border border-border",
  };

  const style = styles[status] || "bg-bg text-ink-muted border border-border";

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 text-xs rounded font-medium ${style}`}
    >
      {t(`resourceStatus.${status}`, status)}
    </span>
  );
};
