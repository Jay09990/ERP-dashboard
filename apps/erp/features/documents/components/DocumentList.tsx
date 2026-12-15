"use client";

import { apiClient } from "@/lib/api/client";
import { DOCUMENT_SHEET_CSS, documentSheetFonts } from "../document-sheet-css";
import { endpoints } from "@/lib/api/endpoints";
import { exportToSpreadsheet } from "@/lib/spreadsheet";
import { useSessionStore } from "@/stores/session-store";
import { gstRegime, partyPlace } from "@/features/documents/gst";
import { fetchDocumentParty } from "@/features/documents/document-party";
import {
  type PageFormat,
  getPageFormat,
  pageFormatSpec,
} from "@/features/documents/page-format";
import {
  COPY_LABEL_SLOT,
  type CopyKind,
  getSavedCopies,
  withCopies,
} from "@/features/documents/copies";
import { lineText } from "@/features/documents/line-text";
import {
  fetchMissingLineItems,
  itemDisplayName,
  lineItemId,
} from "@/features/documents/line-items-lookup";
import {
  companyIdParts,
  hasBrandRightHeader,
  sheetFacts,
  sheetTitle,
  taxRowLabel,
  lineColGroupHtml,
} from "@/features/documents/sheet-content";
import {
  canResendForStatus,
  type DocumentStatus,
  documentRecord,
  statusUpdatePayload,
} from "@/features/documents/status-update";
import {
  type ApiErrorInfo,
  apiErrorText,
  describeApiError,
} from "@/lib/api/error-message";
import { DocumentStatusSelect } from "./DocumentStatusSelect";
import {
  downloadDocumentPdf,
  pdfFileName,
  printDocumentHtml,
} from "@/features/documents/pdf-export";
import { pickPartyAddresses } from "@/features/documents/party-addresses";
import {
  TAX_COLUMN_LABEL,
  lineTaxes,
  taxColumns,
  taxTotals,
} from "../tax-columns";
import {
  Button,
  DataTable,
  FilterBar,
  StatusPill,
  compareSortValues,
  statusLabel,
  statusRowClass,
  confirmDialog,
  toast,
} from "@altrex/ui";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpDown,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  FileText,
  FileOutput,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  type SavedDocumentDraft,
  createDocumentDraftId,
  deleteDocumentDraft,
  getDocumentDrafts,
  saveDocumentDraft,
} from "../document-drafts";
import { invoiceApi } from "../api";
import {
  isProformaConverted,
  markProformaConverted,
  proformaToInvoiceSource,
} from "../proforma-convert";
import { DocumentChain } from "./DocumentChain";
import {
  DocumentForm,
  type DocumentFormDraft,
  type DocumentType,
} from "./DocumentForm";
import { DocumentCopiesDialog } from "./DocumentCopiesDialog";
import { DocumentPreviewModal } from "./DocumentPreviewModal";

function extractList(value: any, keys: string[]): any[] {
  if (Array.isArray(value)) return value;

  for (const key of keys) {
    if (Array.isArray(value?.[key])) return value[key];
  }

  for (const key of ["data", "result", "payload", "response"]) {
    if (value?.[key] && value[key] !== value) {
      const nested = extractList(value[key], keys);
      if (nested.length > 0) return nested;
    }
  }

  if (value && typeof value === "object") {
    for (const nestedValue of Object.values(value)) {
      const nested = extractList(nestedValue, keys);
      if (nested.length > 0) return nested;
    }
  }

  return [];
}

// Module-scoped Intl.NumberFormat instances cached to prevent V8 ICU locale initialization overhead and GC churn
const inrDecimalFormatter = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});

const inrCurrencyOneDecimalFormatter = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

// Data extractor helpers defined at module scope to avoid re-creating closures on every component render
function getDocId(doc: any) {
  return (
    doc?.quotation_id ??
    doc?.sales_order_id ??
    doc?.proforma_id ??
    doc?.delivery_challan_id ??
    doc?.invoice_id ??
    doc?.purchase_order_id ??
    doc?.purchase_invoice_id ??
    doc?.credit_note_id ??
    doc?.debit_note_id ??
    doc?.id ??
    ""
  );
}

function getDocNo(doc: any): string {
  return String(
    doc?.invoice_no ??
      doc?.purchase_invoice_no ??
      doc?.pi_no ??
      doc?.quotation_no ??
      doc?.sales_order_no ??
      doc?.proforma_no ??
      doc?.delivery_challan_no ??
      doc?.credit_note_no ??
      doc?.debit_note_no ??
      doc?.doc_no ??
      `#${getDocId(doc)}`,
  );
}

function getDocDate(doc: any): string {
  return String(
    doc?.invoice_date ??
      doc?.pi_date ??
      doc?.quotation_date ??
      doc?.sales_order_date ??
      doc?.proforma_date ??
      doc?.delivery_date ??
      doc?.credit_date ??
      doc?.credit_note_date ??
      doc?.debit_date ??
      doc?.debit_note_date ??
      doc?.purchase_order_date ??
      doc?.created_at ??
      "",
  );
}

function getDocDueDate(doc: any): string {
  return String(
    doc?.due_date ?? doc?.valid_until ?? doc?.expected_delivery_date ?? "",
  );
}

function getDocPartyName(doc: any, names?: Map<string, string>): string {
  const party = doc?.party;
  const partyId = doc?.party_id ?? doc?.customer_id ?? doc?.vendor_id;
  return String(
    doc?.party_name ??
      doc?.company_name ??
      doc?.customer_name ??
      doc?.vendor_name ??
      party?.company_name ??
      party?.party_name ??
      (partyId != null ? names?.get(String(partyId)) : undefined) ??
      "—",
  );
}

const SINGULAR_LABEL: Record<DocumentType, string> = {
  quotation: "Quotation",
  sales_order: "Sales Order",
  proforma: "Proforma Invoice",
  delivery_challan: "Delivery Challan",
  sales_invoice: "Sales Invoice",
  purchase_order: "Purchase Order",
  purchase_invoice: "Purchase Invoice",
  credit_note: "Credit Note",
  debit_note: "Debit Note",
};

const PURCHASE_SIDE = new Set<DocumentType>([
  "purchase_order",
  "purchase_invoice",
  "debit_note",
]);

function getDocTaxAmount(doc: any): number {
  if (doc?.total_tax_amount != null) return Number(doc.total_tax_amount);
  if (Array.isArray(doc?.itemsDetails)) {
    return doc.itemsDetails.reduce(
      (sum: number, i: any) => sum + Number(i.tax_amount || 0),
      0,
    );
  }
  return 0;
}

function getDocGrandTotal(doc: any, precomputedTax?: number): number {
  if (doc?.total_amount != null) return Number(doc.total_amount);
  if (doc?.grand_total != null) return Number(doc.grand_total);
  const sub = Number(doc?.subtotal_amount || 0);
  const tax = precomputedTax ?? getDocTaxAmount(doc);
  return sub + tax;
}

function getDocBalanceDue(doc: any, precomputedGrandTotal?: number): number {
  if (doc?.balance_due != null) return Number(doc.balance_due);
  const total = precomputedGrandTotal ?? getDocGrandTotal(doc);
  const paid = Number(doc?.paid_amount || 0);
  return total - paid;
}

function getDocStats(doc: any): {
  tax: number;
  amount: number;
  balance: number;
} {
  const tax = getDocTaxAmount(doc);
  const amount = getDocGrandTotal(doc, tax);
  const balance = getDocBalanceDue(doc, amount);
  return { tax, amount, balance };
}

export const DOCUMENT_PRINT_CONFIG: Record<
  DocumentType,
  {
    endpoint: (id: string | number) => string;
    keys: string[];
    label: string;
    itemIdKey: string;
    taxRefKey: string;
    refLabel: string;
    dateKey: string;
  }
> = {
  quotation: {
    endpoint: endpoints.documents.quotationDetail,
    keys: ["quotation", "Quotation", "Quotations", "quotations"],
    label: "QUOTE",
    refLabel: "Quote #",
    dateKey: "quotation_date",
    itemIdKey: "quotation_item_id",
    taxRefKey: "quotation_item_id",
  },
  sales_order: {
    endpoint: endpoints.documents.salesOrderDetail,
    keys: ["sales_order", "SalesOrder", "SalesOrders", "salesOrders"],
    label: "SALES ORDER",
    refLabel: "Order #",
    dateKey: "sales_order_date",
    itemIdKey: "sales_order_item_id",
    taxRefKey: "sales_order_item_id",
  },
  proforma: {
    endpoint: endpoints.documents.proformaDetail,
    keys: ["proforma", "Proforma", "Proformas", "proformas"],
    label: "PROFORMA INVOICE",
    refLabel: "Proforma #",
    dateKey: "proforma_date",
    itemIdKey: "proforma_item_id",
    taxRefKey: "proforma_item_id",
  },
  delivery_challan: {
    endpoint: endpoints.documents.deliveryChallanDetail,
    keys: [
      "delivery_challan",
      "DeliveryChallan",
      "DeliveryChallans",
      "delivery_challans",
    ],
    label: "DELIVERY CHALLAN",
    refLabel: "Challan #",
    dateKey: "delivery_date",
    itemIdKey: "delivery_challan_item_id",
    taxRefKey: "delivery_challan_item_id",
  },
  sales_invoice: {
    endpoint: endpoints.documents.invoiceDetail,
    keys: ["invoice", "Invoice", "Invoices", "invoices"],
    label: "TAX INVOICE",
    refLabel: "Invoice #",
    dateKey: "invoice_date",
    itemIdKey: "invoice_item_id",
    taxRefKey: "invoice_item_id",
  },
  purchase_order: {
    endpoint: endpoints.documents.purchaseOrderDetail,
    keys: [
      "purchase_order",
      "PurchaseOrder",
      "PurchaseOrders",
      "purchase_orders",
    ],
    label: "PURCHASE ORDER",
    refLabel: "PO #",
    dateKey: "purchase_order_date",
    itemIdKey: "purchase_order_item_id",
    taxRefKey: "purchase_order_item_id",
  },
  purchase_invoice: {
    endpoint: endpoints.documents.purchaseInvoiceDetail,
    keys: [
      "purchase_invoice",
      "PurchaseInvoice",
      "PurchaseInvoices",
      "purchase_invoices",
      "Invoices",
      "invoices",
    ],
    label: "PURCHASE BILL",
    refLabel: "Bill #",
    dateKey: "purchase_invoice_date",
    itemIdKey: "purchase_invoice_item_id",
    taxRefKey: "purchase_invoice_item_id",
  },
  credit_note: {
    endpoint: endpoints.documents.creditNoteDetail,
    keys: ["credit_note", "CreditNote", "CreditNotes", "credit_notes"],
    label: "CREDIT NOTE",
    refLabel: "Credit Note #",
    dateKey: "credit_note_date",
    itemIdKey: "credit_note_item_id",
    taxRefKey: "credit_note_item_id",
  },
  debit_note: {
    endpoint: endpoints.documents.debitNoteDetail,
    keys: ["debit_note", "DebitNote", "DebitNotes", "debit_notes"],
    label: "DEBIT NOTE",
    refLabel: "Debit Note #",
    dateKey: "debit_note_date",
    itemIdKey: "debit_note_item_id",
    taxRefKey: "debit_note_item_id",
  },
};

