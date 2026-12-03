/**
 * Proforma → tax invoice conversion.
 *
 * A proforma is never deleted or reverted when converted: it gains a
 * "converted" flag and a link to the invoice. The backend may not store that
 * flag yet, so it is also kept in this browser until the API returns it.
 */

type Doc = Record<string, unknown>;

const STORAGE_KEY = "altrex:converted-proformas";

function readLocal(): Record<string, string | null> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function proformaId(doc: Doc): string {
  return String(doc.proforma_id ?? doc.id ?? "");
}

/** Whether a proforma has already become a tax invoice. */
export function isProformaConverted(doc: Doc): boolean {
  if (String(doc.status ?? "").toLowerCase() === "converted") return true;
  if (doc.converted_invoice_id != null || doc.is_converted === true) {
    return true;
  }
  const id = proformaId(doc);
  return id !== "" && typeof window !== "undefined" && id in readLocal();
}

export function markProformaConverted(id: string, invoiceId: unknown): void {
  try {
    const all = readLocal();
    all[id] = invoiceId == null ? null : String(invoiceId);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Storage blocked: the server flag (if supported) still applies.
  }
}

/** Keys that would make the form edit an existing document instead. */
const ID_KEYS = [
  "proforma_id",
  "id",
  "proforma_no",
  "document_no",
  "doc_no",
  "quotation_id",
  "sales_order_id",
  "delivery_challan_id",
  "invoice_id",
  "sales_invoice_id",
  "purchase_order_id",
  "purchase_invoice_id",
  "pi_id",
  "credit_note_id",
  "debit_note_id",
];

/**
 * The proforma as a new tax invoice's starting data: same customer, lines,
 * taxes and terms, without the proforma's own ids, so the form creates a
 * new invoice instead of editing the proforma.
 */
export function proformaToInvoiceSource(doc: Doc): Doc {
  const source: Doc = {};
  for (const [key, value] of Object.entries(doc)) {
    if (!ID_KEYS.includes(key)) source[key] = value;
  }
  source.status = "draft";
  source.invoice_date = new Date().toISOString().split("T")[0];
  delete source.proforma_date;
  delete source.valid_until;
  return source;
}
