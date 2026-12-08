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
    expect(pageFormatSpec("a5").pageSize).toBe("A5 portrait");
  });

  it("fits more text across landscape than portrait, and less on A5", () => {
    const portrait = pageEmsAcross("a4-portrait");
    expect(portrait).toBeCloseTo(68.7, 0);
    expect(pageEmsAcross("a4-landscape")).toBeGreaterThan(portrait);
    expect(pageEmsAcross("a5")).toBeLessThan(portrait);
  });
});
