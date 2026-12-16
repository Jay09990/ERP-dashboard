"use client";

import { StatusBoard } from "@/components/shared/StatusBoard";
import { exportToSpreadsheet } from "@/lib/spreadsheet";
import {
  Button,
  DataTable,
  TableSkeleton,
  confirmDialog,
  toast,
} from "@altrex/ui";
import {
  ArrowRightLeft,
  CheckCircle2,
  Download,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  XCircle,
} from "lucide-react";
import { ArrowRight as RouteArrow } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { transferApi } from "../api";
import type { StockTransfer } from "../schema";
import { TransferFormDrawer } from "./TransferFormDrawer";

import { Select } from "@/components/shared/Select";

function extractRecords<T>(value: unknown, visited = new Set<unknown>()): T[] {
  if (Array.isArray(value)) return value as T[];
  if (!value || typeof value !== "object" || visited.has(value)) return [];
  visited.add(value);

  const keysToTry = [
    "transfers",
    "stock_transfers",
    "data",
    "rows",
    "records",
    "result",
    "payload",
  ];
  for (const k of keysToTry) {
    if (Array.isArray((value as any)[k])) return (value as any)[k];
  }

  for (const nested of Object.values(value)) {
    const records = extractRecords<T>(nested, visited);
    if (records.length > 0) return records;
  }
  return [];
}

function notifyError(err: unknown, fallback: string) {
  const message =
    (err as any)?.response?.data?.message || (err as any)?.message || fallback;
  toast.error(message);
}

