import { extractRecords } from "@/features/dashboard/utils";
import { endpoints } from "@/lib/api/endpoints";

export type SetupStep = {
  id: string;
  label: string;
  href: string;
  endpoint: string;
  /** What this unlocks, shown so the order makes sense. */
  unlocks: string;
  isDone: (data: unknown) => boolean;
};

const hasRecords = (data: unknown) => extractRecords(data).length > 0;

const truthy = (value: unknown) =>
  value === true || value === 1 || value === "true" || value === "1";

/** First object in a detail payload, whatever it is wrapped in. */
function firstRecord(data: unknown): Record<string, unknown> | null {
  if (!data || typeof data !== "object") return null;
  if (Array.isArray(data)) return (data[0] as Record<string, unknown>) ?? null;
  const record = data as Record<string, unknown>;
  if ("company_name" in record) return record;
  for (const nested of Object.values(record)) {
    const found = firstRecord(nested);
    if (found) return found;
  }
  return null;
}

/**
 * The minimum a new company needs before documents work, in the order the
 * screens depend on each other.
 */
export const SETUP_STEPS: SetupStep[] = [
  {
    id: "profile",
    label: "Company profile with address",
    href: "/profile",
    endpoint: endpoints.auth.profile,
    unlocks: "Printed documents and invoices",
    isDone: (data) => {
      const profile = firstRecord(data);
      return Boolean(profile?.company_name && profile?.address_line1);
    },
  },
  {
    id: "fy",
    label: "Current financial year",
    href: "/masters/financial-years",
    endpoint: endpoints.masters.financialYears,
    unlocks: "Document numbering",
    isDone: (data) =>
      extractRecords(data).some(
        (row) => truthy(row.is_current) || truthy(row.is_active),
      ),
  },
  {
    id: "series",
    label: "Document series",
    href: "/masters/document-series",
    endpoint: endpoints.masters.documentSeries,
    unlocks: "Quotation, order and invoice numbers",
    isDone: hasRecords,
  },
  {
    id: "currency",
    label: "Currency",
    href: "/masters/currencies",
    endpoint: endpoints.masters.currency,
    unlocks: "Items and every document",
    isDone: hasRecords,
  },
  {
    id: "taxes",
    label: "Taxes",
    href: "/masters/taxes",
    endpoint: endpoints.masters.taxTypes,
    unlocks: "Tax on document lines",
    isDone: hasRecords,
  },
  {
    id: "uom",
    label: "Units of measure",
    href: "/masters/uom",
    endpoint: endpoints.masters.uom,
    unlocks: "Items",
    isDone: hasRecords,
  },
  {
    id: "terms",
    label: "Payment terms",
    href: "/masters/payment-terms",
    endpoint: endpoints.masters.paymentTerms,
    unlocks: "Orders and invoices",
    isDone: hasRecords,
  },
  {
    id: "items",
    label: "Items",
    href: "/items",
    endpoint: endpoints.items.items,
    unlocks: "Document lines and stock",
    isDone: hasRecords,
  },
  {
    id: "customers",
    label: "Customers",
    href: "/parties/customers",
    endpoint: endpoints.party.customers,
    unlocks: "Sales documents and projects",
    isDone: hasRecords,
  },
  {
    id: "vendors",
    label: "Vendors",
    href: "/parties/vendors",
    endpoint: endpoints.party.vendors,
    unlocks: "Purchase orders",
    isDone: hasRecords,
  },
  {
    id: "warehouse",
    label: "Warehouse",
    href: "/inventory/warehouses",
    endpoint: endpoints.inventory.warehouse,
    unlocks: "Goods receipts and stock",
    isDone: hasRecords,
  },
];
