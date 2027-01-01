import type { Borders, Worksheet } from "exceljs";
import { printRows, toNumber, totalsOf } from "../tree";
import {
  type BoqDocument,
  COLUMN_TITLES,
  exportFileName,
  headingLines,
  saveFile,
} from "./boq-document";

/** Column widths in characters, A to I. */
const WIDTHS = [10, 90, 11, 9, 14, 14, 18, 18, 18];
const MONEY = "#,##0.00";
const QUANTITY = "#,##0.00##";
const LINE_HEIGHT = 13.5;
/** Excel's tallest row. */
const MAX_HEIGHT = 409;

const thin = { style: "thin", color: { argb: "FFBFC5CE" } } as const;
const BORDER: Partial<Borders> = {
  top: thin,
  left: thin,
  bottom: thin,
  right: thin,
};

/** Excel does not size rows for wrapped text in a made file; estimate it. */
function heightFor(text: string, chars: number) {
  const lines = text
    .split("\n")
    .reduce((n, line) => n + Math.max(1, Math.ceil(line.length / chars)), 0);
  return Math.min(MAX_HEIGHT, lines * LINE_HEIGHT + 3);
}

function styleRow(
  sheet: Worksheet,
  at: number,
  { bold, fill }: { bold: boolean; fill?: string },
) {
  for (let col = 1; col <= WIDTHS.length; col++) {
    const cell = sheet.getCell(at, col);
    cell.border = BORDER;
    cell.font = { name: "Calibri", size: 10, bold };
    cell.alignment = {
      vertical: "top",
      wrapText: col === 2,
      horizontal: col === 2 ? "left" : col < 5 ? "center" : "right",
    };
    if (fill)
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: fill },
      };
  }
}

/** The BOQ as an Excel workbook, with live formulas for every amount. */
export async function buildBoqWorkbook(boq: BoqDocument) {
  const { default: ExcelJS } = await import("exceljs");
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet("BOQ");
  sheet.columns = WIDTHS.map((width) => ({ width }));

  let at = 0;
  for (const [label, value] of headingLines(boq)) {
    at++;
    sheet.getCell(at, 1).value = `${label}:`;
    sheet.getCell(at, 2).value = value;
    for (const col of [1, 2])
      sheet.getCell(at, col).font = { name: "Calibri", size: 11, bold: true };
    sheet.getCell(at, 2).alignment = { wrapText: true, vertical: "top" };
  }
  at += 2;

  const head = at;
  COLUMN_TITLES.forEach((title, i) => {
    sheet.getCell(head, i + 1).value = title;
  });
  styleRow(sheet, head, { bold: true, fill: "FFD9E2F0" });
  for (let col = 1; col <= WIDTHS.length; col++)
    sheet.getCell(head, col).alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: true,
    };
  sheet.getRow(head).height = 30;

  const subtotalRows: number[] = [];
  let sectionStart = head + 1;
  for (const line of printRows(boq.rows)) {
    at++;
    if (line.kind === "subtotal") {
      sheet.getCell(at, 2).value = `Sub Total ${line.number}`;
      const { supply, itc, total } = line.amounts;
      [supply, itc, total].forEach((result, i) => {
        const col = "GHI"[i];
        sheet.getCell(`${col}${at}`).value = {
          formula: `SUM(${col}${sectionStart}:${col}${at - 1})`,
          result,
        };
        sheet.getCell(`${col}${at}`).numFmt = MONEY;
      });
      styleRow(sheet, at, { bold: true, fill: "FFF1F4F8" });
      sheet.getCell(at, 2).alignment = { horizontal: "right" };
      subtotalRows.push(at);
      sectionStart = at + 1;
      continue;
    }

    const { row, amounts } = line;
    const isMain = line.depth === 0;
    sheet.getCell(at, 1).value = line.number || null;
    sheet.getCell(at, 2).value = row.description.trim();
    if (line.kind === "item") {
      sheet.getCell(at, 3).value = row.is_rate_only
        ? "R.O."
        : toNumber(row.quantity);
      sheet.getCell(at, 4).value = row.unit_name ?? null;
      sheet.getCell(at, 5).value = toNumber(row.supply_rate);
      sheet.getCell(at, 6).value = toNumber(row.itc_rate);
      if (amounts) {
        // An amount without a rate stays blank, as in the rate column.
        if (row.supply_rate)
          sheet.getCell(at, 7).value = {
            formula: `ROUND(C${at}*E${at},2)`,
            result: amounts.supply,
          };
        if (row.itc_rate)
          sheet.getCell(at, 8).value = {
            formula: `ROUND(C${at}*F${at},2)`,
            result: amounts.itc,
          };
        sheet.getCell(at, 9).value = {
          formula: `G${at}+H${at}`,
          result: amounts.total,
        };
      }
    }
    styleRow(sheet, at, {
      bold: isMain,
      fill: isMain ? "FFE9EDF3" : undefined,
    });
    sheet.getCell(at, 3).numFmt = QUANTITY;
    for (let col = 5; col <= 9; col++) sheet.getCell(at, col).numFmt = MONEY;
    sheet.getRow(at).height = heightFor(row.description.trim(), 92);
  }

  at++;
  const grand = totalsOf(boq.rows);
  sheet.getCell(at, 2).value = "Grand Total";
  [grand.supply, grand.itc, grand.total].forEach((result, i) => {
    const col = "GHI"[i];
    const cell = sheet.getCell(`${col}${at}`);
    cell.value = subtotalRows.length
      ? { formula: subtotalRows.map((n) => `${col}${n}`).join("+"), result }
      : 0;
    cell.numFmt = MONEY;
  });
  styleRow(sheet, at, { bold: true, fill: "FFD9E2F0" });
  sheet.getCell(at, 2).alignment = { horizontal: "right" };

  // Headings stay in view on screen and repeat on every printed page.
  sheet.views = [{ state: "frozen", ySplit: head }];
  sheet.pageSetup = {
    paperSize: 9,
    orientation: "landscape",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    printTitlesRow: `${head}:${head}`,
    margins: {
      left: 0.3,
      right: 0.3,
      top: 0.4,
      bottom: 0.5,
      header: 0.2,
      footer: 0.2,
    },
  };
  sheet.headerFooter.oddFooter = "&R&P of &N";
  return book;
}

export async function downloadBoqXlsx(boq: BoqDocument) {
  const book = await buildBoqWorkbook(boq);
  saveFile(
    await book.xlsx.writeBuffer(),
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    `${exportFileName(boq)}.xlsx`,
  );
}
