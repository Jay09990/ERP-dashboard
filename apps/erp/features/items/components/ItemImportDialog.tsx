"use client";

import { ExcelImportDialog } from "@/components/shared/ExcelImportDialog";
import { endpoints } from "@/lib/api/endpoints";
import { IMPORT_COLUMNS, IMPORT_MAX_ROWS } from "../import";

/**
 * Create and update items from an Excel (.xlsx) or CSV file. A blank Item
 * Code makes a new item; an existing code updates that item.
 */
export function ItemImportDialog({ onClose }: { onClose: () => void }) {
  return (
    <ExcelImportDialog
      onClose={onClose}
      config={{
        noun: "item",
        plural: "items",
        description:
          "Create or update many items at once from an Excel or CSV file.",
        importUrl: endpoints.items.itemsImport,
        templateUrl: endpoints.items.itemsImportTemplate,
        templateFileName: "item_import_template.xlsx",
        queryKeys: [["items"]],
        columns: IMPORT_COLUMNS,
        maxRows: IMPORT_MAX_ROWS,
        note: (
          <>
            Leave <strong>Item Code</strong> blank to add a new item; its code
            is generated. Fill in an existing code to update that item (needs
            permission to edit items) — columns left out of the file keep their
            current values. Export, edit in Excel and import the same file back.
          </>
        ),
        templateHint:
          "It has dropdowns for item types, categories, units, currencies and taxes, and an instructions sheet.",
      }}
    />
  );
}
