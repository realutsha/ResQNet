import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import L from "leaflet";
import {
  MapPin,
  Filter,
  Users,
  Search,
} from "lucide-react";
import { demoDataService } from "../shared/services/demoDataService";
import { EmergencyCase, PriorityLevel } from "../shared/types/demo";
import { PriorityBadge, StatusBadge } from "../components/StatusBadge";
import { toBanglaDigits } from "../shared/i18n";

export const MapPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [cases, setCases] = useState<EmergencyCase[]>([]);
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());

  const loadData = () => {
    setCases(demoDataService.getCases());
  };

  useEffect(() => {
    loadData();
    const handleReset = () => loadData();
    window.addEventListener("resqnet-demo-reset", handleReset);
    return () => window.removeEventListener("resqnet-demo-reset", handleReset);
  }, []);

  const formatDigits = (val: number | string) => toBanglaDigits(val, i18n.language);

  // Filter cases
  const filteredCases = cases.filter((c) => {
    const priorityMatch = priorityFilter === "ALL" || c.priority === priorityFilter;
    const categoryMatch = categoryFilter === "ALL" || c.category === categoryFilter;
    return priorityMatch && categoryMatch;
  });

  // Priority color for marker (Tailwind CSS classes)
  const getMarkerColorClass = (priority: PriorityLevel) => {
    switch (priority) {
      case "CRITICAL":
        return "bg-critical";
      case "HIGH":
        return "bg-action-orange";
      case "MEDIUM":
        return "bg-warning";
      case "LOW":
      default:
        return "bg-navy-900";
    }
  };

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // Bangladesh center [23.6850, 90.3563]
    const map = L.map(mapContainerRef.current, {
      center: [23.6850, 90.3563],
      zoom: 7,
      minZoom: 6,
      maxZoom: 18,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Update Markers when cases or filters change
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Clear existing markers
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current.clear();

    filteredCases.forEach((item) => {
      const colorClass = getMarkerColorClass(item.priority);
      const customIcon = L.divIcon({
        className: "resqnet-map-marker",
        html: `
          <div style="
            width: 22px;
            height: 22px;
            border-radius: 9999px;
            display: flex;
            align-items: center;
            justify-content: center;
            border: 2px solid white;
            cursor: pointer;
          " class="${colorClass}">
            <div style="width: 6px; height: 6px; background-color: white; border-radius: 9999px;"></div>
          </div>
        `,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
        popupAnchor: [0, -11],
      });

      const popupHtml = `
        <div class="font-sans text-xs min-w-[180px] p-0.5">
          <div class="flex justify-between items-center mb-1">
            <strong class="text-navy-900 font-mono">${item.trackingId}</strong>
            <span class="text-[10px] font-bold uppercase text-ink-muted">${item.priority}</span>
          </div>
          <div class="text-ink font-semibold mb-0.5">${item.locationName}</div>
          <div class="text-ink-muted text-[11px] mb-1.5">${item.category.toUpperCase()} &bull; ${item.peopleAffected} people</div>
          <a href="/track?id=${item.trackingId}" class="inline-block text-[11px] text-navy-700 underline font-semibold">Track Request &rarr;</a>
        </div>
      `;

      const marker = L.marker([item.latitude, item.longitude], { icon: customIcon })
        .addTo(map)
        .bindPopup(popupHtml);

      marker.on("click", () => {
        setSelectedCaseId(item.id);
      });

      markersRef.current.set(item.id, marker);
    });
  }, [filteredCases]);

  const handleSelectCase = (item: EmergencyCase) => {
    setSelectedCaseId(item.id);
    const map = mapInstanceRef.current;
    if (map) {
      map.flyTo([item.latitude, item.longitude], 11, { duration: 1.2 });
      const marker = markersRef.current.get(item.id);
      if (marker) {
        marker.openPopup();
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
            {t("map.title")}
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted mt-1">
            {t("map.subtitle")}
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-ink bg-surface border border-border px-3 py-1.5 rounded">
          <span className="font-semibold text-navy-900">{t("map.legend")}:</span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-critical" />
            <span>{t("priority.CRITICAL")}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-action-orange" />
            <span>{t("priority.HIGH")}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-warning" />
            <span>{t("priority.MEDIUM")}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-navy-900" />
            <span>{t("priority.LOW")}</span>
          </span>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-surface border border-border p-3 rounded-panel flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter size={14} className="text-ink-muted" />
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="py-1 px-2.5 text-xs bg-bg border border-border rounded text-ink"
              aria-label={t("reports.filterPriority")}
            >
              <option value="ALL">{t("reports.filterPriority")}: {t("reports.all")}</option>
              <option value="CRITICAL">{t("priority.CRITICAL")}</option>
              <option value="HIGH">{t("priority.HIGH")}</option>
              <option value="MEDIUM">{t("priority.MEDIUM")}</option>
              <option value="LOW">{t("priority.LOW")}</option>
            </select>
          </div>

          <div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="py-1 px-2.5 text-xs bg-bg border border-border rounded text-ink"
              aria-label={t("reports.filterCategory")}
            >
              <option value="ALL">{t("reports.filterCategory")}: {t("reports.all")}</option>
              <option value="flood">{t("category.flood")}</option>
              <option value="fire">{t("category.fire")}</option>
              <option value="cyclone">{t("category.cyclone")}</option>
              <option value="landslide">{t("category.landslide")}</option>
              <option value="medical">{t("category.medical")}</option>
            </select>
          </div>
        </div>

        <span className="text-xs text-ink-muted">
          {formatDigits(filteredCases.length)} {t("map.activeIncidents")}
        </span>
      </div>

      {/* Main Map + Incidents Sidebar Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Map Container */}
        <div className="lg:col-span-2 bg-surface border border-border rounded-panel overflow-hidden h-[480px] relative z-10">
          <div ref={mapContainerRef} className="w-full h-full" />
        </div>

        {/* Incidents List Pane */}
        <div className="bg-surface border border-border rounded-panel flex flex-col h-[480px]">
          <div className="p-3 border-b border-border bg-bg/60">
            <h2 className="text-xs font-bold text-navy-900 uppercase tracking-wider">
              {t("map.activeIncidents")} ({formatDigits(filteredCases.length)})
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-border p-2 space-y-1">
            {filteredCases.map((item) => (
              <div
                key={item.id}
                onClick={() => handleSelectCase(item)}
                className={`p-2.5 rounded cursor-pointer transition text-xs ${
                  selectedCaseId === item.id
                    ? "bg-navy-100 border border-navy-700/40"
                    : "hover:bg-bg border border-transparent"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-navy-900">
                    {item.trackingId}
                  </span>
                  <PriorityBadge priority={item.priority} />
                </div>

                <div className="font-medium text-ink mt-1 flex items-center gap-1">
                  <MapPin size={12} className="text-ink-faint shrink-0" />
                  <span className="truncate">{item.locationName}</span>
                </div>

                <div className="flex items-center justify-between text-[11px] text-ink-muted mt-2">
                  <span className="flex items-center gap-1 font-mono tabular-nums">
                    <Users size={12} className="text-ink-faint" />
                    <span>{formatDigits(item.peopleAffected)} people</span>
                  </span>
                  <StatusBadge status={item.status} />
                </div>

                <div className="mt-2 pt-1 border-t border-border flex items-center justify-between">
                  <span className="text-[10px] text-ink-faint font-mono">
                    {item.latitude.toFixed(3)}, {item.longitude.toFixed(3)}
                  </span>
                  <Link
                    to={`/track?id=${item.trackingId}`}
                    onClick={(e) => e.stopPropagation()}
                    className="text-[11px] text-navy-700 hover:text-navy-900 underline font-medium inline-flex items-center gap-0.5"
                  >
                    <Search size={10} />
                    <span>{t("common.search")}</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default MapPage;
