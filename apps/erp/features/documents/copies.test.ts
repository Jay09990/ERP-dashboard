// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  COPY_LABEL_SLOT,
  DEFAULT_COPIES,
  getSavedCopies,
  orderCopies,
  saveCopies,
  withCopies,
} from "./copies";

const page = (body: string) =>
  `<!doctype html><html><head><style>.x{}</style></head><body>${body}</body></html>`;
const sheet = `<section class="doc-sheet fmt-a4-portrait">
  ${COPY_LABEL_SLOT}
  <div class="sheet-top"><section class="inner">TAX INVOICE TI-56</section></div>
</section>`;

describe("withCopies", () => {
  it("repeats the sheet once per copy, each with its name, in order", () => {
    const html = withCopies(page(sheet), ["triplicate", "original"]);
    const sheets = html.match(/<section class="doc-sheet/g) ?? [];
    expect(sheets).toHaveLength(2);
    const labels = [...html.matchAll(/sheet-copy">([^<]+)</g)].map((m) => m[1]);
    expect(labels).toEqual(["Original Copy", "Triplicate"]);
    expect(html).not.toContain(COPY_LABEL_SLOT);
    expect(html.startsWith("<!doctype html><html><head>")).toBe(true);
    expect(html.endsWith("</body></html>")).toBe(true);
  });

  it("keeps nested sections inside each copy", () => {
    const html = withCopies(page(sheet), ["original", "duplicate"]);
    expect(html.match(/TAX INVOICE TI-56/g)).toHaveLength(2);
  });

  it("prints all four copies", () => {
    const html = withCopies(page(sheet), [
      "quadruplicate",
      "duplicate",
      "original",
      "triplicate",
    ]);
    expect(
      [...html.matchAll(/sheet-copy">([^<]+)</g)].map((m) => m[1]),
    ).toEqual(["Original Copy", "Duplicate", "Triplicate", "Quadruplicate"]);
  });

  it("falls back to the original alone when nothing is chosen", () => {
    const html = withCopies(page(sheet), []);
    expect(html.match(/<section class="doc-sheet/g)).toHaveLength(1);
    expect(html).toContain("Original Copy");
  });

  it("leaves a page without a sheet alone", () => {
    expect(withCopies(page("<p>hi</p>"), ["original"])).toBe(page("<p>hi</p>"));
  });
});

describe("saved copies", () => {
  beforeEach(() => window.localStorage.clear());

  it("starts with Original and Duplicate", () => {
    expect(getSavedCopies()).toEqual(DEFAULT_COPIES);
    expect(DEFAULT_COPIES).toEqual(["original", "duplicate"]);
  });

  it("remembers the last choice, in printing order", () => {
    saveCopies(["quadruplicate", "original"]);
    expect(getSavedCopies()).toEqual(["original", "quadruplicate"]);
  });

  it("ignores an unreadable or empty saved choice", () => {
    window.localStorage.setItem("altrex.documents.copies", "not json");
    expect(getSavedCopies()).toEqual(DEFAULT_COPIES);
    window.localStorage.setItem("altrex.documents.copies", '["nope"]');
    expect(getSavedCopies()).toEqual(DEFAULT_COPIES);
  });

  it("orders and de-duplicates", () => {
    expect(orderCopies(["duplicate", "original", "duplicate"])).toEqual([
      "original",
      "duplicate",
    ]);
  });
});
