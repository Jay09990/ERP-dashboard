import type { jsPDF } from "jspdf";
import { formatMoney, formatQuantity } from "../format";
import { printRows, totalsOf } from "../tree";
import {
  type BoqDocument,
  COLUMN_TITLES,
  exportFileName,
  headingLines,
} from "./boq-document";
import { planBoqPages } from "./page-plan";

/** A4 landscape, in mm. */
const PAGE = { width: 297, height: 210 };
const MARGIN = { x: 10, top: 10, bottom: 13 };
/** Item No, Item of Work, Quantity, Unit, rates, amounts: 277 mm in all. */
const WIDTHS = [16, 112, 17, 14, 21, 21, 25, 25, 26];
const PAD_X = 1.4;
/** Space above and below a row's text, together. */
const PAD_Y = 1.8;
const FONT_SIZE = 7.5;
const LINE = 3.5;
const HEAD_HEIGHT = 8.5;
const FONT = "DejaVu";

type Line = {
  cells: string[][];
  bold: boolean;
  fill?: [number, number, number];
  keepWithNext: boolean;
  /** The label of a total sits right, next to the amounts. */
  labelRight?: boolean;
};

const fonts = new Map<string, Promise<string>>();

/** A font file as base64, fetched once. */
function loadFont(file: string): Promise<string> {
  let font = fonts.get(file);
  if (!font) {
    font = fetch(`/fonts/${file}`).then(async (response) => {
      if (!response.ok) throw new Error("Could not load the PDF font.");
      const bytes = new Uint8Array(await response.arrayBuffer());
      let text = "";
      for (let i = 0; i < bytes.length; i += 0x8000)
        text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(text);
    });
    font.catch(() => fonts.delete(file));
    fonts.set(file, font);
  }
  return font;
}

export type FontLoader = (file: string) => Promise<string>;

/**
 * The BOQ as a PDF with real text. Drawn here rather than captured from the
 * page, which would turn 15 pages of specifications into one huge picture.
 */
