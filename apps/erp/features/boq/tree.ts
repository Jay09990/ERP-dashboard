import {
  ITEM_DESCRIPTION_MAX_WORDS,
  countWords,
} from "@/features/items/schema";
import { toDateInput } from "@/lib/date-input";
import type {
  ApiBoqRow,
  BoqBody,
  BoqDetail,
  BoqHeader,
  BoqRow,
  BoqRowType,
} from "./types";

export const MAX_WORDS = ITEM_DESCRIPTION_MAX_WORDS;

let nextKey = 0;
const newKey = () => `row-${Date.now().toString(36)}-${nextKey++}`;

export function newRow(row_type: BoqRowType = "item"): BoqRow {
  return {
    key: newKey(),
    row_type,
    description: "",
    quantity: "",
    is_rate_only: false,
    unit_id: "",
    supply_rate: "",
    itc_rate: "",
    children: [],
  };
}

/**
 * Applies `change` to the list of siblings that holds `key`. Rows outside
 * that path keep their identity, so only the changed rows redraw.
 */
function withSiblings(
  rows: BoqRow[],
  key: string,
  change: (siblings: BoqRow[], index: number) => BoqRow[],
): BoqRow[] {
  const index = rows.findIndex((row) => row.key === key);
  if (index >= 0) return change(rows, index);
  for (let i = 0; i < rows.length; i++) {
    const children = withSiblings(rows[i].children, key, change);
    if (children !== rows[i].children) {
      const next = rows.slice();
      next[i] = { ...rows[i], children };
      return next;
    }
  }
  return rows;
}

export const updateRow = (
  rows: BoqRow[],
  key: string,
  patch: Partial<BoqRow>,
) =>
  withSiblings(rows, key, (siblings, i) =>
    siblings.map((row, at) => (at === i ? { ...row, ...patch } : row)),
  );

/** Adds a row at the end of a parent; a null parent adds a main section. */
export const addRow = (rows: BoqRow[], parent: string | null, row: BoqRow) =>
  parent === null
    ? [...rows, row]
    : withSiblings(rows, parent, (siblings, i) =>
        siblings.map((r, at) =>
          at === i ? { ...r, children: [...r.children, row] } : r,
        ),
      );

export const removeRow = (rows: BoqRow[], key: string) =>
  withSiblings(rows, key, (siblings, i) =>
    siblings.filter((_, at) => at !== i),
  );

/** Moves a row, with everything under it, one place among its siblings. */
export const moveRow = (rows: BoqRow[], key: string, by: -1 | 1) =>
  withSiblings(rows, key, (siblings, i) => {
    const to = i + by;
    if (to < 0 || to >= siblings.length) return siblings;
    const next = siblings.slice();
    [next[i], next[to]] = [next[to], next[i]];
    return next;
  });

/** A copy with its own keys, saved as new rows. */
function copyOf(row: BoqRow): BoqRow {
  return {
    ...row,
    key: newKey(),
    row_id: undefined,
    children: row.children.map(copyOf),
  };
}

export const duplicateRow = (rows: BoqRow[], key: string) =>
  withSiblings(rows, key, (siblings, i) => [
    ...siblings.slice(0, i + 1),
    copyOf(siblings[i]),
    ...siblings.slice(i + 1),
  ]);

/** Rows under this one, at every level. */
export const countUnder = (row: BoqRow): number =>
  row.children.reduce((n, child) => n + 1 + countUnder(child), 0);

