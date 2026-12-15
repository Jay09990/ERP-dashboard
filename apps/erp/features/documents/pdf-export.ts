/**
 * Builds a real PDF file of a printed document and downloads it, instead of
 * going through the browser's print dialog. The PDF page is the chosen paper
 * itself (A4 landscape is a 297 x 210 mm page), so nothing depends on the
 * printer driver's paper size, and the file lands in Downloads like any
 * other download.
 */
import type { PageFormatSpec } from "./page-format";

/**
 * Page margins in mm. The sides match the print stylesheet; the top and
 * bottom leave clear space on every page, the bottom also holding the page
 * number.
 */
export const PDF_MARGIN_MM = { x: 5, top: 8, bottom: 12 } as const;

const PX_PER_MM = 96 / 25.4;

/** Pixel rows of the rendered sheet that fit on one page. */
export function pageSliceHeightPx(
  canvasWidthPx: number,
  spec: PageFormatSpec,
): number {
  const [pageW, pageH] = spec.pageMm;
  const contentW = pageW - PDF_MARGIN_MM.x * 2;
  const contentH = pageH - PDF_MARGIN_MM.top - PDF_MARGIN_MM.bottom;
  return Math.floor((canvasWidthPx / contentW) * contentH);
}

/** A vertical span of the sheet, top to bottom, in the same unit as the page. */
export type Span = { top: number; bottom: number };

/** One PDF page: the sheet from `start` to `end`, and whether the item table's column headings are repeated above it. */
export type PagePlan = { start: number; end: number; repeatHeader: boolean };

/**
 * Where each page of a sheet starts and ends. A page never ends inside one
 * of the `keep` spans (a table row, the header, the totals...) when it can
 * end before it; if a span is taller than a page, it falls back to the
 * `fine` spans (single lines), and only then cuts at the page edge. When a
 * page starts inside the item table, the table's column headings
 * (`tableHeader`) are repeated at its top, and that space is kept free.
 */
export function planPages(
  totalHeight: number,
  pageHeight: number,
  keep: Span[],
  fine: Span[] = [],
  table?: { header: Span; body: Span },
): PagePlan[] {
  const pages: PagePlan[] = [];
  if (table) {
    // Never leave the column headings alone at the foot of a page.
    keep = [...keep, { top: table.header.top, bottom: table.body.top + 1 }];
  }
  const insideAny = (y: number, spans: Span[]) =>
    spans.some((s) => s.top < y - 0.5 && y + 0.5 < s.bottom);
  const breakAt = (start: number, limit: number, spans: Span[]) => {
    // Break points are the tops of spans; the latest one that cuts nothing.
    let best = -1;
    for (const s of spans) {
      if (s.top > start + 1 && s.top <= limit && s.top > best) {
        if (!insideAny(s.top, spans)) best = s.top;
      }
    }
    return best;
  };
  let start = 0;
  while (start < totalHeight - 1) {
    const repeatHeader =
      !!table &&
      pages.length > 0 &&
      start > table.body.top + 0.5 &&
      start < table.body.bottom - 0.5;
    const room =
      pageHeight -
      (repeatHeader && table ? table.header.bottom - table.header.top : 0);
    const limit = start + room;
    if (limit >= totalHeight) {
      pages.push({ start, end: totalHeight, repeatHeader });
      break;
    }
    // A break that leaves the page less than a quarter full isn't worth it.
    const minEnd = start + room * 0.25;
    let end = breakAt(start, limit, keep);
    if (end < minEnd) end = breakAt(start, limit, [...keep, ...fine]);
    if (end < minEnd) end = breakAt(start, limit, fine);
    if (end < minEnd) end = limit;
    pages.push({ start, end, repeatHeader });
    start = end;
  }
  return pages;
}

/** Spans to keep whole on a page, and finer ones to fall back to. */
const KEEP_SELECTOR = [
  ".sheet-head",
  ".sheet-facts",
  ".sheet-parties",
  ".sheet-lines thead",
  ".sheet-lines tbody tr",
  ".sheet-summary",
  ".sheet-bottom",
].join(",");
const FINE_SELECTOR = [
  ".sheet-lines tbody tr",
  ".sheet-summary-left > *",
  ".sheet-totals > *",
  ".terms .sheet-label",
  ".terms p",
  ".sig",
  ".sigs",
  "img",
].join(",");

