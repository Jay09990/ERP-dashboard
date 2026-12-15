/**
 * Text that the printed document sheet shows, shared by the print template
 * and the on-screen preview so both read the same: the title, the key-facts
 * row (number, dates, references, place of supply), the company's ID line
 * and the tax rows of the totals.
 */
import type { DocumentType } from "./components/DocumentForm";
import {
  type LineTaxes,
  TAX_COLUMN_LABEL,
  type TaxColumn,
} from "./tax-columns";

/** What each document's number and date are called in the facts row. */
const DOC_NOUN: Record<DocumentType, string> = {
  quotation: "Quote",
  sales_order: "Order",
  proforma: "Proforma",
  delivery_challan: "Challan",
  sales_invoice: "Invoice",
  purchase_order: "PO",
  purchase_invoice: "Bill",
  credit_note: "Note",
  debit_note: "Note",
};

/**
 * Documents whose header puts the company's name and details on the left,
 * and the logo with the title and copy name under it on the right. Every
 * document uses it; take one out of this list to give it back the older
 * header (logo or name left, title right).
 */
const BRAND_RIGHT_HEADER: ReadonlySet<DocumentType> = new Set([
  "quotation",
  "sales_order",
  "proforma",
  "delivery_challan",
  "sales_invoice",
  "purchase_order",
  "purchase_invoice",
  "credit_note",
  "debit_note",
]);

export function hasBrandRightHeader(docType: DocumentType): boolean {
  return BRAND_RIGHT_HEADER.has(docType);
}

/** "TAX INVOICE" → "Tax Invoice". */
export function sheetTitle(label: string): string {
  return label.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

export type SheetFact = [label: string, value: string];

export type SheetFactInput = {
  docType: DocumentType;
  docNo: string;
  /** Formatted document date. */
  date: string;
  /** Formatted due / valid-until / shipping date, or "". */
  until: string;
  /** The customer's PO number, or "". */
  poNo?: string;
  /** Credit note: the invoice it is against. */
  origInvoiceNo?: string;
  origInvoiceDate?: string;
  /** Debit note: the vendor document it is against. */
  origDocNo?: string;
  origDocDate?: string;
  placeOfSupply: string;
};

/** The key-facts row, left to right; empty facts are left out. */
export function sheetFacts(input: SheetFactInput): SheetFact[] {
  const noun = DOC_NOUN[input.docType];
  const untilLabel =
    input.docType === "quotation" || input.docType === "purchase_order"
      ? "Valid until"
      : input.docType === "delivery_challan"
        ? "Shipping date"
        : "Due date";
  // A challan always shows the customer's PO no., beside its own number.
  if (input.docType === "delivery_challan") {
    const facts: SheetFact[] = [
      [`${noun} no.`, input.docNo],
      ["PO no.", input.poNo?.trim() || "—"],
      [`${noun} date`, input.date],
      [untilLabel, input.until],
      ["Place of supply", input.placeOfSupply],
    ];
    return facts.filter(([, value]) => String(value).trim() !== "");
  }
  const facts: SheetFact[] = [
    [`${noun} no.`, input.docNo],
    [`${noun} date`, input.date],
    [untilLabel, input.until],
  ];
  if (input.docType !== "purchase_order")
    facts.push(["PO no.", input.poNo ?? ""]);
  if (input.docType === "credit_note") {
    facts.push(["Invoice no.", input.origInvoiceNo ?? ""]);
    facts.push(["Invoice date", input.origInvoiceDate ?? ""]);
  }
  if (input.docType === "debit_note") {
    facts.push(["Document no.", input.origDocNo ?? ""]);
    facts.push(["Document date", input.origDocDate ?? ""]);
    facts.push(["Invoice no.", input.origInvoiceNo ?? ""]);
  }
  facts.push(["Place of supply", input.placeOfSupply]);
  return facts.filter(([, value]) => String(value).trim() !== "");
}

/**
 * GSTIN, contact person, phone, email and website, for the line under the
 * address.
 */
export function companyIdParts(company: {
  gst_no?: unknown;
  contact_name?: unknown;
  contact_person?: unknown;
  phone?: unknown;
  email?: unknown;
  website?: unknown;
}): string[] {
  const phone = String(company.phone ?? "")
    .replace(/^(\+91|91)/, "")
    .trim();
  const contact = String(
    company.contact_name ?? company.contact_person ?? "",
  ).trim();
  return [
    company.gst_no ? `GSTIN ${company.gst_no}` : "",
    contact ? `Contact: ${contact}` : "",
    phone ? `+91 ${phone}` : "",
    String(company.email ?? ""),
    String(company.website ?? ""),
  ].filter(Boolean);
}

/** "CGST @ 9%" when every line taxed in the column has one rate. */
export function taxRowLabel(lines: LineTaxes[], column: TaxColumn): string {
  const rates = new Set(
    lines
      .map((line) => line[column]?.pct)
      .filter((pct): pct is number => pct != null)
      .map((pct) => Math.round(pct * 100) / 100),
  );
  const label = TAX_COLUMN_LABEL[column];
  if (rates.size !== 1) return label;
  const [rate] = [...rates];
  return rate > 0 ? `${label} @ ${Number(rate.toFixed(2))}%` : label;
}

/**
 * Widths (in %) of the item table's columns, so the table keeps its shape
 * whatever is typed in a line: a long description wraps onto more lines
 * instead of widening its column and squeezing or pushing out the others.
 * The item column takes what the fixed columns leave, never less than a
 * quarter of the table; money columns shrink first to keep it so.
 */
export function lineColumnWidths(
  moneyColumns: number,
  challan = false,
): { sno: number; item: number; hsn: number; qty: number; money: number } {
  if (challan) return { sno: 5, item: 65, hsn: 14, qty: 16, money: 0 };
  const sno = 4;
  const hsn = 8;
  const qty = 10;
  const minItem = 25;
  let money = 10.5;
  const left = 100 - sno - hsn - qty;
  if (moneyColumns > 0 && left - money * moneyColumns < minItem) {
    money = Math.max(7, (left - minItem) / moneyColumns);
  }
  const round = (n: number) => Math.round(n * 100) / 100;
  money = round(money);
  return {
    sno,
    item: round(left - money * moneyColumns),
    hsn,
    qty,
    money,
  };
}

/** A <colgroup> for the item table, as HTML. */
export function lineColGroupHtml(moneyColumns: number, challan = false) {
  const w = lineColumnWidths(moneyColumns, challan);
  const col = (pct: number) => `<col style="width:${pct}%">`;
  return `<colgroup>${col(w.sno)}${col(w.item)}${col(w.hsn)}${col(w.qty)}${Array.from({ length: challan ? 0 : moneyColumns }, () => col(w.money)).join("")}</colgroup>`;
}
