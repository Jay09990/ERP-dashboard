import { toast } from "@altrex/ui";
import { sanitizeCSVValue } from "./export-csv";

/**
 * Excel workbooks via SheetJS, loaded on demand so the library only ships
 * to pages that export or import.
 */

export type Cell = string | number | boolean | null | undefined;

export type SheetSpec = {
  name: string;
  rows: Cell[][];
  /** Column widths in characters. */
  widths?: number[];
};

const safeName = (filename: string) =>
  filename.replace(/[/\\?%*:|"<>[\]\r\n\0]/g, "_");

/** Text that could run as a formula in Excel is escaped; numbers stay numbers. */
const cleanCell = (value: Cell) =>
  typeof value === "number" || typeof value === "boolean"
    ? value
    : sanitizeCSVValue(value ?? "");

/** Download a macro-enabled workbook (.xlsm) with one or more sheets. */
export async function downloadWorkbook(
  filename: string,
  sheets: SheetSpec[],
): Promise<void> {
  const XLSX = await import("xlsx");
  const book = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const ws = XLSX.utils.aoa_to_sheet(
      sheet.rows.map((row) => row.map(cleanCell)),
    );
    const widths =
      sheet.widths ??
      (sheet.rows[0] ?? []).map((_, col) =>
        Math.min(
          48,
          Math.max(
            10,
            ...sheet.rows.map((row) => String(row[col] ?? "").length + 2),
          ),
        ),
      );
    ws["!cols"] = widths.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(book, ws, sheet.name.slice(0, 31));
  }
  XLSX.writeFile(book, `${safeName(filename)}.xlsm`, { bookType: "xlsm" });
}

/**
 * Export table rows to .xlsm: same arguments as the old CSV export, so
 * existing callers switch over without changes.
 */
export async function exportToSpreadsheet<T extends Record<string, any>>(
  filename: string,
  headers: {
    key: keyof T | string;
    label: string;
    transform?: (val: any, row: T) => string;
  }[],
  data: T[],
): Promise<void> {
  if (!data || data.length === 0) {
    toast.error("No data available to export.");
    return;
  }
  const rows: Cell[][] = [headers.map((h) => h.label)];
  for (const row of data) {
    rows.push(
      headers.map((h) => {
        const raw = row[h.key as keyof T];
        if (h.transform) return h.transform(raw, row);
        if (raw === null || raw === undefined) return "";
        if (typeof raw === "object") return JSON.stringify(raw);
        return raw as Cell;
      }),
    );
  }
  await downloadWorkbook(
    `${filename}_${new Date().toISOString().slice(0, 10)}`,
    [{ name: "Export", rows }],
  );
}

/**
 * The first sheet of an uploaded .xlsm / .xlsx / .xls / .csv file as rows
 * keyed by the header row. Blank rows are dropped.
 */
export async function readSheetRows(file: File): Promise<{
  sheet: string;
  rows: Record<string, string>[];
  /** Spreadsheet row number of each row (header is row 1). */
  lines: number[];
}> {
  const XLSX = await import("xlsx");
  const book = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheet = book.SheetNames[0];
  if (!sheet) return { sheet: "", rows: [], lines: [] };
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
    book.Sheets[sheet],
    { defval: "", raw: false },
  );
  const kept: Record<string, string>[] = [];
  const lines: number[] = [];
  for (const row of rows) {
    const clean = Object.fromEntries(
      Object.entries(row).map(([k, v]) => [k.trim(), String(v ?? "").trim()]),
    );
    if (!Object.values(clean).some((v) => v !== "")) continue;
    kept.push(clean);
    // SheetJS records the 0-based sheet row on each object.
    const at = (row as { __rowNum__?: number }).__rowNum__;
    lines.push(at === undefined ? kept.length + 1 : at + 1);
  }
  return { sheet, rows: kept, lines };
}
