type Row = Record<string, any>;

const TAX_LIST_KEYS = ["taxDetails", "tax_details", "taxes"] as const;

function taxList(source: Row | null | undefined): Row[] {
  for (const key of TAX_LIST_KEYS) {
    const list = source?.[key];
    // Tax records only, not a bare list of tax ids.
    const rows = Array.isArray(list)
      ? list.filter((t) => t && typeof t === "object")
      : [];
    if (rows.length > 0) return rows;
  }
  return [];
}

/**
 * The document's tax lines: the first non-empty list among the sources, in
 * order. The detail response can come without them (or with an empty list)
 * while the list row the edit form opens from has them.
 */
export function documentTaxDetails(
  ...sources: (Row | null | undefined)[]
): Row[] {
  for (const source of sources) {
    const list = taxList(source);
    if (list.length > 0) return list;
  }
  return [];
}

const LINE_ID_KEYS = [
  "quotation_item_id",
  "sales_order_item_id",
  "proforma_item_id",
  "delivery_challan_item_id",
  "invoice_item_id",
  "sales_invoice_item_id",
  "purchase_order_item_id",
  "purchase_invoice_item_id",
  "credit_note_item_id",
  "debit_note_item_id",
];
const LINE_INDEX_KEYS = LINE_ID_KEYS.map((k) => k.replace(/_id$/, "_index"));

/**
 * A document line's taxes. Matched on the line's own id key first, then on
 * any of the document types' line id or index keys (as the edit form
 * does), and failing that the taxes the line itself carries.
 */
export function taxesForLine(
  all: Row[],
  line: Row,
  index: number,
  idKey: string,
): Row[] {
  const lineId =
    line[idKey] ?? LINE_ID_KEYS.map((k) => line[k]).find((v) => v != null);
  const matched = all.filter((tax) => {
    const byId = [idKey, ...LINE_ID_KEYS]
      .map((k) => tax[k])
      .find((v) => v != null);
    if (byId != null && lineId != null) return String(byId) === String(lineId);
    const byIndex = LINE_INDEX_KEYS.map((k) => tax[k]).find((v) => v != null);
    if (byIndex != null) return String(byIndex) === String(index);
    return false;
  });
  if (matched.length > 0) return matched;
  return taxList(line);
}