export async function buildBoqPdf(
  boq: BoqDocument,
  font: FontLoader = loadFont,
): Promise<jsPDF> {
  const [{ jsPDF: Pdf }, regular, bold] = await Promise.all([
    import("jspdf"),
    font("DejaVuSansCondensed.ttf"),
    font("DejaVuSansCondensed-Bold.ttf"),
  ]);
  const pdf = new Pdf({
    unit: "mm",
    format: "a4",
    orientation: "landscape",
    compress: true,
  });
  // A Unicode font: specifications use characters such as Ω, μ, ² and ≥.
  pdf.addFileToVFS("DejaVuSansCondensed.ttf", regular);
  pdf.addFont("DejaVuSansCondensed.ttf", FONT, "normal");
  pdf.addFileToVFS("DejaVuSansCondensed-Bold.ttf", bold);
  pdf.addFont("DejaVuSansCondensed-Bold.ttf", FONT, "bold");
  pdf.setLineWidth(0.1);

  const wrap = (texts: string[], isBold: boolean) => {
    pdf.setFont(FONT, isBold ? "bold" : "normal");
    pdf.setFontSize(FONT_SIZE);
    return WIDTHS.map((width, i) => {
      const text = (texts[i] ?? "").replace(/\t/g, "  ").replace(/\r/g, "");
      return text === ""
        ? []
        : (pdf.splitTextToSize(text, width - PAD_X * 2) as string[]);
    });
  };

  const total = (
    label: string,
    amounts: ReturnType<typeof totalsOf>,
  ): Line => ({
    cells: wrap(
      [
        "",
        label,
        "",
        "",
        "",
        "",
        formatMoney(amounts.supply),
        formatMoney(amounts.itc),
        formatMoney(amounts.total),
      ],
      true,
    ),
    bold: true,
    fill: [241, 244, 248],
    keepWithNext: false,
    labelRight: true,
  });

  const lines: Line[] = printRows(boq.rows).map((line) => {
    if (line.kind === "subtotal")
      return total(`Sub Total ${line.number}`, line.amounts);
    const { row, amounts } = line;
    const isMain = line.depth === 0;
    const priced =
      line.kind === "item" && (row.is_rate_only || row.quantity !== "");
    return {
      cells: wrap(
        line.kind === "note"
          ? ["", row.description.trim()]
          : [
              line.number,
              row.description.trim(),
              formatQuantity(row),
              row.unit_name ?? "",
              formatMoney(row.supply_rate),
              formatMoney(row.itc_rate),
              row.supply_rate && formatMoney(amounts?.supply),
              row.itc_rate && formatMoney(amounts?.itc),
              formatMoney(amounts?.total),
            ],
        isMain,
      ),
      bold: isMain,
      fill: isMain ? [233, 237, 243] : undefined,
      // A heading stays with what it heads.
      keepWithNext: line.hasChildren && !priced,
    };
  });
  lines.push({
    ...total("Grand Total", totalsOf(boq.rows)),
    fill: [217, 226, 240],
  });

  // The heading, once, at the top of the first page.
  const heading = headingLines(boq);
  let y = MARGIN.top + 3;
  for (const [label, value] of heading) {
    pdf.setFontSize(9.5);
    pdf.setFont(FONT, "bold");
    pdf.text(`${label}:`, MARGIN.x, y);
    const text = pdf.splitTextToSize(value, 240) as string[];
    pdf.text(text, MARGIN.x + 24, y);
    y += text.length * 4.8;
  }

  const tableTop = y;
  const bottom = PAGE.height - MARGIN.bottom;
  const room = (top: number) => (bottom - top - HEAD_HEIGHT) / LINE;
  const tallest = (line: Line) =>
    Math.max(1, ...line.cells.map((cell) => cell.length));
  const pages = planBoqPages(
    lines.map((line) => ({
      lines: tallest(line),
      keepWithNext: line.keepWithNext,
    })),
    room(tableTop),
    room(MARGIN.top),
    PAD_Y / LINE,
  );

  const lefts = WIDTHS.map((_, i) =>
    WIDTHS.slice(0, i).reduce((sum, width) => sum + width, MARGIN.x),
  );
  const tableWidth = WIDTHS.reduce((sum, width) => sum + width, 0);
  const box = (top: number, height: number, fill?: Line["fill"]) => {
    pdf.setDrawColor(170, 178, 190);
    if (fill) {
      pdf.setFillColor(...fill);
      pdf.rect(MARGIN.x, top, tableWidth, height, "FD");
    } else {
      pdf.rect(MARGIN.x, top, tableWidth, height);
    }
    for (const left of lefts.slice(1)) pdf.line(left, top, left, top + height);
  };

  pages.forEach((parts, pageIndex) => {
    if (pageIndex > 0) pdf.addPage("a4", "landscape");
    let top = pageIndex === 0 ? tableTop : MARGIN.top;

    pdf.setFont(FONT, "bold");
    pdf.setFontSize(FONT_SIZE);
    box(top, HEAD_HEIGHT, [217, 226, 240]);
    COLUMN_TITLES.forEach((title, i) => {
      const text = pdf.splitTextToSize(title, WIDTHS[i] - PAD_X * 2);
      pdf.text(
        text,
        lefts[i] + WIDTHS[i] / 2,
        top + HEAD_HEIGHT / 2 - ((text.length - 1) * LINE) / 2,
        { align: "center", baseline: "middle" },
      );
    });
    top += HEAD_HEIGHT;

    for (const { index, from, to } of parts) {
      const line = lines[index];
      const height = (to - from) * LINE + PAD_Y;
      box(top, height, line.fill);
      pdf.setFont(FONT, line.bold ? "bold" : "normal");
      pdf.setFontSize(FONT_SIZE);
      line.cells.forEach((cell, i) => {
        const text = cell.slice(from, to);
        if (text.length === 0) return;
        const align =
          i >= 4 || (i === 1 && line.labelRight)
            ? "right"
            : i === 2 || i === 3
              ? "center"
              : "left";
        const x =
          align === "right"
            ? lefts[i] + WIDTHS[i] - PAD_X
            : align === "center"
              ? lefts[i] + WIDTHS[i] / 2
              : lefts[i] + PAD_X;
        text.forEach((part, n) => {
          pdf.text(part, x, top + PAD_Y / 2 + LINE * (n + 0.76), { align });
        });
      });
      top += height;
    }

    pdf.setFont(FONT, "normal");
    pdf.setFontSize(7);
    pdf.text(
      `${pageIndex + 1} of ${pages.length}`,
      PAGE.width - MARGIN.x,
      PAGE.height - 6,
      { align: "right" },
    );
  });
  return pdf;
}

export async function downloadBoqPdf(boq: BoqDocument) {
  const pdf = await buildBoqPdf(boq);
  pdf.save(`${exportFileName(boq)}.pdf`);
}
