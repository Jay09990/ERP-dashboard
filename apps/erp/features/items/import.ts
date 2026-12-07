/**
 * Bulk item import through the backend (POST /items/import). The backend
 * reads the sheet, matches master names and validates every row; this file
 * only checks the file before upload and reads the result back.
 */

export const IMPORT_MAX_BYTES = 5 * 1024 * 1024;
export const IMPORT_MAX_ROWS = 5000;
export const IMPORT_EXTENSIONS = [".xlsx", ".csv"] as const;

/** The template's columns, for the help text. Required ones are marked. */
export const IMPORT_COLUMNS: { header: string; required?: boolean }[] = [
  { header: "Item Code" },
  { header: "Item Name", required: true },
  { header: "Item Type", required: true },
  { header: "Category" },
  { header: "Sub Category" },
  { header: "HSN Code" },
  { header: "Description" },
  { header: "Specification" },
  { header: "Unit", required: true },
  { header: "Conversion Unit", required: true },
  { header: "Sales Currency" },
  { header: "Sales Qty" },
  { header: "Sales Convert Qty" },
  { header: "Sales Rate" },
  { header: "Sales Conv Rate" },
  { header: "Purchase Currency" },
  { header: "Purchase Qty" },
  { header: "Purchase Convert Qty" },
  { header: "Purchase Rate" },
  { header: "Purchase Conv Rate" },
  { header: "Tax" },
  { header: "Status" },
];

/** Why a file can't be uploaded, or null when it can. */
export function checkImportFile(file: { name: string; size: number }) {
  const name = file.name.toLowerCase();
  if (!IMPORT_EXTENSIONS.some((ext) => name.endsWith(ext))) {
    return "Only .xlsx and .csv files can be imported. Save .xls or .xlsm files as .xlsx first.";
  }
  if (file.size === 0) return "This file is empty.";
  if (file.size > IMPORT_MAX_BYTES) {
    return "This file is larger than 5 MB. Split it into smaller files.";
  }
  return null;
}

export type ImportIssue = { row?: number; column?: string; message: string };

export type ImportOutcome = {
  /** True when the backend accepted the file (and saved, unless a check). */
  ok: boolean;
  message?: string;
  total?: number;
  valid?: number;
  created?: number;
  updated?: number;
  skipped?: number;
  errors: ImportIssue[];
  warnings: ImportIssue[];
};

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const num = (o: Obj, ...keys: string[]) => {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string" && v.trim() && Number.isFinite(Number(v))) {
      return Number(v);
    }
    // A list of created/updated items counts as its length.
    if (Array.isArray(v)) return v.length;
  }
  return undefined;
};

function issues(value: unknown): ImportIssue[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry): ImportIssue[] => {
    if (typeof entry === "string") return [{ message: entry }];
    if (!isObj(entry)) return [];
    const message = entry.message ?? entry.error ?? entry.msg;
    if (typeof message !== "string" || !message) return [];
    const row = num(entry, "row", "rowNumber", "line");
    const column = entry.column ?? entry.field ?? entry.header;
    return [
      {
        message,
        ...(row !== undefined ? { row } : {}),
        ...(typeof column === "string" && column ? { column } : {}),
      },
    ];
  });
}

/**
 * Read an import response, success or error body alike. The counts and
 * lists may sit at the top level or under `data`/`summary`.
 */
export function readImportResult(body: unknown, ok: boolean): ImportOutcome {
  const top = isObj(body) ? body : {};
  const layers = [top, top.data, top.summary, top.result].filter(isObj);
  const pick = (...keys: string[]) => {
    for (const layer of layers) {
      const v = num(layer, ...keys);
      if (v !== undefined) return v;
    }
    return undefined;
  };
  const list = (...keys: string[]) => {
    for (const layer of layers) {
      for (const k of keys) {
        const found = issues(layer[k]);
        if (found.length) return found;
      }
    }
    return [];
  };
  const errors = list("errors", "invalidRows", "invalid");
  // The reason comes as `message` or `error` (e.g. an unreadable file).
  const message =
    typeof top.message === "string" && top.message
      ? top.message
      : typeof top.error === "string" && top.error
        ? top.error
        : undefined;
  return {
    ok: ok && top.success !== false,
    message,
    total: pick("total", "totalRows", "rows", "rowCount"),
    valid: pick("valid", "validRows", "validCount"),
    created: pick("created", "createdCount", "inserted", "insertedCount"),
    updated: pick("updated", "updatedCount"),
    skipped: pick("skipped", "skippedCount", "invalidCount"),
    errors,
    warnings: list("warnings"),
  };
}

/** Issues grouped per sheet row, rows in order; file-level ones first. */
export function groupByRow(list: ImportIssue[]) {
  const groups = new Map<number | undefined, ImportIssue[]>();
  for (const issue of list) {
    const group = groups.get(issue.row) ?? [];
    group.push(issue);
    groups.set(issue.row, group);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a ?? -1) - (b ?? -1))
    .map(([row, items]) => ({ row, items }));
}
