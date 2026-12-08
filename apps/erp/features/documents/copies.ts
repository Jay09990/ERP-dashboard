/**
 * Copies of a printed document: Original, Duplicate, Triplicate and
 * Quadruplicate. Each chosen copy is a page of its own, identical except
 * for the copy name above the document number.
 */

export type CopyKind =
  | "original"
  | "duplicate"
  | "triplicate"
  | "quadruplicate";

export const COPY_KINDS: { id: CopyKind; label: string }[] = [
  { id: "original", label: "Original Copy" },
  { id: "duplicate", label: "Duplicate" },
  { id: "triplicate", label: "Triplicate" },
  { id: "quadruplicate", label: "Quadruplicate" },
];

export const DEFAULT_COPIES: CopyKind[] = ["original", "duplicate"];

const STORAGE_KEY = "altrex.documents.copies";

const isCopyKind = (v: unknown): v is CopyKind =>
  COPY_KINDS.some((k) => k.id === v);

/** Chosen copies in their printing order, without repeats. */
export function orderCopies(copies: readonly CopyKind[]): CopyKind[] {
  return COPY_KINDS.map((k) => k.id).filter((id) => copies.includes(id));
}

export function copyLabel(copy: CopyKind): string {
  return COPY_KINDS.find((k) => k.id === copy)?.label ?? "";
}

/** The copies picked last time in this browser. */
export function getSavedCopies(): CopyKind[] {
  if (typeof window === "undefined") return DEFAULT_COPIES;
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "");
    if (Array.isArray(saved)) {
      const copies = orderCopies(saved.filter(isCopyKind));
      if (copies.length > 0) return copies;
    }
  } catch {
    // nothing saved yet, or unreadable
  }
  return DEFAULT_COPIES;
}

export function saveCopies(copies: readonly CopyKind[]): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(orderCopies(copies)),
    );
  } catch {
    // storage is optional
  }
}

/** Marks where the copy name goes inside a printed sheet. */
export const COPY_LABEL_SLOT = "<!--copy-label-->";

/**
 * Repeats the document's sheet once per copy, each with its copy name, in
 * one HTML page. The sheet is the first `<section class="doc-sheet…">` to
 * its last `</section>`.
 */
export function withCopies(html: string, copies: readonly CopyKind[]): string {
  const start = html.indexOf('<section class="doc-sheet');
  const close = "</section>";
  const end = html.lastIndexOf(close);
  if (start < 0 || end < start) return html;
  const sheet = html.slice(start, end + close.length);
  const ordered = orderCopies(copies);
  const sheets = (ordered.length ? ordered : DEFAULT_COPIES.slice(0, 1))
    .map((copy) =>
      sheet.replace(
        COPY_LABEL_SLOT,
        `<div class="sheet-copy">${copyLabel(copy)}</div>`,
      ),
    )
    .join("\n");
  return html.slice(0, start) + sheets + html.slice(end + close.length);
}
