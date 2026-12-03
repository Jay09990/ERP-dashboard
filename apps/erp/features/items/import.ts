import type { Cell, SheetSpec } from "@/lib/spreadsheet";
import type { ItemValues } from "./schema";

/**
 * Bulk item import from a spreadsheet. Masters (type, category, unit, tax,
 * currency) are written by name in the sheet and matched to ids here, so
 * people never type ids. The item export's own column names are accepted
 * too, so an exported file can be edited and imported back.
 */

type Row = Record<string, unknown>;

export type ImportMasters = {
  itemTypes: Row[];
  categories: Row[];
  uoms: Row[];
  taxes: Row[];
  currencies: Row[];
};

type Field =
  | "item_name"
  | "item_description"
  | "item_specification"
  | "hsn_code"
  | "item_type"
  | "item_category"
  | "unit"
  | "sales_rate"
  | "sales_currency"
  | "purchase_rate"
  | "purchase_currency"
  | "tax"
  | "status";

export const IMPORT_COLUMNS: {
  field: Field;
  header: string;
  required?: boolean;
  hint: string;
  example: Cell;
  /** Other headers that mean the same (export columns, short names). */
  aliases?: string[];
}[] = [
  {
    field: "item_name",
    header: "Item Name",
    required: true,
    hint: "Required. Name shown on documents.",
    example: "MS Structural Steel",
    aliases: ["Product Name", "Name", "Item"],
  },
  {
    field: "item_description",
    header: "Description",
    hint: "Optional. Default line description on documents.",
    example: "IS 2062 grade, cut to length",
  },
  {
    field: "item_specification",
    header: "Specification",
    hint: "Optional.",
    example: "E250 BR",
  },
  {
    field: "hsn_code",
    header: "HSN/SAC",
    hint: "Optional. HSN for goods, SAC for services.",
    example: "7216",
    aliases: ["HSN", "SAC", "HSN Code"],
  },
  {
    field: "item_type",
    header: "Item Type",
    hint: "Name from the Item Types list.",
    example: "",
    aliases: ["Type"],
  },
  {
    field: "item_category",
    header: "Category",
    hint: "Name from the Categories list (main or sub category).",
    example: "",
    aliases: ["Item Category", "Sub Category"],
  },
  {
    field: "unit",
    header: "Unit",
    hint: "Unit name or code from the Units list.",
    example: "",
    aliases: ["UoM", "UOM", "Base Unit"],
  },
  {
    field: "sales_rate",
    header: "Sales Rate",
    hint: "Number. Selling price per unit.",
    example: 85,
    aliases: ["Unit Price", "Selling Price", "Rate"],
  },
  {
    field: "sales_currency",
    header: "Sales Currency",
    hint: "Currency code. Leave blank for INR.",
    example: "INR",
    aliases: ["Unit Price Currency"],
  },
  {
    field: "purchase_rate",
    header: "Purchase Rate",
    hint: "Number. Buying price per unit.",
    example: 72,
    aliases: ["Purchase Price"],
  },
  {
    field: "purchase_currency",
    header: "Purchase Currency",
    hint: "Currency code. Leave blank for INR.",
    example: "INR",
    aliases: ["Purchase Price Currency"],
  },
  {
    field: "tax",
    header: "Tax",
    hint: "Tax name from the Taxes list, or its rate (e.g. 18).",
    example: "",
    aliases: ["Tax (%)", "GST", "Tax Rate"],
  },
  {
    field: "status",
    header: "Status",
    hint: "active or inactive. Blank means active.",
    example: "active",
  },
];

const key = (value: unknown) =>
  String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9%]/g, "");

