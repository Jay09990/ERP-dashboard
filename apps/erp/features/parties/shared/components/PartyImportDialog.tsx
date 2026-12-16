"use client";

import { ExcelImportDialog } from "@/components/shared/ExcelImportDialog";
import { PARTY_IMPORT_COLUMNS, partyFileEndpoints } from "../import";
import type { PartyType } from "../types";

/**
 * Add customers or vendors from an Excel (.xlsx) or CSV file through the
 * backend: it is checked first (nothing saved), then imported.
 */
export function PartyImportDialog({
  type,
  onClose,
}: {
  type: PartyType;
  onClose: () => void;
}) {
  const { importUrl, templateUrl } = partyFileEndpoints(type);
  const noun = type === "customer" ? "customer" : "vendor";
  return (
    <ExcelImportDialog
      onClose={onClose}
      config={{
        noun,
        plural: `${noun}s`,
        importUrl,
        templateUrl,
        templateFileName: `${noun}_import_template.xlsx`,
        queryKeys: [[`${noun}s`]],
        columns: PARTY_IMPORT_COLUMNS,
        note: (
          <>
            Each row adds a {noun} with its address and contact person.{" "}
            <strong>Country</strong>, <strong>State</strong> and{" "}
            <strong>City</strong> are matched by name or code,{" "}
            <strong>Currency</strong> by code (e.g. INR). A blank Address Type
            means both billing and shipping; a blank Opening Balance is 0.
          </>
        ),
        templateHint: `Fill in one row per ${noun} under the template’s headings.`,
      }}
    />
  );
}
