import type { ReactNode } from "react";

export function AuthCard({
  eyebrow,
  title,
  description,
  wide = false,
  logo,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  wide?: boolean;
  /** Brand logo shown above the title instead of the "A" mark. */
  logo?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="altrex-auth-page">
      <section
        className={`altrex-auth-panel${wide ? " altrex-auth-panel-wide" : ""}`}
      >
        {logo ? (
          <div className="altrex-auth-logo">{logo}</div>
        ) : (
          <div className="altrex-auth-mark" aria-hidden="true">
            A
          </div>
        )}
        <span className="altrex-eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p className="altrex-auth-description">{description}</p>
        {children}
      </section>
    </main>
  );
}

export function Button({
  children,
  variant = "primary",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "neutral";
}) {
  return (
    <button className={`altrex-button altrex-button-${variant}`} {...props}>
      {children}
    </button>
  );
}

export function DataTable<T extends Record<string, any>>({
  columns,
  data,
  emptyMessage = "No records found",
  rowKey,
  onRowClick,
  rowTitle,
}: {
  columns: {
    key: keyof T;
    label: string;
    render?: (row: T) => ReactNode;
  }[];
  data: T[];
  emptyMessage?: string;
  rowKey?: keyof T | ((row: T, index: number) => string | number);
  /** Makes rows clickable (buttons and links inside still work on their own). */
  onRowClick?: (row: T) => void;
  rowTitle?: string;
}) {
  return (
    <div className="altrex-table-wrap">
      <table className="altrex-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={String(column.key)}>{column.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="altrex-empty">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row, index) => {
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

export type StatusTone =
  | "neutral"
  | "info"
  | "progress"
  | "success"
  | "warning"
  | "danger"
  | "closed";

/** One colour family per lifecycle state, shared by every module. */
const STATUS_TONES: Record<string, StatusTone> = {
  draft: "neutral",
  new: "neutral",
  planning: "neutral",
  inactive: "neutral",
  scheduled: "neutral",
  sent: "info",
  contacted: "info",
  submitted: "info",
  in_transit: "progress",
  in_progress: "progress",
  under_review: "progress",
  estimating: "progress",
  approved: "success",
  active: "success",
  paid: "success",
  completed: "success",
  qualified: "success",
  converted: "success",
  received: "success",
  present: "success",
  won: "success",
  success: "success",
  pending: "warning",
  on_hold: "warning",
  delayed: "warning",
  partially_paid: "warning",
  part_paid: "warning",
  late: "warning",
  half_day: "warning",
  warning: "warning",
  cancelled: "danger",
  canceled: "danger",
  rejected: "danger",
  lost: "danger",
  overdue: "danger",
  absent: "danger",
  terminated: "danger",
  danger: "danger",
  closed: "closed",
  invoiced: "closed",
  resigned: "closed",
  leave: "closed",
  no_bid: "closed",
};

export function statusTone(status?: string | null): StatusTone {
  if (!status) return "neutral";
  const key = status
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, "_");
  return STATUS_TONES[key] ?? "neutral";
}

/**
 * Class for a table row whose whole record has a status, so the row is tinted
 * in the same colour family as its StatusPill.
 */
export function statusRowClass(status?: string | null): string {
  return `altrex-row-tone altrex-row-tone-${statusTone(status ?? "draft")}`;
}

export function statusLabel(status?: string | null): string {
  if (!status) return "";
  const text = status.replace(/[_-]+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
}

export function StatusPill({
  status,
  label,
}: {
  status?: string | null;
  /** Overrides the text shown; the colour still comes from `status`. */
  label?: string;
}) {
  if (!status) return null;
  return (
    <span
      className={`altrex-status altrex-status-tone-${statusTone(status)} altrex-status-${status.toLowerCase()}`}
    >
      {label ?? statusLabel(status)}
    </span>
  );
}

export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="altrex-filter-bar">{children}</div>;
}

export function StatCard({
  label,
  value,
  detail,
}: { label: string; value: string; detail?: string }) {
  return (
    <section className="altrex-stat-card">
      <span className="altrex-label">{label}</span>
      <strong>{value}</strong>
      {detail ? <span className="altrex-muted">{detail}</span> : null}
    </section>
  );
}