const pick = (row: Row, ...keys: string[]) => {
  for (const k of keys) {
    const v = row[k];
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return undefined;
};

type Lookup = { byName: Map<string, string>; names: string[] };

function lookup(rows: Row[], idKeys: string[], nameKeys: string[][]): Lookup {
  const byName = new Map<string, string>();
  const names: string[] = [];
  for (const row of rows) {
    const id = pick(row, ...idKeys);
    if (id === undefined) continue;
    const [primary, ...others] = nameKeys;
    const display = pick(row, ...primary);
    if (display !== undefined) names.push(String(display));
    for (const group of [primary, ...others]) {
      const name = pick(row, ...group);
      if (name !== undefined && !byName.has(key(name))) {
        byName.set(key(name), String(id));
      }
    }
  }
  return { byName, names };
}

export function masterLookups(m: ImportMasters) {
  const taxes = lookup(
    m.taxes,
    ["tax_id", "taxTypeId", "tax_type_id", "id"],
    [["tax_name", "taxName", "name"]],
  );
  // A tax can also be written as its rate ("18" or "18%").
  for (const t of m.taxes) {
    const id = pick(t, "tax_id", "taxTypeId", "tax_type_id", "id");
    const rate = pick(t, "tax_percentage", "percentage", "rate", "tax_rate");
    if (id === undefined || rate === undefined) continue;
    const n = Number(rate);
    for (const form of [String(rate), String(n), `${n}%`, n.toFixed(1)]) {
      if (!taxes.byName.has(key(form))) taxes.byName.set(key(form), String(id));
    }
  }
  return {
    itemTypes: lookup(
      m.itemTypes,
      ["item_type_id", "itemTypesId", "itemTypeId", "id"],
      [["item_type_name", "itemTypeName", "name"]],
    ),
    categories: lookup(
      m.categories,
      ["category_id", "item_category_id", "id"],
      [["category_name", "name"]],
    ),
    uoms: lookup(
      m.uoms,
      ["unit_id", "uom_id", "unitId", "uomId", "id"],
      [
        ["unit_name", "uom_name", "name"],
        ["unit_code", "uom_code", "code", "short_name"],
      ],
    ),
    taxes,
    currencies: lookup(
      m.currencies,
      ["currency_id", "currencyId", "id"],
      [
        ["currency_code", "currencyCode", "code"],
        ["currency_name", "name"],
      ],
    ),
  };
}

/** A sub category also sets its main category, as the item form does. */
function categoryFields(
  id: string | undefined,
  categories: Row[],
): Pick<ItemValues, "item_parent_category" | "item_category"> {
  if (!id) return {};
  const row = categories.find(
    (c) => String(pick(c, "category_id", "item_category_id", "id")) === id,
  );
  const parent = row ? pick(row, "parent_category_id") : undefined;
  return parent === undefined
    ? { item_parent_category: id, item_category: null }
    : { item_parent_category: String(parent), item_category: id };
}

export type ParsedItemRow = {
  /** Spreadsheet row number (header is row 1). */
  line: number;
  name: string;
  values: ItemValues | null;
  errors: string[];
  warnings: string[];
};

/** Which spreadsheet header feeds each field. */
export function mapHeaders(headers: string[]): Partial<Record<Field, string>> {
  const found: Partial<Record<Field, string>> = {};
  for (const col of IMPORT_COLUMNS) {
    const wanted = [col.header, ...(col.aliases ?? [])].map(key);
    const match = headers.find((h) => wanted.includes(key(h)));
    if (match) found[col.field] = match;
  }
  return found;
}

const toNumber = (raw: string) => {
  const n = Number(raw.replace(/[₹,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
};

export function parseItemRows(
  rows: Record<string, string>[],
  masters: ImportMasters,
  lines?: number[],
): { rows: ParsedItemRow[]; missingName: boolean } {
  const headers = Object.keys(rows[0] ?? {});
  const columns = mapHeaders(headers);
  const lookups = masterLookups(masters);
  const inr = lookups.currencies.byName.get("inr");
  const seen = new Map<string, number>();

  const parsed = rows.map((row, index) => {
    const line = lines?.[index] ?? index + 2;
    const cell = (field: Field) =>
      columns[field] ? String(row[columns[field] as string] ?? "").trim() : "";
    const errors: string[] = [];
    const warnings: string[] = [];

    const name = cell("item_name");
    if (!name) errors.push("Item Name is empty.");
    const dupe = seen.get(key(name));
    if (name && dupe) warnings.push(`Same name as row ${dupe}.`);
    if (name) seen.set(key(name), line);

    const resolve = (
      field: Field,
      table: Lookup,
      label: string,
      fallback?: string,
    ) => {
      const text = cell(field);
      if (!text) return fallback;
      const id = table.byName.get(key(text));
      if (!id) errors.push(`${label} "${text}" is not in the ${label} list.`);
      return id;
    };
    const amount = (field: Field, label: string) => {
      const text = cell(field);
      if (!text) return undefined;
      const n = toNumber(text);
      if (n === null || n < 0) {
        errors.push(`${label} "${text}" is not a valid amount.`);
        return undefined;
      }
      return String(n);
    };

    const statusText = cell("status").toLowerCase();
    if (statusText && statusText !== "active" && statusText !== "inactive") {
      errors.push(`Status "${cell("status")}" must be active or inactive.`);
    }

    const values: ItemValues = {
      item_name: name,
      item_description: cell("item_description") || undefined,
      item_specification: cell("item_specification") || undefined,
      hsn_code: cell("hsn_code") || undefined,
      item_type: resolve("item_type", lookups.itemTypes, "Item Type"),
      ...categoryFields(
        resolve("item_category", lookups.categories, "Category"),
        masters.categories,
      ),
      unit_id: resolve("unit", lookups.uoms, "Unit"),
      sales_rate: amount("sales_rate", "Sales Rate"),
      sales_currency_id: resolve(
        "sales_currency",
        lookups.currencies,
        "Currency",
        inr,
      ),
      purchase_rate: amount("purchase_rate", "Purchase Rate"),
      purchase_currency_id: resolve(
        "purchase_currency",
        lookups.currencies,
        "Currency",
        inr,
      ),
      tax_id: resolve("tax", lookups.taxes, "Tax"),
      status: statusText === "inactive" ? "inactive" : "active",
    };
    if (!cell("unit")) warnings.push("No unit; set it later on the item.");

    return {
      line,
      name,
      values: errors.length ? null : values,
      errors,
      warnings,
    };
  });

  return { rows: parsed, missingName: !columns.item_name };
}

/** Template workbook: an Items sheet to fill, instructions and valid names. */
export function buildItemTemplate(masters: ImportMasters): SheetSpec[] {
  const lookups = masterLookups(masters);
  const first = (l: Lookup) => l.names[0] ?? "";
  const example = IMPORT_COLUMNS.map((col) => {
    if (col.field === "item_type") return first(lookups.itemTypes);
    if (col.field === "item_category") return first(lookups.categories);
    if (col.field === "unit") return first(lookups.uoms);
    if (col.field === "tax") return first(lookups.taxes);
    return col.example;
  });

  const lists: [string, string[]][] = [
    ["Item Types", lookups.itemTypes.names],
    ["Categories", lookups.categories.names],
    ["Units", lookups.uoms.names],
    ["Taxes", lookups.taxes.names],
    ["Currencies", lookups.currencies.names],
  ];
  const longest = Math.max(1, ...lists.map(([, names]) => names.length));
  const listRows: Cell[][] = [lists.map(([title]) => title)];
  for (let i = 0; i < longest; i++) {
    listRows.push(lists.map(([, names]) => names[i] ?? ""));
  }

  return [
    {
      name: "Items",
      rows: [
        IMPORT_COLUMNS.map((c) => (c.required ? `${c.header}` : c.header)),
        example,
      ],
    },
    {
      name: "Instructions",
      rows: [
        ["Column", "Required", "What to enter"],
        ...IMPORT_COLUMNS.map((c) => [
          c.header,
          c.required ? "Yes" : "No",
          c.hint,
        ]),
        [],
        ["Fill one item per row on the Items sheet. Replace the example row."],
        [
          "Type, category, unit, tax and currency must match a name on the Valid values sheet.",
        ],
      ],
      widths: [20, 10, 70],
    },
    { name: "Valid values", rows: listRows },
  ];
}
