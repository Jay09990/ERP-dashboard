import { beforeEach, describe, expect, it } from "vitest";
import {
  getPageFormat,
  pageEmsAcross,
  pageFormatSpec,
  setPageFormat,
} from "./page-format";

describe("page formats", () => {
  beforeEach(() => window.localStorage.clear());

  it("defaults to A4 portrait and remembers the choice", () => {
    expect(getPageFormat()).toBe("a4-portrait");
    setPageFormat("a5");
    expect(getPageFormat()).toBe("a5");
    window.localStorage.setItem("altrex.documents.pageFormat", "letter");
    expect(getPageFormat()).toBe("a4-portrait");
  });

  it("gives each format its page size", () => {
    expect(pageFormatSpec("a4-landscape").pageSize).toBe("A4 landscape");
    expect(pageFormatSpec("a5").pageSize).toBe("A5 landscape");
  });

  it("fits more text across landscape than portrait, A5 a little less", () => {
    const portrait = pageEmsAcross("a4-portrait");
    const landscape = pageEmsAcross("a4-landscape");
    expect(portrait).toBeCloseTo(68.7, 0);
    expect(landscape).toBeGreaterThan(portrait);
    // A5 landscape wraps like A4 landscape, slightly sooner.
    expect(pageEmsAcross("a5")).toBeGreaterThan(portrait);
    expect(pageEmsAcross("a5")).toBeLessThan(landscape);
  });

  it("prints A5 landscape, half an A4 sheet", () => {
    expect(pageFormatSpec("a5").aspect).toBe("210 / 148");
  });
});
