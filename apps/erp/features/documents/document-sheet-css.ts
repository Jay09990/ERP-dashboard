/**
 * Styles for a printed sales or purchase document (quotation, order,
 * invoice, note), shared by the PDF print template and the on-screen
 * preview so both look the same. Everything is scoped to `.doc-sheet` and
 * sized in em from the sheet's base size, so the preview scales with it.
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
  --sheet-brand: #2c5f82;
  --sheet-heading: #24384d;
  --sheet-link: #2a6ea6;
  --sheet-text: #212529;
  --sheet-rule: #d9dee3;
  color: var(--sheet-text);
  background: #ffffff;
  font-family: "Fira Sans", "Segoe UI", Arial, sans-serif;
  font-size: 11px;
  line-height: 1.3;
  text-align: left;
}
.doc-sheet *, .doc-sheet *::before, .doc-sheet *::after { box-sizing: border-box; }
.doc-sheet b { font-weight: 600; }
.doc-sheet p { margin: 0; }

/* Company, title block and parties share one grid; each paper format
   arranges it (fmt-a4-portrait, fmt-a4-landscape, fmt-a5). */
.doc-sheet .sheet-top { display: grid; grid-template-columns: 1fr 50%; column-gap: 1.1em; align-items: start; grid-template-areas: "company title" "parties parties"; }
.doc-sheet .sheet-header { display: contents; }
.doc-sheet .sheet-header > :first-child { grid-area: company; }
.doc-sheet .sheet-header > :last-child { grid-area: title; }
.doc-sheet .sheet-logo { display: block; max-height: 4.75em; max-width: 20em; object-fit: contain; margin-bottom: 0.9em; }
.doc-sheet .sheet-company { color: var(--sheet-heading); font-size: 1.273em; font-weight: 600; margin-bottom: 0.15em; }
.doc-sheet .sheet-title { display: flex; justify-content: space-between; align-items: baseline; gap: 0.6em; color: var(--sheet-heading); font-size: 1.818em; font-weight: 600; line-height: 1.2; margin-bottom: 0.2em; }
.doc-sheet .sheet-copy { color: #6c757d; font-size: 0.818em; font-weight: 600; text-align: right; }
.doc-sheet .sheet-amount { display: flex; justify-content: space-between; align-items: center; gap: 0.75em; padding: 0.3em 0.9em; margin-bottom: 0.6em; background: var(--sheet-brand); color: #ffffff; font-size: 1.182em; }
.doc-sheet .sheet-meta { display: grid; grid-template-columns: 41% 59%; row-gap: 0.1em; }
.doc-sheet .sheet-meta span { text-align: right; }

.doc-sheet .sheet-parties { grid-area: parties; display: grid; grid-template-columns: 1fr 1fr; gap: 2.2em; margin: 1.45em 0 0.55em; }

/* A4 landscape: company | Bill To over Ship To | title, in one band. */
.doc-sheet.fmt-a4-landscape .sheet-top { grid-template-columns: 1.15fr 1.15fr 1fr; column-gap: 2.2em; grid-template-areas: "company parties title"; margin-bottom: 0.9em; }
.doc-sheet.fmt-a4-landscape .sheet-parties { grid-template-columns: 1fr; gap: 1.1em; margin: 0; }
/* A5: the same band, narrower; Ship To only when it differs from Bill To. */
.doc-sheet.fmt-a5 .sheet-top { grid-template-columns: 1.15fr 1.15fr 1fr; column-gap: 1.6em; grid-template-areas: "company parties title"; margin-bottom: 0.9em; }
.doc-sheet.fmt-a5 .sheet-parties { grid-template-columns: 1fr; gap: 0.9em; margin: 0; }
.doc-sheet.fmt-a5 .sheet-ship.same-as-billing { display: none; }
.doc-sheet.fmt-a5 .sheet-logo { max-width: 100%; }
/* In the band, the parties start level with the company name (below the logo). */
.doc-sheet.fmt-a4-landscape .sheet-top:has(.sheet-logo) .sheet-parties,
.doc-sheet.fmt-a5 .sheet-top:has(.sheet-logo) .sheet-parties { padding-top: 5.65em; }
.doc-sheet.fmt-a5 .sheet-title { font-size: 1.5em; }
.doc-sheet .sheet-party-title { font-weight: 600; }
.doc-sheet .sheet-party-name { color: var(--sheet-heading); font-size: 1.182em; font-weight: 600; margin-bottom: 0.1em; }

.doc-sheet table.sheet-lines { width: 100%; border-collapse: collapse; font-size: 1em; }
.doc-sheet table.sheet-lines th { background: var(--sheet-brand); color: #ffffff; font-size: 1.091em; font-weight: 600; line-height: 1.1; padding: 0.42em 0.5em; text-align: right; vertical-align: top; text-transform: none; letter-spacing: 0; border: 0; }
.doc-sheet table.sheet-lines th small { display: block; font-size: 0.625em; font-weight: 600; }
.doc-sheet table.sheet-lines th.left { text-align: left; }
.doc-sheet table.sheet-lines th.center { text-align: center; vertical-align: middle; }
.doc-sheet table.sheet-lines td { padding: 0.27em 0.55em; vertical-align: top; border: 0; border-left: 1px solid var(--sheet-rule); background: transparent; color: inherit; }
.doc-sheet table.sheet-lines td:first-child { border-left: 0; }
.doc-sheet table.sheet-lines tr.line:first-child td { padding-top: 0.73em; }
/* The last line row (the totals follow it in the same body) closes the table. */
.doc-sheet table.sheet-lines tr.line:not(:has(+ tr.line)) td { padding-bottom: 1.27em; border-bottom: 1px solid var(--sheet-rule); }
.doc-sheet .sno { text-align: center; font-weight: 600; }
.doc-sheet .item-name { color: var(--sheet-link); font-size: 1.091em; font-weight: 600; }
.doc-sheet .item-desc { margin-top: 0.15em; color: #6c757d; font-size: 0.864em; line-height: 1.2; white-space: pre-line; }
.doc-sheet .num { text-align: right; white-space: nowrap; }
.doc-sheet .sub { font-size: 0.909em; }
.doc-sheet .sub.strong { color: #495057; font-weight: 600; }
.doc-sheet .empty { padding: 1.8em 0.5em; text-align: center; color: #6c757d; }

.doc-sheet table.sheet-lines td.total-gap { border-left: 0; }
/* Bank details sit beside the summary, first line level with its first. */
.doc-sheet table.sheet-lines td.bank { border-left: 0; padding: 1.27em 0 0; vertical-align: top; font-size: 1em; line-height: 1.57; }
.doc-sheet td.bank span { color: var(--sheet-link); font-weight: 600; }
.doc-sheet table.sheet-lines td.total-label { border-left: 0; padding-top: 0.55em; font-size: 0.909em; font-weight: 600; text-align: right; word-spacing: 0.5em; }
.doc-sheet table.sheet-lines td.total-value { padding: 0.55em; border: 1px solid var(--sheet-rule); font-size: 0.864em; font-weight: 600; text-align: right; white-space: nowrap; }
.doc-sheet table.sheet-lines td.summary { border-left: 0; padding: 1.27em 0.55em 0; }
.doc-sheet .sum { display: grid; grid-template-columns: 1fr auto; column-gap: 2em; row-gap: 0.15em; font-size: 1.091em; font-weight: 600; }
.doc-sheet .sum span { text-align: right; white-space: nowrap; }

.doc-sheet .sheet-bottom { display: flex; justify-content: space-between; align-items: flex-end; gap: 2.2em; margin-top: 2.5em; padding-top: 0.9em; border-top: 1px solid #e9ecef; }
.doc-sheet .terms-title { font-size: 1.091em; font-weight: 600; margin-bottom: 0.9em; }
.doc-sheet .terms p { font-size: 0.955em; font-style: italic; line-height: 1.6; }
.doc-sheet .sig { width: 25%; flex-shrink: 0; margin-bottom: 0.73em; padding-top: 6em; }
.doc-sheet .sig img { display: block; max-height: 4.1em; object-fit: contain; margin: 0 0 0.35em auto; }
.doc-sheet .sig-line { padding: 0.9em 0.35em 0; border-top: 1px solid var(--sheet-rule); font-size: 1.091em; font-weight: 600; }
.doc-sheet .sigs { display: flex; justify-content: space-between; width: 100%; }
/* Each copy (Original Copy, Duplicate...) prints on a page of its own. */
.doc-sheet + .doc-sheet { break-before: page; page-break-before: always; }
`;
