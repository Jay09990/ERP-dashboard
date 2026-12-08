import { describe, expect, it } from "vitest";
import { pageFormatSpec } from "./page-format";
import { PDF_MARGIN_MM, pageSliceHeightPx, pdfFileName } from "./pdf-export";

describe("pdf export", () => {
  it("lays landscape paper wider than tall", () => {
    expect(pageFormatSpec("a4-landscape").pageMm).toEqual([297, 210]);
    expect(pageFormatSpec("a4-portrait").pageMm).toEqual([210, 297]);
    expect(pageFormatSpec("a5").pageMm).toEqual([210, 148]);
  });

  it("keeps the printable width in step with the page size", () => {
    for (const id of ["a4-portrait", "a4-landscape", "a5"] as const) {
      const spec = pageFormatSpec(id);
      expect(spec.pageMm[0] - PDF_MARGIN_MM.x * 2).toBe(spec.contentWidthMm);
    }
  });

  it("fits a page's printable area per slice", () => {
    // A4 landscape: 287 x 198 mm printable; at 287 px wide, 198 px per page.
    expect(pageSliceHeightPx(287, pageFormatSpec("a4-landscape"))).toBe(198);
    // A4 portrait: 200 x 285 mm.
    expect(pageSliceHeightPx(400, pageFormatSpec("a4-portrait"))).toBe(570);
  });

  it("names the file after the document, without unsafe characters", () => {
    expect(pdfFileName("Delivery Challan", "TPPL/AHD/DN-206")).toBe(
      "Delivery Challan TPPL AHD DN-206.pdf",
    );
    expect(pdfFileName("Quote", "#401")).toBe("Quote 401.pdf");
    expect(pdfFileName("", "")).toBe("Document.pdf");
  });
});
