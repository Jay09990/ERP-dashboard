/** A table row to place: its text lines, and whether the next row must follow it on the same page. */
export type PlanRow = { lines: number; keepWithNext: boolean };

/** Part of a row on a page: text lines `from` up to, not including, `to`. */
export type PlanPart = { index: number; from: number; to: number };

/** Longest run of headings kept together, so a page is never left half empty. */
const MAX_CHAIN = 5;

/**
 * Puts rows on pages. Heights are in text lines plus `padding` per row.
 * A row moves to the next page rather than being cut, a heading is never
 * left as the last thing on a page, and only a row taller than a whole page
 * is split, between two lines.
 */
export function planBoqPages(
  rows: PlanRow[],
  firstPage: number,
  otherPages: number,
  padding: number,
): PlanPart[][] {
  const pages: PlanPart[][] = [[]];
  let left = firstPage;
  const turn = () => {
    pages.push([]);
    left = otherPages;
  };
  const heightOf = (index: number) => rows[index].lines + padding;

  for (let i = 0; i < rows.length; i++) {
    const height = heightOf(i);
    // What has to fit below this point for the row to stay on this page.
    let needed = height;
    for (
      let j = i;
      j < i + MAX_CHAIN && rows[j].keepWithNext && j + 1 < rows.length;
      j++
    )
      needed += heightOf(j + 1);
    if (needed > otherPages) needed = Math.min(height, otherPages);

    const onPage = pages[pages.length - 1];
    if (needed > left && onPage.length > 0) turn();

    let from = 0;
    while (from < rows[i].lines) {
      const room = Math.max(1, Math.floor(left - padding));
      const to = Math.min(rows[i].lines, from + room);
      pages[pages.length - 1].push({ index: i, from, to });
      left -= to - from + padding;
      from = to;
      if (from < rows[i].lines) turn();
    }
  }
  return pages;
}
