import { describe, expect, it } from "vitest";
import { checkImportFile, groupByRow, readImportResult } from "./import";

describe("item import file check", () => {
  it("accepts .xlsx and .csv only", () => {
    expect(checkImportFile({ name: "Items.XLSX", size: 10 })).toBeNull();
    expect(checkImportFile({ name: "items.csv", size: 10 })).toBeNull();
    for (const name of ["items.xls", "items.xlsm", "items.txt", "items"]) {
      expect(checkImportFile({ name, size: 10 })).toMatch(/\.xlsx and \.csv/);
    }
  });

  it("rejects empty files and files over 5 MB", () => {
    expect(checkImportFile({ name: "a.xlsx", size: 0 })).toMatch(/empty/);
    expect(
      checkImportFile({ name: "a.xlsx", size: 5 * 1024 * 1024 + 1 }),
    ).toMatch(/5 MB/);
    expect(
      checkImportFile({ name: "a.xlsx", size: 5 * 1024 * 1024 }),
    ).toBeNull();
  });
});

describe("item import result", () => {
  it("reads row and column errors from a rejected file", () => {
    const outcome = readImportResult(
      {
        success: false,
        message: "Import failed: 2 errors",
        errors: [
          {
            row: 6,
            column: "Item Type",
            message: "Item type 'XYZ' was not found in the master",
          },
          { row: 3, column: "Unit", message: "Unit is required" },
        ],
        warnings: ["Unknown column 'Colour' was ignored"],
      },
      false,
    );
    expect(outcome.ok).toBe(false);
    expect(outcome.message).toBe("Import failed: 2 errors");
    expect(outcome.errors).toHaveLength(2);
    expect(outcome.errors[0]).toEqual({
      row: 6,
      column: "Item Type",
      message: "Item type 'XYZ' was not found in the master",
    });
    expect(outcome.warnings).toEqual([
      { message: "Unknown column 'Colour' was ignored" },
    ]);
  });

  it("reads the reason from an `error` field", () => {
    const outcome = readImportResult(
      {
        success: false,
        error:
          "The file could not be read as an Excel workbook. It may be damaged or password protected.",
      },
      false,
    );
    expect(outcome.ok).toBe(false);
    expect(outcome.message).toMatch(/could not be read as an Excel workbook/);
  });

  it("reads counts nested under data", () => {
    const outcome = readImportResult(
      { success: true, data: { totalRows: "12", created: 9, updated: [1, 2] } },
      true,
    );
    expect(outcome).toMatchObject({
      ok: true,
      total: 12,
      created: 9,
      updated: 2,
      errors: [],
    });
  });

  it("treats an empty or unknown body as no details", () => {
    expect(readImportResult(undefined, true)).toEqual({
      ok: true,
      message: undefined,
      total: undefined,
      valid: undefined,
      created: undefined,
      updated: undefined,
      skipped: undefined,
      errors: [],
      warnings: [],
    });
  });

  it("groups problems by row, file-level problems first", () => {
    const groups = groupByRow([
      { row: 7, message: "b" },
      { message: "file" },
      { row: 3, message: "a" },
      { row: 7, message: "c" },
    ]);
    expect(groups.map((g) => [g.row, g.items.length])).toEqual([
      [undefined, 1],
      [3, 1],
      [7, 2],
    ]);
  });
});
