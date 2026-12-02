/**
 * `grid-template-columns` value for a form grid that shows at most `columns`
 * columns and folds to fewer (down to one) as its container narrows, so forms
 * stay usable on low-resolution or zoomed screens.
 *
 * Each column is at least `minPx` wide; `gapPx` must match the grid's `gap`
 * so the column cap is exact. Fields spanning `1 / -1` still span the full row.
 */
export function fluidColumns(columns: number, gapPx = 12, minPx = 200): string {
  if (columns <= 1) return "minmax(0, 1fr)";
  const capped = `calc((100% - ${(columns - 1) * gapPx}px) / ${columns})`;
  return `repeat(auto-fit, minmax(min(100%, max(${minPx}px, ${capped})), 1fr))`;
}
