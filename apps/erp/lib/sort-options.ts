import { compareSortValues } from "@altrex/ui";

/** Fields that name a record, in the order they are tried. */
const NAME_KEYS = [
  "label",
  "party_name",
  "item_name",
  "category_name",
  "item_type_name",
  "employee_name",
  "department_name",
  "designation_name",
  "warehouse_name",
  "role_name",
  "currency_name",
  "country_name",
  "state_name",
  "city_name",
  "uom_name",
  "unit_name",
  "tax_name",
  "bank_name",
  "project_name",
  "full_name",
  "name",
];

/** The text a dropdown option shows for a record. */
export function optionName(option: unknown): unknown {
  if (option === null || typeof option !== "object") return option;
  const record = option as Record<string, unknown>;
  for (const key of NAME_KEYS) {
    const value = record[key];
    if (typeof value === "string" && value.trim() !== "") return value;
  }
  if (typeof record.firstName === "string")
    return `${record.firstName} ${record.lastName ?? ""}`.trim();
  const other = Object.keys(record).find(
    (key) => key.endsWith("_name") && typeof record[key] === "string",
  );
  return other ? record[other] : "";
}

/**
 * A copy of a dropdown's options in A→Z order by what each shows (case
 * ignored, "Item 2" before "Item 10"). Pass `nameOf` when the shown text
 * comes from somewhere else.
 */
export function sortByName<T>(
  options: readonly T[] | null | undefined,
  nameOf: (option: T) => unknown = optionName,
): T[] {
  if (!Array.isArray(options)) return [];
  return [...options].sort((a, b) => compareSortValues(nameOf(a), nameOf(b)));
}
