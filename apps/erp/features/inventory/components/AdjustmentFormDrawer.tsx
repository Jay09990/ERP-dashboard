"use client";

import { sortByName } from "@/lib/sort-options";
import { ItemFormDrawer } from "@/features/items/components/ItemFormDrawer";

import { useItems } from "@/features/items/api";
import { uomApi } from "@/features/masters";
import { apiClient } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { Button, toast } from "@altrex/ui";
import { useQuery } from "@tanstack/react-query";
import { Plus, Trash2, X, PackagePlus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { StockAdjustmentFormValues } from "../schema";

import { Select } from "@/components/shared/Select";

function extractList<T>(value: unknown, visited = new Set<unknown>()): T[] {
  if (Array.isArray(value)) return value as T[];
  if (!value || typeof value !== "object" || visited.has(value)) return [];
  visited.add(value);
  for (const nestedValue of Object.values(value)) {
    const nested = extractList<T>(nestedValue, visited);
    if (nested.length > 0) return nested;
  }
  return [];
}

interface AdjustmentFormDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (values: StockAdjustmentFormValues) => void;
  isPending: boolean;
}

interface LineItem {
  item_id: string | number;
  batch_id?: string | number | null;
  adjustment_type: "increase" | "decrease";
  quantity: number;
  unit_id?: string | number | null;
}

