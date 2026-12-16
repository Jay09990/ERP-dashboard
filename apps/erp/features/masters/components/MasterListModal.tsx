"use client";

import { sortByName } from "@/lib/sort-options";
import {
  Button,
  DataTable,
  FilterBar,
  StatusPill,
  TableSkeleton,
  confirmDialog,
} from "@altrex/ui";
import { Edit, Plus, Search, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Select } from "@/components/shared/Select";

export type FieldConfig = {
  name: string;
  label: string;
  /**
   * `status` = Active/Inactive select; `boolean` = checkbox; `time` = HH:MM
   * picker (backend TIME columns reject values like "9.00").
   */
  type?: "text" | "number" | "select" | "date" | "time" | "boolean" | "status";
  placeholder?: string;
  getLabel?: (formData: Record<string, any>) => string;
  getPlaceholder?: (formData: Record<string, any>) => string | undefined;
  /** Small text under the input, e.g. a live preview. */
  getHint?: (formData: Record<string, any>) => string | undefined;
  required?: boolean;
  options?: { label: string; value: string }[];
  /** Shown and sent only when editing (backend accepts it on update only). */
  editOnly?: boolean;
  /** Value for new records; numbers default to 0, status to "active". */
  defaultValue?: unknown;
  /** Send the selected option as a number (foreign keys). */
  numeric?: boolean;
  /** `step` for number inputs, e.g. "0.0001" for exchange rates. */
  step?: string;
};

const STATUS_OPTIONS = [
  { label: "Active", value: "active" },
  { label: "Inactive", value: "inactive" },
];

/** "09:00:00" or "09:00" -> "09:00" for time inputs and the table. */
function toTimeValue(value: unknown): string {
  if (typeof value !== "string") return "";
  const match = value.match(/^(\d{1,2}):(\d{2})/);
  return match ? `${match[1].padStart(2, "0")}:${match[2]}` : value;
}

const truthy = (value: unknown) =>
  value === true || value === 1 || value === "true" || value === "1";

interface MasterListModalProps<T extends Record<string, any>> {
  title: string;
  subtitle: string;
  eyebrow?: string;
  idField: string;
  columns: {
    key: keyof T;
    label: string;
    render?: (row: T) => React.ReactNode;
  }[];
  fields: FieldConfig[];
  useList: () => { data?: T[] | any; isLoading: boolean; error: any };
  useCreate: () => {
    mutate: (body: any, opts?: any) => void;
    isPending: boolean;
  };
  useUpdate: () => {
    mutate: (args: { id: string; body: any }, opts?: any) => void;
    isPending: boolean;
  };
  useDelete: () => {
    mutate: (id: string, opts?: any) => void;
    isPending: boolean;
  };
}

/** Finds the first record array in a backend response, regardless of its list key. */
function extractList<T>(value: unknown, visited = new Set<unknown>()): T[] {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== "object" || visited.has(value)) return [];

  visited.add(value);
  for (const nestedValue of Object.values(value)) {
    const nested = extractList<T>(nestedValue, visited);
    if (nested.length > 0) return nested;
  }

  return [];
}

/** Backend returns dates as UTC timestamps (e.g. 2026-03-31T18:30:00.000Z for
 *  1 Apr IST); date inputs and the table need the local calendar date. */