/**
 * Validates and sanitizes image URLs or data URIs for HTML output.
 * Ensures the image source uses `http:`, `https:`, or a safe `data:image/...` URI
 * without control characters or HTML entity bypasses.
 */
export function toSafeImageUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  if (
    trimmed
      .split("")
      .some((ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127) ||
    /&#?[a-z0-9]+;/i.test(trimmed)
  ) {
    return null;
  }

  if (/^data:image\/(png|jpeg|jpg|gif|webp|svg\+xml);base64,/i.test(trimmed)) {
    return trimmed;
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    if (/^(javascript|data|vbscript|file|blob|about):/i.test(candidate)) {
      return null;
    }
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

export function numberToWordsIndian(value: number): string {
  const ones = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];
  const tens = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];
  const underThousand = (n: number): string =>
    n < 20
      ? ones[n]
      : n < 100
        ? `${tens[Math.floor(n / 10)]} ${ones[n % 10]}`.trim()
        : `${ones[Math.floor(n / 100)]} Hundred ${underThousand(n % 100)}`.trim();
  const parts: string[] = [];
  const crore = Math.floor(value / 10000000);
  const lakh = Math.floor((value % 10000000) / 100000);
  const thousand = Math.floor((value % 100000) / 1000);
  const remainder = value % 1000;
  if (crore) parts.push(`${underThousand(crore)} Crore`);
  if (lakh) parts.push(`${underThousand(lakh)} Lakh`);
  if (thousand) parts.push(`${underThousand(thousand)} Thousand`);
  if (remainder) parts.push(underThousand(remainder));
  return parts.join(" ") || "Zero";
}

/**
 * "print" opens the browser print dialog; "pdf" builds a PDF file of the
 * chosen paper and downloads it.
 */
type DocumentOutput = "print" | "pdf";

