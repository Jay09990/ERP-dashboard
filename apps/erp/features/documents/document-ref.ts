import type { DocumentType } from "./components/DocumentForm";

type Doc = Record<string, unknown> | null | undefined;

/**
 * Each document type's own id and number fields. A document can also carry
 * the ids and numbers of others (a credit note has the invoice_id it is
 * against, an invoice the quotation_no it came from), so they must never be
 * looked up without knowing the type.
 */
const FIELDS: Record<DocumentType, { id: string[]; no: string[] }> = {
  quotation: {
    id: ["quotation_id"],
    no: ["quotation_no", "quotation_number"],
  },
  sales_order: {
    id: ["sales_order_id"],
    no: ["sales_order_no", "sales_order_number", "so_no"],
  },
  proforma: {
    id: ["proforma_id", "proforma_invoice_id"],
    no: ["proforma_no", "proforma_number", "proforma_invoice_no"],
  },
  delivery_challan: {
    id: ["delivery_challan_id"],
    no: ["delivery_challan_no", "delivery_challan_number", "challan_no"],
  },
  sales_invoice: {
    id: ["invoice_id", "sales_invoice_id"],
    no: ["invoice_no", "invoice_number", "sales_invoice_no"],
  },
  purchase_order: {
    id: ["purchase_order_id"],
    no: ["purchase_order_no", "purchase_order_number", "po_number"],
  },
  purchase_invoice: {
    id: ["purchase_invoice_id", "pi_id"],
    no: ["purchase_invoice_no", "purchase_invoice_number", "pi_no"],
  },
  credit_note: {
    id: ["credit_note_id"],
    no: ["credit_note_no", "credit_note_number"],
  },
  debit_note: {
    id: ["debit_note_id"],
    no: ["debit_note_no", "debit_note_number"],
  },
};

const SHARED_NO = ["document_no", "document_number", "doc_no"];

function firstFilled(doc: Doc, keys: string[]): string | null {
  for (const key of keys) {
    const value = doc?.[key];
    if (value != null && String(value).trim() !== "") return String(value);
  }
  return null;
}

/** The document's own id, or "" when the record has none. */
export function documentIdOf(doc: Doc, docType: DocumentType): string {
  return firstFilled(doc, [...FIELDS[docType].id, "id"]) ?? "";
}

/** The document's own number, e.g. "TPPL/DN-00221", or null. */
export function documentNumberOf(
  doc: Doc,
  docType: DocumentType,
): string | null {
  // On a debit note, document_no / doc_no is the vendor document it is against.
  const shared = docType === "debit_note" ? [] : SHARED_NO;
  return firstFilled(doc, [...FIELDS[docType].no, ...shared]);
}

/** What to call the document on screen: its number, or #id if it has none. */
export function documentLabelOf(doc: Doc, docType: DocumentType): string {
  return documentNumberOf(doc, docType) ?? `#${documentIdOf(doc, docType)}`;
}

/**
 * The list's current row for a document picked earlier, so a preview or edit
 * opened from it has the last saved values. The picked row itself when the
 * list no longer has it.
 */
export function currentRow<T extends Doc>(
  picked: T | null,
  rows: T[],
  docType: DocumentType,
): T | null {
  const id = documentIdOf(picked, docType);
  if (!picked || !id) return picked;
  return rows.find((row) => documentIdOf(row, docType) === id) ?? picked;
}