function toLocalDateValue(value: unknown): string {
  if (typeof value !== "string" || !value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function MasterListModal<T extends Record<string, any>>({
  title,
  subtitle,
  eyebrow = "Settings Master",
  idField,
  columns,
  fields,
  useList,
  useCreate,
  useUpdate,
  useDelete,
}: MasterListModalProps<T>) {
  const [search, setSearch] = useState("");
  const [activeItem, setActiveItem] = useState<T | null>(null);
  const [isOpenModal, setIsOpenModal] = useState(false);
  const [formData, setFormData] = useState<Record<string, any>>({});

  const { data: responseData, isLoading, error } = useList();

  // Memoize record list extraction to avoid expensive recursive object graph traversals
  // on every render (e.g. when typing into search input or modal form fields).
  const items = useMemo(() => extractList<T>(responseData), [responseData]);

  const { mutate: createItem, isPending: isCreating } = useCreate();
  const { mutate: updateItem, isPending: isUpdating } = useUpdate();
  const { mutate: deleteItem, isPending: isDeleting } = useDelete();

  const getItemId = (item: T) => item[idField] ?? item.id;

  useEffect(() => {
    if (!isOpenModal) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpenModal(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpenModal]);

  // Hoist search query normalization outside the filter loop and fast-path empty search strings.
  // This avoids O(N * K) string lowercasing operations and allocations on every render.
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return items;
    return items.filter((item) =>
      Object.values(item).some(
        (val) => val != null && String(val).toLowerCase().includes(query),
      ),
    );
  }, [items, search]);

  const handleOpenAdd = () => {
    setActiveItem(null);
    const initial: Record<string, any> = {};
    fields.forEach((f) => {
      if (f.editOnly) return;
      initial[f.name] =
        f.defaultValue !== undefined
          ? f.defaultValue
          : f.type === "number"
            ? 0
            : f.type === "boolean"
              ? false
              : f.type === "status" || f.name === "status"
                ? "active"
                : f.name === "form_type"
                  ? "" // DB only allows credit/debit, so the user must choose
                  : "";
    });
    setFormData(initial);
    setIsOpenModal(true);
  };

  const handleOpenEdit = (item: T) => {
    setActiveItem(item);
    const current: Record<string, any> = {};
    fields.forEach((f) => {
      if (f.type === "date") {
        current[f.name] = toLocalDateValue(item[f.name]);
        return;
      }
      if (f.type === "time") {
        current[f.name] = toTimeValue(item[f.name]);
        return;
      }
      if (f.type === "boolean") {
        current[f.name] = truthy(item[f.name]);
        return;
      }
      if (f.type === "status") {
        current[f.name] = String(item[f.name] ?? "active").toLowerCase();
        return;
      }
      if (f.type === "select" && item[f.name] != null) {
        current[f.name] = String(item[f.name]);
        return;
      }
      current[f.name] =
        item[f.name] ??
        (f.name === "form_type"
          ? (item.type ?? item.reason_type ?? "both")
          : f.name === "status"
            ? (item.status ?? "active")
            : "");
    });
    setFormData(current);
    setIsOpenModal(true);
  };

  /** Drops edit-only fields on create and converts numeric dropdowns. */
  const toBody = (editing: boolean) => {
    const body: Record<string, any> = { ...formData };
    for (const f of fields) {
      if (f.editOnly && !editing) {
        delete body[f.name];
        continue;
      }
      if (f.numeric && f.type === "select") {
        body[f.name] =
          body[f.name] === "" || body[f.name] == null
            ? null
            : Number(body[f.name]);
      }
    }
    return body;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeItem) {
      const id = getItemId(activeItem).toString();
      updateItem(
        { id, body: toBody(true) },
        {
          onSuccess: () => {
            setIsOpenModal(false);
            setActiveItem(null);
          },
        },
      );
    } else {
      createItem(toBody(false), {
        onSuccess: () => {
          setIsOpenModal(false);
        },
      });
    }
  };

  const isPending = isCreating || isUpdating;
  const dateKeys = useMemo(
    () => new Set(fields.filter((f) => f.type === "date").map((f) => f.name)),
    [fields],
  );
  const fieldTypes = useMemo(
    () => new Map(fields.map((f) => [f.name, f.type])),
    [fields],
  );
  const statusField = fields.find((f) => f.type === "status");

  // Memoize table columns to maintain stable column reference and prevent object allocations on every render.
  const tableColumns = useMemo(
    () => [
      ...columns,
      ...(statusField && !columns.some((c) => c.key === statusField.name)
        ? [
            {
              key: statusField.name as keyof T,
              label: "Status",
              render: (row: T) => (
                <StatusPill
                  status={String(
                    row[statusField.name] ?? "active",
                  ).toLowerCase()}
                />
              ),
            },
          ]
        : []),
      {
        key: idField as keyof T,
        label: "Actions",
        render: (row: T) => {
          const id = getItemId(row)?.toString() ?? "";
          return (
            <div className="altrex-row-actions">
              <Button
                variant="outline"
                onClick={() => handleOpenEdit(row)}
                style={{ fontSize: "0.8125rem", padding: "0.25rem 0.625rem" }}
              >
                <Edit size={13} />
                Edit
              </Button>
              <Button
                variant="outline"
                onClick={async () => {
                  if (
                    await confirmDialog({
                      title: `Are you sure you want to delete this master item?`,
                      destructive: true,
                    })
                  ) {
                    deleteItem(id);
                  }
                }}
                disabled={isDeleting}
                aria-label={`Delete record ${id}`}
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
    ],
    [columns, idField, isDeleting, deleteItem, fields, statusField],
  );

  return (
    <>
      <div className="altrex-page-header">
        <div>
          <span className="altrex-eyebrow">{eyebrow}</span>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0 }}>
            {title}
          </h1>
          <p
            style={{
              margin: "0.25rem 0 0",
              color: "var(--altrex-muted)",
              fontSize: "0.9375rem",
            }}
          >
            {subtitle}
          </p>
        </div>
        <Button
          onClick={handleOpenAdd}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.375rem",
          }}
        >
          <Plus size={16} />
          Add Record
        </Button>
      </div>

      <FilterBar>
        <Search
          size={17}
          aria-hidden="true"
          style={{ color: "var(--altrex-muted)", flexShrink: 0 }}
        />
        <input
          className="altrex-input"
          placeholder="Search master records..."
          aria-label="Search master records"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && search) {
              setSearch("");
            }
          }}
          style={{ width: "min(100%, 20rem)", minWidth: 0 }}
        />
      </FilterBar>

      {isLoading ? (
        <TableSkeleton
          columns={tableColumns.length}
          message={`Loading ${title.toLowerCase()} records...`}
        />
      ) : error ? (
        <div className="altrex-table-state altrex-table-state-error">
          Failed to load records from server.
        </div>
      ) : (
        <DataTable
          defaultSort={{ key: tableColumns[0]?.key ?? "", dir: "asc" }}
          columns={tableColumns.map((c) => ({
            key: c.key,
            label: c.label,
            ...(c.render
              ? { render: c.render }
              : dateKeys.has(String(c.key))
                ? { render: (row: T) => toLocalDateValue(row[c.key as string]) }
                : fieldTypes.get(String(c.key)) === "time"
                  ? { render: (row: T) => toTimeValue(row[c.key as string]) }
                  : fieldTypes.get(String(c.key)) === "boolean"
                    ? {
                        render: (row: T) =>
                          truthy(row[c.key as string]) ? "Yes" : "No",
                      }
                    : {}),
          }))}
          data={filtered}
          rowKey={(row, idx) => getItemId(row) ?? idx}
        />
      )}

      {isOpenModal && (
        <div className="altrex-dialog-backdrop">
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            className="fixed inset-0 border-none bg-transparent"
            onClick={() => setIsOpenModal(false)}
          />
          <div
            className="altrex-dialog altrex-dialog-md relative z-10"
            role="dialog"
            aria-modal="true"
            aria-labelledby="master-dialog-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="altrex-dialog-header">
              <div>
                <h3 className="altrex-dialog-title" id="master-dialog-title">
                  {activeItem ? `Edit ${title}` : `Add New ${title}`}
                </h3>
                <p className="altrex-dialog-subtitle">
                  Fill in the master entry details below.
                </p>
              </div>
              <button
                type="button"
                className="altrex-icon-button"
                onClick={() => setIsOpenModal(false)}
                aria-label="Close dialog"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div
                className="altrex-dialog-body"
                style={{ display: "grid", gap: "1.125rem" }}
              >
                {fields
                  .filter((f) => !f.editOnly || activeItem)
                  .map((f) => {
                    const hint = f.getHint?.(formData);
                    const set = (value: unknown) =>
                      setFormData((prev) => ({ ...prev, [f.name]: value }));
                    if (f.type === "boolean") {
                      return (
                        <label
                          key={f.name}
                          className="altrex-field master-checkbox"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(formData[f.name])}
                            onChange={(e) => set(e.target.checked)}
                          />
                          <span>{f.getLabel?.(formData) ?? f.label}</span>
                          {hint && (
                            <small className="master-hint">{hint}</small>
                          )}
                        </label>
                      );
                    }
                    const options =
                      f.type === "status" ? STATUS_OPTIONS : f.options;
                    return (
                      <label key={f.name} className="altrex-field">
                        <span>
                          {f.getLabel?.(formData) ?? f.label}{" "}
                          {f.required && "*"}
                        </span>
                        {f.type === "select" || f.type === "status" ? (
                          <Select
                            className="altrex-input altrex-select"
                            value={formData[f.name] ?? ""}
                            onChange={(e) => set(e.target.value)}
                            required={f.required || f.type === "status"}
                          >
                            {f.type !== "status" && (
                              <option value="">Select {f.label}...</option>
                            )}
                            {sortByName(options).map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </Select>
                        ) : (
                          <input
                            type={
                              f.type === "number"
                                ? "number"
                                : f.type === "date"
                                  ? "date"
                                  : f.type === "time"
                                    ? "time"
                                    : "text"
                            }
                            step={f.type === "number" ? f.step : undefined}
                            className="altrex-input"
                            placeholder={
                              f.getPlaceholder?.(formData) ?? f.placeholder
                            }
                            value={formData[f.name] ?? ""}
                            onChange={(e) =>
                              set(
                                f.type === "number"
                                  ? e.target.value === ""
                                    ? ""
                                    : Number(e.target.value)
                                  : e.target.value,
                              )
                            }
                            required={f.required}
                          />
                        )}
                        {hint && <small className="master-hint">{hint}</small>}
                      </label>
                    );
                  })}
              </div>
              <div className="altrex-dialog-footer">
                <Button
                  variant="outline"
                  type="button"
                  onClick={() => setIsOpenModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Saving..." : activeItem ? "Update" : "Create"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
