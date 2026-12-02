import { extractRecords } from "@/features/dashboard/utils";

export type Option = { label: string; value: string };

type Row = Record<string, unknown>;

const first = (row: Row, keys: string[]) => {
  for (const key of keys) {
    const value = row[key];
    if (value != null && value !== "") return value;
  }
  return undefined;
};

/** Dropdown options from any master list response. */
export function toOptions(
  data: unknown,
  idKeys: string[],
  label: string[] | ((row: Row) => string),
): Option[] {
  return extractRecords(data).flatMap((row) => {
    const id = first(row, [...idKeys, "id"]);
    if (id == null) return [];
    const text =
      typeof label === "function"
        ? label(row)
        : String(first(row, label) ?? `#${id}`);
    return [{ value: String(id), label: text }];
  });
}

/**
 * Table cell for a foreign key: the name the backend joined in, else the
 * option label, else the raw id.
 */
export function lookupLabel(
  row: Row,
  nameKey: string,
  idKey: string,
  options: Option[],
): string {
  const name = row[nameKey];
  if (name != null && name !== "") return String(name);
  const id = row[idKey];
  if (id == null || id === "") return "—";
  return options.find((o) => o.value === String(id))?.label ?? `#${id}`;
}
