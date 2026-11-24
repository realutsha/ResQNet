import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Check,
  Search,
  ArrowLeft,
  PhoneCall,
  ShieldAlert,
} from "lucide-react";
import { demoDataService } from "../shared/services/demoDataService";
import { DisasterCategory, PriorityLevel } from "../shared/types/demo";

export const ReportEmergencyPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  // Form state
  const [reporterName, setReporterName] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [category, setCategory] = useState<DisasterCategory>("flood");
  const [locationName, setLocationName] = useState("");
  const [peopleAffected, setPeopleAffected] = useState<number>(1);
  const [priority, setPriority] = useState<PriorityLevel>("HIGH");
  const [description, setDescription] = useState("");

  // Validation & Submission state
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submittedTrackingId, setSubmittedTrackingId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    // Contact number validation: Bangladesh 11 digits starting with 01
    const cleanPhone = contactNumber.replace(/\s+/g, "");
    if (!cleanPhone) {
      errs.contactNumber = "Contact phone number is required";
    } else if (!/^01\d{9}$/.test(cleanPhone)) {
      errs.contactNumber = "Enter a valid 11-digit Bangladesh phone number (e.g. 01712345678)";
    }

    if (!locationName.trim()) {
      errs.locationName = "Location / address is required";
    }

    if (!description.trim()) {
      errs.description = "Situation description is required";
    }

    if (peopleAffected < 1) {
      errs.peopleAffected = "At least 1 person affected";
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) {
      return;
    }

    const newCase = demoDataService.createCase({
      reporterName: reporterName || "Anonymous",
      contactNumber,
      category,
      locationName,
      peopleAffected: Number(peopleAffected),
      priority,
      description,
    });

    setSubmittedTrackingId(newCase.trackingId);
  };

  const handleCopy = () => {
    if (submittedTrackingId) {
      navigator.clipboard.writeText(submittedTrackingId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const resetForm = () => {
    setSubmittedTrackingId(null);
    setReporterName("");
    setContactNumber("");
    setCategory("flood");
    setLocationName("");
    setPeopleAffected(1);
    setPriority("HIGH");
    setDescription("");
    setErrors({});
  };

  // Success Confirmation Screen
  if (submittedTrackingId) {
    return (
      <div className="max-w-xl mx-auto py-6 space-y-6">
        <div className="bg-surface border border-border p-6 rounded-panel space-y-5 text-center">
          <div className="w-12 h-12 bg-success/20 text-success rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 size={28} strokeWidth={2.5} />
          </div>

          <div>
            <h1 className="text-xl font-bold text-navy-900 tracking-tight">
              {t("form.successTitle")}
            </h1>
            <p className="text-xs text-ink-muted mt-2 leading-relaxed">
              {t("form.successMessage")}
            </p>
          </div>

          {/* Tracking ID Box */}
          <div className="bg-bg border border-border p-4 rounded space-y-2">
            <span className="text-xs text-ink-faint block uppercase tracking-wider font-semibold">
              {t("form.trackingIdLabel")}
            </span>
            <div className="text-2xl font-mono font-bold text-navy-900 tracking-widest">
              {submittedTrackingId}
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-navy-700 hover:text-navy-900 bg-surface border border-border px-3 py-1 rounded transition"
            >
              {copied ? (
                <>
                  <Check size={14} className="text-success" />
                  <span className="text-success">{t("form.copied")}</span>
                </>
              ) : (
                <>
                  <Copy size={14} />
                  <span>{t("form.copyTrackingId")}</span>
                </>
              )}
            </button>
          </div>

          {/* Actions */}
          <div className="pt-2 flex flex-col sm:flex-row gap-2 justify-center">
            <button
              type="button"
              onClick={() => navigate(`/track?id=${submittedTrackingId}`)}
              className="inline-flex items-center justify-center gap-1.5 bg-action-orange text-surface px-5 py-2.5 rounded text-xs font-semibold hover:opacity-95 transition"
            >
              <Search size={14} strokeWidth={2} />
              <span>{t("form.trackNow")}</span>
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center justify-center gap-1.5 bg-surface border border-border text-navy-900 px-4 py-2.5 rounded text-xs font-medium hover:bg-bg transition"
            >
              <span>{t("form.submitAnother")}</span>
            </button>
          </div>
        </div>

        {/* 999 Hotline Reminder */}
        <div className="bg-critical/10 border border-critical/30 p-3.5 rounded flex items-start gap-3 text-xs text-critical">
          <PhoneCall size={16} className="shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {t("app.emergencyNotice")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="border-b border-border pb-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
            {t("form.title")}
          </h1>
          <p className="text-xs sm:text-sm text-ink-muted mt-1">
            {t("form.subtitle")}
          </p>
        </div>
        <Link
          to="/"
          className="text-xs text-navy-700 hover:text-navy-900 flex items-center gap-1"
        >
          <ArrowLeft size={14} />
          <span>{t("common.back")}</span>
        </Link>
      </div>

      {/* 999 Notice */}
      <div className="bg-critical/10 border border-critical/30 p-3 rounded flex items-center gap-2 text-xs text-critical font-medium">
        <ShieldAlert size={16} className="shrink-0" />
        <span>{t("app.emergencyNotice")}</span>
      </div>

      {/* Main Form */}
      <form onSubmit={handleSubmit} className="bg-surface border border-border p-5 sm:p-6 rounded-panel space-y-5">
        {/* Category Selection */}
        <div>
          <label className="block text-xs font-semibold text-navy-900 mb-1.5">
            {t("form.category")} <span className="text-critical">*</span>
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as DisasterCategory)}
            className="w-full py-2 px-3 text-xs bg-bg border border-border rounded text-ink font-medium"
          >
            <option value="flood">{t("category.flood")}</option>
            <option value="cyclone">{t("category.cyclone")}</option>
            <option value="landslide">{t("category.landslide")}</option>
            <option value="fire">{t("category.fire")}</option>
            <option value="building_collapse">{t("category.building_collapse")}</option>
            <option value="medical">{t("category.medical")}</option>
            <option value="other">{t("category.other")}</option>
          </select>
        </div>

        {/* Location & People Affected */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-navy-900 mb-1.5">
              {t("form.locationName")} <span className="text-critical">*</span>
            </label>
            <input
              type="text"
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              placeholder={t("form.locationPlaceholder")}
              className={`w-full py-2 px-3 text-xs bg-bg border rounded text-ink ${
                errors.locationName ? "border-critical" : "border-border"
              }`}
            />
            {errors.locationName && (
              <p className="text-[11px] text-critical mt-1">{errors.locationName}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-navy-900 mb-1.5">
              {t("form.peopleAffected")} <span className="text-critical">*</span>
            </label>
            <input
              type="number"
              min={1}
              value={peopleAffected}
              onChange={(e) => setPeopleAffected(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className="w-full py-2 px-3 text-xs bg-bg border border-border rounded text-ink font-mono tabular-nums"
            />
            {errors.peopleAffected && (
              <p className="text-[11px] text-critical mt-1">{errors.peopleAffected}</p>
            )}
          </div>
        </div>

        {/* Reporter Name & Contact Number */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-navy-900 mb-1.5">
              {t("form.reporterName")}
            </label>
            <input
              type="text"
              value={reporterName}
              onChange={(e) => setReporterName(e.target.value)}
              placeholder={t("form.reporterNamePlaceholder")}
              className="w-full py-2 px-3 text-xs bg-bg border border-border rounded text-ink"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-navy-900 mb-1.5">
              {t("form.contactNumber")} <span className="text-critical">*</span>
            </label>
            <input
              type="tel"
              value={contactNumber}
              onChange={(e) => setContactNumber(e.target.value)}
              placeholder={t("form.contactNumberPlaceholder")}
              className={`w-full py-2 px-3 text-xs bg-bg border rounded text-ink font-mono ${
                errors.contactNumber ? "border-critical" : "border-border"
              }`}
            />
            <span className="text-[10px] text-ink-faint block mt-0.5">
              {t("form.contactNumberHelp")}
            </span>
            {errors.contactNumber && (
              <p className="text-[11px] text-critical mt-1">{errors.contactNumber}</p>
            )}
          </div>
        </div>

        {/* Priority Selection */}
        <div>
          <label className="block text-xs font-semibold text-navy-900 mb-1.5">
            {t("form.priority")}
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(["CRITICAL", "HIGH", "MEDIUM", "LOW"] as PriorityLevel[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriority(p)}
                className={`py-2 px-3 text-xs rounded border transition font-medium text-center ${
                  priority === p
                    ? p === "CRITICAL"
                      ? "bg-critical text-surface border-critical font-bold"
                      : p === "HIGH"
                      ? "bg-action-orange text-surface border-action-orange font-bold"
                      : "bg-navy-900 text-surface border-navy-900 font-bold"
                    : "bg-bg text-ink hover:bg-navy-100 border-border"
                }`}
              >
                {t(`priority.${p}`)}
              </button>
            ))}
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="block text-xs font-semibold text-navy-900 mb-1.5">
            {t("form.description")} <span className="text-critical">*</span>
          </label>
          <textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t("form.descriptionPlaceholder")}
            className={`w-full py-2 px-3 text-xs bg-bg border rounded text-ink ${
              errors.description ? "border-critical" : "border-border"
            }`}
          />
          {errors.description && (
            <p className="text-[11px] text-critical mt-1">{errors.description}</p>
          )}
        </div>

        {/* Submit Button */}
        <div className="pt-3 border-t border-border flex items-center justify-end">
          <button
            type="submit"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-action-orange text-surface px-6 py-2.5 rounded text-xs sm:text-sm font-semibold hover:opacity-95 transition"
          >
            <AlertCircle size={16} strokeWidth={2} />
            <span>{t("form.submit")}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

export default ReportEmergencyPage;
