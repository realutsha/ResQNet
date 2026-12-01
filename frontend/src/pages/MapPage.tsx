import React, { useState, useEffect, useRef, useMemo } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import L from "leaflet";
import {
  MapPin,
  Filter,
  Users,
  Search,
  AlertCircle,
  AlertTriangle,
} from "lucide-react";
import { caseService } from "../shared/services/caseService";
import { FirestoreCase, PublicCaseDoc } from "../shared/types/case";
import { PriorityBadge, StatusBadge } from "../components/StatusBadge";
import { toBanglaDigits } from "../shared/i18n";
import {
  escapeHtml,
  isValidTrackingToken,
  resolveSafeMapTileUrl,
} from "../shared/utils/sanitize";

const MAP_INCIDENTS_LIMIT = 100;

export const MapPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [cases, setCases] = useState<FirestoreCase[]>([]);
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tileError, setTileError] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => {
    setLoading(true);
    setError(null);

    // Subscribe to sanitized public case projections for map markers (Zero PII)
    const unsubscribe = caseService.subscribeToPublicCases(
      (snapshot) => {
        const loaded: FirestoreCase[] = snapshot.docs.map((d) => {
          const data = d.data() as PublicCaseDoc;
          return {
            id: d.id,
            reference: data.reference,
            clientSubmissionId: "",
            trackingToken: "",
            disasterType: data.disasterType,
            originalMessage: "",
            status: data.status,
            priority: data.priority,
            priorityOrigin: "SYSTEM",
            priorityReason: "",
            verification: data.verification,
            location: {
              lat: data.lat,
              lng: data.lng,
              geohash: null,
              source: "GPS",
              accuracy_m: null,
              division: data.division,
              district: data.district,
              upazila: "",
              union: "",
              address_text: data.district ? `${data.district}, ${data.division}` : "",
              landmark: "",
            },
            peopleAffected: {
              total: data.peopleAffectedCount,
              children: 0,
              elderly: 0,
              disabled: 0,
              medical_details: "",
            },
            helpNeeded: [],
            contact: { name: "", phone: "", alternate_contact: "" },
            reporterUid: null,
            isDemo: data.isDemo ?? false,
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          } as FirestoreCase;
        });
        setCases(loaded);
        setLoading(false);
      },
      { limit: MAP_INCIDENTS_LIMIT },
      (err) => {
        setError(err.message || tRef.current("map.loadError"));
        setLoading(false);
      }
    );

    return () => {
      unsubscribe();
    };
  }, []);

  const formatDigits = (val: number | string) => toBanglaDigits(val, i18n.language);

  // Filter cases with valid coordinates
  const filteredCases = useMemo(() => {
    return cases
      .filter(
        (c) =>
          typeof c.location?.lat === "number" &&
          typeof c.location?.lng === "number" &&
          !isNaN(c.location.lat) &&
          !isNaN(c.location.lng)
      )
      .filter((c) => {
        const priorityMatch = priorityFilter === "ALL" || c.priority === priorityFilter;
        const categoryMatch = categoryFilter === "ALL" || c.disasterType === categoryFilter;
        return priorityMatch && categoryMatch;
      });
  }, [cases, priorityFilter, categoryFilter]);

  // Priority color for marker (Tailwind CSS classes)
  const getMarkerColorClass = (priority: string) => {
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

    try {
      // Bangladesh center [23.6850, 90.3563]
      const map = L.map(mapContainerRef.current, {
        center: [23.685, 90.3563],
        zoom: 7,
        minZoom: 6,
        maxZoom: 18,
      });

      const tileUrl = resolveSafeMapTileUrl(import.meta.env.VITE_MAP_TILE_URL);
      const tileLayer = L.tileLayer(tileUrl, {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      });

      tileLayer.on("tileerror", () => {
        setTileError(true);
      });
      tileLayer.on("tileload", () => {
        setTileError(false);
      });

      tileLayer.addTo(map);
      mapInstanceRef.current = map;

      return () => {
        tileLayer.off("tileerror");
        tileLayer.off("tileload");
        map.remove();
        mapInstanceRef.current = null;
      };
    } catch {
      setError(tRef.current("map.mapInitError"));
      return undefined;
    }
  }, []);

  // Update Markers when cases or filters change
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Clear existing markers
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current.clear();

    filteredCases.forEach((item) => {
      const lat = item.location.lat as number;
      const lng = item.location.lng as number;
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
          " class="${escapeHtml(colorClass)}">
            <div style="width: 6px; height: 6px; background-color: white; border-radius: 9999px;"></div>
          </div>
        `,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
        popupAnchor: [0, -11],
      });

      const districtName =
        item.location.district || item.location.division || "Bangladesh";
      const totalPeople = item.peopleAffected?.total ?? 1;
      const safeReference = escapeHtml(item.reference || item.id);
      const safePriority = escapeHtml(item.priority);
      const safeDistrict = escapeHtml(districtName);
      const safeDisasterType = escapeHtml(item.disasterType.toUpperCase());
      const safePeople = escapeHtml(totalPeople);
      const safePeopleUnit = escapeHtml(tRef.current("map.peopleUnit"));

      const trackingLinkHtml = isValidTrackingToken(item.trackingToken)
        ? `<a href="/track?token=${encodeURIComponent(item.trackingToken.trim())}" class="inline-block text-[11px] text-navy-700 underline font-semibold">${escapeHtml(tRef.current("map.trackRequest"))} &rarr;</a>`
        : "";

      const popupHtml = `
        <div class="font-sans text-xs min-w-[180px] p-0.5">
          <div class="flex justify-between items-center mb-1">
            <strong class="text-navy-900 font-mono">${safeReference}</strong>
            <span class="text-[10px] font-bold uppercase text-ink-muted">${safePriority}</span>
          </div>
          <div class="text-ink font-semibold mb-0.5">${safeDistrict}</div>
          <div class="text-ink-muted text-[11px] mb-1.5">${safeDisasterType} &bull; ${safePeople} ${safePeopleUnit}</div>
          ${trackingLinkHtml}
        </div>
      `;

      const marker = L.marker([lat, lng], { icon: customIcon })
        .addTo(map)
        .bindPopup(popupHtml);

      marker.on("click", () => {
        setSelectedCaseId(item.id);
      });

      markersRef.current.set(item.id, marker);
    });
  }, [filteredCases, i18n.language]);

  const handleSelectCase = (item: FirestoreCase) => {
    setSelectedCaseId(item.id);
    const map = mapInstanceRef.current;
    if (map && typeof item.location.lat === "number" && typeof item.location.lng === "number") {
      map.flyTo([item.location.lat, item.location.lng], 11, { duration: 1.2 });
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

      {/* Firestore Error Notice */}
      {error && (
        <div
          role="alert"
          className="bg-critical/10 border border-critical/30 p-3.5 rounded flex items-start gap-2.5 text-xs text-critical"
        >
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Map Tile Load Failure Notice (non-blocking) */}
      {tileError && (
        <div
          role="status"
          className="bg-warning/10 border border-warning/30 p-3.5 rounded flex items-start gap-2.5 text-xs text-navy-900"
        >
          <AlertTriangle size={16} className="text-warning shrink-0 mt-0.5" />
          <span>{t("map.tileErrorWarning")}</span>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="bg-surface border border-border p-3 rounded-[6px] flex flex-wrap items-center justify-between gap-3">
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
          {loading
            ? t("common.loading")
            : `${formatDigits(filteredCases.length)} ${t("map.activeIncidents")}`}
        </span>
      </div>

      {/* Main Map + Incidents Sidebar Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Map Container */}
        <div className="lg:col-span-2 bg-surface border border-border rounded-[6px] overflow-hidden h-[480px] relative z-10">
          <div ref={mapContainerRef} className="w-full h-full" />
        </div>

        {/* Incidents List Pane */}
        <div className="bg-surface border border-border rounded-[6px] flex flex-col h-[480px]">
          <div className="p-3 border-b border-border bg-bg/60">
            <h2 className="text-xs font-bold text-navy-900 uppercase tracking-wider">
              {t("map.activeIncidents")} ({loading ? "..." : formatDigits(filteredCases.length)})
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-border p-2 space-y-1">
            {loading ? (
              <div className="p-8 text-center text-xs text-ink-muted">
                {t("map.loadingIncidents")}
              </div>
            ) : filteredCases.length === 0 ? (
              <div className="p-8 text-center text-xs text-ink-muted space-y-2">
                <AlertCircle size={20} className="mx-auto text-ink-faint" />
                <p>{t("map.noActiveIncidents")}</p>
              </div>
            ) : (
              filteredCases.map((item) => (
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
                      {item.reference || item.id}
                    </span>
                    <PriorityBadge priority={item.priority} />
                  </div>

                  <div className="font-medium text-ink mt-1 flex items-center gap-1">
                    <MapPin size={12} className="text-ink-faint shrink-0" />
                    <span className="truncate">
                      {item.location.address_text || item.location.district || "Bangladesh"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-ink-muted mt-2">
                    <span className="flex items-center gap-1 font-mono tabular-nums">
                      <Users size={12} className="text-ink-faint" />
                      <span>
                        {formatDigits(item.peopleAffected?.total ?? 1)} {t("map.peopleUnit")}
                      </span>
                    </span>
                    <StatusBadge status={item.status} />
                  </div>

                  <div className="mt-2 pt-1 border-t border-border flex items-center justify-between">
                    <span className="text-[10px] text-ink-faint font-mono">
                      {typeof item.location.lat === "number" && typeof item.location.lng === "number"
                        ? `${item.location.lat.toFixed(3)}, ${item.location.lng.toFixed(3)}`
                        : t("map.noGps")}
                    </span>
                    {isValidTrackingToken(item.trackingToken) && (
                      <Link
                        to={`/track?token=${encodeURIComponent(item.trackingToken.trim())}`}
                        onClick={(e) => e.stopPropagation()}
                        className="text-[11px] text-navy-700 hover:text-navy-900 underline font-medium inline-flex items-center gap-0.5"
                      >
                        <Search size={10} />
                        <span>{t("map.trackRequest")}</span>
                      </Link>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default MapPage;