const TRANSFER_TRANSITIONS: Record<string, string[]> = {
  draft: ["in_transit", "cancelled"],
  in_transit: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

const TRANSFER_VIEW_KEY = "altrex_transfers_view";

export function TransferList() {
  const [view, setView] = useState<"board" | "table">("board");
  useEffect(() => {
    try {
      if (localStorage.getItem(TRANSFER_VIEW_KEY) === "table") setView("table");
    } catch {
      // optional preference
    }
  }, []);
  const chooseView = (next: "board" | "table") => {
    setView(next);
    try {
      localStorage.setItem(TRANSFER_VIEW_KEY, next);
    } catch {
      // optional preference
    }
  };
  const {
    data: responseData,
    isLoading,
    error,
    refetch,
  } = transferApi.useList();
  const transfers = useMemo(
    () => extractRecords<StockTransfer>(responseData),
    [responseData],
  );

  const { mutate: createTransfer, isPending: isCreating } =
    transferApi.useCreate();
  const {
    mutate: updateStatus,
    mutateAsync: updateStatusAsync,
    isPending: isUpdatingStatus,
  } = transferApi.useUpdateStatus();
  const { mutate: deleteTransfer, isPending: isDeleting } =
    transferApi.useDelete();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [isOpenDrawer, setIsOpenDrawer] = useState(false);

  const getId = (t: StockTransfer) =>
    t.stock_transfer_id ?? t.transfer_id ?? t.id;

  const filteredTransfers = useMemo(() => {
    return transfers.filter((t) => {
      const fromName = t.from_warehouse_name || "";
      const toName = t.to_warehouse_name || "";
      const notes = t.notes || "";
      const status = t.status || "draft";

      const q = search.toLowerCase();
      const matchesSearch =
        fromName.toLowerCase().includes(q) ||
        toName.toLowerCase().includes(q) ||
        notes.toLowerCase().includes(q);
      const matchesStatus =
        !statusFilter || status.toLowerCase() === statusFilter.toLowerCase();

      return matchesSearch && matchesStatus;
    });
  }, [transfers, search, statusFilter]);

  const handleExportCSV = () => {
    void exportToSpreadsheet<StockTransfer>(
      "Stock_Transfers",
      [
        {
          key: "transfer_date",
          label: "Transfer Date",
          transform: (v) => (v ? new Date(v).toLocaleDateString("en-IN") : "—"),
        },
        {
          key: "from_warehouse_name",
          label: "Source Warehouse",
          transform: (v, r) => v || `Warehouse #${r.from_warehouse_id}`,
        },
        {
          key: "to_warehouse_name",
          label: "Destination Warehouse",
          transform: (v, r) => v || `Warehouse #${r.to_warehouse_id}`,
        },
        { key: "status", label: "Status" },
        {
          key: "itemsDetails",
          label: "Items Count",
          transform: (v) => String(Array.isArray(v) ? v.length : 0),
        },
        { key: "notes", label: "Notes", transform: (v) => v || "" },
      ],
      filteredTransfers,
    );
  };

  const handleSave = (values: any) => {
    createTransfer(values, {
      onSuccess: () => {
        setIsOpenDrawer(false);
      },
    });
  };

  const columns = [
    {
      key: "transfer_date" as const,
      label: "Transfer Details",
      render: (t: StockTransfer) => {
        const rawDate = t.transfer_date || t.created_at;
        const fmtDate = rawDate
          ? new Date(rawDate).toLocaleDateString("en-IN")
          : "—";
        return (
          <div
            style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}
          >
            <ArrowRightLeft
              size={16}
              style={{ color: "var(--altrex-primary, #2563eb)" }}
            />
            <div>
              <span
                style={{
                  fontWeight: 600,
                  color: "var(--altrex-text, #0f172a)",
                  fontSize: "0.9375rem",
                  display: "block",
                }}
              >
                {t.transfer_no || `Transfer #${getId(t)}`}
              </span>
              <span
                style={{
                  color: "var(--altrex-muted, #64748b)",
                  fontSize: "0.8125rem",
                }}
              >
                Date: {fmtDate}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: "from_warehouse_name" as const,
      label: "Route (From → To)",
      render: (t: StockTransfer) => (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.375rem",
            fontSize: "0.875rem",
          }}
        >
          <span
            style={{ fontWeight: 600, color: "var(--altrex-text, #0f172a)" }}
          >
            {t.from_warehouse_name || `Warehouse #${t.from_warehouse_id}`}
          </span>
          <span style={{ color: "var(--altrex-muted, #94a3b8)" }}>→</span>
          <span
            style={{ fontWeight: 600, color: "var(--altrex-primary, #2563eb)" }}
          >
            {t.to_warehouse_name || `Warehouse #${t.to_warehouse_id}`}
          </span>
        </div>
      ),
    },
    {
      key: "itemsDetails" as const,
      label: "Line Items",
      render: (t: StockTransfer) => {
        const count = Array.isArray(t.itemsDetails) ? t.itemsDetails.length : 0;
        return (
          <span
            style={{
              fontWeight: 500,
              color: "var(--altrex-text, #0f172a)",
              fontSize: "0.875rem",
            }}
          >
            {count} {count === 1 ? "item" : "items"}
          </span>
        );
      },
    },
    {
      key: "status" as const,
      label: "Status Flow",
      render: (t: StockTransfer) => {
        const status = (t.status || "draft").toLowerCase();
        let bgColor = "rgba(148, 163, 184, 0.1)";
        let textColor = "#64748b";
        let borderColor = "rgba(148, 163, 184, 0.2)";

        if (status === "in_transit") {
          bgColor = "rgba(37, 99, 235, 0.1)";
          textColor = "#2563eb";
          borderColor = "rgba(37, 99, 235, 0.2)";
        } else if (status === "completed") {
          bgColor = "rgba(16, 185, 129, 0.1)";
          textColor = "#10b981";
          borderColor = "rgba(16, 185, 129, 0.2)";
        } else if (status === "cancelled") {
          bgColor = "rgba(239, 68, 68, 0.1)";
          textColor = "#ef4444";
          borderColor = "rgba(239, 68, 68, 0.2)";
        }

        return (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              padding: "2px 0.5rem",
              borderRadius: "0.75rem",
              fontSize: "0.8125rem",
              fontWeight: 600,
              backgroundColor: bgColor,
              color: textColor,
              border: `1px solid ${borderColor}`,
              textTransform: "capitalize",
            }}
          >
            {status.replace("_", " ")}
          </span>
        );
      },
    },
    {
      key: "id" as const,
      label: "Workflow Actions",
      render: (t: StockTransfer) => {
        const id = getId(t);
        const status = (t.status || "draft").toLowerCase();
        const label = t.transfer_no || `Transfer #${id}`;
        if (id === undefined)
          return (
            <span
              style={{
                color: "var(--altrex-muted, #94a3b8)",
                fontSize: "0.8125rem",
              }}
            >
              —
            </span>
          );

        return (
          <div
            style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}
          >
            {status === "draft" && (
              <Button
                variant="outline"
                onClick={() =>
                  updateStatus(
                    { id, status: "in_transit" },
                    {
                      onError: (err) =>
                        notifyError(err, "Failed to start transit."),
                    },
                  )
                }
                disabled={isUpdatingStatus}
                style={{
                  padding: "0.25rem 0.5rem",
                  fontSize: "0.75rem",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.25rem",
                }}
              >
                <Send size={12} /> Start Transit
              </Button>
            )}

            {status === "in_transit" && (
              <Button
                variant="outline"
                onClick={() =>
                  updateStatus(
                    { id, status: "completed" },
                    {
                      onError: (err) =>
                        notifyError(err, "Failed to mark transfer complete."),
                    },
                  )
                }
                disabled={isUpdatingStatus}
                style={{
                  padding: "0.25rem 0.5rem",
                  fontSize: "0.75rem",
                  color: "#10b981",
                  borderColor: "rgba(16,185,129,0.3)",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.25rem",
                }}
              >
                <CheckCircle2 size={12} /> Mark Complete
              </Button>
            )}

            {(status === "draft" || status === "in_transit") && (
              <Button
                variant="outline"
                onClick={async () => {
                  if (
                    await confirmDialog({
                      title: "Are you sure you want to cancel this transfer?",
                      destructive: true,
                    })
                  ) {
                    updateStatus(
                      { id, status: "cancelled" },
                      {
                        onError: (err) =>
                          notifyError(err, "Failed to cancel transfer."),
                      },
                    );
                  }
                }}
                disabled={isUpdatingStatus}
                style={{
                  padding: "0.25rem 0.5rem",
                  fontSize: "0.75rem",
                  color: "#ef4444",
                  borderColor: "rgba(239,68,68,0.3)",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.25rem",
                }}
              >
                <XCircle size={12} /> Cancel
              </Button>
            )}

            <Button
              variant="outline"
              onClick={async () => {
                if (
                  await confirmDialog({
                    title: `Are you sure you want to delete ${label}?`,
                    destructive: true,
                  })
                ) {
                  deleteTransfer(id, {
                    onError: (err) =>
                      notifyError(err, "Failed to delete transfer."),
                  });
                }
              }}
              disabled={isDeleting}
              title={`Delete ${label}`}
              aria-label={`Delete ${label}`}
              style={{
                padding: "0.25rem 0.5rem",
                fontSize: "0.75rem",
                color: "#ef4444",
                borderColor: "rgba(239,68,68,0.3)",
                display: "inline-flex",
                alignItems: "center",
                gap: "0.25rem",
              }}
            >
              <Trash2 size={12} />
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <>
      <div className="altrex-page-header" style={{ marginBottom: "1.25rem" }}>
        <div>
          <span className="altrex-eyebrow">Inventory Movements</span>
          <h1
            style={{
              fontSize: "1.5rem",
              fontWeight: 700,
              margin: 0,
              color: "var(--altrex-text, #0f172a)",
            }}
          >
            Stock Transfers
          </h1>
          <p
            style={{
              margin: "0.25rem 0 0",
              color: "var(--altrex-muted, #64748b)",
              fontSize: "0.9375rem",
            }}
          >
            Manage and track inter-warehouse inventory dispatch and receipt.
          </p>
        </div>
        <div
          style={{
            display: "flex",
            gap: "0.625rem",
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <fieldset className="view-toggle" aria-label="Transfer view">
            <button
              type="button"
              aria-pressed={view === "board"}
              onClick={() => chooseView("board")}
            >
              Board
            </button>
            <button
              type="button"
              aria-pressed={view === "table"}
              onClick={() => chooseView("table")}
            >
              Table
            </button>
          </fieldset>
          <Button variant="outline" onClick={() => refetch()}>
            <RefreshCw size={15} />
            Refresh
          </Button>
          <Button variant="outline" onClick={handleExportCSV}>
            <Download size={15} />
            Export Excel
          </Button>
          <Button onClick={() => setIsOpenDrawer(true)}>
            <Plus size={16} />
            Create Transfer
          </Button>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          gap: "0.75rem",
          alignItems: "center",
          marginBottom: "1rem",
          flexWrap: "wrap",
          padding: "0.75rem 1rem",
          borderRadius: "0.5rem",
          backgroundColor: "var(--altrex-bg-card, #ffffff)",
          border: "1px solid var(--altrex-border, #e2e8f0)",
          color: "var(--altrex-text, #0f172a)",
        }}
      >
        <div
          style={{
            position: "relative",
            flex: 1,
            minWidth: "min(100%, 13.75rem)",
          }}
        >
          <Search
            size={16}
            style={{
              position: "absolute",
              left: "0.625rem",
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--altrex-muted, #94a3b8)",
            }}
          />
          <input
            className="altrex-input"
            placeholder="Search source/destination warehouse or notes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              paddingLeft: "2.125rem",
              width: "100%",
              backgroundColor: "var(--altrex-bg, #f8fafc)",
              color: "var(--altrex-text, #0f172a)",
              borderColor: "var(--altrex-border, #cbd5e1)",
            }}
          />
        </div>

        <Select
          className="altrex-input"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{
            width: "min(100%, 10rem)",
            backgroundColor: "var(--altrex-bg, #f8fafc)",
            color: "var(--altrex-text, #0f172a)",
            borderColor: "var(--altrex-border, #cbd5e1)",
          }}
        >
          <option value="">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="in_transit">In Transit</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </Select>
      </div>

      {isLoading ? (
        <TableSkeleton
          columns={columns.length}
          message="Loading stock transfer records..."
        />
      ) : error ? (
        <div className="altrex-table-state altrex-table-state-error">
          Failed to load stock transfer data from backend server.
        </div>
      ) : view === "board" ? (
        <StatusBoard<StockTransfer>
          columns={[
            { id: "draft" },
            { id: "in_transit" },
            { id: "completed" },
            { id: "cancelled", compact: true },
          ]}
          items={filteredTransfers}
          getId={(t) => String(getId(t) ?? t.transfer_no)}
          getStatus={(t) => (t.status || "draft").toLowerCase()}
          getTitle={(t) => t.transfer_no || `Transfer ${getId(t) ?? ""}`}
          transitions={TRANSFER_TRANSITIONS}
          confirmStatuses={["in_transit", "completed", "cancelled"]}
          renderConfirmFields={(to) =>
            to === "completed" ? (
              <p style={{ margin: 0, color: "var(--altrex-muted)" }}>
                Completing moves the stock into the destination warehouse.
              </p>
            ) : to === "in_transit" ? (
              <p style={{ margin: 0, color: "var(--altrex-muted)" }}>
                Stock leaves the source warehouse and is marked as in transit.
              </p>
            ) : null
          }
          emptyLabel="No transfers"
          onMove={(t, to) => {
            const id = getId(t);
            if (id == null)
              return Promise.reject(new Error("Transfer has no ID"));
            return updateStatusAsync({ id, status: to });
          }}
          renderCard={(t) => {
            const count = Array.isArray(t.itemsDetails)
              ? t.itemsDetails.length
              : 0;
            return (
              <div className="transfer-card">
                <strong>{t.transfer_no || `Transfer ${getId(t) ?? ""}`}</strong>
                <div className="transfer-route">
                  <span>{t.from_warehouse_name || "Source warehouse"}</span>
                  <RouteArrow size={13} aria-label="to" />
                  <span>{t.to_warehouse_name || "Destination warehouse"}</span>
                </div>
                <small>
                  {count} item{count === 1 ? "" : "s"}
                  {t.transfer_date
                    ? ` · ${String(t.transfer_date).slice(0, 10)}`
                    : ""}
                </small>
              </div>
            );
          }}
        />
      ) : (
        <DataTable
          columns={columns.map((c) => ({
            key: c.key,
            label: c.label,
            ...(c.render ? { render: c.render } : {}),
          }))}
          data={filteredTransfers}
          rowKey={(t, idx) => getId(t) ?? idx}
        />
      )}

      {isOpenDrawer && (
        <TransferFormDrawer
          isOpen={isOpenDrawer}
          onClose={() => setIsOpenDrawer(false)}
          onSubmit={handleSave}
          isPending={isCreating}
        />
      )}
    </>
  );
}