/** A typed number, or null when blank or not a number. */
export function toNumber(text: string): number | null {
  if (text.trim() === "") return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

/** Quantity × rate in hundredths, so that sums stay exact. */
const product = (quantity: number, rate: number) =>
  Math.round(Number((quantity * rate * 100).toFixed(4)));

export type Amounts = { supply: number; itc: number; total: number };

/** The row's own amounts, or null when it has none (a heading, or R.O.). */
export function rowAmounts(row: BoqRow): Amounts | null {
  const quantity = toNumber(row.quantity);
  if (row.row_type === "note" || row.is_rate_only || quantity === null)
    return null;
  const supplyRate = toNumber(row.supply_rate);
  const itcRate = toNumber(row.itc_rate);
  if (supplyRate === null && itcRate === null) return null;
  const supply = product(quantity, supplyRate ?? 0);
  const itc = product(quantity, itcRate ?? 0);
  return { supply: supply / 100, itc: itc / 100, total: (supply + itc) / 100 };
}

/** Everything in these rows, at every level, including priced parents. */
export function totalsOf(rows: BoqRow[]): Amounts {
  let supply = 0;
  let itc = 0;
  const add = (list: BoqRow[]) => {
    for (const row of list) {
      const own = rowAmounts(row);
      if (own) {
        supply += Math.round(own.supply * 100);
        itc += Math.round(own.itc * 100);
      }
      add(row.children);
    }
  };
  add(rows);
  return { supply: supply / 100, itc: itc / 100, total: (supply + itc) / 100 };
}

/**
 * The number of each sibling: "1.1", "1.2"... Description lines have none
 * and do not use one up.
 */
export function numbersOf(siblings: BoqRow[], parent: string): string[] {
  let n = 0;
  return siblings.map((row) =>
    row.row_type === "note" ? "" : `${parent ? `${parent}.` : ""}${++n}`,
  );
}

/** The number the next subsection of a row will get. */
export const nextNumber = (siblings: BoqRow[], parent: string) =>
  `${parent ? `${parent}.` : ""}${siblings.filter((r) => r.row_type === "item").length + 1}`;

/** One line of the finished BOQ, as shown, printed and exported. */
export type PrintRow =
  | {
      kind: "item" | "note";
      key: string;
      number: string;
      /** 0 for a main section. */
      depth: number;
      row: BoqRow;
      amounts: Amounts | null;
      hasChildren: boolean;
    }
  | { kind: "subtotal"; key: string; number: string; amounts: Amounts };

/** The BOQ top to bottom, with a sub total after each main section. */
export function printRows(rows: BoqRow[]): PrintRow[] {
  const out: PrintRow[] = [];
  const walk = (siblings: BoqRow[], parent: string, depth: number) => {
    const numbers = numbersOf(siblings, parent);
    siblings.forEach((row, i) => {
      out.push({
        kind: row.row_type,
        key: row.key,
        number: numbers[i],
        depth,
        row,
        amounts: rowAmounts(row),
        hasChildren: row.children.length > 0,
      });
      walk(row.children, numbers[i], depth + 1);
      if (depth === 0) {
        out.push({
          kind: "subtotal",
          key: `${row.key}-total`,
          number: numbers[i],
          amounts: totalsOf([row]),
        });
      }
    });
  };
  walk(rows, "", 0);
  return out;
}

const text = (value: unknown) =>
  value === null || value === undefined ? "" : String(value);

/** "45.0000" → "45"; databases often send decimals as padded text. */
const numberText = (value: unknown) => {
  const s = text(value).trim();
  return s === "" || Number.isNaN(Number(s)) ? "" : String(Number(s));
};

export function rowsFromApi(rows: ApiBoqRow[] | undefined): BoqRow[] {
  return (rows ?? []).map((row) => ({
    key: row.row_id === undefined ? newKey() : `saved-${row.row_id}`,
    row_id: row.row_id,
    row_type: row.row_type === "note" ? "note" : "item",
    description: text(row.description),
    quantity: numberText(row.quantity),
    is_rate_only: Boolean(row.is_rate_only),
    unit_id: text(row.unit_id),
    unit_name: row.unit_name ?? undefined,
    supply_rate: numberText(row.supply_rate),
    itc_rate: numberText(row.itc_rate),
    children: rowsFromApi(row.children),
  }));
}

export const emptyHeader = (): BoqHeader => ({
  party_id: "",
  project_id: "",
  project_name: "",
  architect_name: "",
  document_title: "",
  boq_date: toDateInput(new Date().toString()),
});

export const headerFromApi = (boq: BoqDetail): BoqHeader => ({
  party_id: text(boq.party_id),
  project_id: text(boq.project_id),
  project_name: text(boq.project_name),
  architect_name: text(boq.architect_name),
  document_title: text(boq.document_title),
  boq_date: toDateInput(boq.boq_date),
});

function rowToApi(row: BoqRow): ApiBoqRow {
  const id = row.row_id === undefined ? {} : { row_id: row.row_id };
  const description = row.description.trim();
  if (row.row_type === "note") {
    return { ...id, row_type: "note", description };
  }
  return {
    ...id,
    row_type: "item",
    description,
    quantity: row.is_rate_only ? null : toNumber(row.quantity),
    is_rate_only: row.is_rate_only,
    unit_id: toNumber(row.unit_id),
    supply_rate: toNumber(row.supply_rate),
    itc_rate: toNumber(row.itc_rate),
    children: row.children.map(rowToApi),
  };
}

export function toBody(
  header: BoqHeader,
  rows: BoqRow[],
  version?: number,
): BoqBody {
  return {
    party_id: toNumber(header.party_id),
    project_id: toNumber(header.project_id),
    project_name: header.project_name.trim(),
    architect_name: header.architect_name.trim() || null,
    document_title: header.document_title.trim(),
    boq_date: header.boq_date,
    ...(version === undefined ? {} : { version }),
    rows: rows.map(rowToApi),
  };
}

export type BoqErrors = {
  header: Partial<Record<keyof BoqHeader, string>>;
  /** By row key. */
  rows: Record<string, string>;
  /** Main sections holding a row with an error, to open them. */
  sections: string[];
};

export function validateBoq(
  header: BoqHeader,
  rows: BoqRow[],
): BoqErrors | null {
  const errors: BoqErrors = { header: {}, rows: {}, sections: [] };
  if (!header.project_name.trim())
    errors.header.project_name = "Enter the project name.";
  if (!header.document_title.trim())
    errors.header.document_title = "Enter the document title.";
  if (!header.boq_date) errors.header.boq_date = "Pick a date.";

  const problem = (row: BoqRow) => {
    if (!row.description.trim()) return "Enter a description.";
    if (countWords(row.description) > MAX_WORDS)
      return `Keep the description to ${MAX_WORDS} words or fewer.`;
    for (const value of [row.quantity, row.supply_rate, row.itc_rate]) {
      if ((toNumber(value) ?? 0) < 0) return "Numbers can't be negative.";
    }
    return null;
  };
  const check = (row: BoqRow): boolean => {
    const message = problem(row);
    if (message) errors.rows[row.key] = message;
    const under = row.children.map(check).some(Boolean);
    return Boolean(message) || under;
  };
  for (const section of rows) {
    if (check(section)) errors.sections.push(section.key);
  }
  return Object.keys(errors.header).length || errors.sections.length
    ? errors
    : null;
}
