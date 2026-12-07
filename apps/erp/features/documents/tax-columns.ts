/**
 * Which tax columns a printed document shows, and each line's figures for
 * them. A document taxed with IGST shows only an IGST column; one taxed
 * with CGST + SGST shows only those two. Other taxes go in a "Tax" column.
 */
import { gstKind } from "./gst";

export type TaxColumn = "cgst" | "sgst" | "igst" | "tax";

export const TAX_COLUMN_LABEL: Record<TaxColumn, string> = {
  cgst: "CGST",
  sgst: "SGST",
  igst: "IGST",
  tax: "Tax",
};

const ORDER: TaxColumn[] = ["cgst", "sgst", "igst", "tax"];

export type TaxCell = { amount: number; pct: number };
export type LineTaxes = Partial<Record<TaxColumn, TaxCell>>;

type TaxRow = { tax_amount?: unknown; tax_percent?: unknown };

/**
 * A line's taxes by column. `nameOf` gives a tax row's name (from the row
 * or the tax master). With no tax rows, `fallbackAmount` (the line's own
 * tax amount) goes in the "Tax" column.
 */
export function lineTaxes<R extends TaxRow>(
  rows: R[],
  nameOf: (row: R) => string,
  taxable: number,
  fallbackAmount = 0,
): LineTaxes {
  const out: LineTaxes = {};
  const pctOf = (row: R, amount: number) => {
    const given = Number(row.tax_percent);
    if (row.tax_percent != null && Number.isFinite(given)) return given;
    return taxable > 0 ? (amount / taxable) * 100 : 0;
  };
  for (const row of rows) {
    const kind = gstKind({ tax_name: nameOf(row) });
    const column: TaxColumn =
      kind === "cgst" || kind === "sgst" || kind === "igst" ? kind : "tax";
    const amount = Number(row.tax_amount || 0);
    const cell = out[column] ?? { amount: 0, pct: 0 };
    cell.amount += amount;
    cell.pct += pctOf(row, amount);
    out[column] = cell;
  }
  if (!rows.length && fallbackAmount > 0) {
    out.tax = {
      amount: fallbackAmount,
      pct: taxable > 0 ? (fallbackAmount / taxable) * 100 : 0,
    };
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
  const totals = { cgst: 0, sgst: 0, igst: 0, tax: 0 };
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
