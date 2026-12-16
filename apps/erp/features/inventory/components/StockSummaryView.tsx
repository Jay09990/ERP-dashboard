"use client";

import { sortByName } from "@/lib/sort-options";
import { apiClient } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { exportToSpreadsheet } from "@/lib/spreadsheet";
import { Button, DataTable, TableSkeleton } from "@altrex/ui";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Boxes,
  Building,
  Download,
  PackageCheck,
  Search,
} from "lucide-react";
import { useMemo, useState } from "react";
import { stockApi } from "../api";
import type { StockSummary } from "../schema";

import { Select } from "@/components/shared/Select";

function extractRecords<T>(value: unknown, visited = new Set<unknown>()): T[] {
  if (Array.isArray(value)) return value as T[];
  if (!value || typeof value !== "object" || visited.has(value)) return [];
  visited.add(value);

  const keysToTry = [
    "stock",
    "summary",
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

/** Stock as a level bar with the reorder point marked: green with headroom,
 *  amber when getting close, red at or below the reorder level. */
function StockLevel({
  quantity,
  reorder,
  unit,
}: {
  quantity: number;
  reorder: number;
  unit: string;
}) {
  const hasReorder = reorder > 0;
  const scale = Math.max(quantity, hasReorder ? reorder * 2.5 : quantity, 1);
  const tone = !hasReorder
    ? "neutral"
    : quantity <= reorder
      ? "bad"
      : quantity <= reorder * 1.5
        ? "warn"
        : "good";
  const label = !hasReorder
    ? "No reorder level set"
    : tone === "bad"
      ? `Reorder now (level ${reorder.toLocaleString("en-IN")})`
      : tone === "warn"
        ? `Close to reorder level ${reorder.toLocaleString("en-IN")}`
        : `Reorder at ${reorder.toLocaleString("en-IN")}`;
  return (
    <div className={`stock-level tone-${tone}`}>
      <div className="stock-level-top">
        <strong>
          {quantity.toLocaleString("en-IN")} {unit}
        </strong>
        <small>{label}</small>
      </div>
      <div
        className="stock-level-bar"
        role="img"
        aria-label={`${quantity} ${unit} in stock. ${label}.`}
      >
        <i style={{ width: `${Math.min(100, (quantity / scale) * 100)}%` }} />
        {hasReorder && (
          <span
            className="stock-level-marker"
            style={{ left: `${Math.min(100, (reorder / scale) * 100)}%` }}
          />
        )}
      </div>
    </div>
  );
}

export function StockSummaryView() {
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>("");
  const [search, setSearch] = useState("");

  const params = useMemo(() => {
    const obj: Record<string, string> = {};
    if (selectedWarehouseId) obj.warehouseId = selectedWarehouseId;
    return obj;
  }, [selectedWarehouseId]);

  const { data: responseData, isLoading, error } = stockApi.useSummary(params);
  const stockItems = useMemo(
    () => extractRecords<StockSummary>(responseData),
    [responseData],
  );

  // Fetch warehouses for dropdown filter
  const { data: warehousesResponse } = useQuery({
    queryKey: ["warehouses-select-list"],
    queryFn: async () => {
      const res = await apiClient.get<any>(endpoints.inventory.warehouse);
      return extractRecords<any>(res);
    },
  });

  const warehousesList: any[] = warehousesResponse || [];

  // Hoist query lowercasing outside filter loop and provide early O(1) return on empty search queries
  // to avoid redundant string allocations and loop iterations across items on every render.
  const filteredStock = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return stockItems;

    return stockItems.filter((item) => {
      const name = item.item_name || "";
      const code = item.item_code || "";
      const whName = item.warehouse_name || "";

      return (
        name.toLowerCase().includes(q) ||
        code.toLowerCase().includes(q) ||
        whName.toLowerCase().includes(q)
      );
    });
  }, [stockItems, search]);

  // KPI Metrics
  const totalItemsCount = filteredStock.length;
  const totalQuantitySum = useMemo(() => {
    return filteredStock.reduce((acc, curr) => {
      const qty = curr.current_stock ?? curr.quantity ?? 0;
      return acc + Number(qty);
    }, 0);
  }, [filteredStock]);

  const lowStockCount = useMemo(() => {
    return filteredStock.filter((curr) => {
      const qty = Number(curr.current_stock ?? curr.quantity ?? 0);
      const minLevel = Number(curr.reorder_level ?? 0);
      return minLevel > 0 && qty <= minLevel;
    }).length;
  }, [filteredStock]);

  const handleExportCSV = () => {
    void exportToSpreadsheet<StockSummary>(
      "Stock_Summary",
      [
        {
          key: "item_name",
          label: "Item Name",
          transform: (v, r) => v || `Item #${r.item_id}`,
        },
        { key: "item_code", label: "Item Code", transform: (v) => v || "—" },
        {
          key: "warehouse_name",
          label: "Warehouse",
          transform: (v, r) => v || `Warehouse #${r.warehouse_id || "N/A"}`,
        },
        {
          key: "current_stock",
          label: "Current Stock",
          transform: (v, r) => String(v ?? r.quantity ?? 0),
        },
        {
          key: "uom",
          label: "Unit",
          transform: (v, r) => v || r.unit_name || "NOS",
        },
      ],
      filteredStock,
    );
  };

  const columns = [
    {
      key: "item_name" as const,
      label: "Item Name & Code",
      render: (s: StockSummary) => (
        <div style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}>
          <Boxes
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
              {s.item_name || `Item #${s.item_id}`}
            </span>
            {s.item_code && (
              <span
                style={{
                  color: "var(--altrex-muted, #64748b)",
                  fontSize: "0.8125rem",
                }}
              >
                Code: {s.item_code}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "warehouse_name" as const,
      label: "Warehouse Location",
      render: (s: StockSummary) => (
        <div style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
          <Building
            size={14}
            style={{ color: "var(--altrex-muted, #94a3b8)" }}
          />
          <span
            style={{
              color: "var(--altrex-text, #0f172a)",
              fontSize: "0.875rem",
            }}
          >
            {s.warehouse_name ||
              (s.warehouse_id
                ? `Warehouse #${s.warehouse_id}`
                : "All Warehouses")}
          </span>
        </div>
      ),
    },
    {
      key: "current_stock" as const,
      label: "Current Stock Quantity",
      render: (s: StockSummary) => (
        <StockLevel
          quantity={Number(s.current_stock ?? s.quantity ?? 0)}
          reorder={Number(s.reorder_level ?? 0)}
          unit={s.uom || s.unit_name || ""}
        />
      ),
    },
  ];

  return (
    <>
      <div className="altrex-page-header" style={{ marginBottom: "1.25rem" }}>
        <div>
          <span className="altrex-eyebrow">Inventory Overview</span>
          <h1
            style={{
              fontSize: "1.5rem",
              fontWeight: 700,
              margin: 0,
              color: "var(--altrex-text, #0f172a)",
            }}
          >
            Stock Summary
          </h1>
          <p
            style={{
              margin: "0.25rem 0 0",
              color: "var(--altrex-muted, #64748b)",
              fontSize: "0.9375rem",
            }}
          >
            Real-time item-wise stock balances across all warehouse locations.
          </p>
        </div>
        <div>
          <Button
            variant="outline"
            onClick={handleExportCSV}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.375rem",
            }}
          >
            <Download size={15} />
            Export Excel
          </Button>
        </div>
      </div>

      {/* KPI Cards section — beautifully styled for both light and dark themes */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 13.75rem), 1fr))",
          gap: "1rem",
          marginBottom: "1.25rem",
        }}
      >
        <div
          style={{
            padding: "1rem 1.25rem",
            borderRadius: "0.625rem",
            backgroundColor: "var(--altrex-bg-card, #ffffff)",
            border: "1px solid var(--altrex-border, #e2e8f0)",
            display: "flex",
            alignItems: "center",
            gap: "0.875rem",
          }}
        >
          <div
            style={{
              padding: "0.625rem",
              borderRadius: "0.5rem",
              backgroundColor: "rgba(37, 99, 235, 0.1)",
              color: "#2563eb",
            }}
          >
            <Boxes size={24} />
          </div>
          <div>
            <span
              style={{
                fontSize: "0.8125rem",
                fontWeight: 500,
                color: "var(--altrex-muted, #64748b)",
              }}
            >
              Tracked Items
            </span>
            <div
              style={{
                fontSize: "1.25rem",
                fontWeight: 700,
                color: "var(--altrex-text, #0f172a)",
              }}
            >
              {totalItemsCount}
            </div>
          </div>
        </div>

        <div
          style={{
            padding: "1rem 1.25rem",
            borderRadius: "0.625rem",
            backgroundColor: "var(--altrex-bg-card, #ffffff)",
            border: "1px solid var(--altrex-border, #e2e8f0)",
            display: "flex",
            alignItems: "center",
            gap: "0.875rem",
          }}
        >
          <div
            style={{
              padding: "0.625rem",
              borderRadius: "0.5rem",
              backgroundColor: "rgba(16, 185, 129, 0.1)",
              color: "#10b981",
            }}
          >
            <PackageCheck size={24} />
          </div>
          <div>
            <span
              style={{
                fontSize: "0.8125rem",
                fontWeight: 500,
                color: "var(--altrex-muted, #64748b)",
              }}
            >
              Total Stock Quantity
            </span>
            <div
              style={{
                fontSize: "1.25rem",
                fontWeight: 700,
                color: "var(--altrex-text, #0f172a)",
              }}
            >
              {totalQuantitySum.toLocaleString("en-IN")}
            </div>
          </div>
        </div>

        <div
          style={{
            padding: "1rem 1.25rem",
            borderRadius: "0.625rem",
            backgroundColor: "var(--altrex-bg-card, #ffffff)",
            border: "1px solid var(--altrex-border, #e2e8f0)",
            display: "flex",
            alignItems: "center",
            gap: "0.875rem",
          }}
        >
          <div
            style={{
              padding: "0.625rem",
              borderRadius: "0.5rem",
              backgroundColor: "rgba(239, 68, 68, 0.1)",
              color: "#ef4444",
            }}
          >
            <AlertTriangle size={24} />
          </div>
          <div>
            <span
              style={{
                fontSize: "0.8125rem",
                fontWeight: 500,
                color: "var(--altrex-muted, #64748b)",
              }}
            >
              Low Stock Alerts
            </span>
            <div
              style={{ fontSize: "1.25rem", fontWeight: 700, color: "#ef4444" }}
            >
              {lowStockCount}
            </div>
          </div>
        </div>
      </div>

      {/* Filter bar adapting to dark mode */}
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
            placeholder="Search item name, code, or warehouse..."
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
          value={selectedWarehouseId}
          onChange={(e) => setSelectedWarehouseId(e.target.value)}
          style={{
            minWidth: "min(100%, 11.25rem)",
            backgroundColor: "var(--altrex-bg, #f8fafc)",
            color: "var(--altrex-text, #0f172a)",
            borderColor: "var(--altrex-border, #cbd5e1)",
          }}
        >
          <option value="">All Warehouses</option>
          {sortByName(warehousesList).map((wh: any) => {
            const id = wh.warehouse_id ?? wh.id;
            const name = wh.warehouse_name ?? wh.name ?? `Warehouse #${id}`;
            return (
              <option key={id} value={id}>
                {name}
              </option>
            );
          })}
        </Select>
      </div>

      {isLoading ? (
        <TableSkeleton
          columns={columns.length}
          message="Loading stock summary..."
        />
      ) : error ? (
        <div className="altrex-table-state altrex-table-state-error">
          Failed to load stock summary data from backend server.
        </div>
      ) : (
        <DataTable
          columns={columns.map((c) => ({
            key: c.key,
            label: c.label,
            ...(c.render ? { render: c.render } : {}),
          }))}
          data={filteredStock}
          rowKey={(s, idx) => s.id ?? idx}
        />
      )}
    </>
  );
}
