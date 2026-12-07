/**
 * `grid-template-columns` value for a form grid that shows at most `columns`
 * columns and folds to fewer (down to one) as its container narrows, so forms
 * stay usable on low-resolution or zoomed screens.
 *
 * Sizes are in rem so they follow the user's font size. Each column is at
 * least `minRem` wide; `gap` must match the grid's `gap` so the column cap is
 * exact. Fields spanning `1 / -1` still span the full row.
 */
export const FORM_GAP = "var(--form-gap)";

export function fluidColumns(
  columns: number,
  gap: string = FORM_GAP,
  minRem = 11,
): string {
  if (columns <= 1) return "minmax(0, 1fr)";
  const capped = `calc((100% - ${columns - 1} * ${gap}) / ${columns})`;
  return `repeat(auto-fit, minmax(min(100%, max(${minRem}rem, ${capped})), 1fr))`;
}
