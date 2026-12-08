/**
 * Builds a real PDF file of a printed document and downloads it, instead of
 * going through the browser's print dialog. The PDF page is the chosen paper
 * itself (A4 landscape is a 297 x 210 mm page), so nothing depends on the
 * printer driver's paper size, and the file lands in Downloads like any
 * other download.
 */
import type { PageFormatSpec } from "./page-format";

/** Page margins in mm, matching the print stylesheet's @page margin. */
export const PDF_MARGIN_MM = { x: 5, y: 6 } as const;

const PX_PER_MM = 96 / 25.4;

/** Pixel rows of the rendered sheet that fit on one page. */
export function pageSliceHeightPx(
  canvasWidthPx: number,
  spec: PageFormatSpec,
): number {
  const [pageW, pageH] = spec.pageMm;
  const contentW = pageW - PDF_MARGIN_MM.x * 2;
  const contentH = pageH - PDF_MARGIN_MM.y * 2;
  return Math.floor((canvasWidthPx / contentW) * contentH);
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
  frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${contentWpx}px;height:${Math.round((pageH - PDF_MARGIN_MM.y * 2) * PX_PER_MM)}px;border:0;visibility:hidden;`;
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
    // One sheet per copy (Original, Duplicate...); each starts a new page.
    const sheets = Array.from(doc.querySelectorAll<HTMLElement>(".doc-sheet"));
    let page = 0;
    for (const sheet of sheets.length ? sheets : [doc.body]) {
      const canvas = await html2canvas(sheet, {
        scale: 3,
        backgroundColor: "#ffffff",
        useCORS: true,
        logging: false,
        windowWidth: contentWpx,
      });
      const sliceH = pageSliceHeightPx(canvas.width, spec);
      const mmPerPx = contentWmm / canvas.width;
      for (let top = 0; top < canvas.height; top += sliceH, page++) {
        const h = Math.min(sliceH, canvas.height - top);
        const slice = document.createElement("canvas");
        slice.width = canvas.width;
        slice.height = h;
        const ctx = slice.getContext("2d");
        if (!ctx) throw new Error("Could not prepare the PDF.");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, slice.width, h);
        ctx.drawImage(canvas, 0, top, canvas.width, h, 0, 0, canvas.width, h);
        if (page > 0) pdf.addPage([pageW, pageH], pageW > pageH ? "l" : "p");
        pdf.addImage(
          slice.toDataURL("image/jpeg", 0.92),
          "JPEG",
          PDF_MARGIN_MM.x,
          PDF_MARGIN_MM.y,
          contentWmm,
          h * mmPerPx,
        );
      }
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
