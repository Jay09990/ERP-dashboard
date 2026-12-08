import { describe, expect, it } from "vitest";
import {
  commonRateLabel,
  lineTaxes,
  taxColumns,
  taxTotals,
} from "./tax-columns";

const nameOf = (row: { tax_name?: string }) => row.tax_name ?? "";

describe("tax columns", () => {
  it("shows only IGST for an inter-state document", () => {
    const lines = [
      lineTaxes(
        [{ tax_name: "IGST 18%", tax_amount: 429.3, tax_percent: 18 }],
        nameOf,
        2385,
      ),
      lineTaxes([{ tax_name: "IGST 18%", tax_amount: 195.48 }], nameOf, 1086),
    ];
    const columns = taxColumns(lines);
    expect(columns).toEqual(["igst"]);
    expect(taxTotals(lines, columns).igst).toBeCloseTo(624.78);
    expect(lines[1].igst?.pct).toBeCloseTo(18);
    expect(commonRateLabel(lines)).toBe("@18%");
  });

  it("shows only CGST and SGST for an intra-state document", () => {
    const lines = [
      lineTaxes(
        [
          { tax_name: "CGST 9%", tax_amount: 90, tax_percent: 9 },
          { tax_name: "SGST 9%", tax_amount: 90, tax_percent: 9 },
        ],
        nameOf,
        1000,
      ),
    ];
    expect(taxColumns(lines)).toEqual(["cgst", "sgst"]);
    expect(commonRateLabel(lines)).toBe("@18%");
  });

  it("splits plain or unnamed GST by the regime", () => {
    const plain = [{ tax_name: "GST 18%", tax_amount: 18, tax_percent: 18 }];
    expect(lineTaxes(plain, nameOf, 100, 0, "inter")).toEqual({
      igst: { amount: 18, pct: 18 },
    });
    expect(lineTaxes(plain, nameOf, 100, 0, "intra")).toEqual({
      cgst: { amount: 9, pct: 9 },
      sgst: { amount: 9, pct: 9 },
    });
    expect(taxColumns([lineTaxes(plain, nameOf, 100)])).toEqual(["gst"]);
    expect(
      taxColumns([
        lineTaxes(
          [{ tax_amount: 18 } as { tax_name?: string; tax_amount: number }],
          nameOf,
          100,
          0,
          "inter",
        ),
      ]),
    ).toEqual(["igst"]);
    expect(taxColumns([lineTaxes([], nameOf, 100, 18, "intra")])).toEqual([
      "cgst",
      "sgst",
    ]);
  });

  it("puts non-GST taxes in a Tax column", () => {
    expect(
      taxColumns([lineTaxes([{ tax_name: "Cess", tax_amount: 1 }], nameOf, 1)]),
    ).toEqual(["tax"]);
    expect(taxColumns([lineTaxes([], nameOf, 100)])).toEqual([]);
  });
});
