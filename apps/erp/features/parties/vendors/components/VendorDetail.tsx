"use client";

import { PartyInsights } from "@/features/parties/shared/components/PartyInsights";
import { toSafeExternalUrl } from "@/features/profile/components/CompanyProfileView";
import { FORM_GAP, fluidColumns } from "@/lib/ui/fluid-grid";
import { LoadingState } from "@altrex/ui";
import {
  ArrowLeft,
  Edit2,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Phone,
  User,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  PartyFormDrawer,
  type PartyFormValues,
  type PartyRecord,
} from "../../shared";
import { useUpdateVendor, useVendor } from "../api";

interface VendorDetailProps {
  id: string | number;
}

export function VendorDetail({ id }: VendorDetailProps) {
  const { data: vendor, isLoading } = useVendor(id);
  const { mutateAsync: updateVendor, isPending: isUpdating } =
    useUpdateVendor();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleFormSubmit = async (values: PartyFormValues) => {
    try {
      await updateVendor({ id, body: values });
      setDrawerOpen(false);
    } catch (err) {
      console.error("Failed to update vendor:", err);
    }
  };

  if (isLoading) {
    return <LoadingState message="Loading vendor profile..." />;
  }

  if (!vendor) {
    return (
      <div
        style={{
          padding: "2.5rem",
          textAlign: "center",
          color: "var(--altrex-muted)",
        }}
      >
        <p>Vendor not found.</p>
        <Link
          href="/parties/vendors"
          className="altrex-button altrex-button-secondary"
        >
          Back to Vendors
        </Link>
      </div>
    );
  }

  const addresses = vendor.addresses || vendor.tbl_party_addresses || [];
  const contactPersons =
    vendor.contactPersons ||
    vendor.contactperson ||
    vendor.tbl_party_contact_person ||
    [];
  const balance = Number.parseFloat(String(vendor.opening_balance || 0));

  return (
    <div>
      <div className="altrex-page-header">
        <div style={{ display: "flex", alignItems: "center", gap: "0.875rem" }}>
          <Link
            href="/parties/vendors"
            className="altrex-icon-button"
            aria-label="Back to vendors"
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <span className="altrex-eyebrow">Vendors / Profile</span>
            <h1>{vendor.party_name}</h1>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="altrex-button altrex-button-secondary"
          style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
        >
          <Edit2 size={15} />
          <span>Edit Vendor</span>
        </button>
      </div>

      <PartyInsights kind="vendor" partyId={String(id)} />

      <div
        className="party-detail-grid"
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) minmax(0, 21.25rem)",
          gap: "1.25rem",
          alignItems: "start",
        }}
      >
        <div
          style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}
        >
          {/* Identity */}
          <div className="altrex-card">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "1rem",
                paddingBottom: "1.125rem",
                borderBottom: "1px solid var(--altrex-line)",
                marginBottom: "1.125rem",
              }}
            >
              <div
                style={{
                  width: "min(100%, 3.5rem)",
                  height: "3.5rem",
                  borderRadius: "0.75rem",
                  background: "var(--altrex-hover)",
                  color: "var(--altrex-primary)",
                  display: "grid",
                  placeItems: "center",
                  fontSize: "1.375rem",
                  fontWeight: 800,
                  flexShrink: 0,
                }}
              >
                {vendor.party_name?.charAt(0).toUpperCase()}
              </div>
              <div>
                <h2
                  style={{
                    margin: "0 0 2px",
                    fontSize: "1.25rem",
                    fontWeight: 800,
                    color: "var(--altrex-text)",
                  }}
                >
                  {vendor.party_name}
                </h2>
                <span
                  style={{ fontSize: "0.875rem", color: "var(--altrex-muted)" }}
                >
                  Vendor ID: #{id}
                </span>
              </div>
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: fluidColumns(2),
                gap: FORM_GAP,
              }}
            >
              {vendor.phone && (
                <div>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      color: "var(--altrex-muted)",
                    }}
                  >
                    Phone
                  </span>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.375rem",
                      marginTop: "0.25rem",
                    }}
                  >
                    <Phone size={13} style={{ color: "var(--altrex-muted)" }} />
                    <span
                      style={{
                        fontSize: "0.9375rem",
                        fontWeight: 600,
                        color: "var(--altrex-text)",
                      }}
                    >
                      {vendor.phone}
                    </span>
                  </div>
                </div>
              )}
              {vendor.email && (
                <div>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      color: "var(--altrex-muted)",
                    }}
                  >
                    Email
                  </span>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.375rem",
                      marginTop: "0.25rem",
                    }}
                  >
                    <Mail size={13} style={{ color: "var(--altrex-muted)" }} />
                    <span
                      style={{
                        fontSize: "0.9375rem",
                        fontWeight: 600,
                        color: "var(--altrex-text)",
                      }}
                    >
                      {vendor.email}
                    </span>
                  </div>
                </div>
              )}
              {vendor.gst_no && (
                <div>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      color: "var(--altrex-muted)",
                    }}
                  >
                    GSTIN
                  </span>
                  <div style={{ marginTop: "0.25rem" }}>
                    <span
                      style={{
                        fontSize: "0.875rem",
                        fontFamily: "monospace",
                        color: "var(--altrex-text)",
                        fontWeight: 600,
                      }}
                    >
                      {vendor.gst_no}
                    </span>
                  </div>
                </div>
              )}
              {vendor.pan_no && (
                <div>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      color: "var(--altrex-muted)",
                    }}
                  >
                    PAN
                  </span>
                  <div style={{ marginTop: "0.25rem" }}>
                    <span
                      style={{
                        fontSize: "0.875rem",
                        fontFamily: "monospace",
                        color: "var(--altrex-text)",
                        fontWeight: 600,
                      }}
                    >
                      {vendor.pan_no}
                    </span>
                  </div>
                </div>
              )}
              {toSafeExternalUrl(vendor.website) && (
                <div>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      color: "var(--altrex-muted)",
                    }}
                  >
                    Website
                  </span>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.375rem",
                      marginTop: "0.25rem",
                    }}
                  >
                    <Globe size={13} style={{ color: "var(--altrex-muted)" }} />
                    <a
                      href={toSafeExternalUrl(vendor.website)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        fontSize: "0.9375rem",
                        color: "var(--altrex-link)",
                        fontWeight: 600,
                        display: "flex",
                        alignItems: "center",
                        gap: "0.25rem",
                      }}
                    >
                      {vendor.website} <ExternalLink size={11} />
                    </a>
                  </div>
                </div>
              )}
            </div>
            {vendor.notes && (
              <div
                style={{
                  marginTop: "1rem",
                  paddingTop: "0.875rem",
                  borderTop: "1px solid var(--altrex-line)",
                }}
              >
                <span
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.06em",
                    color: "var(--altrex-muted)",
                  }}
                >
                  Notes
                </span>
                <p
                  style={{
                    margin: "0.375rem 0 0",
                    fontSize: "0.875rem",
                    color: "var(--altrex-text)",
                    lineHeight: 1.6,
                  }}
                >
                  {vendor.notes}
                </p>
              </div>
            )}
          </div>

          {/* Addresses */}
          {addresses.length > 0 && (
            <div className="altrex-card">
              <h3
                style={{
                  margin: "0 0 1rem",
                  fontSize: "1rem",
                  fontWeight: 800,
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                }}
              >
                <MapPin size={16} style={{ color: "var(--altrex-primary)" }} />
                Addresses ({addresses.length})
              </h3>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: fluidColumns(2),
                  gap: FORM_GAP,
                }}
              >
                {addresses.map((addr: any, i: number) => (
                  <div
                    key={addr.address_id || addr.id || i}
                    style={{
                      padding: "0.875rem",
                      border: "1px solid var(--altrex-border)",
                      borderRadius: "0.5rem",
                      background: "var(--altrex-canvas)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "0.5rem",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "0.8125rem",
                          fontWeight: 700,
                          color: "var(--altrex-text)",
                        }}
                      >
                        {(addr.address_type === "billing"
                          ? vendor.party_name
                          : addr.address_label) || `Address ${i + 1}`}
                      </span>
                      <span
                        style={{
                          fontSize: "0.6875rem",
                          fontWeight: 700,
                          textTransform: "uppercase",
                          background: "var(--altrex-hover)",
                          color: "var(--altrex-primary)",
                          padding: "2px 0.5rem",
                          borderRadius: "6.1875rem",
                        }}
                      >
                        {addr.address_type || "billing"}
                      </span>
                    </div>
                    {addr.attention_to && (
                      <p
                        style={{
                          margin: "0 0 2px",
                          fontSize: "0.8125rem",
                          fontWeight: 600,
                          color: "var(--altrex-text)",
                        }}
                      >
                        {addr.attention_to}
                      </p>
                    )}
                    <p
                      style={{
                        margin: 0,
                        fontSize: "0.8125rem",
                        color: "var(--altrex-muted)",
                        lineHeight: 1.6,
                      }}
                    >
                      {[addr.address_line1, addr.address_line2, addr.pincode]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                    {addr.gst_no && (
                      <p
                        style={{
                          margin: "2px 0 0",
                          fontSize: "0.8125rem",
                          fontWeight: 600,
                          color: "var(--altrex-text)",
                        }}
                      >
                        GSTIN {addr.gst_no}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Contact Persons */}
          {contactPersons.length > 0 && (
            <div className="altrex-card">
              <h3
                style={{
                  margin: "0 0 1rem",
                  fontSize: "1rem",
                  fontWeight: 800,
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                }}
              >
                <User size={16} style={{ color: "var(--altrex-primary)" }} />
                Contact Persons ({contactPersons.length})
              </h3>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.625rem",
                }}
              >
                {contactPersons.map((cp: any, i: number) => (
                  <div
                    key={cp.person_id || cp.id || i}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.75rem",
                      padding: "0.75rem",
                      border: "1px solid var(--altrex-border)",
                      borderRadius: "0.5rem",
                      background: "var(--altrex-canvas)",
                    }}
                  >
                    <div
                      style={{
                        width: "min(100%, 2.25rem)",
                        height: "2.25rem",
                        borderRadius: "50%",
                        background: "var(--altrex-hover)",
                        color: "var(--altrex-primary)",
                        display: "grid",
                        placeItems: "center",
                        fontWeight: 800,
                        fontSize: "0.9375rem",
                        flexShrink: 0,
                      }}
                    >
                      {cp.name?.charAt(0).toUpperCase()}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div
                        style={{
                          fontSize: "0.9375rem",
                          fontWeight: 700,
                          color: "var(--altrex-text)",
                        }}
                      >
                        {cp.name}
                      </div>
                      <div
                        style={{
                          fontSize: "0.8125rem",
                          color: "var(--altrex-muted)",
                        }}
                      >
                        {[cp.email, cp.phone].filter(Boolean).join(" · ")}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right — Financial */}
        <div>
          <div className="altrex-card">
            <h3
              style={{
                margin: "0 0 0.875rem",
                fontSize: "0.9375rem",
                fontWeight: 800,
                color: "var(--altrex-text)",
              }}
            >
              Financial Summary
            </h3>
            <div
              style={{
                borderBottom: "1px solid var(--altrex-line)",
                paddingBottom: "0.875rem",
                marginBottom: "0.875rem",
              }}
            >
              <span
                style={{
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  color: "var(--altrex-muted)",
                }}
              >
                Opening Balance
              </span>
              <div
                style={{
                  fontSize: "1.625rem",
                  fontWeight: 800,
                  fontVariantNumeric: "tabular-nums",
                  color:
                    balance < 0
                      ? "var(--altrex-danger-text)"
                      : "var(--altrex-text)",
                  marginTop: "0.25rem",
                }}
              >
                ₹{" "}
                {balance.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </div>
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.625rem",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span
                  style={{
                    fontSize: "0.8125rem",
                    color: "var(--altrex-muted)",
                  }}
                >
                  Address Points
                </span>
                <span
                  style={{
                    fontSize: "0.875rem",
                    fontWeight: 700,
                    color: "var(--altrex-text)",
                  }}
                >
                  {addresses.length}
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span
                  style={{
                    fontSize: "0.8125rem",
                    color: "var(--altrex-muted)",
                  }}
                >
                  Contact Persons
                </span>
                <span
                  style={{
                    fontSize: "0.875rem",
                    fontWeight: 700,
                    color: "var(--altrex-text)",
                  }}
                >
                  {contactPersons.length}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <PartyFormDrawer
        partyType="vendor"
        party={vendor as PartyRecord}
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onSubmit={handleFormSubmit}
        isSubmitting={isUpdating}
      />
    </div>
  );
}
