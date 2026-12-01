import React, { useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { QueryDocumentSnapshot, DocumentData } from "firebase/firestore";
import {
  Filter,
  MapPin,
  Plus,
  Trash2,
  CheckCircle,
  AlertCircle,
  X,
  Package,
  Pencil,
} from "lucide-react";
import {
  resourceService,
  DEFAULT_RESOURCE_QUERY_LIMIT,
} from "../shared/services/resourceService";
import {
  FirestoreResource,
  ResourceCategory,
  ResourceStatus,
  CreateResourceInput,
} from "../shared/types/resource";
import { ResourceStatusBadge } from "../components/StatusBadge";
import { useAuth } from "../shared/contexts/useAuth";
import { toBanglaDigits } from "../shared/i18n";

export const ResourcesPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { isCoordinator, user } = useAuth();

  const [liveResources, setLiveResources] = useState<FirestoreResource[]>([]);
  const [extraResources, setExtraResources] = useState<FirestoreResource[]>([]);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New Resource Modal State (Coordinator only)
  const [showAddModal, setShowAddModal] = useState(false);
  const [newResourceName, setNewResourceName] = useState("");
  const [newCategory, setNewCategory] = useState<ResourceCategory>("rescue_boat");
  const [newTotal, setNewTotal] = useState<number>(1);
  const [newUnit, setNewUnit] = useState("boats");
  const [newLocationArea, setNewLocationArea] = useState("Sylhet");
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Edit Resource Modal State (Coordinator only)
  const [editingResource, setEditingResource] = useState<FirestoreResource | null>(null);
  const [editName, setEditName] = useState("");
  const [editTotal, setEditTotal] = useState<number>(0);
  const [editCommitted, setEditCommitted] = useState<number>(0);
  const [editUnit, setEditUnit] = useState("");
  const [editStatus, setEditStatus] = useState<ResourceStatus>("RECHECK");
  const [editArea, setEditArea] = useState("");
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    setExtraResources([]);
    setLastDoc(null);
    setHasMore(false);

    const unsubscribe = resourceService.subscribeToResources(
      (loaded, docCursor) => {
        setLiveResources(loaded);
        if (loaded.length >= DEFAULT_RESOURCE_QUERY_LIMIT && docCursor) {
          setLastDoc(docCursor);
          setHasMore(true);
        } else {
          setHasMore(false);
        }
        setLoading(false);
      },
      { limit: DEFAULT_RESOURCE_QUERY_LIMIT },
      (err) => {
        setError(err.message);
        setLoading(false);
      }
    );

    return () => {
      unsubscribe();
    };
  }, []);

  const resources = useMemo(() => {
    if (extraResources.length === 0) return liveResources;
    const seen = new Set(liveResources.map((r) => r.id));
    return [...liveResources, ...extraResources.filter((r) => !seen.has(r.id))];
  }, [liveResources, extraResources]);

  const handleLoadMore = async () => {
    if (!lastDoc || loadingMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const page = await resourceService.getResourcesPage({
        limit: DEFAULT_RESOURCE_QUERY_LIMIT,
        startAfterDoc: lastDoc,
      });
      setExtraResources((prev) => [...prev, ...page.items]);
      setLastDoc(page.lastDoc);
      setHasMore(page.hasMore);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load additional resources."
      );
    } finally {
      setLoadingMore(false);
    }
  };

  const formatDigits = (val: number | string) => toBanglaDigits(val, i18n.language);

  const filteredResources = resources.filter((res) => {
    if (typeFilter === "ALL") return true;
    return res.category === typeFilter;
  });

  const handleCreateResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newResourceName.trim()) {
      setModalError("Resource name is required.");
      return;
    }

    setModalSubmitting(true);
    setModalError(null);

    try {
      const input: CreateResourceInput = {
        name: newResourceName.trim(),
        category: newCategory,
        quantityTotal: Number(newTotal) || 1,
        unit: newUnit.trim() || "units",
        location: {
          lat: 24.8949,
          lng: 91.8687,
          geohash: "wh6",
          operatingArea: newLocationArea.trim() || "Bangladesh",
        },
        responsibleOrgId: user?.uid || "coordinator",
        isDemo: false,
      };

      await resourceService.createResource(input, user?.uid || "coordinator");
      setShowAddModal(false);
      setNewResourceName("");
      setNewTotal(1);
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : "Failed to register resource in Firestore."
      );
    } finally {
      setModalSubmitting(false);
    }
  };

  const handleConfirmAvailability = async (id: string) => {
    setError(null);
    try {
      await resourceService.confirmResourceAvailability(id, user?.uid || "coordinator");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to confirm resource availability."
      );
    }
  };

  const handleUpdateStatus = async (id: string, newStatus: ResourceStatus) => {
    setError(null);
    try {
      await resourceService.updateAvailability(id, newStatus, user?.uid || "coordinator");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update resource status."
      );
    }
  };

  const handleDeleteResource = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this resource record?")) {
      return;
    }
    setError(null);
    try {
      await resourceService.deleteResource(id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete resource."
      );
    }
  };

  const openEditModal = (res: FirestoreResource) => {
    setEditingResource(res);
    setEditName(res.name);
    setEditTotal(res.quantityTotal);
    setEditCommitted(res.quantityCommitted);
    setEditUnit(res.unit);
    setEditStatus(res.status);
    setEditArea(res.location?.operatingArea || "Bangladesh");
    setEditError(null);
  };

  const handleEditResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingResource) return;

    if (!editName.trim()) {
      setEditError("Resource name is required.");
      return;
    }
    if (editTotal < 0 || editCommitted < 0 || editCommitted > editTotal) {
      setEditError("Committed quantity must be between 0 and total quantity.");
      return;
    }

    setEditSubmitting(true);
    setEditError(null);
    try {
      await resourceService.updateResource(editingResource.id, {
        name: editName.trim(),
        quantityTotal: editTotal,
        quantityCommitted: editCommitted,
        unit: editUnit.trim() || "units",
        status: editStatus,
        location: {
          ...editingResource.location,
          operatingArea: editArea.trim() || "Bangladesh",
        },
      });
      setEditingResource(null);
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Failed to update resource."
      );
    } finally {
      setEditSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
              {t("resources.title")}
            </h1>
            <span className="bg-navy-100 text-navy-900 border border-border text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded">
              Live Firestore
            </span>
          </div>
          <p className="text-xs sm:text-sm text-ink-muted mt-1">
            {t("resources.subtitle")}
          </p>
        </div>

        {/* Coordinator Controls: Add Resource Button */}
        {isCoordinator && (
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 bg-action-orange text-surface px-4 py-2 rounded text-xs font-semibold hover:opacity-95 transition"
          >
            <Plus size={15} />
            <span>Add New Resource</span>
          </button>
        )}
      </div>

      {/* Error Alert */}
      {error && (
        <div className="bg-critical/10 border border-critical/30 p-3.5 rounded flex items-start gap-2.5 text-xs text-critical">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-surface border border-border p-4 rounded-[6px] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
            <option value="rescue_boat">Rescue Boat</option>
            <option value="vehicle">Rescue Vehicle</option>
            <option value="ambulance">Ambulance</option>
            <option value="rescue_team">Rescue Team</option>
            <option value="volunteer_group">Volunteer Group</option>
            <option value="food">Food Rations</option>
            <option value="water">Drinking Water</option>
            <option value="medicine">Medicine</option>
            <option value="medical_equipment">Medical Equipment</option>
            <option value="shelter">Shelter</option>
            <option value="other">Other Equipment</option>
          </select>
        </div>

        <span className="text-xs text-ink-muted">
          {loading ? "Loading..." : `Showing ${formatDigits(filteredResources.length)} resources`}
        </span>
      </div>

      {/* Inventory Table */}
      <div className="bg-surface border border-border rounded-[6px] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-ink-muted">
            Loading resource inventory from Firestore...
          </div>
        ) : filteredResources.length === 0 ? (
          <div className="p-8 text-center text-xs text-ink-muted space-y-2">
            <Package size={24} className="mx-auto text-ink-faint" />
            <p>No relief resources currently registered in Cloud Firestore.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-bg border-b border-border text-ink-muted uppercase font-semibold text-[11px]">
                  <th className="py-2.5 px-4">{t("resources.colName")}</th>
                  <th className="py-2.5 px-4">{t("resources.colType")}</th>
                  <th className="py-2.5 px-4">{t("resources.colLocation")}</th>
                  <th className="py-2.5 px-4 text-center">Available / Total</th>
                  <th className="py-2.5 px-4">{t("resources.colStatus")}</th>
                  {isCoordinator && (
                    <th className="py-2.5 px-4 text-right">Coordinator Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredResources.map((item) => {
                  const availableQty = Math.max(0, item.quantityTotal - item.quantityCommitted);
                  return (
                    <tr key={item.id} className="hover:bg-bg/60 transition">
                      <td className="py-3 px-4 font-semibold text-navy-900">
                        {item.name}
                      </td>
                      <td className="py-3 px-4 font-medium text-ink capitalize">
                        {item.category.replace(/_/g, " ")}
                      </td>
                      <td className="py-3 px-4 text-ink-muted">
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={12} className="text-ink-faint" />
                          <span>{item.location?.operatingArea || "Bangladesh"}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center text-ink font-mono text-[11px] tabular-nums">
                        <span className="font-bold text-navy-900">{formatDigits(availableQty)}</span> / {formatDigits(item.quantityTotal)} {item.unit}
                      </td>
                      <td className="py-3 px-4">
                        <ResourceStatusBadge status={item.status} />
                      </td>
                      {isCoordinator && (
                        <td className="py-3 px-4 text-right space-x-1.5">
                          {item.status !== "CONFIRMED" && (
                            <button
                              type="button"
                              onClick={() => handleConfirmAvailability(item.id)}
                              className="inline-flex items-center gap-1 text-[11px] bg-success/10 text-success hover:bg-success/20 px-2 py-0.5 rounded font-medium transition"
                              title="Confirm availability"
                            >
                              <CheckCircle size={11} />
                              <span>Confirm</span>
                            </button>
                          )}
                          {item.status !== "RECHECK" && (
                            <button
                              type="button"
                              onClick={() => handleUpdateStatus(item.id, "RECHECK")}
                              className="text-[11px] bg-warning/10 text-warning hover:bg-warning/20 px-2 py-0.5 rounded font-medium transition"
                            >
                              Recheck
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            className="text-navy-700 hover:text-navy-900 p-1"
                            title="Edit resource"
                            aria-label="Edit resource"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteResource(item.id)}
                            className="text-critical hover:opacity-80 p-1"
                            title="Delete resource"
                            aria-label="Delete resource"
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {hasMore && (
              <div className="p-3 border-t border-border bg-bg/40 flex justify-center">
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="px-4 py-1.5 text-xs font-semibold bg-surface border border-border text-navy-900 rounded hover:bg-bg transition disabled:opacity-50"
                >
                  {loadingMore ? t("common.loadingMore") : t("common.loadMore")}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add Resource Modal (Coordinator Only) */}
      {showAddModal && isCoordinator && (
        <div className="fixed inset-0 z-50 bg-navy-900/40 flex items-center justify-center p-4">
          <div className="bg-surface border border-border w-full max-w-md rounded-[6px] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <h2 className="text-sm font-bold text-navy-900">
                Register New Relief Resource
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-ink-muted hover:text-navy-900 p-1"
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            {modalError && (
              <div className="bg-critical/10 border border-critical/30 p-2.5 rounded text-xs text-critical">
                {modalError}
              </div>
            )}

            <form onSubmit={handleCreateResource} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-navy-900 mb-1">
                  Resource Name <span className="text-critical">*</span>
                </label>
                <input
                  type="text"
                  value={newResourceName}
                  onChange={(e) => setNewResourceName(e.target.value)}
                  placeholder="e.g. Speedboat Bravo-1"
                  className="w-full py-1.5 px-2.5 bg-bg border border-border rounded text-ink"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-navy-900 mb-1">
                  Category <span className="text-critical">*</span>
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as ResourceCategory)}
                  className="w-full py-1.5 px-2.5 bg-bg border border-border rounded text-ink font-medium"
                >
                  <option value="rescue_boat">Rescue Boat</option>
                  <option value="vehicle">Rescue Vehicle</option>
                  <option value="ambulance">Ambulance</option>
                  <option value="rescue_team">Rescue Team</option>
                  <option value="volunteer_group">Volunteer Group</option>
                  <option value="food">Food Rations</option>
                  <option value="water">Drinking Water</option>
                  <option value="medicine">Medicine</option>
                  <option value="shelter">Shelter</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-navy-900 mb-1">
                    Total Quantity <span className="text-critical">*</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={newTotal}
                    onChange={(e) => setNewTotal(parseInt(e.target.value, 10) || 1)}
                    className="w-full py-1.5 px-2.5 bg-bg border border-border rounded text-ink font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-navy-900 mb-1">
                    Unit
                  </label>
                  <input
                    type="text"
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    placeholder="boats / packs"
                    className="w-full py-1.5 px-2.5 bg-bg border border-border rounded text-ink"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-navy-900 mb-1">
                  Operating Area / Location
                </label>
                <input
                  type="text"
                  value={newLocationArea}
                  onChange={(e) => setNewLocationArea(e.target.value)}
                  placeholder="e.g. Parshuram Ghat, Feni"
                  className="w-full py-1.5 px-2.5 bg-bg border border-border rounded text-ink"
                />
              </div>

              <div className="pt-2 border-t border-border flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 py-1.5 bg-surface border border-border text-navy-900 rounded font-medium hover:bg-bg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalSubmitting}
                  className="px-4 py-1.5 bg-action-orange text-surface rounded font-semibold hover:opacity-95 transition disabled:opacity-50"
                >
                  {modalSubmitting ? "Registering..." : "Register Resource"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Edit Resource Modal (Coordinator Only) */}
      {editingResource && isCoordinator && (
        <div className="fixed inset-0 z-50 bg-navy-900/40 flex items-center justify-center p-4">
          <div className="bg-surface border border-border w-full max-w-md rounded-[6px] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <h2 className="text-sm font-bold text-navy-900">
                Edit Resource
              </h2>
              <button
                type="button"
                onClick={() => setEditingResource(null)}
                className="text-ink-muted hover:text-navy-900 p-1"
                aria-label="Close edit modal"
              >
                <X size={16} />
              </button>
            </div>

            {editError && (
              <div className="bg-critical/10 border border-critical/30 p-2.5 rounded text-xs text-critical">
                {editError}
              </div>
            )}

            <form onSubmit={handleEditResource} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-navy-900 mb-1">
                  Resource Name <span className="text-critical">*</span>
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full py-1.5 px-2.5 bg-bg border border-border rounded text-ink"
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold text-navy-900 mb-1">
                    Total
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editTotal}
                    onChange={(e) => setEditTotal(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full py-1.5 px-2.5 bg-bg border border-border rounded text-ink font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-navy-900 mb-1">
                    Committed
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={editTotal}
                    value={editCommitted}
                    onChange={(e) => setEditCommitted(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full py-1.5 px-2.5 bg-bg border border-border rounded text-ink font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-navy-900 mb-1">
                    Unit
                  </label>
                  <input
                    type="text"
                    value={editUnit}
                    onChange={(e) => setEditUnit(e.target.value)}
                    className="w-full py-1.5 px-2.5 bg-bg border border-border rounded text-ink"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-navy-900 mb-1">
                    Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as ResourceStatus)}
                    className="w-full py-1.5 px-2.5 bg-bg border border-border rounded text-ink font-medium"
                  >
                    <option value="CONFIRMED">Confirmed</option>
                    <option value="RECHECK">Recheck</option>
                    <option value="ASSIGNED">Assigned</option>
                    <option value="UNAVAILABLE">Unavailable</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-navy-900 mb-1">
                    Operating Area
                  </label>
                  <input
                    type="text"
                    value={editArea}
                    onChange={(e) => setEditArea(e.target.value)}
                    className="w-full py-1.5 px-2.5 bg-bg border border-border rounded text-ink"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-border flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingResource(null)}
                  className="px-3 py-1.5 bg-surface border border-border text-navy-900 rounded font-medium hover:bg-bg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="px-4 py-1.5 bg-navy-900 text-surface rounded font-semibold hover:bg-navy-700 transition disabled:opacity-50"
                >
                  {editSubmitting ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ResourcesPage;