export function AdjustmentFormDrawer({
  isOpen,
  onClose,
  onSubmit,
  isPending,
}: AdjustmentFormDrawerProps) {
  const [adjustmentDate, setAdjustmentDate] = useState<string>(
    new Date().toISOString().slice(0, 10),
  );
  const [warehouseId, setWarehouseId] = useState<string | number>("");
  const [reason, setReason] = useState<string>(
    "Physical stock count correction",
  );
  const [notes, setNotes] = useState<string>("");
  const [lineItems, setLineItems] = useState<LineItem[]>([
    {
      item_id: "",
      batch_id: null,
      adjustment_type: "increase",
      quantity: 1,
      unit_id: null,
    },
  ]);
  // New items made from this form land on the first empty row.
  const [creatingItem, setCreatingItem] = useState(false);

  // Fetch Items
  const { data: itemsResponse } = useItems();
  const itemsList = useMemo(
    () => extractList<any>(itemsResponse),
    [itemsResponse],
  );

  // Fetch UOMs
  const { data: uomsData } = uomApi.useDropdown();
  const uomsList = useMemo(() => extractList<any>(uomsData), [uomsData]);

  // Fetch Warehouses
  const { data: warehousesResponse } = useQuery({
    queryKey: ["warehouses-select-list"],
    queryFn: async () => {
      const res = await apiClient.get<any>(endpoints.inventory.warehouse);
      return extractList<any>(res);
    },
    enabled: isOpen,
  });
  const warehousesList = useMemo(
    () => extractList<any>(warehousesResponse),
    [warehousesResponse],
  );

  // Fetch Batches
  const { data: batchesResponse } = useQuery({
    queryKey: ["batches-select-list"],
    queryFn: async () => {
      const res = await apiClient.get<any>(endpoints.inventory.batch);
      return extractList<any>(res);
    },
    enabled: isOpen,
  });
  const batchesList = useMemo(
    () => extractList<any>(batchesResponse),
    [batchesResponse],
  );

  useEffect(() => {
    if (!isOpen) {
      setAdjustmentDate(new Date().toISOString().slice(0, 10));
      setWarehouseId("");
      setReason("Physical stock count correction");
      setNotes("");
      setLineItems([
        {
          item_id: "",
          batch_id: null,
          adjustment_type: "increase",
          quantity: 1,
          unit_id: null,
        },
      ]);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAddRow = () => {
    setLineItems((prev) => [
      ...prev,
      {
        item_id: "",
        batch_id: null,
        adjustment_type: "increase",
        quantity: 1,
        unit_id: null,
      },
    ]);
  };

  const placeNewItem = (created: Record<string, any>) => {
    const id = created.item_id ?? created.id;
    if (id == null) return;
    setLineItems((prev) => {
      const empty = prev.findIndex((row) => !row.item_id);
      const unit = created.unit_id ?? null;
      if (empty >= 0) {
        return prev.map((row, i) =>
          i === empty ? { ...row, item_id: String(id), unit_id: unit } : row,
        );
      }
      return [
        ...prev,
        {
          ...prev[0],
          item_id: String(id),
          batch_id: null,
          quantity: 1,
          unit_id: unit,
        },
      ];
    });
  };

  const handleRemoveRow = (index: number) => {
    if (lineItems.length <= 1) return;
    setLineItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpdateRow = (
    index: number,
    field: keyof LineItem,
    value: any,
  ) => {
    setLineItems((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!warehouseId) {
      toast.error("Please select a warehouse.");
      return;
    }

    const validItems = lineItems.filter(
      (i) => i.item_id && Number(i.quantity) > 0,
    );
    if (validItems.length === 0) {
      toast.error("Please add at least one valid item with quantity > 0.");
      return;
    }

    onSubmit({
      adjustment_date: adjustmentDate,
      warehouse_id: Number(warehouseId),
      reason: reason.trim(),
      status: "draft",
      notes: notes.trim(),
      itemsDetails: validItems.map((i) => {
        const itemDetail: any = {
          item_id: Number(i.item_id),
          adjustment_type: i.adjustment_type,
          quantity: Number(i.quantity),
        };
        if (i.batch_id) {
          itemDetail.batch_id = Number(i.batch_id);
        }
        if (i.unit_id) {
          itemDetail.unit_id = Number(i.unit_id);
        }
        return itemDetail;
      }),
    });
  };

  return (
    <>
      <div className="altrex-dialog-backdrop" onClick={onClose}>
        <div
          className="altrex-dialog altrex-dialog-lg"
          onClick={(e) => e.stopPropagation()}
          style={{
            backgroundColor: "var(--altrex-bg-card, #ffffff)",
            color: "var(--altrex-text, #0f172a)",
            borderColor: "var(--altrex-border, #e2e8f0)",
            maxWidth: "60rem",
            width: "95%",
          }}
        >
          <div
            className="altrex-dialog-header"
            style={{ borderBottom: "1px solid var(--altrex-border, #e2e8f0)" }}
          >
            <div>
              <h3
                className="altrex-dialog-title"
                style={{ color: "var(--altrex-text, #0f172a)" }}
              >
                Create Stock Adjustment
              </h3>
              <p
                className="altrex-dialog-subtitle"
                style={{ color: "var(--altrex-muted, #64748b)" }}
              >
                Record physical stock corrections, damages, or manual inventory
                updates.
              </p>
            </div>
            <button
              type="button"
              className="altrex-icon-button"
              onClick={onClose}
            >
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="form-lines-host">
            <div
              className="altrex-dialog-body"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "1rem",
                maxHeight: "80vh",
                overflowY: "auto",
                overflowX: "hidden",
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(min(100%, 12.5rem), 1fr))",
                  gap: "0.75rem",
                }}
              >
                <label className="altrex-field">
                  <span
                    style={{
                      fontWeight: 600,
                      color: "var(--altrex-text, #0f172a)",
                      marginBottom: "0.25rem",
                      display: "block",
                    }}
                  >
                    Adjustment Date *
                  </span>
                  <input
                    type="date"
                    className="altrex-input"
                    value={adjustmentDate}
                    onChange={(e) => setAdjustmentDate(e.target.value)}
                    required
                    style={{
                      width: "100%",
                      padding: "0.5rem 0.75rem",
                      borderRadius: "0.375rem",
                      border: "1px solid var(--altrex-border, #cbd5e1)",
                      backgroundColor: "var(--altrex-bg, #ffffff)",
                      color: "var(--altrex-text, #0f172a)",
                    }}
                  />
                </label>

                <label className="altrex-field">
                  <span
                    style={{
                      fontWeight: 600,
                      color: "var(--altrex-text, #0f172a)",
                      marginBottom: "0.25rem",
                      display: "block",
                    }}
                  >
                    Warehouse *
                  </span>
                  <Select
                    className="altrex-input"
                    value={warehouseId}
                    onChange={(e) => setWarehouseId(e.target.value)}
                    required
                    style={{
                      width: "100%",
                      padding: "0.5rem 0.75rem",
                      borderRadius: "0.375rem",
                      border: "1px solid var(--altrex-border, #cbd5e1)",
                      backgroundColor: "var(--altrex-bg, #ffffff)",
                      color: "var(--altrex-text, #0f172a)",
                    }}
                  >
                    <option value="">-- Choose Warehouse --</option>
                    {sortByName(warehousesList).map((wh: any) => {
                      const id = wh.warehouse_id ?? wh.id;
                      const name =
                        wh.warehouse_name ?? wh.name ?? `Warehouse #${id}`;
                      return (
                        <option key={id} value={id}>
                          {name}
                        </option>
                      );
                    })}
                  </Select>
                </label>

                <label className="altrex-field">
                  <span
                    style={{
                      fontWeight: 600,
                      color: "var(--altrex-text, #0f172a)",
                      marginBottom: "0.25rem",
                      display: "block",
                    }}
                  >
                    Adjustment Reason
                  </span>
                  <input
                    className="altrex-input"
                    placeholder="e.g. Physical count correction, Damage"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    style={{
                      width: "100%",
                      padding: "0.5rem 0.75rem",
                      borderRadius: "0.375rem",
                      border: "1px solid var(--altrex-border, #cbd5e1)",
                      backgroundColor: "var(--altrex-bg, #ffffff)",
                      color: "var(--altrex-text, #0f172a)",
                    }}
                  />
                </label>
              </div>

              {/* Line Items Repeater */}
              <div>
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
                      fontWeight: 600,
                      color: "var(--altrex-text, #0f172a)",
                      fontSize: "0.9375rem",
                    }}
                  >
                    Adjusted Items *
                  </span>
                  <div
                    style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}
                  >
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setCreatingItem(true)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.25rem",
                        fontSize: "0.8125rem",
                        padding: "0.25rem 0.5rem",
                      }}
                    >
                      <PackagePlus size={14} /> Create new item
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleAddRow}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.25rem",
                        fontSize: "0.8125rem",
                        padding: "0.25rem 0.5rem",
                      }}
                    >
                      <Plus size={14} /> Add Line Item
                    </Button>
                  </div>
                </div>

                <div style={{ width: "100%", overflowX: "auto" }}>
                  <table
                    className="form-lines"
                    style={{
                      width: "100%",
                      tableLayout: "fixed",
                      borderCollapse: "collapse",
                      border: "1px solid var(--altrex-border, #e2e8f0)",
                      borderRadius: "0.375rem",
                      fontSize: "0.875rem",
                    }}
                  >
                    <thead>
                      <tr
                        style={{
                          backgroundColor: "var(--altrex-bg-subtle, #f1f5f9)",
                          borderBottom:
                            "1px solid var(--altrex-border, #e2e8f0)",
                        }}
                      >
                        <th
                          style={{
                            padding: "0.5rem",
                            textAlign: "left",
                            color: "var(--altrex-text, #0f172a)",
                            width: "32%",
                          }}
                        >
                          Item
                        </th>
                        <th
                          style={{
                            padding: "0.5rem",
                            textAlign: "left",
                            color: "var(--altrex-text, #0f172a)",
                            width: "20%",
                          }}
                        >
                          Batch (Optional)
                        </th>
                        <th
                          style={{
                            padding: "0.5rem",
                            textAlign: "left",
                            color: "var(--altrex-text, #0f172a)",
                            width: "18%",
                          }}
                        >
                          Adjustment Type
                        </th>
                        <th
                          style={{
                            padding: "0.5rem",
                            textAlign: "left",
                            color: "var(--altrex-text, #0f172a)",
                            width: "13%",
                          }}
                        >
                          Quantity
                        </th>
                        <th
                          style={{
                            padding: "0.5rem",
                            textAlign: "left",
                            color: "var(--altrex-text, #0f172a)",
                            width: "11%",
                          }}
                        >
                          Unit
                        </th>
                        <th
                          style={{
                            padding: "0.5rem",
                            textAlign: "center",
                            color: "var(--altrex-text, #0f172a)",
                            width: "6%",
                          }}
                        ></th>
                      </tr>
                    </thead>
                    <tbody>
                      {lineItems.map((row, index) => {
                        const itemBatches = batchesList.filter(
                          (b: any) => String(b.item_id) === String(row.item_id),
                        );

                        return (
                          <tr
                            key={index}
                            style={{
                              borderBottom:
                                "1px solid var(--altrex-border, #e2e8f0)",
                            }}
                          >
                            <td
                              data-label="Item"
                              style={{ padding: "0.375rem" }}
                            >
                              <Select
                                className="altrex-input"
                                value={row.item_id}
                                onChange={(e) =>
                                  handleUpdateRow(
                                    index,
                                    "item_id",
                                    e.target.value,
                                  )
                                }
                                required
                                style={{
                                  width: "100%",
                                  minWidth: 0,
                                  boxSizing: "border-box",
                                  padding: "0.375rem 0.5rem",
                                  backgroundColor: "var(--altrex-bg, #ffffff)",
                                  color: "var(--altrex-text, #0f172a)",
                                  borderColor: "var(--altrex-border, #cbd5e1)",
                                }}
                              >
                                <option value="">Select Item</option>
                                {sortByName(itemsList).map((item: any) => {
                                  const id =
                                    item.item_id ??
                                    item.id ??
                                    item.tbl_items_id;
                                  const name =
                                    item.item_name ??
                                    item.name ??
                                    `Item #${id}`;
                                  return (
                                    <option key={id} value={id}>
                                      {name}
                                    </option>
                                  );
                                })}
                              </Select>
                            </td>
                            <td
                              data-label="Batch (Optional)"
                              style={{ padding: "0.375rem" }}
                            >
                              <Select
                                className="altrex-input"
                                value={row.batch_id || ""}
                                onChange={(e) =>
                                  handleUpdateRow(
                                    index,
                                    "batch_id",
                                    e.target.value || null,
                                  )
                                }
                                style={{
                                  width: "100%",
                                  minWidth: 0,
                                  boxSizing: "border-box",
                                  padding: "0.375rem 0.5rem",
                                  backgroundColor: "var(--altrex-bg, #ffffff)",
                                  color: "var(--altrex-text, #0f172a)",
                                  borderColor: "var(--altrex-border, #cbd5e1)",
                                }}
                              >
                                <option value="">All / No Batch</option>
                                {itemBatches.map((b: any) => {
                                  const id = b.batch_id ?? b.id;
                                  return (
                                    <option key={id} value={id}>
                                      {b.batch_no}
                                    </option>
                                  );
                                })}
                              </Select>
                            </td>
                            <td
                              data-label="Adjustment Type"
                              style={{ padding: "0.375rem" }}
                            >
                              <Select
                                className="altrex-input"
                                value={row.adjustment_type}
                                onChange={(e) =>
                                  handleUpdateRow(
                                    index,
                                    "adjustment_type",
                                    e.target.value as "increase" | "decrease",
                                  )
                                }
                                style={{
                                  width: "100%",
                                  minWidth: 0,
                                  boxSizing: "border-box",
                                  padding: "0.375rem 0.5rem",
                                  color:
                                    row.adjustment_type === "increase"
                                      ? "#10b981"
                                      : "#ef4444",
                                  fontWeight: 600,
                                  backgroundColor: "var(--altrex-bg, #ffffff)",
                                  borderColor: "var(--altrex-border, #cbd5e1)",
                                }}
                              >
                                <option value="increase">+ Increase</option>
                                <option value="decrease">- Decrease</option>
                              </Select>
                            </td>
                            <td
                              data-label="Quantity"
                              style={{ padding: "0.375rem" }}
                            >
                              <input
                                type="number"
                                step="any"
                                min="0.0001"
                                className="altrex-input"
                                value={row.quantity}
                                onChange={(e) =>
                                  handleUpdateRow(
                                    index,
                                    "quantity",
                                    Number.parseFloat(e.target.value) || 0,
                                  )
                                }
                                required
                                style={{
                                  width: "100%",
                                  minWidth: 0,
                                  boxSizing: "border-box",
                                  padding: "0.375rem 0.5rem",
                                  backgroundColor: "var(--altrex-bg, #ffffff)",
                                  color: "var(--altrex-text, #0f172a)",
                                  borderColor: "var(--altrex-border, #cbd5e1)",
                                }}
                              />
                            </td>
                            <td
                              data-label="Unit"
                              style={{ padding: "0.375rem" }}
                            >
                              <Select
                                className="altrex-input"
                                value={row.unit_id || ""}
                                onChange={(e) =>
                                  handleUpdateRow(
                                    index,
                                    "unit_id",
                                    e.target.value || null,
                                  )
                                }
                                style={{
                                  width: "100%",
                                  minWidth: 0,
                                  boxSizing: "border-box",
                                  padding: "0.375rem 0.5rem",
                                  backgroundColor: "var(--altrex-bg, #ffffff)",
                                  color: "var(--altrex-text, #0f172a)",
                                  borderColor: "var(--altrex-border, #cbd5e1)",
                                }}
                              >
                                <option value="">NOS</option>
                                {sortByName(uomsList).map((u: any) => {
                                  const id = u.unit_id ?? u.id;
                                  const code =
                                    u.unit_code ?? u.unit_name ?? `Unit #${id}`;
                                  return (
                                    <option key={id} value={id}>
                                      {code}
                                    </option>
                                  );
                                })}
                              </Select>
                            </td>
                            <td
                              data-label="Remove"
                              className="form-line-remove"
                              style={{
                                padding: "0.375rem",
                                textAlign: "center",
                              }}
                            >
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => handleRemoveRow(index)}
                                disabled={lineItems.length <= 1}
                                style={{
                                  padding: "0.25rem",
                                  color: "var(--altrex-danger-text, #ef4444)",
                                }}
                              >
                                <Trash2 size={13} />
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <label className="altrex-field">
                <span
                  style={{
                    fontWeight: 600,
                    color: "var(--altrex-text, #0f172a)",
                    marginBottom: "0.25rem",
                    display: "block",
                  }}
                >
                  Notes / Verification Details
                </span>
                <textarea
                  className="altrex-input"
                  placeholder="Additional audit notes or stock audit ticket reference..."
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  style={{
                    width: "100%",
                    padding: "0.5rem 0.75rem",
                    borderRadius: "0.375rem",
                    border: "1px solid var(--altrex-border, #cbd5e1)",
                    backgroundColor: "var(--altrex-bg, #ffffff)",
                    color: "var(--altrex-text, #0f172a)",
                    resize: "vertical",
                  }}
                />
              </label>
            </div>

            <div
              className="altrex-dialog-footer"
              style={{
                borderTop: "1px solid var(--altrex-border, #e2e8f0)",
                padding: "1rem",
              }}
            >
              <Button variant="outline" type="button" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Creating..." : "Save Stock Adjustment"}
              </Button>
            </div>
          </form>
        </div>
      </div>
      {creatingItem && (
        <ItemFormDrawer
          item={null}
          stacked
          onClose={() => setCreatingItem(false)}
          onCreated={(created) =>
            placeNewItem(created as unknown as Record<string, any>)
          }
        />
      )}
    </>
  );
}