async function printDocument(
  document: any,
  docType: DocumentType,
  format: PageFormat = getPageFormat(),
  output: DocumentOutput = "print",
  copies: CopyKind[] = getSavedCopies(),
) {
  const config = DOCUMENT_PRINT_CONFIG[docType];
  const pageSpec = pageFormatSpec(format);
  const escapeHtml = (value: unknown) =>
    String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  const busyToast = toast.loading(
    output === "pdf"
      ? `Preparing ${config.label} PDF...`
      : `Preparing ${config.label} for printing...`,
  );

  const documentId =
    document.quotation_id ??
    document.sales_order_id ??
    document.proforma_id ??
    document.delivery_challan_id ??
    document.invoice_id ??
    document.purchase_order_id ??
    document.purchase_invoice_id ??
    document.credit_note_id ??
    document.debit_note_id ??
    document.id ??
    "document";
  const partyId =
    document.party_id ?? document.customer_id ?? document.vendor_id;
  // Purchase documents are addressed to a vendor, sales ones to a customer.
  const vendorFirst =
    docType === "purchase_order" ||
    docType === "purchase_invoice" ||
    docType === "debit_note";
  const [
    detail,
    profile,
    listedCustomer,
    uom,
    taxes,
    banks,
    cities,
    states,
    countries,
    itemsRes,
  ] = await Promise.all([
    apiClient.get<any>(config.endpoint(documentId)).catch(() => document),
    apiClient.get<any>(endpoints.auth.profile).catch(() => ({})),
    fetchDocumentParty(partyId, vendorFirst),
    apiClient.get<any>(endpoints.masterDropdown("units")).catch(() => []),
    apiClient.get<any>(endpoints.masterDropdown("tax-types")).catch(() => []),
    apiClient.get<any>(endpoints.masterDropdown("bank")).catch(() => []),
    apiClient.get<any>(endpoints.masterDropdown("city")).catch(() => []),
    apiClient.get<any>(endpoints.masterDropdown("state")).catch(() => []),
    apiClient.get<any>(endpoints.masterDropdown("country")).catch(() => []),
    apiClient.get<any>(endpoints.items.items).catch(() => []),
  ]);

  const quotation =
    documentRecord(detail, config.keys) ??
    extractList(detail, config.keys.concat(["data"]))[0] ??
    detail ??
    document;

  // The list row may not carry the party; then look it up from the detail.
  const detailPartyId =
    quotation.party_id ?? quotation.customer_id ?? quotation.vendor_id;
  const customerData: any =
    Object.keys(listedCustomer).length > 0
      ? listedCustomer
      : await fetchDocumentParty(detailPartyId, vendorFirst);

  // Profile API returns { profile_details: {...}, bank_details: {...} } envelope layout
  const profileObj =
    (profile as any)?.data ??
    (profile as any)?.profile ??
    (profile as any)?.result ??
    profile;
  const profileDetails =
    profileObj?.profile_details ??
    profileObj?.company ??
    profileObj?.profile ??
    profileObj?.data ??
    (profileObj?.company_name ? profileObj : {});
  const bankDetails =
    profileObj?.bank_details ??
    profileObj?.bank ??
    (profileObj?.account_no ? profileObj : {});
  const company: any = {
    ...profileDetails,
    ...bankDetails,
    bank_id: bankDetails?.bank_id ?? profileDetails?.bank_id ?? null,
  };

  const items = Array.isArray(quotation.itemsDetails)
    ? quotation.itemsDetails
    : Array.isArray(quotation.items)
      ? quotation.items
      : [];
  const units = extractList(uom, ["units", "data", "rows"]);
  const taxRows = extractList(taxes, [
    "taxes",
    "taxTypes",
    "tax_types",
    "records",
    "list",
    "data",
    "rows",
  ]);
  const bankRows = extractList(banks, ["banks", "data", "rows"]);
  const cityRows = extractList(cities, ["cities", "data", "rows"]);
  const stateRows = extractList(states, ["states", "data", "rows"]);
  const countryRows = extractList(countries, ["countries", "data", "rows"]);
  // Item masters, for each line's item name and default description.
  const itemById = new Map<string, any>(
    extractList(itemsRes, ["items", "data", "rows"]).map((row: any) => [
      String(row.item_id ?? row.id),
      row,
    ]),
  );
  for (const [id, item] of await fetchMissingLineItems(items, itemById)) {
    itemById.set(id, item);
  }

  const date =
    quotation[config.dateKey] ??
    quotation.debit_date ??
    quotation.debit_note_date ??
    quotation.credit_date ??
    quotation.credit_note_date ??
    quotation.quotation_date ??
    quotation.sales_order_date ??
    quotation.invoice_date ??
    quotation.delivery_date ??
    quotation.created_at ??
    "";
  const validUntil =
    quotation.valid_until ??
    quotation.due_date ??
    quotation.shipping_date ??
    quotation.expected_delivery_date ??
    "";
  const docRefNo =
    quotation.quotation_no ??
    quotation.sales_order_no ??
    quotation.proforma_no ??
    quotation.invoice_no ??
    quotation.purchase_order_no ??
    quotation.purchase_invoice_no ??
    quotation.pi_no ??
    quotation.credit_note_no ??
    quotation.debit_note_no ??
    quotation.doc_no ??
    `#${documentId}`;

  const customerName =
    customerData.party_name ??
    customerData.company_name ??
    customerData.customer_name ??
    customerData.vendor_name ??
    customerData.name ??
    quotation.party_name ??
    quotation.company_name ??
    quotation.vendor_name ??
    quotation.customer_name ??
    document.party_name ??
    document.vendor_name ??
    document.customer_name ??
    "N/A";

  const lookup = (list: any[], id: any) =>
    list.find(
      (entry) =>
        String(
          entry.unit_id ??
            entry.tax_id ??
            entry.bank_id ??
            entry.city_id ??
            entry.state_id ??
            entry.country_id ??
            entry.id,
        ) === String(id),
    ) ?? {};
  const money = (value: any) => inrDecimalFormatter.format(Number(value || 0));
  const qtyText = (value: number) =>
    value.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const pctText = (value: unknown) => String(Number(Number(value).toFixed(2)));
  const fmtDate = (d: string) => {
    try {
      return d
        ? new Date(d).toLocaleDateString("en-GB").replace(/\//g, " - ")
        : "";
    } catch {
      return d ?? "";
    }
  };

  const hasDiscountInItems = items.some(
    (item: any) =>
      Number(item.discount_flat || 0) > 0 ||
      Number(item.discount_percent || 0) > 0,
  );

  // GST regime (company state against the party's), to split plain GST.
  const docRegime = gstRegime(
    partyPlace(company),
    partyPlace(customerData),
    new Map(
      stateRows.map((st: any) => [
        String(st.state_id ?? st.id),
        String(st.state_name ?? st.name ?? ""),
      ]),
    ),
  ).regime;
  const lineData = items.map((item: any, index: number) => {
    const quantity = Number(item.quantity || 0);
    const rate = Number(item.unit_rate ?? item.sales_rate ?? item.rate ?? 0);
    const flatDiscount = Number(item.discount_flat ?? 0);
    const pctDiscount = Number(item.discount_percent ?? 0);
    const grossRate =
      item.total_rate != null ? Number(item.total_rate) : quantity * rate;
    const discAmt =
      flatDiscount > 0 ? flatDiscount : grossRate * (pctDiscount / 100);
    const taxable =
      item.taxable_value != null
        ? Number(item.taxable_value)
        : item.total_rate != null && (flatDiscount > 0 || pctDiscount > 0)
          ? grossRate - discAmt
          : item.total_amount != null && item.tax_amount != null
            ? Number(item.total_amount) - Number(item.tax_amount)
            : grossRate - discAmt;

    const unit = lookup(units, item.unit_id);
    const allTaxDetails = Array.isArray(quotation.taxDetails)
      ? quotation.taxDetails
      : [];
    const lineId = item[config.itemIdKey];
    const itemTaxes = allTaxDetails.filter((tax: any) => {
      const ref = tax[config.taxRefKey] ?? tax[`${docType}_item_index`];
      return String(ref) === String(lineId ?? index);
    });
    const taxName = (tax: any) =>
      tax.tax_name ??
      tax.tax?.tax_name ??
      tax.tbl_tax?.tax_name ??
      tax.tax_type?.tax_name ??
      lookup(taxRows, tax.tax_id).tax_name ??
      lookup(taxRows, tax.tax_id).name ??
      "";
    const itemTaxSum =
      itemTaxes.length > 0
        ? itemTaxes.reduce(
            (sum: number, t: any) => sum + Number(t.tax_amount || 0),
            0,
          )
        : Number(item.tax_amount || 0);
    const lineTax = lineTaxes(
      itemTaxes,
      taxName,
      taxable,
      Number(item.tax_amount || 0),
      docRegime,
    );

    const lineTotal =
      item.total_amount != null
        ? Number(item.total_amount)
        : taxable + itemTaxSum;
    const uomStr = escapeHtml(
      unit.unit_code ?? unit.unit_name ?? item.unit_name ?? "NOS",
    );

    // The item's name, with the line's description (else the item's own)
    // underneath.
    const master = itemById.get(lineItemId(item));
    const text = lineText(item, itemDisplayName(master));
    const masterNote = String(master?.item_description ?? "").trim();
    const note =
      text.note ?? (masterNote && masterNote !== text.title ? masterNote : "");
    const itemCell = `<td class="item"><div class="item-name">${escapeHtml(text.title)}</div>${note ? `<div class="item-desc">${escapeHtml(note)}</div>` : ""}</td>`;
    const qtyCell = `<td class="num">${qtyText(quantity)} ${uomStr}</td>`;
    const hsnCell = `<td>${escapeHtml(item.hsn_code ?? "")}</td>`;

    if (docType === "delivery_challan") {
      return {
        lineTax,
        html: `<tr>
        <td class="sno">${index + 1}</td>
        ${itemCell}
        ${hsnCell}
        ${qtyCell}
      </tr>`,
      };
    }

    return {
      lineTax,
      html: (columns: string[]) => `<tr>
      <td class="sno">${index + 1}</td>
      ${itemCell}
      ${hsnCell}
      ${qtyCell}
      <td class="num">${money(rate)}</td>
      ${hasDiscountInItems ? `<td class="num">${money(discAmt)}${pctDiscount > 0 ? `<div class="sub">${pctText(pctDiscount)}%</div>` : ""}</td>` : ""}
      <td class="num">${money(taxable)}</td>
      ${columns
        .map((column) => {
          const cell = lineTax[column as keyof typeof lineTax];
          return `<td class="num">${money(cell?.amount ?? 0)}${cell ? `<div class="sub">${pctText(cell.pct)}%</div>` : ""}</td>`;
        })
        .join("")}
      <td class="num amount">${money(lineTotal)}</td>
    </tr>`,
    };
  });
  // Only the tax columns the document uses: IGST alone, or CGST + SGST.
  const lineTaxList = lineData.map((line: any) => line.lineTax);
  const taxCols = taxColumns(lineTaxList);
  const colTotals = taxTotals(lineTaxList, taxCols);
  const rows = lineData
    .map((line: any) =>
      typeof line.html === "function" ? line.html(taxCols) : line.html,
    )
    .join("");

  const allTaxDetails = Array.isArray(quotation.taxDetails)
    ? quotation.taxDetails
    : [];
  const subtotalAmount =
    quotation.subtotal_amount != null
      ? Number(quotation.subtotal_amount)
      : items.reduce(
          (sum: number, item: any) =>
            sum +
            Number(
              item.total_rate ??
                Number(item.quantity || 0) *
                  Number(item.unit_rate ?? item.sales_rate ?? item.rate ?? 0),
            ),
          0,
        );

  const discountValue =
    quotation.discount_value != null
      ? Number(quotation.discount_value)
      : items.reduce(
          (sum: number, item: any) =>
            sum +
            (Number(item.discount_flat || 0) > 0
              ? Number(item.discount_flat)
              : Number(item.quantity || 0) *
                Number(item.unit_rate ?? item.sales_rate ?? item.rate ?? 0) *
                (Number(item.discount_percent || 0) / 100)),
          0,
        );

  const taxableTotal =
    quotation.subtotal_amount != null && quotation.discount_value != null
      ? Number(quotation.subtotal_amount) - Number(quotation.discount_value)
      : items.reduce((sum: number, item: any) => {
          const qty = Number(item.quantity || 0);
          const rate = Number(
            item.unit_rate ?? item.sales_rate ?? item.rate ?? 0,
          );
          const gross = Number(item.total_rate ?? qty * rate);
          const disc =
            Number(item.discount_flat || 0) > 0
              ? Number(item.discount_flat)
              : gross * (Number(item.discount_percent || 0) / 100);
          if (item.taxable_value != null)
            return sum + Number(item.taxable_value);
          if (item.total_amount != null && item.tax_amount != null)
            return sum + (Number(item.total_amount) - Number(item.tax_amount));
          return sum + (gross - disc);
        }, 0);

  const itemTaxTotal = items.reduce(
    (sum: number, item: any) => sum + Number(item.tax_amount || 0),
    0,
  );
  const totalTaxAmount =
    quotation.total_tax_amount != null
      ? Number(quotation.total_tax_amount)
      : taxCols.reduce((sum, column) => sum + colTotals[column], 0) ||
        itemTaxTotal;

  const roundOff = Number(quotation.round_off || 0);
  const total =
    quotation.total_amount != null
      ? Number(quotation.total_amount)
      : taxableTotal + totalTaxAmount + roundOff;
  const words = `${numberToWordsIndian(Math.round(total))} Only`;
  const terms = String(quotation.terms_conditions ?? "")
    .split(/\r?\n/)
    .filter(Boolean);
  const hasTerms = terms.length > 0;

  // Quote/Bill To gets the party's billing address, Ship To its shipping one.
  const { billing: billingAddress, shipping: shippingAddress } =
    pickPartyAddresses(customerData, quotation) as {
      billing: any;
      shipping: any;
    };

  const contactPersons: any[] = Array.isArray(customerData.contactpersons)
    ? customerData.contactpersons
    : [];
  const primaryContact = contactPersons[0] ?? null;

  const bank = lookup(bankRows, company.bank_id);

  const placeOfSupply = () => {
    const stateObj = lookup(
      stateRows,
      billingAddress.state_id ?? company.state_id,
    );
    const name = stateObj.state_name ?? stateObj.name ?? "";
    // GST state code: digits from the state master, else the GSTIN of
    // whoever the state came from (the party, or the company as fallback).
    const gstin =
      billingAddress.state_id != null ? customerData.gst_no : company.gst_no;
    const digits =
      /\d{1,2}/.exec(
        String(stateObj.gst_state_code ?? stateObj.state_code ?? ""),
      )?.[0] ?? /^\d{2}/.exec(String(gstin ?? ""))?.[0];
    return digits ? `${name} (${digits})`.trim() : name;
  };

  const addressText = (addr: any) => {
    const parts = [
      addr.address_line1,
      addr.address_line2,
      lookup(cityRows, addr.city_id).city_name,
      lookup(stateRows, addr.state_id).state_name,
      addr.pincode,
      lookup(countryRows, addr.country_id).country_name,
    ].filter(Boolean);
    return parts.join(", ") || "";
  };

  const companyAddressText = () => {
    const parts = [
      company.address_line1,
      company.address_line2,
      lookup(cityRows, company.city_id).city_name,
      lookup(stateRows, company.state_id).state_name,
      company.pincode,
      lookup(countryRows, company.country_id).country_name,
    ].filter(Boolean);
    return parts.join(", ") || "";
  };

  const partyBoxHtml = (title: string, addr: any, className = "") => {
    const attention =
      addr.attention_to ?? addr.contact_name ?? primaryContact?.name ?? "";
    const addrPhone =
      addr.phone ?? customerData.phone ?? primaryContact?.phone ?? "";
    const addrStr = addressText(addr);
    const contactLine = [attention, addrPhone].filter(Boolean).join(" · ");
    return `<div class="sheet-party${className ? ` ${className}` : ""}">
      <div class="sheet-label">${escapeHtml(title)}</div>
      <div class="sheet-party-name">${escapeHtml(customerName)}</div>
      ${addrStr ? `<p>${escapeHtml(addrStr)}</p>` : ""}
      ${customerData.gst_no ? `<p class="strong">GSTIN ${escapeHtml(customerData.gst_no)}</p>` : ""}
      ${contactLine ? `<p class="strong">Contact: ${escapeHtml(contactLine)}</p>` : ""}
    </div>`;
  };

  const isCreditNote = docType === "credit_note";
  const isDebitNote = docType === "debit_note";
  const isDeliveryChallan = docType === "delivery_challan";

  const origInvoiceNo =
    quotation.invoice_no ??
    quotation.sales_invoice_no ??
    quotation.purchase_invoice_no ??
    quotation.pi_no ??
    "";
  const origInvoiceDate =
    quotation.invoice_date ??
    quotation.pi_date ??
    quotation.document_date ??
    "";
  const origDocNo =
    quotation.doc_no ??
    quotation.document_no ??
    quotation.purchase_invoice_no ??
    quotation.pi_no ??
    "";
  const origDocDate =
    quotation.doc_date ?? quotation.document_date ?? quotation.pi_date ?? "";

  const safeLogo = toSafeImageUrl(company.logo);
  const safeSignature = toSafeImageUrl(company.authorized_signature);

  // Number, dates, references and place of supply, in one row.
  const facts = sheetFacts({
    docType,
    docNo: String(docRefNo),
    date: fmtDate(date),
    until: isDeliveryChallan
      ? fmtDate(validUntil || date)
      : validUntil
        ? fmtDate(validUntil)
        : "",
    poNo: String(quotation.customer_po_no ?? quotation.po_no ?? ""),
    origInvoiceNo: isCreditNote || isDebitNote ? String(origInvoiceNo) : "",
    origInvoiceDate: isCreditNote ? fmtDate(origInvoiceDate) : "",
    origDocNo: isDebitNote ? String(origDocNo) : "",
    origDocDate: isDebitNote ? fmtDate(origDocDate) : "",
    placeOfSupply: placeOfSupply(),
  });
  const factsHtml = facts
    .map(
      ([label, value]) =>
        `<div class="sheet-fact"><div class="sheet-label">${escapeHtml(label)}</div><div class="sheet-fact-value">${escapeHtml(value)}</div></div>`,
    )
    .join("");

  const companyName = String(company.company_name ?? "");
  const idsHtml = companyIdParts(company)
    .map((part) => escapeHtml(part))
    .join('<span class="dot">·</span>');

  const columnCount = (hasDiscountInItems ? 8 : 7) + taxCols.length;
  const bankName = bank.bank_name ?? bank.name ?? company.bank_name ?? "";
  const bankLines = [
    [bankName, company.branch_name].filter(Boolean).join(", "),
    [
      company.account_no ? `A/c ${company.account_no}` : "",
      company.ifsc_code ? `IFSC ${company.ifsc_code}` : "",
    ]
      .filter(Boolean)
      .join(" · "),
  ].filter(Boolean);
  const totalRows: [string, string][] = [
    ...(discountValue > 0
      ? [["Discount", `(-) ${money(discountValue)}`] as [string, string]]
      : []),
    ["Taxable value", money(taxableTotal)],
    ...taxCols.map(
      (column) =>
        [taxRowLabel(lineTaxList, column), money(colTotals[column])] as [
          string,
          string,
        ],
    ),
    ...(roundOff !== 0
      ? [
          [
            "Round off",
            `${roundOff < 0 ? "(-) " : ""}${money(Math.abs(roundOff))}`,
          ] as [string, string],
        ]
      : []),
  ];
  const totalsHtml = totalRows
    .map(
      ([label, value]) =>
        `<div class="sheet-total-row"><span>${escapeHtml(label)}</span><span>${escapeHtml(value)}</span></div>`,
    )
    .join("");

  const sheetHtml = `<!doctype html>
<html><head><title>${escapeHtml(config.label)} #${escapeHtml(String(docRefNo))}</title>
<style>
  ${documentSheetFonts(window.location.origin)}
  /* No page margin, so the browser has nowhere to print its own header and
     footer (the page address, date and title). The page's spacing comes
     from .print-page below instead. */
  @page { size: ${pageSpec.pageSize}; margin: 0; }
  * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  body { margin: 0; background: #ffffff; }
  /* Its head and foot rows repeat on every printed page: the top and bottom
     margins of each page. The cell's padding is the side margin. */
  table.print-page { width: 100%; border-collapse: collapse; }
  table.print-page > thead > tr > td,
  table.print-page > tfoot > tr > td,
  table.print-page > tbody > tr > td { padding: 0; border: 0; }
  table.print-page > thead .print-space { height: 8mm; }
  table.print-page > tfoot .print-space { height: 12mm; }
  table.print-page > tbody > tr > td { padding: 0 5mm; vertical-align: top; }
  ${DOCUMENT_SHEET_CSS}
  .doc-sheet { font-size: ${pageSpec.printFontPx}px; min-height: ${pageSpec.pageMm[1] - 21}mm; }
</style></head><body>
<table class="print-page" role="presentation">
<thead><tr><td><div class="print-space"></div></td></tr></thead>
<tfoot><tr><td><div class="print-space"></div></td></tr></tfoot>
<tbody><tr><td>
<section class="doc-sheet fmt-${format}">
  ${
    hasBrandRightHeader(docType)
      ? `<header class="sheet-head brand-right">
    <div class="sheet-seller">
      <div class="sheet-company">${escapeHtml(companyName)}</div>
      ${companyAddressText() ? `<p class="sheet-addr">${escapeHtml(companyAddressText())}</p>` : ""}
      ${idsHtml ? `<p class="sheet-ids">${idsHtml}</p>` : ""}
    </div>
    <div class="sheet-brand">
      ${safeLogo ? `<img class="sheet-logo" src="${escapeHtml(safeLogo)}" alt="${escapeHtml(companyName)}">` : ""}
      <div class="sheet-title">${escapeHtml(sheetTitle(config.label))}</div>
      ${COPY_LABEL_SLOT}
    </div>
  </header>`
      : `<header class="sheet-head">
    <div class="sheet-seller">
      ${safeLogo ? `<img class="sheet-logo" src="${escapeHtml(safeLogo)}" alt="${escapeHtml(companyName)}">` : `<div class="sheet-company">${escapeHtml(companyName)}</div>`}
      ${companyAddressText() ? `<p class="sheet-addr">${escapeHtml(companyAddressText())}</p>` : ""}
      ${idsHtml ? `<p class="sheet-ids">${idsHtml}</p>` : ""}
    </div>
    <div class="sheet-titleblock">
      ${COPY_LABEL_SLOT}
      <div class="sheet-title">${escapeHtml(sheetTitle(config.label))}</div>
    </div>
  </header>`
  }

  <div class="sheet-facts">${factsHtml}</div>

  <div class="sheet-parties">
    ${partyBoxHtml(docType === "quotation" ? "Quote To" : docType === "purchase_order" || docType === "purchase_invoice" || docType === "debit_note" ? "Vendor" : "Billed To", billingAddress)}
    ${partyBoxHtml("Shipped To", shippingAddress, shippingAddress === billingAddress ? "sheet-ship same-as-billing" : "sheet-ship")}
  </div>

  ${
    isDeliveryChallan
      ? `
  <table class="sheet-lines">
    ${lineColGroupHtml(0, true)}
    <thead>
      <tr>
        <th class="left">#</th>
        <th class="left">Item &amp; description</th>
        <th class="left">HSN/SAC</th>
        <th>Qty</th>
      </tr>
    </thead>
    <tbody>
      ${rows || '<tr><td colspan="4" class="empty">No line items</td></tr>'}
    </tbody>
  </table>
  `
      : `
  <table class="sheet-lines">
    ${lineColGroupHtml(3 + (hasDiscountInItems ? 1 : 0) + taxCols.length)}
    <thead>
      <tr>
        <th class="left">#</th>
        <th class="left">Item &amp; description</th>
        <th class="left">HSN/SAC</th>
        <th>Qty</th>
        <th>Rate (₹)</th>
        ${hasDiscountInItems ? "<th>Discount (₹)</th>" : ""}
        <th>Taxable (₹)</th>
        ${taxCols.map((column) => `<th>${TAX_COLUMN_LABEL[column]} (₹)</th>`).join("")}
        <th>Amount (₹)</th>
      </tr>
    </thead>
    <tbody>
      ${rows || `<tr><td colspan="${columnCount}" class="empty">No line items</td></tr>`}
    </tbody>
  </table>

  <div class="sheet-summary">
    <div class="sheet-summary-left">
      <div><div class="sheet-label">Amount in words</div><div class="sheet-words">${escapeHtml(words)}</div></div>
      ${bankLines.length ? `<div><div class="sheet-label">Bank details</div><div class="sheet-bank">${bankLines.map((line) => escapeHtml(line)).join("<br>")}</div></div>` : ""}
    </div>
    <div class="sheet-totals">
      ${totalsHtml}
      <div class="sheet-grand"><span>Total (INR)</span><strong>₹ ${money(total)}</strong></div>
    </div>
  </div>
  `
  }

  <div class="sheet-bottom">
    ${
      isCreditNote
        ? `<div class="sigs">
      <div class="sig"><div class="sig-space"></div><div class="sig-line">Provider signature</div></div>
      <div class="sig"><div class="sig-space"></div><div class="sig-line">Receiver signature</div></div>
    </div>`
        : `${
            isDeliveryChallan
              ? ""
              : `<div class="terms">
      <div class="sheet-label">Terms &amp; conditions</div>
      ${hasTerms ? terms.map((t, i) => `<p>${i + 1}. ${escapeHtml(t.replace(/^\d+[.)]\s*/, ""))}</p>`).join("") : "<p>Payment within 7 Days.</p>"}
    </div>`
          }
    <div class="sig">
      ${companyName ? `<div class="sig-for">For ${escapeHtml(companyName)}</div>` : ""}
      ${safeSignature ? `<img src="${escapeHtml(safeSignature)}" alt="">` : '<div class="sig-space"></div>'}
      <div class="sig-line">Authorised signatory</div>
    </div>`
    }
  </div>
</section>
</td></tr></tbody>
</table>
</body></html>`;

  // One page per chosen copy, each named (Original Copy, Duplicate...).
  const html = withCopies(sheetHtml, copies);

  if (output === "pdf") {
    try {
      await downloadDocumentPdf(
        html,
        pageSpec,
        pdfFileName(config.label, String(docRefNo)),
      );
      toast.success(`${config.label} PDF downloaded`, { id: busyToast });
    } catch {
      toast.error("Could not create the PDF. Please try again.", {
        id: busyToast,
      });
    }
    return;
  }
  // Print from this page; no new tab.
  try {
    toast.dismiss(busyToast);
    await printDocumentHtml(html);
  } catch {
    toast.error("Could not open printing. Please try again.");
  }
}

