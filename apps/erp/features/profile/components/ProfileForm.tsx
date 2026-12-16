"use client";

import { sortByName } from "@/lib/sort-options";
import { LocationCascadeSelect } from "@/components/shared/LocationCascadeSelect";
import { bankApi, currencyApi, financialYearApi } from "@/features/masters/api";
import { useDefaultInr } from "@/features/masters/currency";
import { toOptions } from "@/features/masters/options";
import { FORM_GAP, fluidColumns } from "@/lib/ui/fluid-grid";
import { useSessionStore } from "@/stores/session-store";
import { apiErrorMessage } from "@/lib/api/files";
import { Button, LoadingState, toast } from "@altrex/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Building2,
  CreditCard,
  ImageIcon,
  Info,
  Landmark,
  Mail,
  MapPin,
  Phone,
  Save,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useCompanyProfile, useUpdateCompanyProfile } from "../api";
import { PROFILE_FIELD_TAB, toProfileFormValues } from "../form-values";
import { type ProfileValues, profileSchema } from "../schema";

import { Select } from "@/components/shared/Select";

type Tab = "identity" | "contact" | "banking" | "branding";

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "identity", label: "Company Identity", icon: <Building2 size={15} /> },
  { id: "contact", label: "Contact & Location", icon: <MapPin size={15} /> },
  {
    id: "banking",
    label: "Banking & Financials",
    icon: <Landmark size={15} />,
  },
  { id: "branding", label: "Branding & Logos", icon: <ImageIcon size={15} /> },
];

