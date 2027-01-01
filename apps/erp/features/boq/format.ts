const money = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const quantity = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});

export const formatMoney = (value: number | string | null | undefined) =>
  value === null || value === undefined || value === ""
    ? ""
    : money.format(Number(value));

/** "R.O.", the quantity, or blank for a heading. */
export const formatQuantity = (row: {
  quantity: string;
  is_rate_only: boolean;
}) =>
  row.is_rate_only
    ? "R.O."
    : row.quantity.trim() === ""
      ? ""
      : quantity.format(Number(row.quantity));

/** "2026-08-25" → "25.08.2026", as the client writes dates. */
export function formatBoqDate(value: string | null | undefined): string {
  const match = String(value ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : "";
}

export const revisionLabel = (revision: number | string | undefined) =>
  `R${revision ?? 0}`;
