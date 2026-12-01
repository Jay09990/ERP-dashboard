import {
  getDocumentAmount,
  getDocumentDate,
  toNumber,
} from "@/features/dashboard/utils";

export type Row = Record<string, unknown>;

export const CLOSED = new Set(["cancelled", "canceled", "void", "rejected"]);
export const PAID = new Set(["paid", "fully paid", "settled"]);
export const status = (row: Row) => String(row.status ?? "draft").toLowerCase();

const NUMBER_KEYS = [
  "quotation_no",
  "sales_order_no",
  "so_no",
  "challan_no",
  "delivery_challan_no",
  "invoice_no",
  "credit_note_no",
  "purchase_order_no",
  "po_number",
  "purchase_invoice_no",
  "pi_no",
  "debit_note_no",
  "project_code",
  "document_no",
];

export function docNumber(row: Row) {
  for (const key of NUMBER_KEYS) {
    if (row[key]) return String(row[key]);
  }
  return null;
}

export const outstandingOf = (row: Row) =>
  PAID.has(status(row))
    ? 0
    : Math.max(
        0,
        getDocumentAmount(row) -
          toNumber(row.paid_amount ?? row.amount_paid ?? row.received_amount),
      );

export const AGING_BUCKETS = [
  { key: "current", label: "Not due" },
  { key: "d30", label: "1–30 days" },
  { key: "d60", label: "31–60 days" },
  { key: "d90", label: "61–90 days" },
  { key: "d90plus", label: "90+ days" },
] as const;

/** Splits unpaid amounts by how many days past their due date they are. */
export function agingBuckets(bills: Row[], now = new Date()) {
  const totals = Object.fromEntries(
    AGING_BUCKETS.map((b) => [b.key, 0]),
  ) as Record<(typeof AGING_BUCKETS)[number]["key"], number>;
  for (const bill of bills) {
    if (CLOSED.has(status(bill))) continue;
    const owed = outstandingOf(bill);
    if (owed <= 0) continue;
    const dueRaw =
      bill.due_date ?? bill.payment_due_date ?? getDocumentDate(bill);
    const due = dueRaw ? new Date(String(dueRaw)) : null;
    const days =
      due && !Number.isNaN(due.getTime())
        ? Math.floor((now.getTime() - due.getTime()) / 86_400_000)
        : 0;
    const key =
      days <= 0
        ? "current"
        : days <= 30
          ? "d30"
          : days <= 60
            ? "d60"
            : days <= 90
              ? "d90"
              : "d90plus";
    totals[key] += owed;
  }
  return totals;
}