interface DocumentListProps {
  docType: DocumentType;
  title: string;
  subtitle: string;
  eyebrow?: string;
  useList: () => { data?: any; isLoading: boolean; error: any };
  useCreate: () => {
    mutate: (body: any, opts?: any) => void;
    isPending: boolean;
  };
  useUpdate: () => {
    mutate: (args: { id: string; body: any }, opts?: any) => void;
    isPending: boolean;
  };
  useDelete: () => {
    mutate: (id: string, opts?: any) => void;
    isPending: boolean;
  };
}

export function DocumentList({
  docType,
  title,
  subtitle,
  eyebrow = "Commercial Document",
  useList,
  useCreate,
  useUpdate,
  useDelete,
}: DocumentListProps) {
  const session = useSessionStore((state) => state.session);
  const draftScope = `${session?.company?.id ?? "default"}:${session?.user?.id ?? "anonymous"}`;
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [activeDoc, setActiveDoc] = useState<any | null>(null);
  // Proforma being turned into a tax invoice (the form opens prefilled).
  const [convertFrom, setConvertFrom] = useState<{
    proformaId: string;
    proformaNo: string;
    source: Record<string, unknown>;
  } | null>(null);
  const [activeDraft, setActiveDraft] = useState<SavedDocumentDraft | null>(
    null,
  );
  const [savedDrafts, setSavedDrafts] = useState<SavedDocumentDraft[]>([]);
  const [showDrafts, setShowDrafts] = useState(false);
  const [draftError, setDraftError] = useState("");
  const [previewDoc, setPreviewDoc] = useState<any | null>(null);
  // A PDF or print waiting for the copies (Original, Duplicate...) to use.
  const [copiesRequest, setCopiesRequest] = useState<{
    document: any;
    docType: DocumentType;
    format?: PageFormat;
    output: DocumentOutput;
  } | null>(null);
  const [isOpenForm, setIsOpenForm] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const handler = (e: any) => {
      if (e.detail?.document) {
        setCopiesRequest({
          document: e.detail.document,
          docType: e.detail.docType,
          format: e.detail.format,
          output: e.detail.output === "pdf" ? "pdf" : "print",
        });
      }
    };
    window.addEventListener("altrex-print-doc", handler);
    return () => window.removeEventListener("altrex-print-doc", handler);
  }, []);

  // Sorting state
  const [sortField, setSortField] = useState<string>("date");
  const [sortAsc, setSortAsc] = useState<boolean>(false);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    try {
      setSavedDrafts(getDocumentDrafts(draftScope, docType));
      setDraftError("");
    } catch (loadError) {
      setSavedDrafts([]);
      setDraftError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load saved drafts.",
      );
    }
  }, [draftScope, docType]);

  const { data: responseData, isLoading, error } = useList();
  const singular = SINGULAR_LABEL[docType] ?? title;
  const isPurchaseSide = PURCHASE_SIDE.has(docType);
  // Documents often carry only party_id; resolve it to the party's name.
  const partiesQuery = useQuery({
    queryKey: ["document-parties", isPurchaseSide ? "vendors" : "customers"],
    queryFn: () =>
      apiClient.get<unknown>(
        isPurchaseSide ? endpoints.party.vendors : endpoints.party.customers,
      ),
    staleTime: 5 * 60 * 1000,
  });
  const partyNames = useMemo(() => {
    const map = new Map<string, string>();
    const rows = extractList(partiesQuery.data, [
      "customers",
      "vendors",
      "parties",
      "data",
    ]) as Record<string, unknown>[];
    for (const row of rows) {
      const id = row.party_id ?? row.id;
      const name = row.party_name ?? row.company_name ?? row.name;
      if (id != null && name) map.set(String(id), String(name));
    }
    return map;
  }, [partiesQuery.data]);
  const docs = useMemo(
    () =>
      extractList(responseData, [
        "quotations",
        "Quotations",
        "quotation",
        "invoices",
        "purchase_invoices",
        "credit_notes",
        "debit_notes",
        "documents",
        "items",
        "rows",
        "records",
        "list",
      ]),
    [responseData],
  );

  const { mutate: createDoc, isPending: isCreating } = useCreate();
  const { mutate: updateDoc, isPending: isUpdating } = useUpdate();
  const { mutate: deleteDoc, isPending: isDeleting } = useDelete();
  const { mutate: createInvoice, isPending: isConverting } =
    invoiceApi.useCreate();

  const startConvert = async (doc: any) => {
    const proformaId = String(getDocId(doc));
    const proformaNo = String(getDocNo(doc));
    const ok = await confirmDialog({
      title: `Convert ${proformaNo} to a tax invoice?`,
      description:
        "A new tax invoice opens with this proforma's customer and lines. The proforma stays and is marked converted. This cannot be undone.",
      confirmLabel: "Convert",
    });
    if (!ok) return;
    let detail: unknown = doc;
    try {
      const res = await apiClient.get<unknown>(
        endpoints.documents.proformaDetail(proformaId),
      );
      detail =
        extractList(res, ["proforma", "Proforma", "proformas", "data"])[0] ??
        (res as any)?.data ??
        res ??
        doc;
    } catch {
      detail = doc;
    }
    setConvertFrom({
      proformaId,
      proformaNo,
      source: proformaToInvoiceSource({ ...doc, ...(detail as object) }),
    });
  };

  const handleConvertSubmit = (payload: any) => {
    if (!convertFrom) return;
    const { proformaId, proformaNo } = convertFrom;
    createInvoice(payload, {
      onSuccess: (res: any) => {
        const invoice = res?.data ?? res?.invoice ?? res;
        const invoiceId = invoice?.invoice_id ?? invoice?.id ?? null;
        markProformaConverted(proformaId, invoiceId);
        // Flag the proforma itself; the backend may not accept a status-only
        // update yet, so the local mark above keeps the list correct.
        updateDoc(
          {
            id: proformaId,
            body: {
              status: "converted",
              ...(invoiceId != null
                ? { converted_invoice_id: Number(invoiceId) }
                : {}),
            },
          },
          { onError: () => undefined },
        );
        toast.success(`${proformaNo} converted to a tax invoice`);
        setConvertFrom(null);
      },
      onError: (error: unknown) =>
        reportSaveError(error, "Could not create the tax invoice."),
    });
  };

  const isVendorDoc =
    docType === "purchase_order" ||
    docType === "purchase_invoice" ||
    docType === "debit_note";
  const partyLabel = isVendorDoc ? "Vendor Name" : "Client Name";

  // Filter & Search
  const filtered = useMemo(() => {
    let result = docs;
    if (statusFilter) {
      result = result.filter((d) => {
        const status =
          docType === "proforma" && isProformaConverted(d)
            ? "converted"
            : d.status || "draft";
        return status.toLowerCase() === statusFilter.toLowerCase();
      });
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter((d) =>
        [getDocNo(d), getDocPartyName(d, partyNames), d.notes, d.status].some(
          (val) => val && String(val).toLowerCase().includes(q),
        ),
      );
    }
    return result;
  }, [docs, search, statusFilter, partyNames, docType]);

  // Sort
  const sorted = useMemo(() => {
    const list = [...filtered];
    list.sort((a, b) => {
      let valA: any = "";
      let valB: any = "";

      if (sortField === "date") {
        valA = getDocDate(a);
        valB = getDocDate(b);
      } else if (sortField === "docNo") {
        valA = getDocNo(a);
        valB = getDocNo(b);
      } else if (sortField === "party") {
        valA = getDocPartyName(a, partyNames);
        valB = getDocPartyName(b, partyNames);
      } else if (sortField === "dueDate") {
        valA = getDocDueDate(a);
        valB = getDocDueDate(b);
      } else if (sortField === "tax") {
        valA = getDocTaxAmount(a);
        valB = getDocTaxAmount(b);
      } else if (sortField === "amount") {
        valA = getDocGrandTotal(a);
        valB = getDocGrandTotal(b);
      } else if (sortField === "balance") {
        valA = getDocBalanceDue(a);
        valB = getDocBalanceDue(b);
      } else {
        valA = getDocId(a);
        valB = getDocId(b);
      }

      // Case-insensitive, numbers by size; same value → newest record first.
      const order = compareSortValues(valA, valB);
      if (order !== 0) return sortAsc ? order : -order;
      return compareSortValues(getDocId(b), getDocId(a));
    });
    return list;
  }, [filtered, sortField, sortAsc, partyNames]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedDocs = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return sorted.slice(start, start + pageSize);
  }, [sorted, safeCurrentPage, pageSize]);

  // Single pass statistics calculation per item to eliminate redundant nested sub-calls
  const { pageTaxTotal, pageAmountTotal, pageBalanceTotal } = useMemo(() => {
    let taxSum = 0;
    let amountSum = 0;
    let balanceSum = 0;
    for (const d of paginatedDocs) {
      const stats = getDocStats(d);
      taxSum += stats.tax;
      amountSum += stats.amount;
      balanceSum += stats.balance;
    }
    return {
      pageTaxTotal: taxSum,
      pageAmountTotal: amountSum,
      pageBalanceTotal: balanceSum,
    };
  }, [paginatedDocs]);

  const { grandTaxTotal, grandAmountTotal, grandBalanceTotal } = useMemo(() => {
    let taxSum = 0;
    let amountSum = 0;
    let balanceSum = 0;
    for (const d of sorted) {
      const stats = getDocStats(d);
      taxSum += stats.tax;
      amountSum += stats.amount;
      balanceSum += stats.balance;
    }
    return {
      grandTaxTotal: taxSum,
      grandAmountTotal: amountSum,
      grandBalanceTotal: balanceSum,
    };
  }, [sorted]);

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(new Set(paginatedDocs.map((d) => String(getDocId(d)))));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectRow = (idStr: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(idStr)) next.delete(idStr);
      else next.add(idStr);
      return next;
    });
  };

  const fmtCurrency = (num: number) => {
    return `₹ ${inrCurrencyOneDecimalFormatter.format(num)}`;
  };

  const fmtTableDate = (d: string) => {
    if (!d) return "—";
    try {
      const dateObj = new Date(d);
      if (isNaN(dateObj.getTime())) return d;
      const day = String(dateObj.getDate()).padStart(2, "0");
      const month = String(dateObj.getMonth() + 1).padStart(2, "0");
      const year = dateObj.getFullYear();
      return `${day} - ${month} - ${year}`;
    } catch {
      return d;
    }
  };

  const exportCsv = () => {
    const headers = [
      {
        key: "issue_date",
        label: "Issue Date",
        transform: (_: unknown, d: any) => fmtTableDate(getDocDate(d)),
      },
      {
        key: "doc_no",
        label: "Doc No",
        transform: (_: unknown, d: any) => getDocNo(d),
      },
      {
        key: "status",
        label: "Status",
        transform: (val: unknown) => String(val || "draft"),
      },
      {
        key: "party",
        label: partyLabel,
        transform: (_: unknown, d: any) => getDocPartyName(d, partyNames),
      },
      {
        key: "due_date",
        label: "Due Date",
        transform: (_: unknown, d: any) => fmtTableDate(getDocDueDate(d)),
      },
      {
        key: "tax",
        label: "Tax",
        transform: (_: unknown, d: any) => getDocStats(d).tax.toFixed(2),
      },
      {
        key: "amount",
        label: "Amount",
        transform: (_: unknown, d: any) => getDocStats(d).amount.toFixed(2),
      },
      {
        key: "balance",
        label: "Balance",
        transform: (_: unknown, d: any) => getDocStats(d).balance.toFixed(2),
      },
      {
        key: "drcr",
        label: "Dr/Cr",
        transform: () => (docType === "credit_note" ? "Cr" : "Dr"),
      },
    ];
    void exportToSpreadsheet(`${docType}_export`, headers, sorted);
  };

  // The backend's reason when a save fails, shown in the open form.
  const [submitError, setSubmitError] = useState<ApiErrorInfo | null>(null);
  const reportSaveError = (error: unknown, fallback: string) => {
    const info = describeApiError(error, fallback);
    setSubmitError(info);
    toast.error(info.message);
  };

  // Status picked in the table, shown until the list reloads with it.
  const [statusOverrides, setStatusOverrides] = useState<
    Record<string, string>
  >({});
  const [statusSaving, setStatusSaving] = useState<Set<string>>(new Set());
  const rowStatus = (doc: any): string =>
    statusOverrides[String(getDocId(doc))] ?? doc.status ?? "draft";

  const handleStatusChange = async (doc: any, next: DocumentStatus) => {
    const idStr = String(getDocId(doc));
    const docNo = getDocNo(doc);
    const previous = rowStatus(doc);
    if (next === previous) return;
    setStatusOverrides((m) => ({ ...m, [idStr]: next }));
    setStatusSaving((s) => new Set(s).add(idStr));
    const done = () =>
      setStatusSaving((s) => {
        const copy = new Set(s);
        copy.delete(idStr);
        return copy;
      });
    const revert = (error: unknown) => {
      setStatusOverrides((m) => ({ ...m, [idStr]: previous }));
      toast.error(
        `Could not change ${docNo} to ${statusLabel(next)}: ${apiErrorText(error, "please try again.")}`,
      );
      done();
    };
    try {
      // Send the whole document back with only the status changed, as the
      // edit form does, so the update can't drop its lines or details.
      const config = DOCUMENT_PRINT_CONFIG[docType];
      const res = await apiClient.get<any>(config.endpoint(getDocId(doc)));
      const detail = documentRecord(res, config.keys);
      if (!detail || !canResendForStatus(detail)) {
        throw new Error(
          "The full document could not be loaded. Open it with Edit and change the status there.",
        );
      }
      const body = statusUpdatePayload(docType, detail, next, {
        userId: Number(session?.user?.id || 1),
        companyId: Number(session?.company?.id || 1),
      });
      updateDoc(
        { id: idStr, body },
        {
          onSuccess: () => {
            toast.success(`${docNo} marked ${statusLabel(next)}`);
            done();
          },
          onError: revert,
        },
      );
    } catch (error) {
      revert(error);
    }
  };

  const handleFormSubmit = (payload: any) => {
    if (activeDoc) {
      const id = getDocId(activeDoc).toString();
      setSubmitError(null);
      updateDoc(
        { id, body: payload },
        {
          onSuccess: () => {
            setIsOpenForm(false);
            setActiveDoc(null);
            toast.success(`${singular} ${getDocNo(activeDoc)} saved`);
          },
          onError: (error: unknown) =>
            reportSaveError(
              error,
              `Could not save this ${singular.toLowerCase()}.`,
            ),
        },
      );
    } else {
      setSubmitError(null);
      createDoc(payload, {
        onError: (error: unknown) =>
          reportSaveError(
            error,
            `Could not create this ${singular.toLowerCase()}.`,
          ),
        onSuccess: () => {
          toast.success(`${singular} created`);
          setIsOpenForm(false);
          setShowDrafts(false);
          if (activeDraft) {
            try {
              setSavedDrafts(
                deleteDocumentDraft(draftScope, docType, activeDraft.id),
              );
              setDraftError("");
            } catch (deleteError) {
              setDraftError(
                deleteError instanceof Error
                  ? `Document saved, but its local draft could not be removed: ${deleteError.message}`
                  : "Document saved, but its local draft could not be removed.",
              );
              setShowDrafts(true);
            }
          }
          setActiveDraft(null);
        },
      });
    }
  };

  const handleSaveDraft = (data: DocumentFormDraft) => {
    const now = new Date().toISOString();
    const draft: SavedDocumentDraft = {
      id: activeDraft?.id ?? createDocumentDraftId(),
      docType,
      title,
      partyName: data.partyName,
      data,
      createdAt: activeDraft?.createdAt ?? now,
      updatedAt: now,
    };
    setSavedDrafts(saveDocumentDraft(draftScope, draft));
    setDraftError("");
    setActiveDraft(null);
    setIsOpenForm(false);
    setShowDrafts(true);
  };

  const handleDeleteDraft = async (draft: SavedDocumentDraft) => {
    if (
      !(await confirmDialog({
        title: `Delete this ${title.toLowerCase()} draft?`,
        destructive: true,
      }))
    )
      return;
    try {
      setSavedDrafts(deleteDocumentDraft(draftScope, docType, draft.id));
      setDraftError("");
    } catch (deleteError) {
      setDraftError(
        deleteError instanceof Error
          ? deleteError.message
          : "Unable to delete this draft.",
      );
    }
  };

  const isSaving = isCreating || isUpdating;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "1rem",
        minWidth: 0,
      }}
    >
      {showDrafts ? (
        <section
          style={{
            background: "var(--altrex-surface)",
            border: "1px solid var(--altrex-border)",
            borderRadius: "0.5rem",
            padding: "1.25rem",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "0.75rem",
              marginBottom: "1rem",
            }}
          >
            <div>
              <h2 style={{ margin: 0 }}>Drafts</h2>
              <p
                style={{
                  margin: "0.25rem 0 0",
                  color: "var(--altrex-muted)",
                  fontSize: "0.875rem",
                }}
              >
                Continue editing a saved {title.toLowerCase()} or save it as a
                document.
              </p>
            </div>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <Button
                variant="outline"
                onClick={() => {
                  setShowDrafts(false);
                  setPreviewDoc(null);
                }}
              >
                Back to documents
              </Button>
              <Button
                onClick={() => {
                  setActiveDoc(null);
                  setActiveDraft(null);
                  setIsOpenForm(true);
                }}
              >
                <Plus size={14} /> New
              </Button>
            </div>
          </div>

          {draftError && (
            <p role="alert" style={{ color: "var(--altrex-danger, #dc2626)" }}>
              {draftError}
            </p>
          )}

          {savedDrafts.length === 0 ? (
            <p
              style={{
                color: "var(--altrex-muted)",
                padding: "1.5rem 0",
                textAlign: "center",
              }}
            >
              No saved drafts.
            </p>
          ) : (
            <div style={{ display: "grid", gap: "0.625rem" }}>
              {savedDrafts.map((draft) => (
                <article
                  key={draft.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "0.75rem",
                    border: "1px solid var(--altrex-border)",
                    borderRadius: "0.5rem",
                    padding: "0.875rem",
                  }}
                >
                  <div>
                    <strong>{draft.partyName || "Party not selected"}</strong>
                    <div
                      style={{
                        color: "var(--altrex-muted)",
                        fontSize: "0.8125rem",
                        marginTop: "0.25rem",
                      }}
                    >
                      {draft.data.docDate || "No date"} ·{" "}
                      {draft.data.lineItems.length} line item
                      {draft.data.lineItems.length === 1 ? "" : "s"} · Updated{" "}
                      {new Date(draft.updatedAt).toLocaleString()}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setActiveDoc(null);
                        setActiveDraft(draft);
                        setShowDrafts(false);
                        setIsOpenForm(true);
                      }}
                    >
                      <Pencil size={14} /> Continue editing
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => handleDeleteDraft(draft)}
                    >
                      <Trash2 size={14} /> Delete
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : previewDoc ? (
        <div
          style={{
            display: "flex",
            gap: "1rem",
            minWidth: 0,
            width: "100%",
            alignItems: "flex-start",
          }}
        >
          {/* Left Column: Condensed Document List matching SleekBill */}
          <div
            style={{
              width: "min(100%, 21.875rem)",
              flexShrink: 0,
              display: "flex",
              flexDirection: "column",
              background: "var(--altrex-surface)",
              borderRadius: "0.5rem",
              border: "1px solid var(--altrex-border)",
              boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
              overflow: "hidden",
            }}
          >
            {/* Top Toolbar for Condensed List */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0.625rem 0.75rem",
                borderBottom: "1px solid var(--altrex-border)",
                background: "var(--altrex-canvas)",
                gap: "0.5rem",
              }}
            >
              <select
                className="altrex-input altrex-select"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                style={{
                  height: "2rem",
                  fontSize: "0.8125rem",
                  width: "min(100%, 9.375rem)",
                  background: "var(--altrex-surface)",
                  color: "var(--altrex-text)",
                }}
              >
                <option value="">All statuses</option>
                <option value="draft">Draft</option>
                <option value="approved">Approved</option>
                <option value="sent">Sent</option>
                <option value="cancelled">Cancelled</option>
                {docType === "proforma" && (
                  <option value="converted">Converted</option>
                )}
              </select>

              <button
                type="button"
                onClick={() => {
                  setPreviewDoc(null);
                  setShowDrafts(true);
                }}
                style={{
                  background: "var(--altrex-surface)",
                  color: "var(--altrex-text)",
                  border: "1px solid var(--altrex-border)",
                  borderRadius: "0.3125rem",
                  padding: "0.375rem 0.625rem",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                Drafts ({savedDrafts.length})
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveDoc(null);
                  setActiveDraft(null);
                  setShowDrafts(false);
                  setIsOpenForm(true);
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.25rem",
                  backgroundColor: "#0f172a",
                  color: "#ffffff",
                  fontWeight: 600,
                  fontSize: "0.8125rem",
                  padding: "0.375rem 0.75rem",
                  borderRadius: "0.3125rem",
                  border: "none",
                  cursor: "pointer",
                }}
              >
                <Plus size={14} /> New
              </button>
            </div>

            {/* Condensed Cards List */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                maxHeight: "calc(100vh - 12.5rem)",
                overflowY: "auto",
              }}
            >
              {isLoading ? (
                <div
                  role="status"
                  aria-live="polite"
                  aria-busy="true"
                  style={{
                    padding: "1.5rem",
                    textAlign: "center",
                    color: "var(--altrex-muted)",
                    fontSize: "0.875rem",
                  }}
                >
                  <span className="altrex-spinner" aria-hidden="true" /> Loading{" "}
                  {docType.replaceAll("_", " ")} documents...
                </div>
              ) : paginatedDocs.length === 0 ? (
                <div
                  style={{
                    padding: "1.5rem",
                    textAlign: "center",
                    color: "var(--altrex-muted)",
                    fontSize: "0.875rem",
                  }}
                >
                  No documents found.
                </div>
              ) : (
                paginatedDocs.map((d) => {
                  const idStr = String(getDocId(d));
                  const isSelected = String(getDocId(previewDoc)) === idStr;
                  const docNo = getDocNo(d);
                  const amount = getDocGrandTotal(d);
                  const dateStr = fmtTableDate(getDocDate(d));
                  const partyName = getDocPartyName(d, partyNames);
                  const docTag =
                    docType === "credit_note"
                      ? "CN"
                      : docType === "debit_note"
                        ? "DN"
                        : docType === "sales_invoice"
                          ? "INV"
                          : docType === "purchase_invoice"
                            ? "BILL"
                            : "DOC";

                  return (
                    <div
                      key={idStr}
                      onClick={() => setPreviewDoc(d)}
                      style={{
                        padding: "0.75rem 0.875rem",
                        borderBottom: "1px solid var(--altrex-line)",
                        cursor: "pointer",
                        backgroundColor: isSelected
                          ? "color-mix(in srgb, var(--altrex-primary) 14%, var(--altrex-surface))"
                          : "transparent",
                        borderLeft: isSelected
                          ? "4px solid var(--altrex-primary)"
                          : "4px solid transparent",
                        transition: "all 0.15s ease",
                      }}
                    >
                      {/* Line 1: Party Name & Amount */}
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: "0.25rem",
                        }}
                      >
                        <span
                          style={{
                            fontWeight: 700,
                            fontSize: "0.8438rem",
                            color: "var(--altrex-text)",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            maxWidth: "12.5rem",
                          }}
                          title={partyName}
                        >
                          {partyName}
                        </span>
                        <span
                          style={{
                            fontWeight: 700,
                            fontSize: "0.8438rem",
                            color: "var(--altrex-text)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {fmtCurrency(amount)}
                        </span>
                      </div>

                      {/* Line 2: Doc No & Date on left, Status Badge tag on right */}
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "0.75rem",
                            color: "var(--altrex-muted)",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {docNo} {dateStr !== "—" ? `- ${dateStr}` : ""}
                        </span>
                        <span
                          style={{
                            fontSize: "0.6875rem",
                            fontWeight: 700,
                            color: isSelected
                              ? "#3b82f6"
                              : "var(--altrex-muted)",
                            background: isSelected
                              ? "rgba(59, 130, 246, 0.12)"
                              : "var(--altrex-canvas)",
                            padding: "1px 0.375rem",
                            borderRadius: "0.1875rem",
                            border: "1px solid var(--altrex-border)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {docTag}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Left Column Pagination Footer */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0.5rem 0.75rem",
                borderTop: "1px solid var(--altrex-border)",
                background: "var(--altrex-canvas)",
                fontSize: "0.7813rem",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.25rem",
                }}
              >
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safeCurrentPage === 1}
                  style={{
                    padding: "2px 0.5rem",
                    fontSize: "0.8125rem",
                    border: "1px solid var(--altrex-border)",
                    background: "var(--altrex-surface)",
                    color: "var(--altrex-text)",
                    borderRadius: "0.25rem",
                    cursor: safeCurrentPage === 1 ? "not-allowed" : "pointer",
                    opacity: safeCurrentPage === 1 ? 0.4 : 1,
                  }}
                >
                  &lt;
                </button>
                <span style={{ color: "var(--altrex-text)", fontWeight: 600 }}>
                  {safeCurrentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  disabled={safeCurrentPage === totalPages}
                  style={{
                    padding: "2px 0.5rem",
                    fontSize: "0.8125rem",
                    border: "1px solid var(--altrex-border)",
                    background: "var(--altrex-surface)",
                    color: "var(--altrex-text)",
                    borderRadius: "0.25rem",
                    cursor:
                      safeCurrentPage === totalPages
                        ? "not-allowed"
                        : "pointer",
                    opacity: safeCurrentPage === totalPages ? 0.4 : 1,
                  }}
                >
                  &gt;
                </button>
              </div>

              <span
                style={{ color: "var(--altrex-muted)", fontSize: "0.75rem" }}
              >
                Total: {sorted.length}
              </span>
            </div>
          </div>

          {/* Right Column: Inline Document Preview Pane */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <DocumentChain docType={docType} doc={previewDoc} />
            <DocumentPreviewModal
              inline
              doc={previewDoc}
              docType={docType}
              onClose={() => setPreviewDoc(null)}
              onEdit={() => {
                setActiveDoc(previewDoc);
                setIsOpenForm(true);
              }}
              onDelete={async () => {
                const idStr = String(getDocId(previewDoc));
                const docNo = getDocNo(previewDoc);
                if (
                  await confirmDialog({
                    title: `Delete document ${docNo}?`,
                    destructive: true,
                  })
                ) {
                  deleteDoc(idStr, {
                    onSuccess: () => {
                      setPreviewDoc(null);
                      toast.success(`${docNo} deleted`);
                    },
                    onError: (error: unknown) =>
                      toast.error(
                        `Could not delete ${docNo}: ${apiErrorText(error, "please try again.")}`,
                      ),
                  });
                }
              }}
            />
          </div>
        </div>
      ) : (
        <>
          <header className="altrex-page-header doc-page-header">
            <div>
              <span className="dashboard-eyebrow">{eyebrow.toUpperCase()}</span>
              <h1>{title}</h1>
              <p>{subtitle}</p>
            </div>
            <Button
              onClick={() => {
                setActiveDoc(null);
                setActiveDraft(null);
                setShowDrafts(false);
                setIsOpenForm(true);
              }}
            >
              <Plus size={16} />
              New {singular}
            </Button>
          </header>

          {/* Top Controls Toolbar matching user screenshot */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "0.75rem",
              background: "var(--altrex-surface)",
              padding: "0.75rem 1rem",
              borderRadius: "0.5rem",
              boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
              border: "1px solid var(--altrex-border)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.75rem",
                flexWrap: "wrap",
              }}
            >
              {/* Status Filter Dropdown */}
              <select
                className="altrex-input altrex-select"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                style={{
                  width: "min(100%, 10rem)",
                  height: "2.25rem",
                  fontSize: "0.875rem",
                  background: "var(--altrex-canvas)",
                  color: "var(--altrex-text)",
                }}
              >
                <option value="">All statuses</option>
                <option value="draft">Draft</option>
                <option value="approved">Approved</option>
                <option value="sent">Sent</option>
                <option value="cancelled">Cancelled</option>
                {docType === "proforma" && (
                  <option value="converted">Converted</option>
                )}
              </select>

              {/* Search Box */}
              <div style={{ position: "relative", width: "min(100%, 15rem)" }}>
                <Search
                  size={15}
                  style={{
                    position: "absolute",
                    left: "0.625rem",
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "var(--altrex-muted)",
                  }}
                />
                <input
                  type="text"
                  className="altrex-input"
                  placeholder="Search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  style={{
                    paddingLeft: "2rem",
                    height: "2.25rem",
                    fontSize: "0.875rem",
                    width: "100%",
                    background: "var(--altrex-canvas)",
                    color: "var(--altrex-text)",
                  }}
                />
              </div>
            </div>

            <div
              style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}
            >
              <Button
                variant="outline"
                onClick={() => {
                  setPreviewDoc(null);
                  setShowDrafts(true);
                }}
              >
                Drafts ({savedDrafts.length})
              </Button>

              <Button variant="outline" onClick={exportCsv}>
                Export
              </Button>
            </div>
          </div>

          {/* Main Table Matching Screenshot */}
          <div
            style={{
              background: "var(--altrex-surface)",
              borderRadius: "0.5rem",
              border: "1px solid var(--altrex-border)",
              overflowX: "auto",
              boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
            }}
          >
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: "0.8438rem",
                color: "var(--altrex-text)",
                textAlign: "left",
              }}
            >
              <thead>
                <tr
                  style={{
                    background: "var(--altrex-raised)",
                    borderBottom: "1px solid var(--altrex-border)",
                    color: "var(--altrex-text)",
                  }}
                >
                  <th
                    style={{
                      padding: "0.625rem 0.75rem",
                      width: "min(100%, 2.25rem)",
                      textAlign: "center",
                    }}
                  >
                    <input
                      type="checkbox"
                      onChange={handleSelectAll}
                      checked={
                        paginatedDocs.length > 0 &&
                        paginatedDocs.every((d) =>
                          selectedIds.has(String(getDocId(d))),
                        )
                      }
                      style={{ cursor: "pointer" }}
                    />
                  </th>
                  <th
                    onClick={() => handleSort("date")}
                    style={{
                      padding: "0.625rem 0.75rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Issue Date{" "}
                    <ArrowUpDown
                      size={12}
                      style={{ display: "inline", marginLeft: "0.25rem" }}
                    />
                  </th>
                  <th
                    onClick={() => handleSort("docNo")}
                    style={{
                      padding: "0.625rem 0.75rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Doc. No.{" "}
                    <ArrowUpDown
                      size={12}
                      style={{ display: "inline", marginLeft: "0.25rem" }}
                    />
                  </th>
                  <th
                    style={{
                      padding: "0.625rem 0.75rem",
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                    }}
                  >
                    Status
                  </th>
                  <th
                    onClick={() => handleSort("party")}
                    style={{
                      padding: "0.625rem 0.75rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {partyLabel}{" "}
                    <ArrowUpDown
                      size={12}
                      style={{ display: "inline", marginLeft: "0.25rem" }}
                    />
                  </th>
                  <th
                    onClick={() => handleSort("dueDate")}
                    style={{
                      padding: "0.625rem 0.75rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Due Date{" "}
                    <ArrowUpDown
                      size={12}
                      style={{ display: "inline", marginLeft: "0.25rem" }}
                    />
                  </th>
                  <th
                    onClick={() => handleSort("tax")}
                    style={{
                      padding: "0.625rem 0.75rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      textAlign: "right",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Tax{" "}
                    <ArrowUpDown
                      size={12}
                      style={{ display: "inline", marginLeft: "0.25rem" }}
                    />
                  </th>
                  <th
                    onClick={() => handleSort("amount")}
                    style={{
                      padding: "0.625rem 0.75rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      textAlign: "right",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Amount{" "}
                    <ArrowUpDown
                      size={12}
                      style={{ display: "inline", marginLeft: "0.25rem" }}
                    />
                  </th>
                  <th
                    onClick={() => handleSort("balance")}
                    style={{
                      padding: "0.625rem 0.75rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      textAlign: "right",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Balance{" "}
                    <ArrowUpDown
                      size={12}
                      style={{ display: "inline", marginLeft: "0.25rem" }}
                    />
                  </th>
                  <th
                    style={{
                      padding: "0.625rem 0.75rem",
                      fontWeight: 700,
                      textAlign: "center",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Dr/Cr
                  </th>
                  <th
                    style={{
                      padding: "0.625rem 0.75rem",
                      fontWeight: 700,
                      textAlign: "center",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td
                      colSpan={11}
                      style={{
                        padding: "2rem",
                        textAlign: "center",
                        color: "var(--altrex-muted)",
                      }}
                    >
                      <span className="altrex-spinner" /> Loading documents...
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td
                      colSpan={11}
                      style={{
                        padding: "2rem",
                        textAlign: "center",
                        color: "#ef4444",
                      }}
                    >
                      Failed to load documents from server.
                    </td>
                  </tr>
                ) : paginatedDocs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={11}
                      style={{
                        padding: "2rem",
                        textAlign: "center",
                        color: "var(--altrex-muted)",
                      }}
                    >
                      No documents found.
                    </td>
                  </tr>
                ) : (
                  paginatedDocs.map((doc) => {
                    const idStr = String(getDocId(doc));
                    const isSelected = selectedIds.has(idStr);
                    const docNo = getDocNo(doc);
                    const stats = getDocStats(doc);

                    return (
                      <tr
                        key={idStr}
                        onClick={() => setPreviewDoc(doc)}
                        className={`${statusRowClass(rowStatus(doc))}${isSelected ? " is-selected" : ""}`}
                        style={{
                          borderBottom: "1px solid var(--altrex-line)",
                          cursor: "pointer",
                        }}
                      >
                        <td
                          style={{
                            padding: "0.625rem 0.75rem",
                            textAlign: "center",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              e.stopPropagation();
                              handleSelectRow(idStr);
                            }}
                            onClick={(e) => e.stopPropagation()}
                            style={{ cursor: "pointer" }}
                          />
                        </td>
                        <td
                          style={{
                            padding: "0.625rem 0.75rem",
                            color: "var(--altrex-muted)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {fmtTableDate(getDocDate(doc))}
                        </td>
                        <td
                          style={{
                            padding: "0.625rem 0.75rem",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewDoc(doc);
                            }}
                            style={{
                              background: "none",
                              border: "none",
                              color: "var(--altrex-link)",
                              fontWeight: 600,
                              cursor: "pointer",
                              padding: 0,
                              textDecoration: "none",
                            }}
                          >
                            {docNo}
                          </button>
                        </td>
                        <td
                          style={{
                            padding: "0.625rem 0.75rem",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {docType === "proforma" &&
                          isProformaConverted(doc) ? (
                            <StatusPill status="converted" />
                          ) : (
                            <DocumentStatusSelect
                              status={rowStatus(doc)}
                              busy={statusSaving.has(idStr)}
                              docNo={docNo}
                              onChange={(next) => handleStatusChange(doc, next)}
                            />
                          )}
                        </td>
                        <td
                          style={{
                            padding: "0.625rem 0.75rem",
                            color: "var(--altrex-text)",
                            maxWidth: "12.5rem",
                          }}
                        >
                          <span
                            style={{
                              display: "inline-block",
                              maxWidth: "100%",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                            title={getDocPartyName(doc, partyNames)}
                          >
                            {getDocPartyName(doc, partyNames)}
                          </span>
                        </td>
                        <td
                          style={{
                            padding: "0.625rem 0.75rem",
                            color: "var(--altrex-muted)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {fmtTableDate(getDocDueDate(doc))}
                        </td>
                        <td
                          style={{
                            padding: "0.625rem 0.75rem",
                            textAlign: "right",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {fmtCurrency(stats.tax)}
                        </td>
                        <td
                          style={{
                            padding: "0.625rem 0.75rem",
                            textAlign: "right",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {fmtCurrency(stats.amount)}
                        </td>
                        <td
                          style={{
                            padding: "0.625rem 0.75rem",
                            textAlign: "right",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {fmtCurrency(stats.balance)}
                        </td>
                        <td
                          style={{
                            padding: "0.625rem 0.75rem",
                            textAlign: "center",
                            color: "var(--altrex-muted)",
                          }}
                        >
                          {docType === "credit_note" ? "Cr" : "Dr"}
                        </td>
                        <td
                          style={{
                            padding: "0.625rem 0.75rem",
                            textAlign: "center",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              gap: "0.375rem",
                              justifyContent: "center",
                            }}
                          >
                            {docType === "proforma" &&
                              !isProformaConverted(doc) && (
                                <button
                                  type="button"
                                  className="doc-convert-btn"
                                  disabled={isConverting}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void startConvert(doc);
                                  }}
                                  title="Convert to tax invoice"
                                >
                                  <FileOutput size={12} /> Convert
                                </button>
                              )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveDoc(doc);
                                setIsOpenForm(true);
                              }}
                              style={{
                                background: "var(--altrex-raised)",
                                color: "var(--altrex-text)",
                                border: "1px solid var(--altrex-border)",
                                borderRadius: "0.25rem",
                                padding: "2px 0.5rem",
                                fontSize: "0.7813rem",
                                cursor: "pointer",
                              }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setCopiesRequest({
                                  document: doc,
                                  docType,
                                  format: getPageFormat(),
                                  output: "pdf",
                                });
                              }}
                              style={{
                                background: "var(--altrex-raised)",
                                color: "var(--altrex-text)",
                                border: "1px solid var(--altrex-border)",
                                borderRadius: "0.25rem",
                                padding: "2px 0.5rem",
                                fontSize: "0.7813rem",
                                cursor: "pointer",
                              }}
                            >
                              PDF
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setCopiesRequest({
                                  document: doc,
                                  docType,
                                  format: getPageFormat(),
                                  output: "print",
                                });
                              }}
                              style={{
                                background: "var(--altrex-raised)",
                                color: "var(--altrex-text)",
                                border: "1px solid var(--altrex-border)",
                                borderRadius: "0.25rem",
                                padding: "2px 0.5rem",
                                fontSize: "0.7813rem",
                                cursor: "pointer",
                              }}
                            >
                              Print
                            </button>
                            <button
                              type="button"
                              onClick={async (e) => {
                                e.stopPropagation();
                                if (
                                  await confirmDialog({
                                    title: `Delete document ${docNo}?`,
                                    destructive: true,
                                  })
                                ) {
                                  deleteDoc(idStr, {
                                    onSuccess: () =>
                                      toast.success(`${docNo} deleted`),
                                    onError: (error: unknown) =>
                                      toast.error(
                                        `Could not delete ${docNo}: ${apiErrorText(error, "please try again.")}`,
                                      ),
                                  });
                                }
                              }}
                              disabled={isDeleting}
                              style={{
                                background: "rgba(220, 38, 38, 0.08)",
                                color: "#dc2626",
                                border: "1px solid rgba(220, 38, 38, 0.2)",
                                borderRadius: "0.25rem",
                                padding: "2px 0.375rem",
                                fontSize: "0.7813rem",
                                cursor: "pointer",
                              }}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

              {/* Footer Totals Row matching Screenshot */}
              <tfoot
                style={{
                  background: "var(--altrex-raised)",
                  fontWeight: 700,
                  borderTop: "2px solid var(--altrex-border)",
                  color: "var(--altrex-text)",
                }}
              >
                <tr>
                  <td
                    colSpan={6}
                    style={{
                      padding: "0.625rem 0.75rem",
                      color: "var(--altrex-text)",
                    }}
                  >
                    Totals on page
                  </td>
                  <td
                    style={{
                      padding: "0.625rem 0.75rem",
                      textAlign: "right",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {fmtCurrency(pageTaxTotal)}
                  </td>
                  <td
                    style={{
                      padding: "0.625rem 0.75rem",
                      textAlign: "right",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {fmtCurrency(pageAmountTotal)}
                  </td>
                  <td
                    style={{
                      padding: "0.625rem 0.75rem",
                      textAlign: "right",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {fmtCurrency(pageBalanceTotal)}
                  </td>
                  <td
                    style={{ padding: "0.625rem 0.75rem", textAlign: "center" }}
                  >
                    {docType === "credit_note" ? "Cr" : "Dr"}
                  </td>
                  <td />
                </tr>
                <tr style={{ borderTop: "1px solid var(--altrex-line)" }}>
                  <td
                    colSpan={6}
                    style={{
                      padding: "0.625rem 0.75rem",
                      color: "var(--altrex-text)",
                    }}
                  >
                    Total
                  </td>
                  <td
                    style={{
                      padding: "0.625rem 0.75rem",
                      textAlign: "right",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {fmtCurrency(grandTaxTotal)}
                  </td>
                  <td
                    style={{
                      padding: "0.625rem 0.75rem",
                      textAlign: "right",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {fmtCurrency(grandAmountTotal)}
                  </td>
                  <td
                    style={{
                      padding: "0.625rem 0.75rem",
                      textAlign: "right",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {fmtCurrency(grandBalanceTotal)}
                  </td>
                  <td
                    style={{ padding: "0.625rem 0.75rem", textAlign: "center" }}
                  >
                    {docType === "credit_note" ? "Cr" : "Dr"}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Pagination Controls Footer matching Screenshot */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "0.75rem",
              padding: "0.5rem 0.25rem",
            }}
          >
            {/* Page Buttons */}
            <div
              style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}
            >
              <button
                type="button"
                onClick={() => setCurrentPage(1)}
                disabled={safeCurrentPage === 1}
                style={{
                  padding: "0.25rem 0.5rem",
                  border: "1px solid var(--altrex-border)",
                  background: "var(--altrex-surface)",
                  color: "var(--altrex-text)",
                  borderRadius: "0.25rem",
                  cursor: safeCurrentPage === 1 ? "not-allowed" : "pointer",
                  opacity: safeCurrentPage === 1 ? 0.4 : 1,
                }}
              >
                <ChevronsLeft size={14} />
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safeCurrentPage === 1}
                style={{
                  padding: "0.25rem 0.5rem",
                  border: "1px solid var(--altrex-border)",
                  background: "var(--altrex-surface)",
                  color: "var(--altrex-text)",
                  borderRadius: "0.25rem",
                  cursor: safeCurrentPage === 1 ? "not-allowed" : "pointer",
                  opacity: safeCurrentPage === 1 ? 0.4 : 1,
                }}
              >
                <ChevronLeft size={14} />
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(
                  (p) =>
                    p === 1 ||
                    p === totalPages ||
                    Math.abs(p - safeCurrentPage) <= 2,
                )
                .map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setCurrentPage(p)}
                    style={{
                      padding: "0.25rem 0.625rem",
                      fontSize: "0.8438rem",
                      fontWeight: p === safeCurrentPage ? 700 : 500,
                      border: "1px solid var(--altrex-border)",
                      background:
                        p === safeCurrentPage
                          ? "var(--altrex-primary)"
                          : "var(--altrex-surface)",
                      color:
                        p === safeCurrentPage
                          ? "#ffffff"
                          : "var(--altrex-text)",
                      borderRadius: "0.25rem",
                      cursor: "pointer",
                    }}
                  >
                    {p}
                  </button>
                ))}

              <button
                type="button"
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                disabled={safeCurrentPage === totalPages}
                style={{
                  padding: "0.25rem 0.5rem",
                  border: "1px solid var(--altrex-border)",
                  background: "var(--altrex-surface)",
                  color: "var(--altrex-text)",
                  borderRadius: "0.25rem",
                  cursor:
                    safeCurrentPage === totalPages ? "not-allowed" : "pointer",
                  opacity: safeCurrentPage === totalPages ? 0.4 : 1,
                }}
              >
                <ChevronRight size={14} />
              </button>
              <button
                type="button"
                onClick={() => setCurrentPage(totalPages)}
                disabled={safeCurrentPage === totalPages}
                style={{
                  padding: "0.25rem 0.5rem",
                  border: "1px solid var(--altrex-border)",
                  background: "var(--altrex-surface)",
                  color: "var(--altrex-text)",
                  borderRadius: "0.25rem",
                  cursor:
                    safeCurrentPage === totalPages ? "not-allowed" : "pointer",
                  opacity: safeCurrentPage === totalPages ? 0.4 : 1,
                }}
              >
                <ChevronsRight size={14} />
              </button>
            </div>

            {/* Page Size Selector */}
            <div
              style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
            >
              <select
                className="altrex-input altrex-select"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                style={{
                  height: "2rem",
                  fontSize: "0.8438rem",
                  width: "min(100%, 7.5rem)",
                  background: "var(--altrex-surface)",
                  color: "var(--altrex-text)",
                  border: "1px solid var(--altrex-border)",
                }}
              >
                <option value={10}>10 per page</option>
                <option value={25}>25 per page</option>
                <option value={50}>50 per page</option>
                <option value={100}>100 per page</option>
              </select>
            </div>
          </div>
        </>
      )}

      {copiesRequest && (
        <DocumentCopiesDialog
          output={copiesRequest.output}
          onCancel={() => setCopiesRequest(null)}
          onConfirm={(copies) => {
            const req = copiesRequest;
            setCopiesRequest(null);
            void printDocument(
              req.document,
              req.docType,
              req.format,
              req.output,
              copies,
            );
          }}
        />
      )}

      {isOpenForm && (
        <DocumentForm
          docType={docType}
          title={
            activeDraft
              ? `Continue ${singular} draft`
              : activeDoc
                ? `Edit ${singular}`
                : `New ${singular}`
          }
          subtitle={subtitle}
          initialData={activeDoc}
          draftData={activeDraft?.data}
          onClose={() => {
            setSubmitError(null);
            setIsOpenForm(false);
            setActiveDoc(null);
            setActiveDraft(null);
            if (activeDraft) setShowDrafts(true);
          }}
          onSubmit={handleFormSubmit}
          onSaveDraft={handleSaveDraft}
          isSaving={isSaving}
          submitError={submitError}
          onDismissError={() => setSubmitError(null)}
        />
      )}

      {convertFrom && (
        <DocumentForm
          docType="sales_invoice"
          title={`Tax invoice from ${convertFrom.proformaNo}`}
          subtitle="Check the details and save to issue the tax invoice."
          initialData={convertFrom.source}
          onClose={() => setConvertFrom(null)}
          onSubmit={handleConvertSubmit}
          isSaving={isConverting}
        />
      )}
    </div>
  );
}
