import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { type CSSProperties, type ReactNode, useMemo, useState } from "react";

export type SortDirection = "asc" | "desc";
export type SortState = { key: string; dir: SortDirection } | null;

const NUMERIC = /^-?\d+(\.\d+)?$/;
const isBlank = (v: unknown) =>
  v === null || v === undefined || (typeof v === "string" && v.trim() === "");

/**
 * Orders two cell values: numbers (and numeric text) by size, everything
 * else as text, A→Z ignoring case and reading digits as numbers ("Item 2"
 * before "Item 10"). Blank values always go last.
 */
export function compareSortValues(a: unknown, b: unknown): number {
  const blankA = isBlank(a);
  const blankB = isBlank(b);
  if (blankA || blankB) return blankA === blankB ? 0 : blankA ? 1 : -1;
  if (typeof a === "boolean" || typeof b === "boolean")
    return Number(a) - Number(b);
  const numA =
    typeof a === "number"
      ? a
      : NUMERIC.test(String(a).trim())
        ? Number(a)
        : Number.NaN;
  const numB =
    typeof b === "number"
      ? b
      : NUMERIC.test(String(b).trim())
        ? Number(b)
        : Number.NaN;
  if (!Number.isNaN(numA) && !Number.isNaN(numB)) return numA - numB;
  return String(a).localeCompare(String(b), undefined, {
    numeric: true,
    sensitivity: "base",
  });
}

/** Rows sorted by one key; descending flips the order but keeps blanks last. */
export function sortRows<T>(
  rows: readonly T[],
  sort: SortState,
  valueOf: (row: T, key: string) => unknown,
): T[] {
  if (!sort) return [...rows];
  const sign = sort.dir === "asc" ? 1 : -1;
  return rows
    .map((row, index) => ({ row, index, value: valueOf(row, sort.key) }))
    .sort((x, y) => {
      if (isBlank(x.value) || isBlank(y.value))
        return compareSortValues(x.value, y.value) || x.index - y.index;
      return sign * compareSortValues(x.value, y.value) || x.index - y.index;
    })
    .map(({ row }) => row);
}

/**
 * Click-to-sort state for a table. The first click on a column sorts it
 * A→Z (low→high), the next Z→A, and so on.
 */
export function useTableSort<T>(
  rows: readonly T[],
  valueOf: (row: T, key: string) => unknown,
  initial: SortState = null,
) {
  const [sort, setSort] = useState<SortState>(initial);
  const sorted = useMemo(
    () => sortRows(rows, sort, valueOf),
    [rows, sort, valueOf],
  );
  const toggle = (key: string) =>
    setSort((current) =>
      current?.key === key
        ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" },
    );
  return { sorted, sort, toggle, setSort };
}

/** A header cell whose label sorts the table by that column. */
export function SortableTh({
  label,
  sortKey,
  sort,
  onSort,
  className,
  style,
}: {
  label: ReactNode;
  sortKey: string;
  sort: SortState;
  onSort: (key: string) => void;
  className?: string;
  style?: CSSProperties;
}) {
  const active = sort?.key === sortKey;
  const Icon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th
      className={className}
      style={style}
      aria-sort={
        active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"
      }
    >
      <button
        type="button"
        className={`altrex-sort-button${active ? " is-active" : ""}`}
        onClick={() => onSort(sortKey)}
      >
        <span>{label}</span>
        <Icon size={13} aria-hidden="true" />
      </button>
    </th>
  );
}

type Column<T> = {
  key: keyof T;
  label: string;
  render?: (row: T) => ReactNode;
  /** What the column sorts by, when the cell shows something else. */
  sortValue?: (row: T) => unknown;
  /** Set false for columns that shouldn't sort (actions, toggles). */
  sortable?: boolean;
};

const isSortablePrimitive = (v: unknown) =>
  typeof v === "string" || typeof v === "number" || typeof v === "boolean";

export function DataTable<T extends Record<string, any>>({
  columns,
  data,
  emptyMessage = "No records found",
  rowKey,
  onRowClick,
  rowTitle,
  defaultSort,
}: {
  columns: Column<T>[];
  data: T[];
  emptyMessage?: string;
  rowKey?: keyof T | ((row: T, index: number) => string | number);
  /** Makes rows clickable (buttons and links inside still work on their own). */
  onRowClick?: (row: T) => void;
  rowTitle?: string;
  /** The order the table opens in, e.g. { key: "name", dir: "asc" }. */
  defaultSort?: { key: keyof T; dir?: SortDirection };
}) {
  const columnByKey = new Map(columns.map((c) => [String(c.key), c]));
  const valueOf = (row: T, key: string) => {
    const column = columnByKey.get(key);
    return column?.sortValue ? column.sortValue(row) : row[key];
  };
  const { sorted, sort, toggle } = useTableSort(
    data,
    valueOf,
    defaultSort
      ? { key: String(defaultSort.key), dir: defaultSort.dir ?? "asc" }
      : null,
  );
  // A column sorts when told how, or when it holds plain values.
  const canSort = (column: Column<T>) =>
    column.sortable !== false &&
    // Action buttons and unlabelled columns have nothing to order by.
    !/^(actions?)?$/i.test(column.label.trim()) &&
    (Boolean(column.sortValue) ||
      data.some((row) => isSortablePrimitive(row[column.key])));

  return (
    <div className="altrex-table-wrap">
      <table className="altrex-table">
        <thead>
          <tr>
            {columns.map((column) =>
              canSort(column) ? (
                <SortableTh
                  key={String(column.key)}
                  label={column.label}
                  sortKey={String(column.key)}
                  sort={sort}
                  onSort={toggle}
                />
              ) : (
                <th key={String(column.key)}>{column.label}</th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="altrex-empty">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            sorted.map((row, index) => {
              const computedKey =
                typeof rowKey === "function"
                  ? rowKey(row, index)
                  : rowKey
                    ? row[rowKey]
                    : (row.id ??
                      row.user_id ??
                      row.role_id ??
                      row.company_id ??
                      index);
              return (
                <tr
                  key={String(computedKey)}
                  className={onRowClick ? "altrex-row-clickable" : undefined}
                  title={onRowClick ? rowTitle : undefined}
                  onClick={
                    onRowClick
                      ? (event) => {
                          const target = event.target as HTMLElement;
                          if (target.closest("button, a, input, select, label"))
                            return;
                          onRowClick(row);
                        }
                      : undefined
                  }
                >
                  {columns.map((column) => (
                    <td key={String(column.key)}>
                      {column.render
                        ? column.render(row)
                        : String(row[column.key] ?? "-")}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