function FileDropZone({
  label,
  value,
  onChange,
  accept = "image/*",
}: {
  label: string;
  value: string | null | undefined;
  onChange: (val: string | null) => void;
  accept?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => onChange(e.target?.result as string);
    reader.readAsDataURL(file);
  };

  return (
    <div>
      <div
        style={{
          marginBottom: "0.5rem",
          fontSize: "0.875rem",
          fontWeight: 600,
          color: "var(--altrex-text)",
        }}
      >
        {label}
      </div>
      {value ? (
        <div style={{ position: "relative", display: "inline-block" }}>
          <img
            src={value}
            alt={label}
            style={{
              maxHeight: "6.25rem",
              maxWidth: "15rem",
              borderRadius: "0.5rem",
              border: "1px solid var(--altrex-border)",
              objectFit: "contain",
              background: "var(--altrex-raised)",
              padding: "0.5rem",
            }}
          />
          <button
            type="button"
            onClick={() => onChange(null)}
            style={{
              position: "absolute",
              top: "-0.5rem",
              right: "-0.5rem",
              width: "min(100%, 1.375rem)",
              height: "1.375rem",
              borderRadius: "50%",
              background: "var(--altrex-danger-text)",
              color: "#fff",
              border: "none",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <X size={12} />
          </button>
        </div>
      ) : (
        <div
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const file = e.dataTransfer.files[0];
            if (file) handleFile(file);
          }}
          style={{
            border: "2px dashed var(--altrex-border)",
            borderRadius: "0.625rem",
            padding: "1.75rem 1.5rem",
            cursor: "pointer",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "0.5rem",
            background: "var(--altrex-raised)",
            transition: "border-color 150ms",
            maxWidth: "17.5rem",
          }}
        >
          <Upload size={24} style={{ color: "var(--altrex-muted)" }} />
          <span
            style={{
              fontSize: "0.875rem",
              fontWeight: 600,
              color: "var(--altrex-text)",
            }}
          >
            Click or drag to upload
          </span>
          <span style={{ fontSize: "0.75rem", color: "var(--altrex-muted)" }}>
            PNG, JPG, SVG up to 2MB
          </span>
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        style={{ display: "none" }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
        }}
      />
    </div>
  );
}

function extractBankList(
  value: unknown,
  visited = new Set<unknown>(),
): Array<Record<string, any>> {
  if (Array.isArray(value)) return value as Array<Record<string, any>>;
  if (!value || typeof value !== "object" || visited.has(value)) return [];

  visited.add(value);
  for (const nestedValue of Object.values(value as Record<string, any>)) {
    const nested = extractBankList(nestedValue, visited);
    if (nested.length > 0) return nested;
  }

  return [];
}

type ProfileFormProps = {
  onSuccess?: () => void;
  onCancel?: () => void;
  isModal?: boolean;
};

export function ProfileForm({
  onSuccess,
  onCancel,
  isModal = false,
}: ProfileFormProps = {}) {
  const { data: profile, isLoading } = useCompanyProfile();
  const { mutate: updateProfile, isPending } = useUpdateCompanyProfile();
  const session = useSessionStore((state) => state.session);
  const [activeTab, setActiveTab] = useState<Tab>("identity");

  // Bank master list for the dropdown
  const {
    data: banksData,
    isLoading: isBanksLoading,
    error: banksError,
    refetch: refetchBanks,
  } = bankApi.useDropdown();
  const [banksErrorText, setBanksErrorText] = useState("");
  useEffect(() => {
    if (!banksError) {
      setBanksErrorText("");
      return;
    }
    void apiErrorMessage(banksError, "Could not load banks.").then(
      setBanksErrorText,
    );
  }, [banksError]);
  const bankList = extractBankList(banksData);

  // Company defaults: currency and financial year for new documents.
  const { data: currencyData } = currencyApi.useDropdown();
  const { data: yearData } = financialYearApi.useDropdown();
  const currencyOptions = toOptions(currencyData, ["currency_id"], (row) =>
    [row.currency_code, row.currency_name].filter(Boolean).join(" · "),
  );
  const yearOptions = toOptions(
    yearData,
    ["financial_year_id", "fy_id"],
    ["fy_name", "year_name", "name"],
  );

  const getBankId = (b: Record<string, any>) => String(b.bank_id ?? b.id ?? "");
  const getBankName = (b: Record<string, any>) =>
    String(b.bank_name ?? b.name ?? b.title ?? `Bank #${getBankId(b)}`);
  const getBankIfsc = (b: Record<string, any>) =>
    (b.ifsc_code ?? b.ifsc) ? String(b.ifsc_code ?? b.ifsc) : "";
  const getBankBranch = (b: Record<string, any>) =>
    (b.branch_name ?? b.branch) ? String(b.branch_name ?? b.branch) : "";

  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      company_name: session?.company?.name || "",
      trade_name: "",
      logo: null,
      registration_number: "",
      gst_no: session?.company?.gstNo || "",
      pan_no: "",
      phone: session?.company?.phone || session?.user?.phone || "",
      email: session?.company?.email || session?.user?.email || "",
      website: "",
      contact_name: session?.user?.name || "",
      authorized_signature: null,
      address_line1: session?.company?.address || "",
      address_line2: "",
      city_id: null,
      state_id: null,
      country_id: null,
      pincode: "",
      bank_id: null,
      account_holder_name: "",
      account_no: "",
      ifsc_code: "",
      swift_code: "",
      branch_name: "",
      upi_no: "",
      opening_balance: null,
      currency_id: null,
      financial_year_id: null,
    },
  });

  useEffect(() => {
    if (profile) {
      // Nulls and numbers from the backend become form text, or the form
      // fails validation and Save does nothing.
      form.reset(toProfileFormValues(profile));
    }
  }, [profile, form]);

  // A company without a default currency starts on INR (saved on submit).
  useDefaultInr(
    currencyData,
    form.watch("currency_id"),
    (id) => form.setValue("currency_id", id, { shouldDirty: true }),
    Boolean(profile),
  );

  const onSubmit = (values: ProfileValues) => {
    // Coerce bank_id to string (backend expects "1", not 1 or null)
    const payload = {
      ...values,
      bank_id:
        values.bank_id != null && values.bank_id !== ""
          ? String(values.bank_id)
          : null,
      city_id: values.city_id != null ? String(values.city_id) : null,
      state_id: values.state_id != null ? String(values.state_id) : null,
      country_id: values.country_id != null ? String(values.country_id) : null,
      opening_balance:
        values.opening_balance != null && values.opening_balance !== ""
          ? String(values.opening_balance)
          : null,
      currency_id:
        values.currency_id != null && values.currency_id !== ""
          ? Number(values.currency_id)
          : null,
      financial_year_id:
        values.financial_year_id != null && values.financial_year_id !== ""
          ? Number(values.financial_year_id)
          : null,
    };
    updateProfile(payload as ProfileValues, {
      onSuccess: () => {
        toast.success("Company profile saved");
        onSuccess?.();
      },
      onError: async (error) => {
        toast.error(
          await apiErrorMessage(error, "Could not save the company profile."),
        );
      },
    });
  };

  /** A field that blocks saving: open its tab and say what is wrong. */
  const onInvalid = (
    errors: Record<string, { message?: string } | undefined>,
  ) => {
    const [field, error] = Object.entries(errors)[0] ?? [];
    if (!field) return;
    const tab = PROFILE_FIELD_TAB[field];
    if (tab) setActiveTab(tab);
    const label = field.replace(/_id$/, "").replace(/_/g, " ");
    toast.error(
      `Check ${label}: ${error?.message || "this value is not valid"}.`,
    );
  };

  const isDirty = form.formState.isDirty;
  const companyName = form.watch("company_name");
  const gstNo = form.watch("gst_no");
  const logo = form.watch("logo");

  if (isLoading) {
    return <LoadingState message="Loading company profile..." />;
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit, onInvalid)}>
      {/* Company Hero Card */}
      <div
        className="altrex-detail-card"
        style={{
          padding: "1.5rem",
          marginBottom: "1.5rem",
          display: "flex",
          alignItems: "center",
          gap: "1.5rem",
          background:
            "linear-gradient(135deg, color-mix(in srgb, var(--altrex-primary) 6%, var(--altrex-surface)), var(--altrex-surface))",
          borderTop: "3px solid var(--altrex-primary)",
        }}
      >
        {/* Logo / Avatar */}
        <div
          style={{
            width: "min(100%, 4.5rem)",
            height: "4.5rem",
            borderRadius: "1rem",
            border: "2px solid var(--altrex-border)",
            background: "var(--altrex-raised)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            overflow: "hidden",
          }}
        >
          {logo ? (
            <img
              src={logo}
              alt="Company logo"
              style={{ width: "100%", height: "100%", objectFit: "contain" }}
            />
          ) : (
            <Building2 size={32} style={{ color: "var(--altrex-primary)" }} />
          )}
        </div>

        <div style={{ flex: 1 }}>
          <h2
            style={{
              margin: "0 0 0.25rem",
              fontSize: "1.25rem",
              fontWeight: 700,
              color: "var(--altrex-text)",
            }}
          >
            {companyName || "Company Name"}
          </h2>
          {gstNo && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.375rem",
                fontSize: "0.8125rem",
                color: "var(--altrex-muted)",
              }}
            >
              <span
                style={{
                  padding: "2px 0.5rem",
                  borderRadius: "0.375rem",
                  background: "rgba(37,99,235,0.1)",
                  color: "var(--altrex-primary)",
                  fontWeight: 600,
                  fontSize: "0.75rem",
                }}
              >
                GST: {gstNo}
              </span>
            </div>
          )}
          <div style={{ display: "flex", gap: "1rem", marginTop: "0.5rem" }}>
            {form.watch("email") && (
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.3125rem",
                  fontSize: "0.8125rem",
                  color: "var(--altrex-muted)",
                }}
              >
                <Mail size={12} /> {form.watch("email")}
              </span>
            )}
            {form.watch("phone") && (
              <span
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.3125rem",
                  fontSize: "0.8125rem",
                  color: "var(--altrex-muted)",
                }}
              >
                <Phone size={12} /> {form.watch("phone")}
              </span>
            )}
          </div>
        </div>

        {isDirty && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.375rem",
              padding: "0.375rem 0.75rem",
              borderRadius: "0.5rem",
              background: "rgba(245,158,11,0.1)",
              color: "#f59e0b",
              fontSize: "0.8125rem",
              fontWeight: 600,
            }}
          >
            <Info size={14} />
            Unsaved changes
          </div>
        )}
      </div>

      {/* Tab Navigation */}
      <div
        style={{
          display: "flex",
          gap: "0.25rem",
          borderBottom: "1px solid var(--altrex-line)",
          marginBottom: "1.5rem",
        }}
      >
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.4375rem",
              padding: "0.625rem 1rem",
              background: "transparent",
              border: "none",
              borderBottom:
                activeTab === tab.id
                  ? "2px solid var(--altrex-primary)"
                  : "2px solid transparent",
              color:
                activeTab === tab.id
                  ? "var(--altrex-primary)"
                  : "var(--altrex-muted)",
              fontWeight: activeTab === tab.id ? 700 : 500,
              fontSize: "0.875rem",
              cursor: "pointer",
              transition: "all 150ms",
              marginBottom: "-1px",
            }}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="altrex-detail-grid">
        {/* ── Company Identity Tab ── */}
        {activeTab === "identity" && (
          <section className="altrex-detail-card">
            <h2
              className="altrex-detail-card-title"
              style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
            >
              <Building2 size={16} style={{ color: "var(--altrex-primary)" }} />
              Company Identity
            </h2>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: fluidColumns(2),
                gap: FORM_GAP,
              }}
            >
              <label className="altrex-field">
                <span>
                  Company Name{" "}
                  <span style={{ color: "var(--altrex-danger-text)" }}>*</span>
                </span>
                <input
                  className="altrex-input"
                  {...form.register("company_name")}
                />
                {form.formState.errors.company_name && (
                  <p className="altrex-form-error">
                    {form.formState.errors.company_name.message}
                  </p>
                )}
              </label>
              <label className="altrex-field">
                <span>Trade Name</span>
                <input
                  className="altrex-input"
                  {...form.register("trade_name")}
                />
              </label>
              <label className="altrex-field">
                <span>GST Number</span>
                <input
                  className="altrex-input"
                  placeholder="e.g. 27AAPFU0939F1ZV"
                  {...form.register("gst_no")}
                />
              </label>
              <label className="altrex-field">
                <span>PAN Number</span>
                <input
                  className="altrex-input"
                  placeholder="e.g. AAPFU0939F"
                  {...form.register("pan_no")}
                />
              </label>
              <label className="altrex-field">
                <span>Registration Number</span>
                <input
                  className="altrex-input"
                  {...form.register("registration_number")}
                />
              </label>
              <label className="altrex-field">
                <span>Contact Name</span>
                <input
                  className="altrex-input"
                  {...form.register("contact_name")}
                />
              </label>
            </div>
          </section>
        )}

        {/* ── Contact & Location Tab ── */}
        {activeTab === "contact" && (
          <section className="altrex-detail-card">
            <h2
              className="altrex-detail-card-title"
              style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
            >
              <MapPin size={16} style={{ color: "var(--altrex-primary)" }} />
              Contact & Location
            </h2>
            <div
              style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: fluidColumns(2),
                  gap: FORM_GAP,
                }}
              >
                <label className="altrex-field">
                  <span>Email</span>
                  <input
                    className="altrex-input"
                    type="email"
                    {...form.register("email")}
                  />
                  {form.formState.errors.email && (
                    <p className="altrex-form-error">
                      {form.formState.errors.email.message}
                    </p>
                  )}
                </label>
                <label className="altrex-field">
                  <span>Phone</span>
                  <input
                    className="altrex-input"
                    type="tel"
                    {...form.register("phone")}
                  />
                </label>
                <label
                  className="altrex-field"
                  style={{ gridColumn: "1 / -1" }}
                >
                  <span>Website</span>
                  <input
                    className="altrex-input"
                    type="url"
                    placeholder="https://"
                    {...form.register("website")}
                  />
                </label>
              </div>
              <div
                style={{ height: "1px", background: "var(--altrex-line)" }}
              />
              <label className="altrex-field">
                <span>Address Line 1</span>
                <input
                  className="altrex-input"
                  {...form.register("address_line1")}
                />
              </label>
              <label className="altrex-field">
                <span>Address Line 2</span>
                <input
                  className="altrex-input"
                  {...form.register("address_line2")}
                />
              </label>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: fluidColumns(2),
                  gap: FORM_GAP,
                }}
              >
                <LocationCascadeSelect
                  countryId={form.watch("country_id")}
                  stateId={form.watch("state_id")}
                  cityId={form.watch("city_id")}
                  onCountryChange={(v) =>
                    form.setValue("country_id", v, { shouldDirty: true })
                  }
                  onStateChange={(v) =>
                    form.setValue("state_id", v, { shouldDirty: true })
                  }
                  onCityChange={(v) =>
                    form.setValue("city_id", v, { shouldDirty: true })
                  }
                />
                <label className="altrex-field">
                  <span>Pincode</span>
                  <input
                    className="altrex-input"
                    {...form.register("pincode")}
                  />
                </label>
              </div>
            </div>
          </section>
        )}

        {/* ── Banking & Financials Tab ── */}
        {activeTab === "banking" && (
          <section className="altrex-detail-card">
            <h2
              className="altrex-detail-card-title"
              style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
            >
              <CreditCard
                size={16}
                style={{ color: "var(--altrex-primary)" }}
              />
              Banking & Financials
            </h2>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: fluidColumns(2),
                gap: FORM_GAP,
              }}
            >
              {/* Bank Name — dropdown from Bank Master */}
              <label className="altrex-field" style={{ gridColumn: "1 / -1" }}>
                <span>Bank Name</span>
                <Controller
                  control={form.control}
                  name="bank_id"
                  render={({ field }) => (
                    <div style={{ position: "relative" }}>
                      <Select
                        className="altrex-input"
                        style={{
                          appearance: "none",
                          paddingRight: "2rem",
                          cursor: "pointer",
                        }}
                        value={field.value != null ? String(field.value) : ""}
                        onChange={(e) => {
                          const selectedId = e.target.value || null;
                          field.onChange(selectedId);
                          if (selectedId) {
                            const selectedBank = bankList.find(
                              (b) => getBankId(b) === selectedId,
                            );
                            if (selectedBank) {
                              const ifsc = getBankIfsc(selectedBank);
                              const branch = getBankBranch(selectedBank);
                              if (ifsc)
                                form.setValue("ifsc_code", ifsc, {
                                  shouldDirty: true,
                                });
                              if (branch)
                                form.setValue("branch_name", branch, {
                                  shouldDirty: true,
                                });
                            }
                          }
                        }}
                      >
                        <option value="">
                          {isBanksLoading
                            ? "Loading banks..."
                            : "-- Select Bank --"}
                        </option>
                        {sortByName(bankList).map((b) => {
                          const id = getBankId(b);
                          const name = getBankName(b);
                          const ifsc = getBankIfsc(b);
                          const branch = getBankBranch(b);
                          return (
                            <option key={id} value={id}>
                              {name}
                              {ifsc ? ` — ${ifsc}` : ""}
                              {branch ? ` (${branch})` : ""}
                            </option>
                          );
                        })}
                      </Select>
                      {/* Chevron icon */}
                      <svg
                        style={{
                          position: "absolute",
                          right: "0.625rem",
                          top: "50%",
                          transform: "translateY(-50%)",
                          pointerEvents: "none",
                          color: "var(--altrex-muted)",
                        }}
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </div>
                  )}
                />
                {banksErrorText && (
                  <p
                    role="alert"
                    style={{
                      fontSize: "0.75rem",
                      color: "var(--altrex-danger-text, #dc2626)",
                      marginTop: "0.25rem",
                    }}
                  >
                    Banks could not be loaded: {banksErrorText}{" "}
                    <button
                      type="button"
                      style={{
                        border: 0,
                        padding: 0,
                        background: "none",
                        color: "var(--altrex-accent)",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                      onClick={() => void refetchBanks()}
                    >
                      Retry
                    </button>
                  </p>
                )}
                {bankList.length === 0 && !isBanksLoading && !banksError && (
                  <p
                    style={{
                      fontSize: "0.75rem",
                      color: "var(--altrex-muted)",
                      marginTop: "0.25rem",
                    }}
                  >
                    No banks found. Add banks in{" "}
                    <strong>Masters → Banks</strong> first.
                  </p>
                )}
                {/* Show selected bank details as hint */}
                {form.watch("bank_id") &&
                  (() => {
                    const currentBankId = String(form.watch("bank_id"));
                    const b = bankList.find(
                      (x) => getBankId(x) === currentBankId,
                    );
                    if (!b) return null;
                    const ifsc = getBankIfsc(b);
                    const branch = getBankBranch(b);
                    return (
                      <div
                        style={{
                          marginTop: "0.375rem",
                          padding: "0.5rem 0.625rem",
                          borderRadius: "0.5rem",
                          background: "rgba(37,99,235,0.06)",
                          border: "1px solid rgba(37,99,235,0.15)",
                          display: "flex",
                          gap: "1rem",
                          fontSize: "0.75rem",
                          color: "var(--altrex-muted)",
                        }}
                      >
                        {ifsc && (
                          <span>
                            <strong>IFSC:</strong> {ifsc}
                          </span>
                        )}
                        {branch && (
                          <span>
                            <strong>Branch:</strong> {branch}
                          </span>
                        )}
                      </div>
                    );
                  })()}
              </label>

              <label className="altrex-field">
                <span>Account Holder Name</span>
                <input
                  className="altrex-input"
                  {...form.register("account_holder_name")}
                />
              </label>
              <label className="altrex-field">
                <span>Account Number</span>
                <input
                  className="altrex-input"
                  {...form.register("account_no")}
                />
              </label>
              <label className="altrex-field">
                <span>IFSC Code</span>
                <input
                  className="altrex-input"
                  placeholder="e.g. SBIN0001234"
                  {...form.register("ifsc_code")}
                />
              </label>
              <label className="altrex-field">
                <span>SWIFT Code</span>
                <input
                  className="altrex-input"
                  {...form.register("swift_code")}
                />
              </label>
              <label className="altrex-field">
                <span>Branch Name</span>
                <input
                  className="altrex-input"
                  {...form.register("branch_name")}
                />
              </label>
              <label className="altrex-field">
                <span>UPI Number / VPA</span>
                <input
                  className="altrex-input"
                  placeholder="e.g. company@upi"
                  {...form.register("upi_no")}
                />
              </label>
              <label className="altrex-field">
                <span>Opening Balance</span>
                <input
                  className="altrex-input"
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  {...form.register("opening_balance")}
                />
              </label>
              <div className="altrex-field">
                <label htmlFor="profile-currency_id">Default Currency</label>
                <Controller
                  control={form.control}
                  name="currency_id"
                  render={({ field }) => (
                    <Select
                      id="profile-currency_id"
                      className="altrex-input altrex-select"
                      value={field.value != null ? String(field.value) : ""}
                      onChange={(e) => field.onChange(e.target.value || null)}
                    >
                      <option value="">-- Select Currency --</option>
                      {sortByName(currencyOptions).map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </Select>
                  )}
                />
              </div>
              <div className="altrex-field">
                <label htmlFor="profile-financial_year_id">
                  Financial Year
                </label>
                <Controller
                  control={form.control}
                  name="financial_year_id"
                  render={({ field }) => (
                    <Select
                      id="profile-financial_year_id"
                      className="altrex-input altrex-select"
                      value={field.value != null ? String(field.value) : ""}
                      onChange={(e) => field.onChange(e.target.value || null)}
                    >
                      <option value="">-- Select Financial Year --</option>
                      {yearOptions.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </Select>
                  )}
                />
              </div>
            </div>
          </section>
        )}

        {/* ── Branding & Logos Tab ── */}
        {activeTab === "branding" && (
          <section className="altrex-detail-card">
            <h2
              className="altrex-detail-card-title"
              style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
            >
              <ImageIcon size={16} style={{ color: "var(--altrex-primary)" }} />
              Branding & Logos
            </h2>
            <p
              style={{
                fontSize: "0.875rem",
                color: "var(--altrex-muted)",
                marginTop: 0,
                marginBottom: "1.5rem",
              }}
            >
              Upload your company logo and authorized signature — these will
              appear on invoices and documents.
            </p>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: fluidColumns(2),
                gap: FORM_GAP,
              }}
            >
              <Controller
                control={form.control}
                name="logo"
                render={({ field }) => (
                  <FileDropZone
                    label="Company Logo"
                    value={field.value as string | null}
                    onChange={field.onChange}
                  />
                )}
              />
              <Controller
                control={form.control}
                name="authorized_signature"
                render={({ field }) => (
                  <FileDropZone
                    label="Authorized Signature"
                    value={field.value as string | null}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>
          </section>
        )}
      </div>

      {/* Sticky Save Bar */}
      <div
        style={{
          position: "sticky",
          bottom: 0,
          background: "var(--altrex-surface)",
          borderTop: "1px solid var(--altrex-line)",
          padding: "1rem 0",
          display: "flex",
          justifyContent: "flex-end",
          alignItems: "center",
          gap: "0.75rem",
          marginTop: "1.5rem",
          zIndex: 10,
        }}
      >
        {isDirty && (
          <span
            style={{
              fontSize: "0.875rem",
              color: "var(--altrex-muted)",
              marginRight: "auto",
            }}
          >
            You have unsaved changes
          </span>
        )}
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isPending}
          >
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          disabled={isPending || !isDirty}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.375rem",
          }}
        >
          <Save size={15} />
          {isPending ? "Saving..." : "Save Profile"}
        </Button>
      </div>
    </form>
  );
}
