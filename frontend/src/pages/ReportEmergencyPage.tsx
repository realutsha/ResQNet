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
import { caseService, CreateCaseInput } from "../shared/services/caseService";
import { DisasterCategory } from "../shared/types/case";
import { useAuth } from "../shared/contexts/useAuth";

export const ReportEmergencyPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();

  // Form state
  const [reporterName, setReporterName] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [category, setCategory] = useState<DisasterCategory>("flood");
  const [locationName, setLocationName] = useState("");
  const [district, setDistrict] = useState("Feni");
  const [latitude, setLatitude] = useState<string>("23.0159");
  const [longitude, setLongitude] = useState<string>("91.3976");
  const [peopleAffected, setPeopleAffected] = useState<number>(1);
  const [description, setDescription] = useState("");

  // Validation & Submission state
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    reference: string;
    trackingToken: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Approximate default coordinates by Bangladesh district
  const districtCoordinates: Record<string, [number, number]> = {
    Feni: [23.0159, 91.3976],
    Sylhet: [24.8949, 91.8687],
    Kurigram: [25.8072, 89.6295],
    Dhaka: [23.8103, 90.4125],
    Chittagong: [22.3569, 91.7832],
    Sunamganj: [25.0658, 91.4073],
    "Cox's Bazar": [21.4272, 92.0058],
    Khulna: [22.8456, 89.5403],
    Barisal: [22.7010, 90.3535],
    Rangpur: [25.7439, 89.2752],
    Rajshahi: [24.3636, 88.6241],
  };

  const handleDistrictChange = (selected: string) => {
    setDistrict(selected);
    if (districtCoordinates[selected]) {
      setLatitude(districtCoordinates[selected][0].toString());
      setLongitude(districtCoordinates[selected][1].toString());
    }
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    // Contact number validation: Bangladesh 11 digits starting with 01[3-9]
    const cleanPhone = contactNumber.replace(/\s+/g, "");
    if (!cleanPhone) {
      errs.contactNumber = "Contact phone number is required";
    } else if (!/^01[3-9]\d{8}$/.test(cleanPhone)) {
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

    const latNum = parseFloat(latitude);
    const lngNum = parseFloat(longitude);
    if (isNaN(latNum) || latNum < 20.0 || latNum > 27.0) {
      errs.latitude = "Valid Bangladesh latitude required (approx 20.0 - 27.0)";
    }
    if (isNaN(lngNum) || lngNum < 88.0 || lngNum > 93.0) {
      errs.longitude = "Valid Bangladesh longitude required (approx 88.0 - 93.0)";
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) {
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const payload: CreateCaseInput = {
        disasterType: category,
        originalMessage: description.trim(),
        location: {
          lat: parseFloat(latitude),
          lng: parseFloat(longitude),
          geohash: null,
          source: "ADDRESS_ONLY",
          accuracy_m: null,
          division: district,
          district,
          upazila: "",
          union: "",
          address_text: locationName.trim(),
          landmark: "",
        },
        peopleAffected: {
          total: Number(peopleAffected),
          children: 0,
          elderly: 0,
          disabled: 0,
          medical_details: "",
        },
        helpNeeded: [category],
        contact: {
          name: reporterName.trim() || (user?.displayName ?? "Anonymous"),
          phone: contactNumber.replace(/\s+/g, ""),
          alternate_contact: "",
        },
        isDemo: false,
      };

      const result = await caseService.createCase(payload, user);

      setSubmittedResult({
        reference: result.reference,
        trackingToken: result.trackingToken,
      });
    } catch (err) {
      console.error("[ReportEmergencyPage] Firestore write error:", err);
      const errMsg =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err !== null && "message" in err && typeof (err as { message: unknown }).message === "string"
          ? (err as { message: string }).message
          : "An error occurred while transmitting your report to Cloud Firestore.";
      setSubmitError(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = () => {
    if (submittedResult) {
      navigator.clipboard.writeText(submittedResult.reference);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const resetForm = () => {
    setSubmittedResult(null);
    setReporterName("");
    setContactNumber("");
    setCategory("flood");
    setLocationName("");
    setPeopleAffected(1);
    setDescription("");
    setSubmitError(null);
    setErrors({});
  };

  // Success Confirmation Screen
  if (submittedResult) {
    return (
      <div className="max-w-xl mx-auto py-6 space-y-6">
        <div className="bg-surface border border-border p-6 rounded-[6px] space-y-5 text-center">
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

          {/* Reference ID Box */}
          <div className="bg-bg border border-border p-4 rounded space-y-2">
            <span className="text-xs text-ink-faint block uppercase tracking-wider font-semibold">
              Public Case Reference
            </span>
            <div className="text-2xl font-mono font-bold text-navy-900 tracking-widest">
              {submittedResult.reference}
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

          {/* Unguessable Tracking Token Notice */}
          <div className="text-left text-xs bg-navy-100 p-3 rounded border border-border space-y-1">
            <span className="font-semibold text-navy-900 block">
              Secure Tracking Token:
            </span>
            <p className="font-mono text-[11px] text-ink break-all">
              {submittedResult.trackingToken}
            </p>
            <p className="text-[10px] text-ink-faint mt-1">
              Save this tracking token or bookmark the link below. Tracking is cryptographically protected without exposing your contact information.
            </p>
          </div>

          {/* Actions */}
          <div className="pt-2 flex flex-col sm:flex-row gap-2 justify-center">
            <button
              type="button"
              onClick={() => navigate(`/track?token=${submittedResult.trackingToken}`)}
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

      {/* Submission Error Banner */}
      {submitError && (
        <div className="bg-critical/10 border border-critical/30 p-3.5 rounded flex items-start gap-2.5 text-xs text-critical">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold block">Submission Error:</span>
            <span>{submitError}</span>
          </div>
        </div>
      )}

      {/* Main Form */}
      <form onSubmit={handleSubmit} className="bg-surface border border-border p-5 sm:p-6 rounded-[6px] space-y-5">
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

        {/* District & Location */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-navy-900 mb-1.5">
              District <span className="text-critical">*</span>
            </label>
            <select
              value={district}
              onChange={(e) => handleDistrictChange(e.target.value)}
              className="w-full py-2 px-3 text-xs bg-bg border border-border rounded text-ink font-medium"
            >
              {Object.keys(districtCoordinates).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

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
        </div>

        {/* Coordinates Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-bg p-3 rounded border border-border">
          <div>
            <label className="block text-[11px] font-semibold text-ink-muted mb-1">
              Latitude (Auto-filled / GPS)
            </label>
            <input
              type="text"
              value={latitude}
              onChange={(e) => setLatitude(e.target.value)}
              className="w-full py-1.5 px-2.5 text-xs bg-surface border border-border rounded font-mono"
            />
            {errors.latitude && (
              <p className="text-[10px] text-critical mt-0.5">{errors.latitude}</p>
            )}
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-ink-muted mb-1">
              Longitude (Auto-filled / GPS)
            </label>
            <input
              type="text"
              value={longitude}
              onChange={(e) => setLongitude(e.target.value)}
              className="w-full py-1.5 px-2.5 text-xs bg-surface border border-border rounded font-mono"
            />
            {errors.longitude && (
              <p className="text-[10px] text-critical mt-0.5">{errors.longitude}</p>
            )}
          </div>
        </div>

        {/* People Affected */}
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
            disabled={submitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-action-orange text-surface px-6 py-2.5 rounded text-xs sm:text-sm font-semibold hover:opacity-95 transition disabled:opacity-50"
          >
            {submitting ? (
              <>
                <div className="w-4 h-4 border-2 border-surface border-t-transparent rounded-full animate-spin" />
                <span>Submitting to Firestore...</span>
              </>
            ) : (
              <>
                <AlertCircle size={16} strokeWidth={2} />
                <span>{t("form.submit")}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ReportEmergencyPage;
