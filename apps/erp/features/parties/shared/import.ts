/**
 * Customer / vendor import through the backend
 * (/api/party/{customers,vendors}/import, /import/template, /export).
 * The backend reads and checks the sheet; this lists the template's
 * columns for the dialog's help text.
 */

import { endpoints } from "@/lib/api/endpoints";
import type { PartyType } from "./types";

export const PARTY_IMPORT_COLUMNS: { header: string; required?: boolean }[] = [
  { header: "Party Name", required: true },
  { header: "Phone" },
  { header: "Email" },
  { header: "GST No" },
  { header: "PAN No" },
  { header: "Website" },
  { header: "Currency" },
  { header: "Opening Balance" },
  { header: "Notes" },
  { header: "Address Type" },
  { header: "Address Label" },
  { header: "Attention To" },
  { header: "Address Phone" },
  { header: "Address Line 1" },
  { header: "Address Line 2" },
  { header: "Country" },
  { header: "State" },
  { header: "City" },
  { header: "Pincode" },
  { header: "Contact Name" },
  { header: "Contact Phone" },
  { header: "Contact Email" },
];

/** The import, template and export addresses for customers or vendors. */
export function partyFileEndpoints(type: PartyType) {
  return type === "customer"
    ? {
        importUrl: endpoints.party.customersImport,
        templateUrl: endpoints.party.customersImportTemplate,
        exportUrl: endpoints.party.customersExport,
      }
    : {
        importUrl: endpoints.party.vendorsImport,
        templateUrl: endpoints.party.vendorsImportTemplate,
        exportUrl: endpoints.party.vendorsExport,
      };
}
