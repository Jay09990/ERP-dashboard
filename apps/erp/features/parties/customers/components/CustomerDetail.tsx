"use client";

import { PartyInsights } from "@/features/parties/shared/components/PartyInsights";
import { toSafeExternalUrl } from "@/features/profile/components/CompanyProfileView";
import { FORM_GAP, fluidColumns } from "@/lib/ui/fluid-grid";
import { LoadingState } from "@altrex/ui";
import {
  ArrowLeft,
  Building2,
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
import { useCustomer, useUpdateCustomer } from "../api";

interface CustomerDetailProps {
  id: string | number;
}

export function CustomerDetail({ id }: CustomerDetailProps) {
  const { data: customer, isLoading } = useCustomer(id);
  const { mutateAsync: updateCustomer, isPending: isUpdating } =
    useUpdateCustomer();

  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleFormSubmit = async (values: PartyFormValues) => {
    try {
      await updateCustomer({ id, body: values });
      setDrawerOpen(false);
    } catch (err) {
      console.error("Failed to update customer:", err);
    }
  };

  if (isLoading) {
    return <LoadingState message="Loading customer profile..." />;
  }

  if (!customer) {
    return (
      <div
        style={{
          padding: "2.5rem",
          textAlign: "center",
          color: "var(--altrex-muted)",
        }}
      >
        <p>Customer not found.</p>
        <Link
          href="/parties/customers"
          className="altrex-button altrex-button-secondary"
        >
          Back to Customers
        </Link>
      </div>
    );
  }

  const addresses = customer.addresses || customer.tbl_party_addresses || [];
  const contactPersons =
    customer.contactPersons ||
    customer.contactperson ||
    customer.tbl_party_contact_person ||
    [];
  const balance = Number.parseFloat(String(customer.opening_balance || 0));

  return (
    <div>
      {/* Page Header */}
      <div className="altrex-page-header">
        <div style={{ display: "flex", alignItems: "center", gap: "0.875rem" }}>
          <Link
            href="/parties/customers"
            className="altrex-icon-button"
            aria-label="Back to customers"
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <span className="altrex-eyebrow">Customers / Profile</span>
            <h1>{customer.party_name}</h1>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="altrex-button altrex-button-secondary"
          style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
        >
          <Edit2 size={15} />
          <span>Edit Customer</span>
        </button>
      </div>

      <PartyInsights kind="customer" partyId={String(id)} />

      <div
        className="party-detail-grid"
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) minmax(0, 21.25rem)",
          gap: "1.25rem",
          alignItems: "start",
        }}
      >
        {/* Left Column */}
        <div
          style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}
        >
          {/* Identity Card */}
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
                {customer.party_name?.charAt(0).toUpperCase()}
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
                  {customer.party_name}
                </h2>
                <span
                  style={{ fontSize: "0.875rem", color: "var(--altrex-muted)" }}
                >
                  Customer ID: #{id}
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
              {customer.phone && (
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
                      {customer.phone}
                    </span>
                  </div>
                </div>
              )}

              {customer.email && (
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
                      {customer.email}
                    </span>
                  </div>
                </div>
              )}

              {customer.contact_name && (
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
                    Primary Contact
                  </span>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.375rem",
                      marginTop: "0.25rem",
                    }}
                  >
                    <User size={13} style={{ color: "var(--altrex-muted)" }} />
                    <span
                      style={{
                        fontSize: "0.9375rem",
                        fontWeight: 600,
                        color: "var(--altrex-text)",
                      }}
                    >
                      {customer.contact_name}
                    </span>
                  </div>
                </div>
              )}

              {toSafeExternalUrl(customer.website) && (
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
                      href={toSafeExternalUrl(customer.website)!}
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
                      {customer.website}
                      <ExternalLink size={11} />
                    </a>
                  </div>
                </div>
              )}

              {customer.gst_no && (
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
                      {customer.gst_no}
                    </span>
                  </div>
                </div>
              )}

              {customer.pan_no && (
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
                      {customer.pan_no}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {customer.notes && (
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
                  {customer.notes}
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
                          ? customer.party_name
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

        {/* Right Column — Financial Summary */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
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
                    balance >= 0
                      ? "var(--altrex-text)"
                      : "var(--altrex-danger-text)",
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

      {/* Edit Drawer */}
      <PartyFormDrawer
        partyType="customer"
        party={customer as PartyRecord}
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onSubmit={handleFormSubmit}
        isSubmitting={isUpdating}
      />
    </div>
  );
}
