/** Item import: the template's columns, for the dialog's help text. */

export const IMPORT_MAX_ROWS = 5000;

/** The template's columns, for the help text. Required ones are marked. */
export const IMPORT_COLUMNS: { header: string; required?: boolean }[] = [
  { header: "Item Code" },
  { header: "Item Name", required: true },
  { header: "Item Type", required: true },
  { header: "Category" },
  { header: "Sub Category" },
  { header: "HSN Code" },
  { header: "Description" },
  { header: "Specification" },
  { header: "Unit", required: true },
  { header: "Conversion Unit", required: true },
  { header: "Sales Currency" },
  { header: "Sales Qty" },
  { header: "Sales Convert Qty" },
  { header: "Sales Rate" },
  { header: "Sales Conv Rate" },
  { header: "Purchase Currency" },
  { header: "Purchase Qty" },
  { header: "Purchase Convert Qty" },
  { header: "Purchase Rate" },
  { header: "Purchase Conv Rate" },
  { header: "Tax" },
  { header: "Status" },
];
