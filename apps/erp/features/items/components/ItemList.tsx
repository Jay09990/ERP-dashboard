"use client";

import { endpoints } from "@/lib/api/endpoints";
import { apiErrorMessage, downloadFromApi } from "@/lib/api/files";
import { sessionCan } from "@/lib/auth/permissions";
import { useSessionStore } from "@/stores/session-store";
import {
  Button,
  DataTable,
  FilterBar,
  TableSkeleton,
  confirmDialog,
  toast,
} from "@altrex/ui";
import {
  ArrowUpRight,
  DollarSign,
  Download,
  Edit,
  Layers,
  Package,
  Plus,
  ShoppingCart,
  Trash2,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useDeleteItem, useItems } from "../api";
import type { Item } from "../schema";
import { ItemFormDrawer } from "./ItemFormDrawer";
import { ItemImportDialog } from "./ItemImportDialog";

import { Select } from "@/components/shared/Select";

// Hoisted static helper to maintain reference identity and avoid recreation on every render
const getItemId = (i: Item) => i.item_id ?? (i as any).id;

export function ItemList() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [activeItem, setActiveItem] = useState<Item | null>(null);
  const [isOpenDrawer, setIsOpenDrawer] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const { data: responseData, isLoading, error } = useItems();
  const items: Item[] = Array.isArray(responseData)
    ? responseData
    : ((responseData as any)?.items ??
      (responseData as any)?.Items ??
      (responseData as any)?.data ??
      []);

  const session = useSessionStore((state) => state.session);
  // The backend checks items:view / items:create; names vary in spelling.
  const can = (...actions: string[]) =>
    sessionCan(session?.permissions, "items", actions, session?.isSuperAdmin);
  const [isExporting, setIsExporting] = useState(false);

  const { mutate: deleteItem, isPending: isDeleting } = useDeleteItem();

  // Performance Optimization: Hoist query lowercasing outside filter loop and fast-path empty search
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const hasStatusFilter = statusFilter !== "all";

    // O(1) fast-path when no search query or status filter is applied
    if (!q && !hasStatusFilter) {
      return items;
    }

    return items.filter((i) => {
      const matchStatus = !hasStatusFilter || i.status === statusFilter;
      if (!matchStatus) return false;

      if (!q) return true;

      return (
        i.item_name?.toLowerCase().includes(q) ||
        i.item_code?.toLowerCase().includes(q) ||
        i.hsn_code?.toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter]);

  /** The backend builds the file; the status filter carries over. */
  const exportItems = async () => {
    setIsExporting(true);
    try {
      await downloadFromApi(
        endpoints.items.itemsExport,
        `items_${new Date().toISOString().slice(0, 10)}.xlsx`,
        statusFilter === "all" ? undefined : { status: statusFilter },
      );
    } catch (error) {
      toast.error(await apiErrorMessage(error, "Could not export items."));
    } finally {
      setIsExporting(false);
    }
  };

  // Single-pass statistics calculation inside useMemo
  // Replaces 3 separate inline .filter passes in render body,
  // preventing redundant $O(N)$ traversals and array allocations on every keystroke or state update.
  const { activeCount, salesItemsCount, purchaseItemsCount } = useMemo(() => {
    let active = 0;
    let sales = 0;
    let purchase = 0;
    for (const i of items) {
      if (i.status === "active") active++;
      if (Number(i.sales_rate || 0) > 0) sales++;
      if (Number(i.purchase_rate || 0) > 0) purchase++;
    }
    return {
      activeCount: active,
      salesItemsCount: sales,
      purchaseItemsCount: purchase,
    };
  }, [items]);

  const columns = [
    {
      key: "item_name" as const,
      label: "Item Details",
      render: (i: Item) => (
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <div
            style={{
              width: "min(100%, 2.375rem)",
              height: "2.375rem",
              borderRadius: "0.625rem",
              background: "rgba(37,99,235,0.1)",
              color: "var(--altrex-primary)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            <Package size={18} />
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span
              style={{
                fontWeight: 600,
                color: "var(--altrex-text)",
                fontSize: "0.9375rem",
              }}
            >
              {i.item_name}
            </span>
            <span
              style={{ fontSize: "0.8125rem", color: "var(--altrex-muted)" }}
            >
              Code: {i.item_code || "N/A"}{" "}
              {i.hsn_code ? `• HSN: ${i.hsn_code}` : ""}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: "sales_rate" as const,
      label: "Selling Rate",
      render: (i: Item) => (
        <span
          style={{ fontWeight: 600, color: "#10b981", fontSize: "0.875rem" }}
        >
          ₹
          {Number(i.sales_rate || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
          })}
        </span>
      ),
    },
    {
      key: "purchase_rate" as const,
      label: "Purchase Rate",
      render: (i: Item) => (
        <span
          style={{ fontWeight: 600, color: "#3b82f6", fontSize: "0.875rem" }}
        >
          ₹
          {Number(i.purchase_rate || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
          })}
        </span>
      ),
    },
    {
      key: "status" as const,
      label: "Status",
      render: (i: Item) => (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.375rem",
            padding: "0.1875rem 0.625rem",
            borderRadius: "0.75rem",
            fontSize: "0.8125rem",
            fontWeight: 600,
            background:
              i.status === "active"
                ? "rgba(16, 185, 129, 0.12)"
                : "rgba(100, 116, 139, 0.12)",
            color: i.status === "active" ? "#10b981" : "var(--altrex-muted)",
          }}
        >
          <span
            style={{
              width: "min(100%, 0.375rem)",
              height: "0.375rem",
              borderRadius: "50%",
              backgroundColor: i.status === "active" ? "#10b981" : "#94a3b8",
            }}
          />
          {i.status === "active" ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      key: "item_id" as const,
      label: "Actions",
      render: (i: Item) => {
        const id = getItemId(i)?.toString() ?? "";
        return (
          <div
            className="altrex-row-actions"
            style={{ display: "flex", gap: "0.5rem" }}
          >
            <Button
              variant="outline"
              aria-label={`Edit ${i.item_name}`}
              onClick={() => {
                setActiveItem(i);
                setIsOpenDrawer(true);
              }}
              style={{
                fontSize: "0.8125rem",
                padding: "0.25rem 0.625rem",
                display: "inline-flex",
                alignItems: "center",
                gap: "0.25rem",
              }}
            >
              <Edit size={13} />
              Edit
            </Button>
            <Button
              variant="outline"
              aria-label={`Delete ${i.item_name}`}
              title={`Delete ${i.item_name}`}
              onClick={async () => {
                if (
                  await confirmDialog({
                    title: `Are you sure you want to delete item "${i.item_name}"?`,
                    destructive: true,
                  })
                ) {
                  deleteItem(id);
                }
              }}
              disabled={isDeleting}
              style={{
                color: "var(--altrex-danger-text)",
                borderColor: "rgba(220, 38, 38, 0.2)",
                fontSize: "0.8125rem",
                padding: "0.25rem 0.625rem",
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
      {/* Header */}
      <div className="altrex-page-header">
        <div>
          <span className="altrex-eyebrow">Inventory & Catalog</span>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0 }}>
            Item Management
          </h1>
          <p
            style={{
              margin: "0.25rem 0 0",
              color: "var(--altrex-muted)",
              fontSize: "0.9375rem",
            }}
          >
            Manage product catalog, HSN codes, UOM conversions, and dual
            sales/purchase pricing rates.
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.625rem", alignItems: "center" }}>
          {can("view", "read", "list", "export") && (
            <Button
              variant="outline"
              onClick={exportItems}
              disabled={isExporting}
              title={
                statusFilter === "all"
                  ? "Download all items as an Excel file"
                  : `Download ${statusFilter} items as an Excel file`
              }
            >
              <Download size={15} />
              {isExporting ? "Exporting…" : "Export Excel"}
            </Button>
          )}
          {can("create", "import", "add") && (
            <Button variant="outline" onClick={() => setIsImporting(true)}>
              <Upload size={15} />
              Import
            </Button>
          )}
          <Link href="/items/categories">
            <Button variant="outline">
              <Layers size={15} />
              Categories
            </Button>
          </Link>
          <Button
            onClick={() => {
              setActiveItem(null);
              setIsOpenDrawer(true);
            }}
          >
            <Plus size={16} />
            Add New Item
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 13.75rem), 1fr))",
          gap: "1rem",
          marginBottom: "1.5rem",
        }}
      >
        <div
          className="altrex-detail-card"
          style={{
            padding: "1rem 1.25rem",
            display: "flex",
            alignItems: "center",
            gap: "1rem",
          }}
        >
          <div
            style={{
              width: "min(100%, 2.625rem)",
              height: "2.625rem",
              borderRadius: "0.625rem",
              background: "rgba(37, 99, 235, 0.1)",
              color: "var(--altrex-primary)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Package size={20} />
          </div>
          <div>
            <div
              style={{
                fontSize: "0.8125rem",
                color: "var(--altrex-muted)",
                fontWeight: 600,
              }}
            >
              TOTAL CATALOG ITEMS
            </div>
            <div
              style={{
                fontSize: "1.375rem",
                fontWeight: 700,
                color: "var(--altrex-text)",
              }}
            >
              {items.length}
            </div>
          </div>
        </div>

        <div
          className="altrex-detail-card"
          style={{
            padding: "1rem 1.25rem",
            display: "flex",
            alignItems: "center",
            gap: "1rem",
          }}
        >
          <div
            style={{
              width: "min(100%, 2.625rem)",
              height: "2.625rem",
              borderRadius: "0.625rem",
              background: "rgba(16, 185, 129, 0.1)",
              color: "#10b981",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ShoppingCart size={20} />
          </div>
          <div>
            <div
              style={{
                fontSize: "0.8125rem",
                color: "var(--altrex-muted)",
                fontWeight: 600,
              }}
            >
              ACTIVE ITEMS
            </div>
            <div
              style={{
                fontSize: "1.375rem",
                fontWeight: 700,
                color: "var(--altrex-text)",
              }}
            >
              {activeCount}
            </div>
          </div>
        </div>

        <div
          className="altrex-detail-card"
          style={{
            padding: "1rem 1.25rem",
            display: "flex",
            alignItems: "center",
            gap: "1rem",
          }}
        >
          <div
            style={{
              width: "min(100%, 2.625rem)",
              height: "2.625rem",
              borderRadius: "0.625rem",
              background: "rgba(139, 92, 246, 0.1)",
              color: "#8b5cf6",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ArrowUpRight size={20} />
          </div>
          <div>
            <div
              style={{
                fontSize: "0.8125rem",
                color: "var(--altrex-muted)",
                fontWeight: 600,
              }}
            >
              SALES PRICED ITEMS
            </div>
            <div
              style={{
                fontSize: "1.375rem",
                fontWeight: 700,
                color: "var(--altrex-text)",
              }}
            >
              {salesItemsCount}
            </div>
          </div>
        </div>

        <div
          className="altrex-detail-card"
          style={{
            padding: "1rem 1.25rem",
            display: "flex",
            alignItems: "center",
            gap: "1rem",
          }}
        >
          <div
            style={{
              width: "min(100%, 2.625rem)",
              height: "2.625rem",
              borderRadius: "0.625rem",
              background: "rgba(245, 158, 11, 0.1)",
              color: "#f59e0b",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <DollarSign size={20} />
          </div>
          <div>
            <div
              style={{
                fontSize: "0.8125rem",
                color: "var(--altrex-muted)",
                fontWeight: 600,
              }}
            >
              PURCHASE PRICED ITEMS
            </div>
            <div
              style={{
                fontSize: "1.375rem",
                fontWeight: 700,
                color: "var(--altrex-text)",
              }}
            >
              {purchaseItemsCount}
            </div>
          </div>
        </div>
      </div>

      {/* FilterBar */}
      <FilterBar>
        <div style={{ display: "flex", gap: "0.75rem", width: "100%" }}>
          <input
            className="altrex-input"
            placeholder="Search by name, SKU code, HSN..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: "min(100%, 20rem)" }}
          />
          <Select
            className="altrex-input altrex-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ width: "min(100%, 10rem)" }}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </Select>
        </div>
      </FilterBar>

      {/* Table */}
      {isLoading ? (
        <TableSkeleton
          columns={columns.length}
          message="Loading inventory items..."
        />
      ) : error ? (
        <div className="altrex-table-state altrex-table-state-error">
          Failed to load items from the backend server.
        </div>
      ) : (
        <DataTable
          defaultSort={{ key: "item_name", dir: "asc" }}
          columns={columns.map((c) => ({
            key: c.key,
            label: c.label,
            ...(c.render ? { render: c.render } : {}),
          }))}
          data={filtered}
          rowKey={(i, idx) => getItemId(i) ?? idx}
        />
      )}

      {/* Item Form Drawer */}
      {isOpenDrawer && (
        <ItemFormDrawer
          item={activeItem}
          onClose={() => {
            setIsOpenDrawer(false);
            setActiveItem(null);
          }}
        />
      )}
      {isImporting && (
        <ItemImportDialog onClose={() => setIsImporting(false)} />
      )}
    </>
  );
}
