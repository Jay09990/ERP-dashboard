/**
 * Each document type's statuses and the moves allowed from each, as the
 * backend defines them (BackendApi_doc.md, "All forms status changes").
 * The key order is the order statuses are listed in filters.
 */
import type { DocumentType } from "./components/DocumentForm";

type Flow = Record<string, readonly string[]>;

const QUOTATION: Flow = {
  draft: ["sent"],
  sent: ["viewed", "accepted", "rejected", "expired", "revised"],
  viewed: ["accepted", "rejected", "expired", "revised"],
  accepted: [],
  rejected: [],
  expired: [],
  revised: [],
};

const SALES_ORDER: Flow = {
  draft: ["approved", "cancelled", "rejected"],
  approved: ["confirmed", "cancelled", "rejected"],
  confirmed: ["processing", "cancelled"],
  processing: ["partially_delivered", "delivered", "cancelled"],
  partially_delivered: ["delivered", "cancelled"],
  delivered: ["closed"],
  closed: [],
  cancelled: [],
  rejected: [],
};

const PURCHASE_ORDER: Flow = {
  draft: ["approved", "cancelled", "rejected"],
  approved: ["sent", "cancelled", "rejected"],
  sent: ["confirmed", "cancelled", "rejected"],
  confirmed: ["processing", "cancelled"],
  processing: ["partially_received", "closed", "cancelled"],
  partially_received: ["received", "cancelled"],
  received: ["closed"],
  closed: [],
  cancelled: [],
  rejected: [],
};

const PROFORMA: Flow = {
  draft: ["sent", "revised"],
  sent: ["viewed", "accepted", "rejected", "expired", "revised"],
  viewed: ["accepted", "rejected", "expired", "revised"],
  accepted: ["revised"],
  rejected: ["revised"],
  expired: ["revised"],
  revised: [],
};

const DELIVERY_CHALLAN: Flow = {
  draft: ["issued", "cancelled"],
  issued: ["partially_delivered", "delivered", "cancelled"],
  partially_delivered: ["delivered", "cancelled"],
  delivered: ["closed"],
  closed: [],
  cancelled: [],
};

const SALES_INVOICE: Flow = {
  draft: ["approved", "cancelled"],
  approved: ["sent", "cancelled"],
  sent: ["partially_paid", "paid", "overdue", "cancelled"],
  partially_paid: ["paid", "overdue"],
  overdue: ["partially_paid", "paid"],
  paid: [],
  cancelled: [],
};

const PURCHASE_INVOICE: Flow = {
  draft: ["approved", "disputed"],
  approved: ["partially_paid", "paid", "overdue", "disputed"],
  partially_paid: ["paid", "overdue", "disputed"],
  overdue: ["partially_paid", "paid", "disputed"],
  paid: [],
  disputed: ["approved"],
};

const NOTE: Flow = {
  draft: ["issued"],
  issued: ["applied"],
  applied: [],
};

export const STATUS_FLOWS: Record<DocumentType, Flow> = {
  quotation: QUOTATION,
  sales_order: SALES_ORDER,
  purchase_order: PURCHASE_ORDER,
  proforma: PROFORMA,
  delivery_challan: DELIVERY_CHALLAN,
  sales_invoice: SALES_INVOICE,
  purchase_invoice: PURCHASE_INVOICE,
  credit_note: NOTE,
  debit_note: NOTE,
};

/**
 * Statuses set by the system, not by hand, that a document can still be in
 * (e.g. a proforma turned into an invoice); shown in filters only.
 */
const EXTRA_FILTER: Partial<Record<DocumentType, readonly string[]>> = {
  proforma: ["converted"],
};

/** Every status a document of this type can have, in flow order. */
export function documentStatuses(docType: DocumentType): string[] {
  return [
    ...Object.keys(STATUS_FLOWS[docType]),
    ...(EXTRA_FILTER[docType] ?? []),
  ];
}

/** The statuses a document can move to from `current` (none when final). */
export function nextStatuses(docType: DocumentType, current: string): string[] {
  return [...(STATUS_FLOWS[docType][current.toLowerCase()] ?? [])];
}

/** Statuses a document stops at without going further down the chain. */
const DEAD_ENDS = new Set([
  "cancelled",
  "rejected",
  "expired",
  "revised",
  "disputed",
]);

/**
 * Whether the document is ready for the next step of the chain (e.g. a
 * quotation turned into a sales order): out of draft and not stopped.
 */
export function isReadyForNext(status: string): boolean {
  const s = status.toLowerCase();
  return s !== "draft" && !DEAD_ENDS.has(s);
}

/** Whether `next` is an allowed move from `current` for this type. */
export function canMoveTo(
  docType: DocumentType,
  current: string,
  next: string,
): boolean {
  return nextStatuses(docType, current).includes(next.toLowerCase());
}
