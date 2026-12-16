"use client";

import { exportToSpreadsheet } from "@/lib/spreadsheet";
import { Button, DataTable, TableSkeleton, confirmDialog } from "@altrex/ui";
import { Download, Edit, Layers, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { batchApi } from "../api";
import type { Batch } from "../schema";
import { BatchFormDrawer } from "./BatchFormDrawer";

import { Select } from "@/components/shared/Select";

function extractRecords<T>(value: unknown, visited = new Set<unknown>()): T[] {
  if (Array.isArray(value)) return value as T[];
  if (!value || typeof value !== "object" || visited.has(value)) return [];
  visited.add(value);

  const keysToTry = ["batches", "data", "rows", "records", "result", "payload"];
  for (const k of keysToTry) {
    if (Array.isArray((value as any)[k])) return (value as any)[k];
  }

  for (const nested of Object.values(value)) {
    const records = extractRecords<T>(nested, visited);
    if (records.length > 0) return records;
  }
  return [];
}

export function BatchList() {
  const { data: responseData, isLoading, error } = batchApi.useList();
  const batches = useMemo(
    () => extractRecords<Batch>(responseData),
    [responseData],
  );

  const { mutate: createBatch, isPending: isCreating } = batchApi.useCreate();
  const { mutate: updateBatch, isPending: isUpdating } = batchApi.useUpdate();
  const { mutate: deleteBatch, isPending: isDeleting } = batchApi.useDelete();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [isOpenDrawer, setIsOpenDrawer] = useState(false);
  const [editingBatch, setEditingBatch] = useState<Batch | null>(null);

  const getId = (b: Batch) => b.batch_id ?? b.id;

  // Optimized filtering:
  // 1. Hoist search.trim().toLowerCase() & statusFilter.toLowerCase() query normalization outside the .filter loop.
  // 2. Return batches directly in O(1) time when no filters are active.
  // 3. Short-circuit on status filter before executing lowercasing & search substring checks on item fields.
  const filteredBatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    const normalizedStatusFilter = statusFilter.toLowerCase();

    if (!q && !normalizedStatusFilter) {
      return batches;
    }

    return batches.filter((b) => {
      if (
        normalizedStatusFilter &&
        (b.status || "active").toLowerCase() !== normalizedStatusFilter
      ) {
        return false;
      }

      if (!q) {
        return true;
      }

      return (
        (b.batch_no?.toLowerCase().includes(q) ?? false) ||
        (b.item_name?.toLowerCase().includes(q) ?? false) ||
        (b.item_code?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [batches, search, statusFilter]);

  const handleExportCSV = () => {
    void exportToSpreadsheet<Batch>(
      "Item_Batches",
      [
        { key: "batch_no", label: "Batch No" },
        {
          key: "item_name",
          label: "Item Name",
          transform: (val, row) => val || `Item #${row.item_id}`,
        },
        { key: "mfg_date", label: "Mfg Date", transform: (val) => val || "—" },
        {
          key: "expiry_date",
          label: "Expiry Date",
          transform: (val) => val || "—",
        },
        { key: "status", label: "Status" },
      ],
      filteredBatches,
    );
  };

  const handleSave = (values: any) => {
    if (editingBatch) {
      const id = String(getId(editingBatch));
      updateBatch(
        { id, body: values },
        {
          onSuccess: () => {
            setIsOpenDrawer(false);
            setEditingBatch(null);
          },
        },
      );
    } else {
      createBatch(values, {
        onSuccess: () => {
          setIsOpenDrawer(false);
        },
      });
    }
  };

  const columns = [
    {
      key: "batch_no" as const,
      label: "Batch Number",
      render: (b: Batch) => (
        <div style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}>
          <Layers
            size={16}
            style={{ color: "var(--altrex-primary, #2563eb)" }}
          />
          <span
            style={{
              fontWeight: 600,
              color: "var(--altrex-text, #0f172a)",
              fontSize: "0.9375rem",
            }}
          >
            {b.batch_no}
          </span>
        </div>
      ),
    },
    {
      key: "item_name" as const,
      label: "Item Details",
      render: (b: Batch) => (
        <div>
          <span
            style={{
              fontWeight: 500,
              color: "var(--altrex-text, #0f172a)",
              fontSize: "0.875rem",
            }}
          >
            {b.item_name || `Item #${b.item_id}`}
          </span>
          {b.item_code && (
            <span
              style={{
                display: "block",
                color: "var(--altrex-muted, #64748b)",
                fontSize: "0.75rem",
              }}
            >
              Code: {b.item_code}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "mfg_date" as const,
      label: "Mfg. Date",
      render: (b: Batch) => (
        <span
          style={{ color: "var(--altrex-text, #0f172a)", fontSize: "0.875rem" }}
        >
          {b.mfg_date || "—"}
        </span>
      ),
    },
    {
      key: "expiry_date" as const,
      label: "Expiry Date",
      render: (b: Batch) => (
        <span
          style={{ color: "var(--altrex-text, #0f172a)", fontSize: "0.875rem" }}
        >
          {b.expiry_date || "—"}
        </span>
      ),
    },
    {
      key: "status" as const,
      label: "Status",
      render: (b: Batch) => {
        const isActive = (b.status || "active").toLowerCase() === "active";
        return (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              padding: "2px 0.5rem",
              borderRadius: "0.75rem",
              fontSize: "0.8125rem",
              fontWeight: 500,
              backgroundColor: isActive
                ? "rgba(16, 185, 129, 0.1)"
                : "rgba(239, 68, 68, 0.1)",
              color: isActive ? "#10b981" : "#ef4444",
              border: `1px solid ${isActive ? "rgba(16, 185, 129, 0.2)" : "rgba(239, 68, 68, 0.2)"}`,
            }}
          >
            {isActive ? "Active" : "Inactive"}
          </span>
        );
      },
    },
    {
      key: "id" as const,
      label: "Actions",
      render: (b: Batch) => {
        const id = String(getId(b));
        return (
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Button
              variant="outline"
              aria-label={`Edit batch ${b.batch_no}`}
              onClick={() => {
                setEditingBatch(b);
                setIsOpenDrawer(true);
              }}
              style={{ padding: "0.25rem 0.5rem", fontSize: "0.8125rem" }}
            >
              <Edit size={13} />
            </Button>
            <Button
              variant="outline"
              aria-label={`Delete batch ${b.batch_no}`}
              onClick={async () => {
                if (
                  await confirmDialog({
                    title: `Are you sure you want to delete batch "${b.batch_no}"?`,
                    destructive: true,
                  })
                ) {
                  deleteBatch(id);
                }
              }}
              disabled={isDeleting}
              style={{
                color: "var(--altrex-danger-text, #ef4444)",
                borderColor: "rgba(239, 68, 68, 0.2)",
                padding: "0.25rem 0.5rem",
                fontSize: "0.8125rem",
              }}
            >
              <Trash2 size={13} />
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
          <span className="altrex-eyebrow">Inventory Master</span>
          <h1
            style={{
              fontSize: "1.5rem",
              fontWeight: 700,
              margin: 0,
              color: "var(--altrex-text, #0f172a)",
            }}
          >
            Item Batches
          </h1>
          <p
            style={{
              margin: "0.25rem 0 0",
              color: "var(--altrex-muted, #64748b)",
              fontSize: "0.9375rem",
            }}
          >
            Track batch numbers, manufacturing dates, and expiration lifecycle.
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.625rem", alignItems: "center" }}>
          <Button variant="outline" onClick={handleExportCSV}>
            <Download size={15} />
            Export Excel
          </Button>
          <Button
            onClick={() => {
              setEditingBatch(null);
              setIsOpenDrawer(true);
            }}
          >
            <Plus size={16} />
            Add Batch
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
            placeholder="Search batch number or item name..."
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
            width: "min(100%, 8.75rem)",
            backgroundColor: "var(--altrex-bg, #f8fafc)",
            color: "var(--altrex-text, #0f172a)",
            borderColor: "var(--altrex-border, #cbd5e1)",
          }}
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Select>
      </div>

      {isLoading ? (
        <TableSkeleton
          columns={columns.length}
          message="Loading batch records..."
        />
      ) : error ? (
        <div className="altrex-table-state altrex-table-state-error">
          Failed to load batch data from backend server.
        </div>
      ) : (
        <DataTable
          columns={columns.map((c) => ({
            key: c.key,
            label: c.label,
            ...(c.render ? { render: c.render } : {}),
          }))}
          data={filteredBatches}
          rowKey={(b, idx) => getId(b) ?? idx}
        />
      )}

      {isOpenDrawer && (
        <BatchFormDrawer
          isOpen={isOpenDrawer}
          onClose={() => setIsOpenDrawer(false)}
          onSubmit={handleSave}
          isPending={isCreating || isUpdating}
          initialData={editingBatch}
        />
      )}
    </>
  );
}
