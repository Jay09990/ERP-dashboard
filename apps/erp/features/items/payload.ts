import type { ItemValues } from "./schema";

const numberOrNull = (value: unknown) =>
  value === undefined || value === null || value === "" ? null : Number(value);

const valueAsString = (value: number | string | undefined, fallback: string) =>
  value === undefined || value === "" ? fallback : String(value);

/** The item create/update body the backend expects (form and bulk import). */
export function toItemPayload(values: ItemValues) {
  return {
    item_name: values.item_name,
    item_description: values.item_description ?? "",
    item_specification: values.item_specification ?? "",
    item_type: numberOrNull(values.item_type),
    // The backend field is spelled "perent".
    item_perent_category: numberOrNull(values.item_parent_category),
    item_category: numberOrNull(values.item_category),
    hsn_code: values.hsn_code ?? "",
    unit_id: numberOrNull(values.unit_id),
    conv_unit_id: numberOrNull(values.conv_unit_id),
    sales_currency_id: numberOrNull(values.sales_currency_id),
    sales_qty: valueAsString(values.sales_qty, "1"),
    sales_convert_qty: valueAsString(values.sales_convert_qty, "1"),
    sales_rate: valueAsString(values.sales_rate, "0"),
    sales_conv_rate: valueAsString(values.sales_conv_rate, "0"),
    purchase_currency_id: numberOrNull(values.purchase_currency_id),
    purchase_qty: valueAsString(values.purchase_qty, "1"),
    purchase_convert_qty: valueAsString(values.purchase_convert_qty, "1"),
    purchase_rate: valueAsString(values.purchase_rate, "0"),
    purchase_conv_rate: valueAsString(values.purchase_conv_rate, "0"),
    tax_id: numberOrNull(values.tax_id),
    status: values.status,
  };
}
