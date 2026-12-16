"use client";

import {
  Building2,
  Edit2,
  Eye,
  Mail,
  MapPin,
  MoreVertical,
  Phone,
  FileSpreadsheet,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  Download,
} from "lucide-react";
import { PartyImportDialog } from "@/features/parties/shared/components/PartyImportDialog";
import Link from "next/link";
import { SortableTh, toast, useTableSort } from "@altrex/ui";
import { apiErrorMessage, downloadFromApi } from "@/lib/api/files";
import { partyFileEndpoints } from "@/features/parties/shared/import";
import { useEffect, useMemo, useState } from "react";
import {
  PartyFormDrawer,
  type PartyFormValues,
  type PartyRecord,
} from "../../shared";
import {
  useCreateCustomer,
  useCustomers,
  useDeleteCustomer,
  useUpdateCustomer,
} from "../api";

/** What each sortable column of the table orders by. */
function partySortValue(party: PartyRecord, key: string): unknown {
  if (key === "opening_balance")
    return Number.parseFloat(String(party.opening_balance || 0)) || 0;
  return party[key as keyof PartyRecord];
}

export function CustomerList() {
  const { data: customers = [], isLoading, error } = useCustomers();
  const { mutateAsync: createCustomer, isPending: isCreating } =
    useCreateCustomer();
  const { mutateAsync: updateCustomer, isPending: isUpdating } =
    useUpdateCustomer();
  const { mutateAsync: deleteCustomer, isPending: isDeleting } =
    useDeleteCustomer();

  const [searchQuery, setSearchQuery] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  /** The backend builds the Excel file of all customers. */
  const exportParties = async () => {
    setExporting(true);
    try {
      await downloadFromApi(
        partyFileEndpoints("customer").exportUrl,
        `customers_${new Date().toISOString().slice(0, 10)}.xlsx`,
      );
    } catch (error) {
      toast.error(await apiErrorMessage(error, "Could not export customers."));
    } finally {
      setExporting(false);
    }
  };
  const [selectedCustomer, setSelectedCustomer] = useState<PartyRecord | null>(
    null,
  );
  const [deleteId, setDeleteId] = useState<string | number | null>(null);

  // Close delete modal on Escape key press
  useEffect(() => {
    if (deleteId === null) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isDeleting) {
        setDeleteId(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [deleteId, isDeleting]);

  // Single-pass statistics calculation inside useMemo
  // Replaces 3 separate inline passes (.filter, .filter, .reduce) in render body,
  // preventing redundant $O(N)$ traversals and array allocations on every keystroke or state update.
  const { activeCount, gstCount, locationCount } = useMemo(() => {
    let active = 0;
    let gst = 0;
    let locations = 0;
    for (const c of customers as PartyRecord[]) {
      if (c.status !== "inactive") active++;
      if (c.gst_no) gst++;
      locations += c.addresses?.length || c.tbl_party_addresses?.length || 0;
    }
    return {
      activeCount: active,
      gstCount: gst,
      locationCount: locations,
    };
  }, [customers]);

  // Filtered customer list
  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c: PartyRecord) => {
      const name = c.party_name?.toLowerCase();
      const phone = c.phone?.toLowerCase();
      const email = c.email?.toLowerCase();
      const gst = c.gst_no?.toLowerCase();
      const contact = c.contact_name?.toLowerCase();
      return (
        name?.includes(q) ||
        phone?.includes(q) ||
        email?.includes(q) ||
        gst?.includes(q) ||
        contact?.includes(q)
      );
    });
  }, [customers, searchQuery]);

  // Opens A→Z by name; clicking a column header sorts by that column.
  const {
    sorted: sortedCustomers,
    sort,
    toggle: toggleSort,
  } = useTableSort(filteredCustomers, partySortValue, {
    key: "party_name",
    dir: "asc",
  });

  const handleOpenCreate = () => {
    setSelectedCustomer(null);
    setDrawerOpen(true);
  };

  const handleOpenEdit = (customer: PartyRecord) => {
    setSelectedCustomer(customer);
    setDrawerOpen(true);
  };

  const handleFormSubmit = async (values: PartyFormValues) => {
    try {
      if (
        selectedCustomer &&
        (selectedCustomer.id || selectedCustomer.party_id)
      ) {
        const id = selectedCustomer.id || selectedCustomer.party_id!;
        await updateCustomer({ id, body: values });
      } else {
        await createCustomer(values);
      }
      setDrawerOpen(false);
      setSelectedCustomer(null);
    } catch (err: any) {
      console.error("Failed to save customer:", err?.message || err);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteId) return;
    try {
      await deleteCustomer(deleteId);
      setDeleteId(null);
    } catch (err) {
      console.error("Failed to delete customer:", err);
    }
  };

  return (
    <div>
      {/* Page Header */}
      <div className="altrex-page-header">
        <div>
          <span className="altrex-eyebrow">Directory / Parties</span>
          <h1>Customers</h1>
        </div>

        <div className="party-header-actions">
          <button
            type="button"
            onClick={exportParties}
            disabled={exporting}
            className="altrex-button altrex-button-secondary"
          >
            <Download size={16} />
            <span>{exporting ? "Exporting…" : "Export"}</span>
          </button>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="altrex-button altrex-button-secondary"
          >
            <FileSpreadsheet size={16} />
            <span>Import</span>
          </button>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="altrex-button altrex-button-primary"
          >
            <Plus size={16} />
            <span>Add Customer</span>
          </button>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="altrex-stat-grid">
        <div
          className="altrex-card"
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div className="altrex-stat-label">Total Customers</div>
            <div
              style={{
                width: "min(100%, 2.125rem)",
                height: "2.125rem",
                borderRadius: "0.5rem",
                background:
                  "color-mix(in srgb, var(--altrex-primary) 15%, transparent)",
                color: "var(--altrex-primary)",
                display: "grid",
                placeItems: "center",
              }}
            >
              <Users size={17} />
            </div>
          </div>
          <div className="altrex-stat-value">{customers.length}</div>
          <span className="altrex-stat-helper">
            Registered business accounts
          </span>
        </div>

        <div
          className="altrex-card"
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div className="altrex-stat-label">Active Directory</div>
            <div
              style={{
                width: "min(100%, 2.125rem)",
                height: "2.125rem",
                borderRadius: "0.5rem",
                background: "rgba(34, 197, 94, 0.15)",
                color: "#22c55e",
                display: "grid",
                placeItems: "center",
              }}
            >
              <UserCheck size={17} />
            </div>
          </div>
          <div className="altrex-stat-value">{activeCount}</div>
          <span className="altrex-stat-helper">
            Eligible for quotation & sales
          </span>
        </div>

        <div
          className="altrex-card"
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div className="altrex-stat-label">With GSTIN</div>
            <div
              style={{
                width: "min(100%, 2.125rem)",
                height: "2.125rem",
                borderRadius: "0.5rem",
                background: "rgba(168, 85, 247, 0.15)",
                color: "#a855f7",
                display: "grid",
                placeItems: "center",
              }}
            >
              <ShieldCheck size={17} />
            </div>
          </div>
          <div className="altrex-stat-value">{gstCount}</div>
          <span className="altrex-stat-helper">Tax compliant entities</span>
        </div>

        <div
          className="altrex-card"
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div className="altrex-stat-label">Locations Saved</div>
            <div
              style={{
                width: "min(100%, 2.125rem)",
                height: "2.125rem",
                borderRadius: "0.5rem",
                background: "rgba(249, 115, 22, 0.15)",
                color: "#f97316",
                display: "grid",
                placeItems: "center",
              }}
            >
              <MapPin size={17} />
            </div>
          </div>
          <div className="altrex-stat-value">{locationCount}</div>
          <span className="altrex-stat-helper">Billing & shipping points</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div
        className="altrex-card"
        style={{
          padding: "1rem 1.25rem",
          marginBottom: "1.25rem",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "1rem",
        }}
      >
        <div
          style={{
            position: "relative",
            width: "100%",
            maxWidth: "23.75rem",
          }}
        >
          <Search
            size={16}
            style={{
              position: "absolute",
              left: 12,
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--altrex-muted)",
            }}
          />
          <input
            type="text"
            className="altrex-input"
            placeholder="Search by name, phone, email, GSTIN..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ width: "100%", paddingLeft: "2.25rem" }}
          />
        </div>

        <span style={{ fontSize: "0.875rem", color: "var(--altrex-muted)" }}>
          Showing <strong>{filteredCustomers.length}</strong> of{" "}
          <strong>{customers.length}</strong> customers
        </span>
      </div>

      {/* Data Table */}
      <div className="altrex-card" style={{ padding: 0, overflow: "hidden" }}>
        <div style={{ overflowX: "auto" }}>
          <table className="altrex-table">
            <thead>
              <tr>
                <SortableTh
                  label="Customer"
                  sortKey="party_name"
                  sort={sort}
                  onSort={toggleSort}
                  style={{ width: "25%" }}
                />
                <SortableTh
                  label="Contact Person"
                  sortKey="contact_name"
                  sort={sort}
                  onSort={toggleSort}
                  style={{ width: "20%" }}
                />
                <SortableTh
                  label="Phone"
                  sortKey="phone"
                  sort={sort}
                  onSort={toggleSort}
                  style={{ width: "15%" }}
                />
                <SortableTh
                  label="GSTIN"
                  sortKey="gst_no"
                  sort={sort}
                  onSort={toggleSort}
                  style={{ width: "15%" }}
                />
                <SortableTh
                  label="Balance"
                  sortKey="opening_balance"
                  sort={sort}
                  onSort={toggleSort}
                  style={{ width: "15%", textAlign: "right" }}
                />
                <th style={{ width: "10%", textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td
                    colSpan={6}
                    role="status"
                    aria-live="polite"
                    aria-busy="true"
                    style={{
                      textAlign: "center",
                      padding: "2.5rem",
                      color: "var(--altrex-muted)",
                    }}
                  >
                    <span className="altrex-spinner" aria-hidden="true" />{" "}
                    Loading customer directory...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{
                      textAlign: "center",
                      padding: "3rem",
                      color: "var(--altrex-danger-text)",
                    }}
                  >
                    Could not load customers from the server.
                  </td>
                </tr>
              ) : filteredCustomers.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{
                      textAlign: "center",
                      padding: "3rem",
                      color: "var(--altrex-muted)",
                    }}
                  >
                    <UserCheck
                      size={32}
                      style={{
                        margin: "0 auto 0.625rem",
                        opacity: 0.5,
                        display: "block",
                      }}
                    />
                    <div
                      style={{
                        fontSize: "0.9375rem",
                        fontWeight: 700,
                        color: "var(--altrex-text)",
                      }}
                    >
                      No customers found
                    </div>
                    <p
                      style={{
                        margin: "0.25rem 0 0.875rem",
                        fontSize: "0.8125rem",
                      }}
                    >
                      {searchQuery
                        ? "No results matched your search."
                        : "Start by registering your first customer account."}
                    </p>
                    {!searchQuery && (
                      <button
                        type="button"
                        onClick={handleOpenCreate}
                        className="altrex-button altrex-button-secondary"
                        style={{ height: "2rem", fontSize: "0.8125rem" }}
                      >
                        Add Customer
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                sortedCustomers.map((c: PartyRecord, index: number) => {
                  const id = c.party_id ?? c.id;
                  const rowKey = `customer-${id}-${index}`;
                  const balance = Number.parseFloat(
                    String(c.opening_balance || 0),
                  );

                  return (
                    <tr key={rowKey}>
                      <td>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "0.625rem",
                          }}
                        >
                          <div
                            style={{
                              width: "min(100%, 2.125rem)",
                              height: "2.125rem",
                              borderRadius: "0.5rem",
                              background: "var(--altrex-hover)",
                              color: "var(--altrex-primary)",
                              display: "grid",
                              placeItems: "center",
                              fontWeight: 800,
                              fontSize: "0.875rem",
                              flexShrink: 0,
                            }}
                          >
                            {c.party_name?.charAt(0).toUpperCase() || "C"}
                          </div>
                          <div>
                            <Link
                              href={
                                id == null
                                  ? "/parties/customers"
                                  : `/parties/customers/${id}`
                              }
                              style={{
                                color: "var(--altrex-text)",
                                fontWeight: 700,
                                textDecoration: "none",
                              }}
                              className="altrex-table-link"
                            >
                              {c.party_name}
                            </Link>
                            {c.email && (
                              <div
                                style={{
                                  fontSize: "0.8125rem",
                                  color: "var(--altrex-muted)",
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "0.25rem",
                                }}
                              >
                                <Mail size={11} />
                                <span>{c.email}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td>
                        <div
                          style={{
                            fontSize: "0.875rem",
                            color: "var(--altrex-text)",
                            fontWeight: 500,
                          }}
                        >
                          {c.contact_name || "—"}
                        </div>
                      </td>

                      <td>
                        <div
                          style={{
                            fontSize: "0.875rem",
                            color: "var(--altrex-text)",
                            display: "flex",
                            alignItems: "center",
                            gap: "0.25rem",
                          }}
                        >
                          <Phone
                            size={12}
                            style={{ color: "var(--altrex-muted)" }}
                          />
                          <span>{c.phone || "—"}</span>
                        </div>
                      </td>

                      <td>
                        <span
                          style={{
                            fontSize: "0.8125rem",
                            fontFamily: "monospace",
                            color: "var(--altrex-muted)",
                          }}
                        >
                          {c.gst_no || "—"}
                        </span>
                      </td>

                      <td
                        style={{
                          textAlign: "right",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        <span
                          style={{
                            fontWeight: 700,
                            fontSize: "0.875rem",
                            color:
                              balance > 0
                                ? "var(--altrex-text)"
                                : balance < 0
                                  ? "var(--altrex-danger-text)"
                                  : "var(--altrex-muted)",
                          }}
                        >
                          ₹{" "}
                          {balance.toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                          })}
                        </span>
                      </td>

                      <td style={{ textAlign: "right" }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "flex-end",
                            gap: "0.25rem",
                          }}
                        >
                          <Link
                            href={
                              id == null
                                ? "/parties/customers"
                                : `/parties/customers/${id}`
                            }
                            className="altrex-icon-button"
                            style={{
                              width: "min(100%, 2rem)",
                              height: "2rem",
                              minWidth: "min(100%, 2rem)",
                              minHeight: "2rem",
                            }}
                            title="View Details"
                            aria-label="View Details"
                          >
                            <Eye size={15} />
                          </Link>

                          <button
                            type="button"
                            onClick={() => handleOpenEdit(c)}
                            className="altrex-icon-button"
                            style={{
                              width: "min(100%, 2rem)",
                              height: "2rem",
                              minWidth: "min(100%, 2rem)",
                              minHeight: "2rem",
                            }}
                            title="Edit Customer"
                            aria-label="Edit Customer"
                          >
                            <Edit2 size={15} />
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeleteId(id)}
                            className="altrex-icon-button"
                            style={{
                              width: "min(100%, 2rem)",
                              height: "2rem",
                              minWidth: "min(100%, 2rem)",
                              minHeight: "2rem",
                              color: "var(--altrex-danger-text)",
                            }}
                            title="Delete Customer"
                            aria-label="Delete Customer"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Party Form Slide-Over Drawer */}
      {importOpen && (
        <PartyImportDialog
          type="customer"
          onClose={() => setImportOpen(false)}
        />
      )}
      {drawerOpen && (
        <PartyFormDrawer
          partyType="customer"
          party={selectedCustomer}
          isOpen={drawerOpen}
          onClose={() => {
            setDrawerOpen(false);
            setSelectedCustomer(null);
          }}
          onSubmit={handleFormSubmit}
          isSubmitting={isCreating || isUpdating}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteId && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            display: "grid",
            placeItems: "center",
            background: "rgba(0, 0, 0, 0.45)",
          }}
        >
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            style={{
              position: "fixed",
              inset: 0,
              border: "none",
              background: "transparent",
              cursor: "default",
            }}
            onClick={() => !isDeleting && setDeleteId(null)}
          />
          <div
            className="altrex-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-customer-title"
            style={{
              position: "relative",
              zIndex: 10,
              maxWidth: "26.25rem",
              width: "100%",
              padding: "1.5rem",
              boxShadow: "0 12px 32px rgba(0, 0, 0, 0.25)",
            }}
          >
            <h3
              id="delete-customer-title"
              style={{
                margin: "0 0 0.625rem",
                fontSize: "1.0625rem",
                color: "var(--altrex-text)",
              }}
            >
              Delete Customer
            </h3>
            <p
              style={{
                margin: "0 0 1.25rem",
                fontSize: "0.875rem",
                color: "var(--altrex-muted)",
              }}
            >
              Are you sure you want to remove this customer? This will
              deactivate the customer record from the directory.
            </p>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: "0.625rem",
              }}
            >
              <button
                type="button"
                onClick={() => setDeleteId(null)}
                className="altrex-button altrex-button-secondary"
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                className="altrex-button"
                style={{
                  background: "var(--altrex-danger-text)",
                  color: "#fff",
                  border: "none",
                }}
                disabled={isDeleting}
              >
                {isDeleting ? "Deleting..." : "Delete Customer"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
