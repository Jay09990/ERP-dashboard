/**
 * Changing a document's status from the list.
 *
 * The backend has no status-only route for documents; a status change is a
 * normal update (PUT). So the update carries the document as the edit form
 * would send it unchanged (header, lines and line taxes, with their ids),
 * with only `status` different. Sending just `{ status }` could clear the
 * fields the update expects.
 */
import type { DocumentType } from "./components/DocumentForm";

/** A record as the API returns it; its fields vary by document type. */
// biome-ignore lint/suspicious/noExplicitAny: untyped backend JSON
type ApiRow = Record<string, any>;

export const DOCUMENT_STATUSES = [
  "draft",
  "approved",
  "sent",
  "cancelled",
] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export function isDocumentStatus(value: unknown): value is DocumentStatus {
  return DOCUMENT_STATUSES.includes(value as DocumentStatus);
}

/** Prefix of a document type's id columns, e.g. "invoice" for invoice_item_id. */
const ID_PREFIX: Record<DocumentType, string> = {
  quotation: "quotation",
  sales_order: "sales_order",
  purchase_order: "purchase_order",
  proforma: "proforma",
  delivery_challan: "delivery_challan",
  sales_invoice: "invoice",
  purchase_invoice: "purchase_invoice",
  credit_note: "credit_note",
  debit_note: "debit_note",
};

/** Header fields the edit form sends, when the document has them. */
const HEADER_FIELDS = [
  "party_id",
  "quotation_date",
  "sales_order_date",
  "purchase_order_date",
  "proforma_date",
  "delivery_date",
  "invoice_date",
  "pi_date",
  "credit_date",
  "debit_date",
  "valid_until",
  "due_date",
  "expected_delivery_date",
  "po_no",
  "po_date",
  "customer_po_no",
  "customer_po_date",
  "quotation_id",
  "quotation_no",
  "billing_address_id",
  "shipping_address_id",
  "shipping_charges",
  "paid_amount",
  "payment_term_id",
  "invoice_id",
  "sales_invoice_id",
  "purchase_invoice_id",
  "pi_id",
  "reason_id",
  "currency_id",
  "round_off",
  "notes",
  "terms_conditions",
] as const;

/** Line fields the edit form sends. */
const LINE_FIELDS = [
  "item_id",
  "description",
  "quantity",
  "hsn_code",
  "unit_id",
  "unit_rate",
  "discount_percent",
  "discount_flat",
  "tax_percent",
  "tax_amount",
  "invoice_item_id",
  "purchase_invoice_item_id",
] as const;

const pick = (row: ApiRow, keys: readonly string[]) =>
  Object.fromEntries(
    keys.filter((k) => row[k] !== undefined).map((k) => [k, row[k]]),
  );

export function statusUpdatePayload(
  docType: DocumentType,
  detail: ApiRow,
  status: DocumentStatus,
  ctx: { userId: number; companyId: number },
): Record<string, unknown> {
  const prefix = ID_PREFIX[docType];
  const docIdKey = `${prefix}_id`;
  const itemIdKey = `${prefix}_item_id`;
  const taxDetailIdKey = `${prefix}_tax_detail_id`;
  const docId = detail[docIdKey] ?? detail.id;

  const lines: ApiRow[] = Array.isArray(detail.itemsDetails)
    ? detail.itemsDetails
    : Array.isArray(detail.items)
      ? detail.items
      : [];
  const taxes: ApiRow[] = Array.isArray(detail.taxDetails)
    ? detail.taxDetails
    : [];

  const itemsDetails = lines.map((line) => ({
    ...(line[itemIdKey] != null ? { [itemIdKey]: line[itemIdKey] } : {}),
    ...(docId != null ? { [docIdKey]: Number(docId) } : {}),
    ...pick(line, LINE_FIELDS),
  }));

  const taxDetails = taxes
    .filter((tax) => tax.tax_id != null)
    .map((tax) => {
      const detailId = tax[taxDetailIdKey] ?? tax.tax_detail_id;
      return {
        ...(detailId != null ? { tax_detail_id: Number(detailId) } : {}),
        ...(tax[itemIdKey] != null
          ? { [itemIdKey]: Number(tax[itemIdKey]) }
          : {}),
        tax_id: Number(tax.tax_id),
      };
    });

  // invoice_id etc. are references on other documents (a credit note's
  // invoice); a document's own id goes in the URL, not the body.
  const header = pick(detail, HEADER_FIELDS);
  delete header[docIdKey];

  return {
    ...header,
    status,
    user_id: ctx.userId,
    company_id: ctx.companyId,
    itemsDetails,
    taxDetails,
  };
}

/** True for an object that is a whole document (not a line or a list). */
function looksLikeDocument(value: unknown): value is ApiRow {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as ApiRow;
  return (
    Array.isArray(v.itemsDetails) ||
    v.party_id != null ||
    v.customer_id != null ||
    v.vendor_id != null
  );
}

/**
 * The document record in a detail response, whether it comes bare, wrapped
 * (`{ data: {...} }`, `{ invoice: {...} }`) or as a one-item list.
 */
export function documentRecord(
  value: unknown,
  keys: string[] = [],
  depth = 0,
): ApiRow | null {
  if (!value || typeof value !== "object" || depth > 4) return null;
  if (Array.isArray(value)) {
    return value.length === 1
      ? documentRecord(value[0], keys, depth + 1)
      : null;
  }
  if (looksLikeDocument(value)) return value;
  const v = value as Record<string, unknown>;
  for (const key of [...keys, "data", "result", "payload", "response"]) {
    const found = documentRecord(v[key], keys, depth + 1);
    if (found) return found;
  }
  return null;
}

/** Whether a record has what a status update needs to resend safely. */
export function canResendForStatus(record: ApiRow | null) {
  return Boolean(
    record &&
      (record.party_id ?? record.customer_id ?? record.vendor_id) != null &&
      Array.isArray(record.itemsDetails ?? record.items) &&
      (record.itemsDetails ?? record.items).length > 0,
  );
}