function spansOf(sheet: HTMLElement, selector: string): Span[] {
  const origin = sheet.getBoundingClientRect().top;
  return Array.from(sheet.querySelectorAll<HTMLElement>(selector))
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.height > 0)
    .map((r) => ({ top: r.top - origin, bottom: r.bottom - origin }));
}

function itemTableOf(
  sheet: HTMLElement,
): { header: Span; body: Span } | undefined {
  const table = sheet.querySelector<HTMLElement>(".sheet-lines");
  const head = table?.querySelector<HTMLElement>("thead");
  const body = table?.querySelector<HTMLElement>("tbody");
  if (!table || !head || !body) return undefined;
  const origin = sheet.getBoundingClientRect().top;
  const h = head.getBoundingClientRect();
  const b = body.getBoundingClientRect();
  return {
    header: { top: h.top - origin, bottom: h.bottom - origin },
    body: { top: b.top - origin, bottom: b.bottom - origin },
  };
}

/** A file name safe on every OS, e.g. "Quote 401.pdf". */
export function pdfFileName(label: string, docNo: string): string {
  const base = `${label} ${docNo}`
    .replace(/[\\/:*?"<>|#]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return `${base || "Document"}.pdf`;
}

async function whenLoaded(doc: Document): Promise<void> {
  const fonts = doc.fonts;
  const fontLoads = fonts
    ? ["400 11px", "italic 400 11px", "600 11px", "700 11px"].map((spec) =>
        fonts.load(`${spec} "Fira Sans"`).catch(() => []),
      )
    : [];
  const images = Array.from(doc.images).map((img) =>
    img.complete
      ? Promise.resolve()
      : new Promise<void>((resolve) => {
          img.addEventListener("load", () => resolve(), { once: true });
          img.addEventListener("error", () => resolve(), { once: true });
        }),
  );
  await Promise.all([...fontLoads, ...images]);
}

/**
 * Lays the document's print HTML out off-screen at the paper's printable
 * width, captures it, and saves it as a PDF of the given paper.
 */
export async function downloadDocumentPdf(
  html: string,
  spec: PageFormatSpec,
  fileName: string,
): Promise<void> {
  const [{ jsPDF }, { default: html2canvas }] = await Promise.all([
    import("jspdf"),
    import("html2canvas-pro"),
  ]);
  const [pageW, pageH] = spec.pageMm;
  const contentWmm = pageW - PDF_MARGIN_MM.x * 2;
  const contentWpx = Math.round(contentWmm * PX_PER_MM);

  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  const contentHmm = pageH - PDF_MARGIN_MM.top - PDF_MARGIN_MM.bottom;
  frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${contentWpx}px;height:${Math.round(contentHmm * PX_PER_MM)}px;border:0;visibility:hidden;`;
  document.body.appendChild(frame);
  try {
    const doc = frame.contentDocument;
    if (!doc) throw new Error("Could not prepare the PDF.");
    doc.open();
    doc.write(html);
    doc.close();
    await whenLoaded(doc);

    const pdf = new jsPDF({
      unit: "mm",
      format: [pageW, pageH],
      orientation: pageW > pageH ? "landscape" : "portrait",
      compress: true,
    });
    const orientation = pageW > pageH ? "l" : "p";
    // One sheet per copy (Original, Duplicate...); each starts a new page.
    const sheets = Array.from(doc.querySelectorAll<HTMLElement>(".doc-sheet"));
    let page = 0;
    for (const sheet of sheets.length ? sheets : [doc.body]) {
      const sheetWidthCss = sheet.getBoundingClientRect().width || contentWpx;
      const pageHeightCss = (contentHmm / contentWmm) * sheetWidthCss;
      // At least one full page, so a short document keeps its signature at
      // the foot of the page; never a fraction more, which would add an
      // empty page.
      sheet.style.minHeight = `${Math.floor(pageHeightCss)}px`;
      // Measure rows on html2canvas's own copy of the page, laid out
      // exactly as it is drawn, so page breaks land between rows.
      let layout:
        | {
            width: number;
            height: number;
            keep: Span[];
            fine: Span[];
            table?: { header: Span; body: Span };
          }
        | undefined;
      const canvas = await html2canvas(sheet, {
        scale: 3,
        backgroundColor: "#ffffff",
        useCORS: true,
        logging: false,
        windowWidth: contentWpx,
        onclone: (_clone, copy) => {
          const rect = copy.getBoundingClientRect();
          layout = {
            width: rect.width,
            height: rect.height,
            keep: spansOf(copy, KEEP_SELECTOR),
            fine: spansOf(copy, FINE_SELECTOR),
            table: itemTableOf(copy),
          };
        },
      });
      const measured = layout ?? {
        width: sheetWidthCss,
        height: sheet.getBoundingClientRect().height,
        keep: spansOf(sheet, KEEP_SELECTOR),
        fine: spansOf(sheet, FINE_SELECTOR),
        table: itemTableOf(sheet),
      };
      const table = measured.table;
      const pxPerCss = canvas.width / (measured.width || sheetWidthCss);
      const plan = planPages(
        canvas.height / pxPerCss,
        (contentHmm / contentWmm) * (measured.width || sheetWidthCss),
        measured.keep,
        measured.fine,
        table,
      );
      const mmPerPx = contentWmm / canvas.width;
      const toPx = (css: number) => Math.round(css * pxPerCss);
      const headerTop = table ? toPx(table.header.top) : 0;
      const headerH = table ? toPx(table.header.bottom) - headerTop : 0;

      plan.forEach((part, index) => {
        const top = toPx(part.start);
        const h = Math.min(toPx(part.end), canvas.height) - top;
        if (h <= 0) return;
        const lead = part.repeatHeader ? headerH : 0;
        const slice = document.createElement("canvas");
        slice.width = canvas.width;
        slice.height = lead + h;
        const ctx = slice.getContext("2d");
        if (!ctx) throw new Error("Could not prepare the PDF.");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, slice.width, slice.height);
        if (lead) {
          ctx.drawImage(
            canvas,
            0,
            headerTop,
            canvas.width,
            lead,
            0,
            0,
            canvas.width,
            lead,
          );
        }
        ctx.drawImage(
          canvas,
          0,
          top,
          canvas.width,
          h,
          0,
          lead,
          canvas.width,
          h,
        );
        if (page > 0) pdf.addPage([pageW, pageH], orientation);
        pdf.addImage(
          slice.toDataURL("image/jpeg", 0.92),
          "JPEG",
          PDF_MARGIN_MM.x,
          PDF_MARGIN_MM.top,
          contentWmm,
          slice.height * mmPerPx,
        );
        if (plan.length > 1) {
          pdf.setFont("helvetica", "normal");
          pdf.setFontSize(7.5);
          pdf.setTextColor(120);
          pdf.text(
            `Page ${index + 1} of ${plan.length}`,
            pageW - PDF_MARGIN_MM.x,
            pageH - PDF_MARGIN_MM.bottom / 2,
            { align: "right", baseline: "middle" },
          );
        }
        page++;
      });
    }
    pdf.save(fileName);
  } finally {
    frame.remove();
  }
}

/**
 * Opens the browser print dialog for the document on this page, from a
 * hidden frame, instead of a new tab. The frame goes once printing ends.
 */
export async function printDocumentHtml(html: string): Promise<void> {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  // Printing needs a laid-out frame, so it is tiny and out of sight rather
  // than display:none.
  frame.style.cssText =
    "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none;";
  document.body.appendChild(frame);
  const remove = () => window.setTimeout(() => frame.remove(), 500);
  try {
    const doc = frame.contentDocument;
    const win = frame.contentWindow;
    if (!doc || !win) throw new Error("Could not prepare the print.");
    doc.open();
    doc.write(html);
    doc.close();
    await whenLoaded(doc);
    win.addEventListener("afterprint", remove, { once: true });
    win.focus();
    win.print();
    // Browsers that never fire afterprint still get cleaned up.
    window.setTimeout(() => frame.isConnected && frame.remove(), 120000);
  } catch (error) {
    frame.remove();
    throw error;
  }
}
