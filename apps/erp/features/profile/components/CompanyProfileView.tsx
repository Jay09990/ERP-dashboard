"use client";

import { toSafeImageUrl } from "@/features/documents/components/DocumentList";
import { bankApi, cityApi, countryApi, stateApi } from "@/features/masters/api";
import { Button, LoadingState } from "@altrex/ui";
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Edit,
  Globe,
  ImageIcon,
  Landmark,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { useState } from "react";
import { useCompanyProfile } from "../api";
import { ProfileForm } from "./ProfileForm";

/**
 * Validates and sanitizes external user-supplied URLs.
 * Ensures the target URL strictly uses `http:` or `https:` protocol to prevent
 * `javascript:`, `data:`, `vbscript:` or other malicious scheme execution.
 */
export function toSafeExternalUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  // Reject URLs containing control characters or HTML entities
  if (
    trimmed
      .split("")
      .some((ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127) ||
    /&#([0-9]+|x[0-9a-f]+);/i.test(trimmed) ||
    /&(Tab|NewLine);/i.test(trimmed)
  ) {
    return null;
  }

  // Safely decode URL components to inspect for obfuscated schemes (e.g. jav%61script:)
  let decoded = trimmed;
  try {
    for (let i = 0; i < 3; i++) {
      const prev = decoded;
      decoded = decodeURIComponent(decoded);
      if (decoded === prev) break;
    }
  } catch {
    // Retain partially decoded state on URIError (e.g. unescaped % in query)
  }

  const cleanDecoded = decoded.replace(/[\x00-\x1f\x7f]/g, "").trim();
  if (/^(javascript|data|vbscript|file|blob|about):/i.test(cleanDecoded)) {
    return null;
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    if (/^[a-z0-9+.-]+:/i.test(cleanDecoded)) {
      return null;
    }
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

function extractRecords(value: unknown): Array<Record<string, any>> {
  if (Array.isArray(value)) return value as Array<Record<string, any>>;
  if (!value || typeof value !== "object") return [];
  for (const nested of Object.values(value as Record<string, any>)) {
    const records = extractRecords(nested);
    if (records.length) return records;
  }
  return [];
}

function normalizeProfile(data: any): Record<string, any> {
  if (!data || typeof data !== "object") return {};
  const profileDetails =
    data.profile_details ??
    data.company ??
    data.profile ??
    data.data ??
    (data.company_name ? data : {});
  const bankDetails =
    data.bank_details ?? data.bank ?? (data.account_no ? data : {});
  return {
    ...profileDetails,
    ...bankDetails,
    bank_id: bankDetails.bank_id ?? profileDetails.bank_id ?? null,
  };
}

export function CompanyProfileView() {
  const { data: profileData, isLoading } = useCompanyProfile();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Master lookups
  const { data: banksData } = bankApi.useDropdown();
  const { data: countriesData } = countryApi.useDropdown();
  const { data: statesData } = stateApi.useDropdown();
  const { data: citiesData } = cityApi.useDropdown();

  const banks = extractRecords(banksData);
  const countries = extractRecords(countriesData);
  const states = extractRecords(statesData);
  const cities = extractRecords(citiesData);

  const profile = normalizeProfile(profileData);

  // Resolved lookup values
  const bankObj = banks.find(
    (b) => String(b.bank_id ?? b.id) === String(profile.bank_id ?? ""),
  );
  const bankName = bankObj ? (bankObj.bank_name ?? bankObj.name) : "";

  const countryObj = countries.find(
    (c) => String(c.country_id ?? c.id) === String(profile.country_id ?? ""),
  );
  const countryName = countryObj
    ? (countryObj.country_name ?? countryObj.name)
    : "";

  const stateObj = states.find(
    (s) => String(s.state_id ?? s.id) === String(profile.state_id ?? ""),
  );
  const stateName = stateObj ? (stateObj.state_name ?? stateObj.name) : "";

  const cityObj = cities.find(
    (c) => String(c.city_id ?? c.id) === String(profile.city_id ?? ""),
  );
  const cityName = cityObj ? (cityObj.city_name ?? cityObj.name) : "";

  const handleCopy = (text: string, label: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 2000);
  };

  if (isLoading) {
    return <LoadingState message="Loading company profile..." />;
  }

  const companyName = profile.company_name || "Company Name Not Set";
  const tradeName = profile.trade_name;
  const logo = toSafeImageUrl(profile.logo);
  const signature = toSafeImageUrl(profile.authorized_signature);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
      {/* ── Top Hero / Header Card ── */}
      <div
        className="altrex-detail-card"
        style={{
          padding: "1.75rem",
          background:
            "linear-gradient(135deg, color-mix(in srgb, var(--altrex-primary) 8%, var(--altrex-surface)), var(--altrex-surface))",
          borderTop: "4px solid var(--altrex-primary)",
          borderRadius: "0.875rem",
          boxShadow: "0 2px 12px rgba(0,0,0,0.03)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "1.25rem",
          }}
        >
          <div
            style={{ display: "flex", alignItems: "center", gap: "1.25rem" }}
          >
            {/* Logo Avatar */}
            <div
              style={{
                width: "min(100%, 5rem)",
                height: "5rem",
                borderRadius: "1rem",
                border: "2px solid var(--altrex-border)",
                background: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                overflow: "hidden",
                boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
              }}
            >
              {logo ? (
                <img
                  src={logo}
                  alt={companyName}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                  }}
                />
              ) : (
                <Building2
                  size={38}
                  style={{ color: "var(--altrex-primary)" }}
                />
              )}
            </div>

            <div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.625rem",
                  flexWrap: "wrap",
                }}
              >
                <h1
                  style={{
                    margin: 0,
                    fontSize: "1.375rem",
                    fontWeight: 700,
                    color: "var(--altrex-text)",
                  }}
                >
                  {companyName}
                </h1>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.25rem",
                    padding: "0.1875rem 0.625rem",
                    borderRadius: "0.75rem",
                    background: "rgba(16,185,129,0.12)",
                    color: "#10b981",
                    fontWeight: 600,
                    fontSize: "0.75rem",
                  }}
                >
                  <ShieldCheck size={13} /> Active Profile
                </span>
              </div>

              {tradeName && (
                <p
                  style={{
                    margin: "2px 0 0",
                    fontSize: "0.875rem",
                    color: "var(--altrex-muted)",
                    fontWeight: 500,
                  }}
                >
                  Trading as: <strong>{tradeName}</strong>
                </p>
              )}

              {/* Identity Badges */}
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "0.5rem",
                  marginTop: "0.625rem",
                }}
              >
                {profile.gst_no && (
                  <span
                    style={{
                      padding: "0.1875rem 0.625rem",
                      borderRadius: "0.375rem",
                      background: "rgba(37,99,235,0.08)",
                      border: "1px solid rgba(37,99,235,0.2)",
                      color: "var(--altrex-primary)",
                      fontWeight: 600,
                      fontSize: "0.8125rem",
                    }}
                  >
                    GSTIN: {profile.gst_no}
                  </span>
                )}
                {profile.pan_no && (
                  <span
                    style={{
                      padding: "0.1875rem 0.625rem",
                      borderRadius: "0.375rem",
                      background: "var(--altrex-raised)",
                      border: "1px solid var(--altrex-border)",
                      color: "var(--altrex-text)",
                      fontWeight: 600,
                      fontSize: "0.8125rem",
                    }}
                  >
                    PAN: {profile.pan_no}
                  </span>
                )}
                {profile.registration_number && (
                  <span
                    style={{
                      padding: "0.1875rem 0.625rem",
                      borderRadius: "0.375rem",
                      background: "var(--altrex-raised)",
                      border: "1px solid var(--altrex-border)",
                      color: "var(--altrex-muted)",
                      fontSize: "0.8125rem",
                    }}
                  >
                    Reg #: {profile.registration_number}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Edit Button */}
          <Button
            onClick={() => setIsEditModalOpen(true)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.5rem",
              padding: "0.625rem 1.25rem",
              fontSize: "0.9063rem",
              fontWeight: 600,
              borderRadius: "0.5rem",
              boxShadow: "0 2px 8px rgba(37,99,235,0.25)",
            }}
          >
            <Edit size={16} />
            Edit Company Profile
          </Button>
        </div>

        {/* Quick Contact Bar */}
        <div
          style={{
            marginTop: "1.25rem",
            paddingTop: "1rem",
            borderTop: "1px solid var(--altrex-line)",
            display: "flex",
            flexWrap: "wrap",
            gap: "1.5rem",
            fontSize: "0.875rem",
            color: "var(--altrex-muted)",
          }}
        >
          {profile.contact_name && (
            <span
              style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}
            >
              <User size={14} style={{ color: "var(--altrex-primary)" }} />
              <span>
                Contact: <strong>{profile.contact_name}</strong>
              </span>
            </span>
          )}
          {profile.email && (
            <span
              style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}
            >
              <Mail size={14} style={{ color: "var(--altrex-primary)" }} />
              <a
                href={`mailto:${profile.email}`}
                style={{ color: "inherit", textDecoration: "none" }}
              >
                {profile.email}
              </a>
            </span>
          )}
          {profile.phone && (
            <span
              style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}
            >
              <Phone size={14} style={{ color: "var(--altrex-primary)" }} />
              <a
                href={`tel:${profile.phone}`}
                style={{ color: "inherit", textDecoration: "none" }}
              >
                {profile.phone}
              </a>
            </span>
          )}
          {toSafeExternalUrl(profile.website) && (
            <span
              style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}
            >
              <Globe size={14} style={{ color: "var(--altrex-primary)" }} />
              <a
                href={toSafeExternalUrl(profile.website)!}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  color: "var(--altrex-primary)",
                  fontWeight: 500,
                  textDecoration: "none",
                }}
              >
                {profile.website}
              </a>
            </span>
          )}
        </div>
      </div>

      {/* ── Details Grid ── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 22.5rem), 1fr))",
          gap: "1.5rem",
        }}
      >
        {/* 1. Identity & Registration */}
        <div className="altrex-detail-card" style={{ padding: "1.5rem" }}>
          <h3
            style={{
              margin: "0 0 1rem",
              fontSize: "1rem",
              fontWeight: 700,
              color: "var(--altrex-text)",
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
            }}
          >
            <Building2 size={18} style={{ color: "var(--altrex-primary)" }} />
            Company Identity
          </h3>
          <div
            style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}
          >
            <DetailRow
              label="Legal Company Name"
              value={profile.company_name}
              bold
            />
            <DetailRow label="Trade / Brand Name" value={profile.trade_name} />
            <DetailRow
              label="GSTIN Number"
              value={profile.gst_no}
              copyable
              onCopy={() => handleCopy(profile.gst_no, "gst")}
              isCopied={copiedField === "gst"}
            />
            <DetailRow
              label="PAN Number"
              value={profile.pan_no}
              copyable
              onCopy={() => handleCopy(profile.pan_no, "pan")}
              isCopied={copiedField === "pan"}
            />
            <DetailRow
              label="Registration Number"
              value={profile.registration_number}
            />
            <DetailRow
              label="Primary Contact Person"
              value={profile.contact_name}
            />
          </div>
        </div>

        {/* 2. Contact & Address */}
        <div className="altrex-detail-card" style={{ padding: "1.5rem" }}>
          <h3
            style={{
              margin: "0 0 1rem",
              fontSize: "1rem",
              fontWeight: 700,
              color: "var(--altrex-text)",
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
            }}
          >
            <MapPin size={18} style={{ color: "var(--altrex-primary)" }} />
            Contact & Address Details
          </h3>
          <div
            style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}
          >
            <DetailRow label="Official Email" value={profile.email} />
            <DetailRow label="Phone Number" value={profile.phone} />
            <DetailRow label="Website" value={profile.website} />
            <DetailRow label="Address Line 1" value={profile.address_line1} />
            <DetailRow label="Address Line 2" value={profile.address_line2} />
            <DetailRow
              label="Location"
              value={
                [cityName, stateName, countryName].filter(Boolean).join(", ") ||
                profile.address
              }
            />
            <DetailRow label="Pincode" value={profile.pincode} />
          </div>
        </div>

        {/* 3. Banking & Financial Details */}
        <div
          className="altrex-detail-card"
          style={{ padding: "1.5rem", gridColumn: "1 / -1" }}
        >
          <h3
            style={{
              margin: "0 0 1rem",
              fontSize: "1rem",
              fontWeight: 700,
              color: "var(--altrex-text)",
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
            }}
          >
            <Landmark size={18} style={{ color: "var(--altrex-primary)" }} />
            Banking & Financial Details
          </h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(min(100%, 17.5rem), 1fr))",
              gap: "1rem",
            }}
          >
            <DetailRow
              label="Bank Name"
              value={bankName || profile.bank_name || "Not selected"}
              bold
            />
            <DetailRow
              label="Account Holder Name"
              value={profile.account_holder_name}
            />
            <DetailRow
              label="Account Number"
              value={profile.account_no}
              copyable
              onCopy={() => handleCopy(profile.account_no, "acc")}
              isCopied={copiedField === "acc"}
              bold
            />
            <DetailRow
              label="IFSC Code"
              value={profile.ifsc_code}
              copyable
              onCopy={() => handleCopy(profile.ifsc_code, "ifsc")}
              isCopied={copiedField === "ifsc"}
            />
            <DetailRow label="Branch Name" value={profile.branch_name} />
            <DetailRow label="SWIFT Code" value={profile.swift_code} />
            <DetailRow label="UPI ID / VPA" value={profile.upi_no} />
            <DetailRow
              label="Opening Balance"
              value={
                profile.opening_balance != null
                  ? `₹${Number(profile.opening_balance).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`
                  : null
              }
            />
          </div>
        </div>

        {/* 4. Branding & Signature */}
        <div
          className="altrex-detail-card"
          style={{ padding: "1.5rem", gridColumn: "1 / -1" }}
        >
          <h3
            style={{
              margin: "0 0 1rem",
              fontSize: "1rem",
              fontWeight: 700,
              color: "var(--altrex-text)",
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
            }}
          >
            <ImageIcon size={18} style={{ color: "var(--altrex-primary)" }} />
            Branding & Authorized Signature
          </h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(min(100%, 16.25rem), 1fr))",
              gap: "1.5rem",
            }}
          >
            {/* Logo Preview */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.5rem",
              }}
            >
              <span
                style={{
                  fontSize: "0.8125rem",
                  fontWeight: 600,
                  color: "var(--altrex-muted)",
                }}
              >
                Company Logo
              </span>
              <div
                style={{
                  height: "7.5rem",
                  borderRadius: "0.625rem",
                  border: "1px dashed var(--altrex-border)",
                  background: "var(--altrex-raised)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "1rem",
                  overflow: "hidden",
                }}
              >
                {logo ? (
                  <img
                    src={logo}
                    alt="Company Logo"
                    style={{
                      maxHeight: "100%",
                      maxWidth: "100%",
                      objectFit: "contain",
                    }}
                  />
                ) : (
                  <span
                    style={{
                      fontSize: "0.8125rem",
                      color: "var(--altrex-muted)",
                    }}
                  >
                    No logo uploaded
                  </span>
                )}
              </div>
            </div>

            {/* Signature Preview */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.5rem",
              }}
            >
              <span
                style={{
                  fontSize: "0.8125rem",
                  fontWeight: 600,
                  color: "var(--altrex-muted)",
                }}
              >
                Authorized Signature
              </span>
              <div
                style={{
                  height: "7.5rem",
                  borderRadius: "0.625rem",
                  border: "1px dashed var(--altrex-border)",
                  background: "var(--altrex-raised)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "1rem",
                  overflow: "hidden",
                }}
              >
                {signature ? (
                  <img
                    src={signature}
                    alt="Authorized Signature"
                    style={{
                      maxHeight: "100%",
                      maxWidth: "100%",
                      objectFit: "contain",
                    }}
                  />
                ) : (
                  <span
                    style={{
                      fontSize: "0.8125rem",
                      color: "var(--altrex-muted)",
                    }}
                  >
                    No signature uploaded
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Edit Profile Modal / Slide-over ── */}
      {isEditModalOpen && (
        <div
          className="altrex-dialog-backdrop"
          role="presentation"
          onClick={() => setIsEditModalOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            backdropFilter: "blur(3px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: "1.5rem",
          }}
        >
          <div
            className="altrex-dialog"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "53.75rem",
              maxHeight: "90vh",
              overflowY: "auto",
              background: "var(--altrex-surface)",
              borderRadius: "1rem",
              boxShadow: "0 20px 50px rgba(0,0,0,0.2)",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: "1.25rem 1.5rem",
                borderBottom: "1px solid var(--altrex-line)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                position: "sticky",
                top: 0,
                background: "var(--altrex-surface)",
                zIndex: 10,
              }}
            >
              <div>
                <h2
                  style={{
                    margin: 0,
                    fontSize: "1.125rem",
                    fontWeight: 700,
                    color: "var(--altrex-text)",
                  }}
                >
                  Update Company Profile
                </h2>
                <p
                  style={{
                    margin: "2px 0 0",
                    fontSize: "0.8125rem",
                    color: "var(--altrex-muted)",
                  }}
                >
                  Modify company identity, address, banking details, and
                  uploaded logos.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                style={{
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  color: "var(--altrex-muted)",
                  padding: "0.375rem",
                  borderRadius: "0.375rem",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body with Form */}
            <div style={{ padding: "1.5rem" }}>
              <ProfileForm
                isModal
                onSuccess={() => setIsEditModalOpen(false)}
                onCancel={() => setIsEditModalOpen(false)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DetailRow({
  label,
  value,
  bold = false,
  copyable = false,
  onCopy,
  isCopied = false,
}: {
  label: string;
  value?: string | number | null;
  bold?: boolean;
  copyable?: boolean;
  onCopy?: () => void;
  isCopied?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0.5rem 0.75rem",
        borderRadius: "0.5rem",
        background: "var(--altrex-raised)",
        gap: "0.75rem",
      }}
    >
      <span
        style={{
          fontSize: "0.8438rem",
          color: "var(--altrex-muted)",
          fontWeight: 500,
        }}
      >
        {label}
      </span>
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <span
          style={{
            fontSize: "0.875rem",
            color: value ? "var(--altrex-text)" : "var(--altrex-muted)",
            fontWeight: bold ? 700 : 500,
            fontStyle: value ? "normal" : "italic",
          }}
        >
          {value || "Not provided"}
        </span>
        {copyable && value && (
          <button
            type="button"
            onClick={onCopy}
            title="Copy to clipboard"
            style={{
              background: "transparent",
              border: "none",
              cursor: "pointer",
              color: isCopied ? "#10b981" : "var(--altrex-muted)",
              display: "flex",
              alignItems: "center",
              padding: "2px",
            }}
          >
            {isCopied ? <Check size={14} /> : <Copy size={14} />}
          </button>
        )}
      </div>
    </div>
  );
}
