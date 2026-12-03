import { useEffect } from "react";

type CurrencyRow = Record<string, unknown>;

/** The id of Indian Rupee in a currency master list, if present. */
export function inrCurrencyId(rows: unknown): string | null {
  const list: CurrencyRow[] = Array.isArray(rows)
    ? rows
    : Array.isArray((rows as { data?: unknown })?.data)
      ? (rows as { data: CurrencyRow[] }).data
      : [];
  const inr = list.find((row) => {
    const code = String(
      row.currency_code ?? row.currencyCode ?? row.code ?? "",
    ).toUpperCase();
    const name = String(row.currency_name ?? row.name ?? "").toLowerCase();
    return code === "INR" || name.includes("indian rupee");
  });
  const id = inr?.currency_id ?? inr?.currencyId ?? inr?.id;
  return id == null ? null : String(id);
}

/**
 * Selects INR in an empty currency field once the currency list loads, so
 * new records default to rupees instead of the first currency in the list.
 */
export function useDefaultInr(
  currencies: unknown,
  value: unknown,
  set: (id: string) => void,
  enabled = true,
) {
  const inr = inrCurrencyId(currencies);
  const empty = value == null || value === "";
  useEffect(() => {
    if (enabled && empty && inr) set(inr);
  }, [enabled, empty, inr, set]);
}
