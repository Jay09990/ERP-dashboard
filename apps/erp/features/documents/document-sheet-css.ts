/**
 * Styles for a printed sales or purchase document (quotation, order,
 * invoice, note), shared by the PDF print template and the on-screen
 * preview so both look the same. Everything is scoped to `.doc-sheet` and
 * sized in em from the sheet's base size, so the preview scales with it.
 *
 * Built for black-and-white printing: a white page, dark text, navy rules
 * and no filled boxes. The Altrex orange is used once, under the title.
 *
 * The font is Fira Sans, served from /fonts/fira-sans (SIL OFL 1.1).
 */

/** @font-face rules; `origin` makes the URLs absolute for the print window. */
export function documentSheetFonts(origin = "") {
  const face = (weight: number, style: "normal" | "italic", file: string) =>
    `@font-face { font-family: "Fira Sans"; font-style: ${style}; font-weight: ${weight}; font-display: swap; src: url("${origin}/fonts/fira-sans/fira-sans-latin-${file}.woff2") format("woff2"); }`;
  return [
    face(400, "normal", "400-normal"),
    face(400, "italic", "400-italic"),
    face(600, "normal", "600-normal"),
    face(700, "normal", "700-normal"),
  ].join("\n");
}

export const DOCUMENT_SHEET_CSS = `
.doc-sheet {
  --sheet-ink: #0f1b2d;
  --sheet-navy: #00336c;
  --sheet-accent: #ff6b00;
  --sheet-text: #26344a;
  --sheet-muted: #4a5568;
  display: flex;
  flex-direction: column;
  gap: 1.65em;
  color: var(--sheet-ink);
  background: #ffffff;
  font-family: "Fira Sans", "Segoe UI", Arial, sans-serif;
  font-size: 11px;
  line-height: 1.35;
  text-align: left;
}
.doc-sheet *, .doc-sheet *::before, .doc-sheet *::after { box-sizing: border-box; }
.doc-sheet b { font-weight: 600; }
.doc-sheet p { margin: 0; }
.doc-sheet .sheet-label { color: var(--sheet-muted); font-size: 1em; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; }

/* Header: the company's logo (or name) and details, the title on the right. */
.doc-sheet .sheet-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 2.2em; padding-bottom: 1.1em; border-bottom: 2px solid var(--sheet-navy); }
.doc-sheet .sheet-seller { display: flex; flex-direction: column; gap: 0.45em; min-width: 0; }
.doc-sheet .sheet-logo { display: block; height: 4.7em; max-width: 20em; object-fit: contain; object-position: left center; margin-bottom: 0.25em; }
.doc-sheet .sheet-company { color: var(--sheet-navy); font-size: 1.82em; font-weight: 700; line-height: 1.2; }
.doc-sheet .sheet-addr { color: var(--sheet-text); font-size: 1.14em; line-height: 1.4; }
.doc-sheet .sheet-ids { font-size: 1.14em; font-weight: 600; }
.doc-sheet .sheet-ids .dot { color: var(--sheet-muted); padding: 0 0.45em; font-weight: 400; }
/* A line break may fall after any dot, so the line wraps part by part. */
.doc-sheet .sheet-ids .dot::after { content: "\\200B"; }
.doc-sheet .sheet-titleblock { display: flex; flex-direction: column; align-items: flex-end; gap: 0.2em; flex-shrink: 0; text-align: right; }
.doc-sheet .sheet-copy { color: var(--sheet-muted); font-size: 1em; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; }
.doc-sheet .sheet-title { color: var(--sheet-navy); font-size: 2.73em; font-weight: 700; letter-spacing: -0.01em; line-height: 1.15; padding-bottom: 0.12em; border-bottom: 3px solid var(--sheet-accent); }

/* Brand-right header: the company's name and details on the left; logo,
   title and copy name on the right, each block flush with its own edge. */
.doc-sheet .sheet-brand { display: flex; flex-direction: column; align-items: flex-end; gap: 0.35em; flex-shrink: 0; text-align: right; }
.doc-sheet .sheet-brand .sheet-logo { object-position: right center; }
.doc-sheet .sheet-brand .sheet-logo { margin-bottom: 0.5em; }
.doc-sheet .sheet-brand .sheet-copy { margin-top: 0.25em; }
/* The two blocks share one centre line, so neither sits higher. */
.doc-sheet .sheet-head.brand-right { align-items: center; }
.doc-sheet .sheet-head.brand-right .sheet-seller { align-items: flex-start; text-align: left; max-width: 60%; }

/* Key facts: number, dates, references, place of supply, in one row. */
.doc-sheet .sheet-facts { display: flex; padding-bottom: 1.1em; border-bottom: 1px solid var(--sheet-navy); }
.doc-sheet .sheet-fact { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 0.3em; padding: 0 0.6em 0 1.1em; border-left: 1px solid var(--sheet-navy); }
.doc-sheet .sheet-fact:first-child { padding-left: 0; border-left: 0; }
.doc-sheet .sheet-fact-value { font-size: 1.36em; font-weight: 600; overflow-wrap: anywhere; }

/* Parties */
.doc-sheet .sheet-parties { display: grid; grid-template-columns: 1fr 1fr; gap: 2.9em; }
.doc-sheet .sheet-party { display: flex; flex-direction: column; gap: 0.3em; padding-left: 1.1em; border-left: 1px solid var(--sheet-navy); }
.doc-sheet .sheet-party .sheet-label { color: var(--sheet-navy); }
.doc-sheet .sheet-party-name { font-size: 1.45em; font-weight: 600; }
.doc-sheet .sheet-party p { color: var(--sheet-text); font-size: 1.14em; line-height: 1.4; }
.doc-sheet .sheet-party p.strong { color: var(--sheet-ink); font-weight: 600; }
/* A5: Ship To only when it differs from Bill To. */
.doc-sheet.fmt-a5 .sheet-ship.same-as-billing { display: none; }
.doc-sheet.fmt-a5 .sheet-parties:has(.same-as-billing) { grid-template-columns: 1fr; }

/* Line items */
.doc-sheet table.sheet-lines { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 1.18em; }
.doc-sheet table.sheet-lines th { padding: 0.65em 0.35em; color: var(--sheet-navy); background: transparent; font-size: 0.846em; font-weight: 700; letter-spacing: 0.04em; line-height: 1.2; text-align: right; text-transform: uppercase; vertical-align: bottom; border: 0; border-top: 2px solid var(--sheet-navy); border-bottom: 2px solid var(--sheet-navy); }
.doc-sheet table.sheet-lines th.left { text-align: left; }
.doc-sheet table.sheet-lines td { padding: 0.75em 0.35em; color: inherit; background: transparent; vertical-align: top; border: 0; border-bottom: 1px solid var(--sheet-navy); }
.doc-sheet .sno { text-align: left; }
.doc-sheet .item-name { font-weight: 600; }
.doc-sheet .item-desc { margin-top: 0.15em; color: var(--sheet-muted); font-size: 0.92em; line-height: 1.3; white-space: pre-line; }
.doc-sheet .num { text-align: right; white-space: nowrap; }
/* Columns keep fixed widths (see lineColumnWidths): whatever doesn't fit
   wraps onto more lines, so rows grow down the page, never across it. */
.doc-sheet table.sheet-lines th,
.doc-sheet table.sheet-lines td { overflow-wrap: anywhere; word-break: normal; }
.doc-sheet table.sheet-lines td.num { white-space: normal; }
.doc-sheet td.amount { font-weight: 600; }
.doc-sheet .sub { color: var(--sheet-muted); font-size: 0.85em; }
.doc-sheet .empty { padding: 1.8em 0.5em; text-align: center; color: var(--sheet-muted); }

/* Amount in words and bank details beside the totals. */
/* It sits at the foot of the (last) page with the terms and signature under
   it, however much room the items leave. */
.doc-sheet .sheet-summary { display: grid; grid-template-columns: 1fr 26.4em; gap: 3.6em; align-items: start; margin-top: auto; }
.doc-sheet .sheet-summary-left { display: flex; flex-direction: column; gap: 1.45em; }
.doc-sheet .sheet-words { margin-top: 0.3em; font-size: 1.27em; font-weight: 600; }
.doc-sheet .sheet-bank { margin-top: 0.3em; font-size: 1.18em; line-height: 1.5; }
.doc-sheet .sheet-totals { display: flex; flex-direction: column; gap: 0.35em; }
.doc-sheet .sheet-total-row { display: flex; justify-content: space-between; gap: 1em; color: var(--sheet-text); font-size: 1.27em; }
.doc-sheet .sheet-total-row span:last-child { color: var(--sheet-ink); white-space: nowrap; }
.doc-sheet .sheet-grand { display: flex; justify-content: space-between; align-items: center; gap: 1em; margin-top: 0.45em; padding: 0.7em 0; color: var(--sheet-navy); border-top: 2px solid var(--sheet-navy); border-bottom: 2px solid var(--sheet-navy); }
.doc-sheet .sheet-grand span { font-size: 1.45em; font-weight: 700; }
.doc-sheet .sheet-grand strong { font-size: 2em; font-weight: 700; white-space: nowrap; }

/* Terms and signature, at the foot of the page. The terms start level with
   the "For company" line; with no terms the signature still sits right. */
.doc-sheet .sheet-bottom { display: flex; justify-content: space-between; align-items: flex-start; gap: 3.6em; margin-top: auto; padding-top: 1.1em; border-top: 1px solid var(--sheet-navy); }
.doc-sheet .sheet-summary ~ .sheet-bottom { margin-top: 0; }
.doc-sheet .terms p { margin-top: 0.3em; color: var(--sheet-text); font-size: 1.09em; line-height: 1.5; }
.doc-sheet .sig { margin-left: auto; display: flex; flex-direction: column; align-items: flex-end; flex-shrink: 0; text-align: right; }
.doc-sheet .sig-for { font-size: 1.18em; font-weight: 600; }
.doc-sheet .sig-space { width: 16.4em; height: 3.6em; }
.doc-sheet .sig img { display: block; max-width: 16.4em; height: 3.6em; object-fit: contain; object-position: right bottom; }
.doc-sheet .sig-line { width: 16.4em; padding-top: 0.45em; border-top: 1px solid var(--sheet-ink); color: var(--sheet-text); font-size: 1.09em; }
.doc-sheet .sigs { display: flex; justify-content: space-between; width: 100%; }
.doc-sheet .sigs .sig { margin-left: 0; align-items: flex-start; text-align: left; }
.doc-sheet .sigs .sig:last-child { align-items: flex-end; text-align: right; }

/* A5 is half a page: tighter spacing so a short document fits on one. */
.doc-sheet.fmt-a5 { gap: 1.1em; }
.doc-sheet.fmt-a5 .sheet-head,
.doc-sheet.fmt-a5 .sheet-facts { padding-bottom: 0.8em; }
.doc-sheet.fmt-a5 .sheet-logo { height: 4em; }
.doc-sheet.fmt-a5 table.sheet-lines td { padding-top: 0.55em; padding-bottom: 0.55em; }
.doc-sheet.fmt-a5 .sheet-bottom { padding-top: 0.8em; }
.doc-sheet.fmt-a5 .sig-space,
.doc-sheet.fmt-a5 .sig img { height: 2.8em; }

/* Each copy (Original Copy, Duplicate...) prints on a page of its own. */
.doc-sheet + .doc-sheet { break-before: page; page-break-before: always; }
/* Printing: rows, totals and signatures never split across pages, and the
   item table's headings repeat on each page it runs onto. */
.doc-sheet .sheet-lines thead { display: table-header-group; }
.doc-sheet .sheet-lines tr,
.doc-sheet .sheet-head,
.doc-sheet .sheet-parties,
.doc-sheet .sheet-summary,
.doc-sheet .sig,
.doc-sheet .sigs { break-inside: avoid; page-break-inside: avoid; }
`;
