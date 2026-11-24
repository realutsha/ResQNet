import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Filter, Phone, MapPin } from "lucide-react";
import { demoDataService } from "../shared/services/demoDataService";
import { DemoResource } from "../shared/types/demo";
import { ResourceStatusBadge } from "../components/StatusBadge";

export const ResourcesPage: React.FC = () => {
  const { t } = useTranslation();
  const [resources, setResources] = useState<DemoResource[]>([]);
  const [typeFilter, setTypeFilter] = useState<string>("ALL");

  const loadData = () => {
    setResources(demoDataService.getResources());
  };

  useEffect(() => {
    loadData();
    const handleReset = () => loadData();
    window.addEventListener("resqnet-demo-reset", handleReset);
    return () => window.removeEventListener("resqnet-demo-reset", handleReset);
  }, []);

  const filteredResources = resources.filter((res) => {
    if (typeFilter === "ALL") return true;
    return res.type === typeFilter;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
              {t("resources.title")}
            </h1>
            <span className="bg-warning/20 border border-warning text-warning text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded">
              {t("resources.previewBadge")}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-ink-muted mt-1">
            {t("resources.subtitle")}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-surface border border-border p-4 rounded-panel flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Filter size={14} className="text-ink-muted" />
          <span className="text-xs font-semibold text-navy-900">{t("resources.filterType")}:</span>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="py-1 px-2.5 text-xs bg-bg border border-border rounded text-ink"
            aria-label={t("resources.filterType")}
          >
            <option value="ALL">{t("reports.all")}</option>
            <option value="boat">{t("resourceType.boat")}</option>
            <option value="ambulance">{t("resourceType.ambulance")}</option>
            <option value="medical_team">{t("resourceType.medical_team")}</option>
            <option value="relief_supplies">{t("resourceType.relief_supplies")}</option>
            <option value="rescue_team">{t("resourceType.rescue_team")}</option>
          </select>
        </div>

        <span className="text-xs text-ink-muted">
          Showing {filteredResources.length} resources
        </span>
      </div>

      {/* Inventory Table */}
      <div className="bg-surface border border-border rounded-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-bg border-b border-border text-ink-muted uppercase font-semibold text-[11px]">
                <th className="py-2.5 px-4">{t("resources.colName")}</th>
                <th className="py-2.5 px-4">{t("resources.colType")}</th>
                <th className="py-2.5 px-4">{t("resources.colLocation")}</th>
                <th className="py-2.5 px-4">{t("resources.colCapacity")}</th>
                <th className="py-2.5 px-4">{t("resources.colStatus")}</th>
                <th className="py-2.5 px-4">{t("resources.colContact")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredResources.map((item) => (
                <tr key={item.id} className="hover:bg-bg/60 transition">
                  <td className="py-3 px-4 font-semibold text-navy-900">
                    {item.name}
                  </td>
                  <td className="py-3 px-4 font-medium text-ink">
                    {t(`resourceType.${item.type}`)}
                  </td>
                  <td className="py-3 px-4 text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={12} className="text-ink-faint" />
                      <span>{item.location}</span>
                    </span>
                  </td>
                  <td className="py-3 px-4 text-ink font-mono text-[11px]">
                    {item.capacity}
                  </td>
                  <td className="py-3 px-4">
                    <ResourceStatusBadge status={item.status} />
                  </td>
                  <td className="py-3 px-4 text-ink-muted font-mono text-[11px]">
                    <span className="inline-flex items-center gap-1">
                      <Phone size={11} className="text-ink-faint" />
                      <span>{item.contactPerson}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ResourcesPage;
