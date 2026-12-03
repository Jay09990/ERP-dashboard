import { describe, expect, it } from "vitest";
import { buildItemTemplate, parseItemRows } from "./import";

const masters = {
  itemTypes: [{ item_type_id: 1, item_type_name: "Product" }],
  categories: [
    { category_id: 10, category_name: "Steel", parent_category_id: null },
    { category_id: 11, category_name: "Beams", parent_category_id: 10 },
  ],
  uoms: [{ uom_id: 3, uom_name: "Kilogram", uom_code: "KG" }],
  taxes: [{ tax_id: 5, tax_name: "GST 18%", tax_percentage: 18 }],
  currencies: [
    { currency_id: 1, currency_code: "USD" },
    { currency_id: 2, currency_code: "INR" },
  ],
};

describe("item import", () => {
  it("maps names to master ids and defaults currency to INR", () => {
    const { rows } = parseItemRows(
      [
        {
          "Item Name": "Beam 200",
          "Item Type": "product",
          Category: "Beams",
          Unit: "kg",
          "Sales Rate": "₹1,250",
          Tax: "18",
        },
      ],
      masters,
    );
    expect(rows[0].errors).toEqual([]);
    expect(rows[0].values).toMatchObject({
      item_type: "1",
      item_parent_category: "10",
      item_category: "11",
      unit_id: "3",
      sales_rate: "1250",
      sales_currency_id: "2",
      tax_id: "5",
      status: "active",
    });
  });

  it("accepts the export's column names and reports bad rows", () => {
    const { rows, missingName } = parseItemRows(
      [
        { "Product Name": "Pipe", UoM: "Litre", "Unit Price": "abc" },
        { "Product Name": "", UoM: "KG" },
        { "Product Name": "pipe", UoM: "KG" },
      ],
      masters,
    );
    expect(missingName).toBe(false);
    expect(rows[0].values).toBeNull();
    expect(rows[0].errors.join(" ")).toMatch(/Unit "Litre"/);
    expect(rows[0].errors.join(" ")).toMatch(/Sales Rate "abc"/);
    expect(rows[1].errors).toContain("Item Name is empty.");
    expect(rows[2].warnings).toContain("Same name as row 2.");
  });

  it("builds a template with an example row and valid values", () => {
    const sheets = buildItemTemplate(masters);
    expect(sheets.map((s) => s.name)).toEqual([
      "Items",
      "Instructions",
      "Valid values",
    ]);
    expect(sheets[0].rows[1][0]).toBe("MS Structural Steel");
    expect(sheets[2].rows[1]).toContain("Kilogram");
  });
});

describe("item template workbook", () => {
  it("round-trips through a real .xlsm file", async () => {
    const XLSX = await import("xlsx");
    const book = XLSX.utils.book_new();
    for (const sheet of buildItemTemplate(masters)) {
      XLSX.utils.book_append_sheet(
        book,
        XLSX.utils.aoa_to_sheet(sheet.rows),
        sheet.name,
      );
    }
    const bytes = XLSX.write(book, { bookType: "xlsm", type: "array" });
    const read = XLSX.read(bytes, { type: "array" });
    const rows = XLSX.utils.sheet_to_json<Record<string, string>>(
      read.Sheets.Items,
      { defval: "", raw: false },
    );
    const { rows: parsed } = parseItemRows(rows, masters);
    expect(parsed[0].errors).toEqual([]);
    expect(parsed[0].values?.unit_id).toBe("3");
  });
});
