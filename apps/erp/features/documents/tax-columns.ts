/**
 * Which tax columns a printed document shows, and each line's figures for
 * them. A document taxed with IGST shows only an IGST column; one taxed
 * with CGST + SGST shows only those two. A plain "GST" tax (or one whose
 * name is unknown) is split the same way by the document's GST regime:
 * IGST between states, CGST + SGST within one. Only when the regime is
 * unknown does it stay a "GST" column. Non-GST taxes (cess …) go in "Tax".
 */
import { type GstRegime, gstKind } from "./gst";

export type TaxColumn = "cgst" | "sgst" | "igst" | "gst" | "tax";

export const TAX_COLUMN_LABEL: Record<TaxColumn, string> = {
  cgst: "CGST",
  sgst: "SGST",
  igst: "IGST",
  gst: "GST",
  tax: "Tax",
};

const ORDER: TaxColumn[] = ["cgst", "sgst", "igst", "gst", "tax"];

export type TaxCell = { amount: number; pct: number };
export type LineTaxes = Partial<Record<TaxColumn, TaxCell>>;

type TaxRow = { tax_amount?: unknown; tax_percent?: unknown };

/**
 * A line's taxes by column. `nameOf` gives a tax row's name (from the row
 * or the tax master). With no tax rows, `fallbackAmount` (the line's own
 * tax amount) is treated as GST. `regime` splits plain GST.
 */
export function lineTaxes<R extends TaxRow>(
  rows: R[],
  nameOf: (row: R) => string,
  taxable: number,
  fallbackAmount = 0,
  regime: GstRegime | null = null,
): LineTaxes {
  const out: LineTaxes = {};
  const pctOf = (row: R, amount: number) => {
    const given = Number(row.tax_percent);
    if (row.tax_percent != null && Number.isFinite(given)) return given;
    return taxable > 0 ? (amount / taxable) * 100 : 0;
  };
  const add = (column: TaxColumn, amount: number, pct: number) => {
    const cell = out[column] ?? { amount: 0, pct: 0 };
    cell.amount += amount;
    cell.pct += pct;
    out[column] = cell;
  };
  const addGst = (amount: number, pct: number) => {
    if (regime === "inter") add("igst", amount, pct);
    else if (regime === "intra") {
      add("cgst", amount / 2, pct / 2);
      add("sgst", amount / 2, pct / 2);
    } else add("gst", amount, pct);
  };
  for (const row of rows) {
    const name = nameOf(row).trim();
    const kind = name ? gstKind({ tax_name: name }) : "gst";
    const amount = Number(row.tax_amount || 0);
    const pct = pctOf(row, amount);
    if (kind === "cgst" || kind === "sgst" || kind === "igst") {
      add(kind, amount, pct);
    } else if (kind === "gst") addGst(amount, pct);
    else add("tax", amount, pct);
  }
  if (!rows.length && fallbackAmount > 0) {
    addGst(fallbackAmount, taxable > 0 ? (fallbackAmount / taxable) * 100 : 0);
  }
  return out;
}

/** The tax columns used by any line, in print order. */
export function taxColumns(lines: LineTaxes[]): TaxColumn[] {
  return ORDER.filter((column) => lines.some((line) => line[column]));
}

/** Each column's total over the lines. */
export function taxTotals(
  lines: LineTaxes[],
  columns: TaxColumn[],
): Record<TaxColumn, number> {
  const totals = { cgst: 0, sgst: 0, igst: 0, gst: 0, tax: 0 };
  for (const line of lines) {
    for (const column of columns) totals[column] += line[column]?.amount ?? 0;
  }
  return totals;
}

/** "@18%" when every taxed line carries the same total rate, else "". */
export function commonRateLabel(lines: LineTaxes[]): string {
  const rates = new Set<number>();
  for (const line of lines) {
    const cells = Object.values(line);
    if (!cells.length) continue;
    const rate = cells.reduce((sum, cell) => sum + cell.pct, 0);
    rates.add(Math.round(rate * 100) / 100);
  }
  if (rates.size !== 1) return "";
  const [rate] = [...rates];
  return rate > 0 ? `@${Number(rate.toFixed(2))}%` : "";
}
