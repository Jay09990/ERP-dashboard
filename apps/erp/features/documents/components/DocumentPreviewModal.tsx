"use client";

import { fetchDocumentParty } from "@/features/documents/document-party";
import {
  PAGE_FORMATS,
  pageEmsAcross,
  pageFormatSpec,
  usePageFormat,
} from "@/features/documents/page-format";
import { gstRegime, partyPlace } from "@/features/documents/gst";
import {
  fetchMissingLineItems,
  itemDisplayName,
  lineItemId,
} from "@/features/documents/line-items-lookup";
import { lineText } from "@/features/documents/line-text";
import {
  companyIdParts,
  hasBrandRightHeader,
  sheetFacts,
  sheetTitle,
  taxRowLabel,
  lineColumnWidths,
} from "@/features/documents/sheet-content";
import { pickPartyAddresses } from "@/features/documents/party-addresses";
import { useItems } from "@/features/items/api";

import { apiClient } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { Edit, Eye, FileText, Printer, Trash2, X } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { DOCUMENT_SHEET_CSS, documentSheetFonts } from "../document-sheet-css";
import {
  TAX_COLUMN_LABEL,
  lineTaxes,
  taxColumns,
  taxTotals,
} from "../tax-columns";
import type { DocumentType } from "./DocumentForm";
import {
  DOCUMENT_PRINT_CONFIG,
  numberToWordsIndian,
  toSafeImageUrl,
} from "./DocumentList";

function extractList(value: any, keys: string[]): any[] {
  if (Array.isArray(value)) return value;
  for (const key of keys) {
    if (Array.isArray(value?.[key])) return value[key];
  }
  for (const key of [
    "data",
    "result",
    "payload",
    "response",
    "Invoices",
    "Quotations",
    "SalesOrders",
    "PurchaseOrders",
    "CreditNotes",
    "DebitNotes",
    "PurchaseInvoices",
    "DeliveryChallans",
    "items",
    "rows",
    "records",
  ]) {
    if (value?.[key] && value[key] !== value) {
      const nested = extractList(value[key], keys);
      if (nested.length > 0) return nested;
    }
  }
  return [];
}

interface DocumentPreviewModalProps {
  doc?: any;
  document?: any;
  docType: DocumentType;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  inline?: boolean;
}

const DOCUMENT_SHEET_FONTS = documentSheetFonts();

export function DocumentPreviewModal({
  doc,
  document: propDoc,
  docType,
  onClose,
  onEdit,
  onDelete,
  inline = false,
}: DocumentPreviewModalProps) {
  const docSummary = doc || propDoc || {};
  const isVendorDoc =
    docType === "purchase_order" ||
    docType === "purchase_invoice" ||
    docType === "debit_note";
  const [detail, setDetail] = useState<any>(docSummary);
  const [company, setCompany] = useState<any>({});
  const [customerData, setCustomerData] = useState<any>({});
  const [units, setUnits] = useState<any[]>([]);
  const [taxRows, setTaxRows] = useState<any[]>([]);
  const [bankRows, setBankRows] = useState<any[]>([]);
  const [cityRows, setCityRows] = useState<any[]>([]);
  const [stateRows, setStateRows] = useState<any[]>([]);
  const [countryRows, setCountryRows] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  // The list's side pane shows the paper only; Preview opens the full-screen
  // view, where the paper format is chosen.
  const [fullView, setFullView] = useState(false);
  const showDialog = !inline || fullView;
  const closeDialog = inline ? () => setFullView(false) : onClose;
  const [documentMode, setDocumentMode] = useState<"proforma" | "tax_invoice">(
    docType === "sales_invoice" ? "tax_invoice" : "proforma",
  );
  const [isConverted, setIsConverted] = useState<boolean>(
    Boolean(docSummary.is_converted) || docType === "sales_invoice",
  );

  const config = DOCUMENT_PRINT_CONFIG[docType];
  const [pageFormat, setPageFormat] = usePageFormat();
  const pageSpec = pageFormatSpec(pageFormat);
  // Item masters, for each line's item name and default description.
  const { data: itemsData, isLoading: itemsLoading } = useItems();
  const itemById = useMemo(() => {
    const map = new Map<string, any>();
    for (const row of extractList(itemsData, ["items", "data", "rows"])) {
      map.set(String(row.item_id ?? row.id), row);
    }
    return map;
  }, [itemsData]);

  useEffect(() => {
    if (!showDialog) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeDialog();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showDialog, closeDialog]);

  useEffect(() => {
    let isMounted = true;
    const documentId =
      docSummary.quotation_id ??
      docSummary.sales_order_id ??
      docSummary.proforma_id ??
      docSummary.delivery_challan_id ??
      docSummary.invoice_id ??
      docSummary.purchase_order_id ??
      docSummary.purchase_invoice_id ??
      docSummary.credit_note_id ??
      docSummary.debit_note_id ??
      docSummary.id;

    async function loadData() {
      setIsLoading(true);
      try {
        const detRes =
          documentId != null
            ? await apiClient
                .get<any>(config.endpoint(documentId))
                .catch(() => docSummary)
            : docSummary;

        const docDetail =
          extractList(
            detRes,
            config.keys.concat([
              "data",
              "Invoices",
              "Quotations",
              "SalesOrders",
              "PurchaseOrders",
              "CreditNotes",
              "DebitNotes",
              "rows",
              "records",
              "items",
            ]),
          )[0] ??
          (detRes && !detRes.message && typeof detRes === "object"
            ? detRes
            : docSummary);

        const partyId =
          docSummary.party_id ??
          docSummary.customer_id ??
          docSummary.vendor_id ??
          docDetail.party_id ??
          docDetail.customer_id ??
          docDetail.vendor_id;

        const [
          profRes,
          custRes,
          uomRes,
          taxRes,
          bankRes,
          cityRes,
          stateRes,
          countryRes,
        ] = await Promise.all([
          apiClient.get<any>(endpoints.auth.profile).catch(() => ({})),
          // Purchase documents are addressed to a vendor, sales ones to a
          // customer.
          fetchDocumentParty(partyId, isVendorDoc),
          apiClient.get<any>(endpoints.masterDropdown("units")).catch(() => []),
          apiClient
            .get<any>(endpoints.masterDropdown("tax-types"))
            .catch(() => []),
          apiClient.get<any>(endpoints.masterDropdown("bank")).catch(() => []),
          apiClient.get<any>(endpoints.masterDropdown("city")).catch(() => []),
          apiClient.get<any>(endpoints.masterDropdown("state")).catch(() => []),
          apiClient
            .get<any>(endpoints.masterDropdown("country"))
            .catch(() => []),
        ]);

        if (!isMounted) return;

        setDetail(docDetail);

        const profileObj =
          (profRes as any)?.data ??
          (profRes as any)?.profile ??
          (profRes as any)?.result ??
          profRes;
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
        setCompany({
          ...profileDetails,
          ...bankDetails,
          bank_id: bankDetails?.bank_id ?? profileDetails?.bank_id ?? null,
        });

        setCustomerData(custRes);

        setUnits(extractList(uomRes, ["units", "data", "rows"]));
        setTaxRows(
          extractList(taxRes, [
            "taxes",
            "taxTypes",
            "tax_types",
            "records",
            "list",
            "data",
            "rows",
          ]),
        );
        setBankRows(extractList(bankRes, ["banks", "data", "rows"]));
        setCityRows(extractList(cityRes, ["cities", "data", "rows"]));
        setStateRows(extractList(stateRes, ["states", "data", "rows"]));
        setCountryRows(extractList(countryRes, ["countries", "data", "rows"]));
      } catch (err) {
        console.error("Preview load error:", err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadData();
    return () => {
      isMounted = false;
    };
  }, [docSummary, docType]);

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

  const money = (val: any) =>
    Number(val || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const fmtDate = (d: string) => {
    try {
      return d
        ? new Date(d).toLocaleDateString("en-GB").replace(/\//g, " - ")
        : "";
    } catch {
      return d ?? "";
    }
  };

  const documentId =
    detail.quotation_id ??
    detail.sales_order_id ??
    detail.proforma_id ??
    detail.delivery_challan_id ??
    detail.invoice_id ??
    detail.purchase_order_id ??
    detail.purchase_invoice_id ??
    detail.credit_note_id ??
    detail.debit_note_id ??
    detail.id ??
    docSummary.quotation_id ??
    docSummary.invoice_id ??
    docSummary.id;

  const docRefNo =
    detail.quotation_no ??
    detail.sales_order_no ??
    detail.proforma_no ??
    detail.invoice_no ??
    detail.purchase_order_no ??
    detail.purchase_invoice_no ??
    detail.pi_no ??
    detail.credit_note_no ??
    detail.debit_note_no ??
    detail.doc_no ??
    docSummary.quotation_no ??
    docSummary.invoice_no ??
    docSummary.pi_no ??
    docSummary.credit_note_no ??
    docSummary.debit_note_no ??
    `#${documentId}`;

  const date =
    detail[config.dateKey] ??
    detail.debit_date ??
    detail.debit_note_date ??
    detail.credit_date ??
    detail.credit_note_date ??
    detail.quotation_date ??
    detail.sales_order_date ??
    detail.invoice_date ??
    detail.delivery_date ??
    detail.created_at ??
    docSummary[config.dateKey] ??
    docSummary.invoice_date ??
    docSummary.created_at ??
    "";

  const validUntil =
    detail.valid_until ??
    detail.due_date ??
    detail.shipping_date ??
    detail.expected_delivery_date ??
    docSummary.due_date ??
    "";

  const items =
    Array.isArray(detail.itemsDetails) && detail.itemsDetails.length > 0
      ? detail.itemsDetails
      : Array.isArray(detail.items) && detail.items.length > 0
        ? detail.items
        : Array.isArray(docSummary.itemsDetails)
          ? docSummary.itemsDetails
          : Array.isArray(docSummary.items)
            ? docSummary.items
            : [];

  // Items the lines use that the loaded items list lacks, fetched by id so
  // each line shows the item name over its description.
  const [extraItems, setExtraItems] = useState<Map<string, any>>(
    () => new Map(),
  );
  const missingItemIds = items
    .map((line: any) => lineItemId(line))
    .filter((id: string) => id && !itemById.has(id) && !extraItems.has(id))
    .join(",");
  useEffect(() => {
    if (!missingItemIds || itemsLoading) return;
    let live = true;
    fetchMissingLineItems(
      missingItemIds.split(",").map((item_id: string) => ({ item_id })),
      itemById,
    ).then((found) => {
      if (live && found.size > 0) {
        setExtraItems((prev) => new Map([...prev, ...found]));
      }
    });
    return () => {
      live = false;
    };
  }, [missingItemIds, itemsLoading, itemById]);

  const allTaxDetails = Array.isArray(detail.taxDetails)
    ? detail.taxDetails
    : Array.isArray(docSummary.taxDetails)
      ? docSummary.taxDetails
      : [];

  const customerName =
    customerData.party_name ??
    customerData.company_name ??
    customerData.customer_name ??
    customerData.vendor_name ??
    customerData.name ??
    detail.party_name ??
    detail.company_name ??
    detail.vendor_name ??
    detail.customer_name ??
    docSummary.vendor_name ??
    docSummary.customer_name ??
    docSummary.party_name ??
    docSummary.company_name ??
    "N/A";

  // Quote/Bill To gets the party's billing address, Ship To its shipping one.
  const { billing: billingAddress, shipping: shippingAddress } =
    pickPartyAddresses(customerData, detail) as {
      billing: any;
      shipping: any;
    };

  const contactPersons: any[] = Array.isArray(customerData.contactpersons)
    ? customerData.contactpersons
    : [];
  const primaryContact = contactPersons[0] ?? null;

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

  const hasDiscountInItems = items.some(
    (item: any) =>
      Number(item.discount_flat || 0) > 0 ||
      Number(item.discount_percent || 0) > 0,
  );

  const discountValue =
    detail.discount_value != null
      ? Number(detail.discount_value)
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
    detail.subtotal_amount != null && detail.discount_value != null
      ? Number(detail.subtotal_amount) - Number(detail.discount_value)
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

  // Taxes and totals for one line, as the PDF prints them.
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
  const lineFigures = (item: any, idx: number) => {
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
    const lineId = item[config.itemIdKey];
    const itemTaxes = allTaxDetails.filter((tax: any) => {
      const ref = tax[config.taxRefKey] ?? tax[`${docType}_item_index`];
      return String(ref) === String(lineId ?? idx);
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
    return {
      quantity,
      rate,
      pctDiscount,
      discAmt,
      taxable,
      lineTax,
      lineTotal:
        item.total_amount != null
          ? Number(item.total_amount)
          : taxable + itemTaxSum,
      uom: unit.unit_code ?? unit.unit_name ?? item.unit_name ?? "NOS",
    };
  };

  // Only the tax columns the document uses: IGST alone, or CGST + SGST.
  const lineTaxList = items.map(
    (item: any, idx: number) => lineFigures(item, idx).lineTax,
  );
  const taxCols = taxColumns(lineTaxList);
  const colTotals = taxTotals(lineTaxList, taxCols);

  const itemTaxTotal = items.reduce(
    (sum: number, item: any) => sum + Number(item.tax_amount || 0),
    0,
  );
  const totalTaxAmount =
    detail.total_tax_amount != null
      ? Number(detail.total_tax_amount)
      : taxCols.reduce((sum, column) => sum + colTotals[column], 0) ||
        itemTaxTotal;

  const roundOff = Number(detail.round_off || docSummary.round_off || 0);
  const total =
    detail.total_amount != null
      ? Number(detail.total_amount)
      : taxableTotal + totalTaxAmount + roundOff;
  const words = `${numberToWordsIndian(Math.round(total))} Only`;

  const bank = lookup(bankRows, company.bank_id);
  const terms = String(
    detail.terms_conditions ?? docSummary.terms_conditions ?? "",
  )
    .split(/\r?\n/)
    .filter(Boolean);
  const hasTerms = terms.length > 0;

  const isCreditNote = docType === "credit_note";
  const isDebitNote = docType === "debit_note";
  const isDeliveryChallan = docType === "delivery_challan";
  const isApproved =
    (detail.status || "draft") === "approved" ||
    (detail.status || "draft") === "sent";

  const safeLogo = toSafeImageUrl(company.logo);

  const qtyText = (value: number) =>
    value.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const pctText = (value: unknown) => String(Number(Number(value).toFixed(2)));
  const columnCount = isDeliveryChallan
    ? 4
    : (hasDiscountInItems ? 8 : 7) + taxCols.length;

  const origInvoiceNo =
    detail.invoice_no ??
    detail.sales_invoice_no ??
    detail.purchase_invoice_no ??
    detail.pi_no ??
    "";
  const origDocNo =
    detail.doc_no ??
    detail.document_no ??
    detail.purchase_invoice_no ??
    detail.pi_no ??
    "";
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
    poNo: String(detail.customer_po_no ?? detail.po_no ?? ""),
    origInvoiceNo: isCreditNote || isDebitNote ? String(origInvoiceNo) : "",
    origInvoiceDate: isCreditNote
      ? fmtDate(
          detail.invoice_date ?? detail.pi_date ?? detail.document_date ?? "",
        )
      : "",
    origDocNo: isDebitNote ? String(origDocNo) : "",
    origDocDate: isDebitNote
      ? fmtDate(detail.doc_date ?? detail.document_date ?? detail.pi_date ?? "")
      : "",
    placeOfSupply: placeOfSupply(),
  });

  const companyName = String(company.company_name ?? "");
  const idParts = companyIdParts(company);
  const bankName = bank.bank_name ?? company.bank_name ?? company.bank ?? "";
  const bankLines = [
    [bankName, company.branch_name ?? company.branch]
      .filter(Boolean)
      .join(", "),
    [
      (company.account_no ?? company.account_number)
        ? `A/c ${company.account_no ?? company.account_number}`
        : "",
      (company.ifsc_code ?? bank.ifsc_code)
        ? `IFSC ${company.ifsc_code ?? bank.ifsc_code}`
        : "",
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

  const partyBlock = (title: string, addr: any, className?: string) => {
    const attention =
      addr.attention_to ?? addr.contact_name ?? primaryContact?.name ?? "";
    const phone =
      addr.phone ?? customerData.phone ?? primaryContact?.phone ?? "";
    const contactLine = [attention, phone].filter(Boolean).join(" · ");
    return (
      <div className={`sheet-party${className ? ` ${className}` : ""}`}>
        <div className="sheet-label">{title}</div>
        <div className="sheet-party-name">{customerName}</div>
        {addressText(addr) && <p>{addressText(addr)}</p>}
        {customerData.gst_no && (
          <p className="strong">GSTIN {customerData.gst_no}</p>
        )}
        {contactLine && <p className="strong">Contact: {contactLine}</p>}
      </div>
    );
  };

  const ribbon = isApproved
    ? "Approved"
    : isConverted || documentMode === "tax_invoice"
      ? "Converted"
      : null;
  const signature = toSafeImageUrl(company.authorized_signature);

  // The sheet sits in a size container and takes its base font size from the
  // container width; everything inside is in em, so a narrow pane shows the
  // whole page scaled down, like the PDF, instead of squeezing or clipping it.
  // The font is the paper width over the ems the printed page holds across
  // (plus this card's padding), so lines wrap as they will on paper.
  const renderFormatPanel = () => (
    <aside className="doc-format-panel" aria-label="Design template">
      <h2>Design template</h2>
      <div
        className="doc-format-picker"
        role="radiogroup"
        aria-label="Paper format"
      >
        {PAGE_FORMATS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={pageFormat === f.id}
            className={pageFormat === f.id ? "is-on" : undefined}
            onClick={() => setPageFormat(f.id)}
          >
            <span className="doc-format-thumb" aria-hidden="true">
              <span
                className="doc-format-shape"
                style={{
                  aspectRatio: f.aspect,
                  // A5 landscape has A4 landscape's proportions; draw it smaller.
                  height: f.id === "a5" ? "71%" : undefined,
                }}
              />
            </span>
            {f.label}
          </button>
        ))}
      </div>
    </aside>
  );

  const renderPaperCard = () => (
    <div
      style={{
        width: "100%",
        maxWidth: `${pageSpec.previewMaxRem}rem`,
        alignSelf: "flex-start",
        display: "flex",
        flexDirection: "column",
        gap: "0.75rem",
      }}
    >
      <div style={{ width: "100%", containerType: "inline-size" }}>
        <div
          className={`doc-sheet fmt-${pageFormat}`}
          style={{
            position: "relative",
            fontSize: `clamp(5px, calc(100cqi / ${pageEmsAcross(pageFormat) + 4.6}), 11px)`,
            aspectRatio: pageSpec.aspect,
            padding: "2.3em",
            borderRadius: "0.25rem",
            boxShadow: "0 0.6rem 1.9rem rgba(0, 0, 0, 0.2)",
            overflow: "hidden",
          }}
        >
          <style>{DOCUMENT_SHEET_FONTS + DOCUMENT_SHEET_CSS}</style>
          {ribbon && (
            <div
              style={{
                position: "absolute",
                top: "0.9em",
                left: "-3.4em",
                padding: "0.25em 3.2em",
                background: "#10b981",
                color: "#ffffff",
                fontSize: "0.8em",
                fontWeight: 700,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                transform: "rotate(-45deg)",
                boxShadow: "0 0.125rem 0.25rem rgba(0,0,0,0.2)",
              }}
            >
              {ribbon}
            </div>
          )}

          {hasBrandRightHeader(docType) ? (
            <header className="sheet-head brand-right">
              <div className="sheet-seller">
                <div className="sheet-company">{companyName}</div>
                {companyAddressText() && (
                  <p className="sheet-addr">{companyAddressText()}</p>
                )}
                {idParts.length > 0 && (
                  <p className="sheet-ids">
                    {idParts.map((part, i) => (
                      <Fragment key={part}>
                        {i > 0 && <span className="dot">·</span>}
                        {part}
                      </Fragment>
                    ))}
                  </p>
                )}
              </div>
              <div className="sheet-brand">
                {safeLogo && (
                  <img
                    className="sheet-logo"
                    src={safeLogo}
                    alt={companyName}
                  />
                )}
                <div className="sheet-title">{sheetTitle(config.label)}</div>
                <div className="sheet-copy">Original Copy</div>
              </div>
            </header>
          ) : (
            <header className="sheet-head">
              <div className="sheet-seller">
                {safeLogo ? (
                  <img
                    className="sheet-logo"
                    src={safeLogo}
                    alt={companyName}
                  />
                ) : (
                  <div className="sheet-company">{companyName}</div>
                )}
                {companyAddressText() && (
                  <p className="sheet-addr">{companyAddressText()}</p>
                )}
                {idParts.length > 0 && (
                  <p className="sheet-ids">
                    {idParts.map((part, i) => (
                      <Fragment key={part}>
                        {i > 0 && <span className="dot">·</span>}
                        {part}
                      </Fragment>
                    ))}
                  </p>
                )}
              </div>
              <div className="sheet-titleblock">
                {(docType === "sales_invoice" ||
                  docType === "purchase_invoice") && (
                  <div className="sheet-copy">Original Copy</div>
                )}
                <div className="sheet-title">
                  {docType === "sales_invoice" || docType === "proforma"
                    ? documentMode === "proforma"
                      ? "Proforma Invoice"
                      : "Tax Invoice"
                    : sheetTitle(config.label)}
                </div>
              </div>
            </header>
          )}

          <div className="sheet-facts">
            {facts.map(([label, value]) => (
              <div key={label} className="sheet-fact">
                <div className="sheet-label">{label}</div>
                <div className="sheet-fact-value">{value}</div>
              </div>
            ))}
          </div>

          <div className="sheet-parties">
            {partyBlock(
              docType === "quotation"
                ? "Quote To"
                : isVendorDoc
                  ? "Vendor"
                  : "Billed To",
              billingAddress,
            )}
            {partyBlock(
              "Shipped To",
              shippingAddress,
              shippingAddress === billingAddress
                ? "sheet-ship same-as-billing"
                : "sheet-ship",
            )}
          </div>

          <table className="sheet-lines">
            <LineColGroup
              challan={isDeliveryChallan}
              moneyColumns={3 + (hasDiscountInItems ? 1 : 0) + taxCols.length}
            />
            <thead>
              <tr>
                <th className="left">#</th>
                <th className="left">Item &amp; description</th>
                <th className="left">HSN/SAC</th>
                <th>Qty</th>
                {!isDeliveryChallan && (
                  <>
                    <th>Rate (₹)</th>
                    {hasDiscountInItems && <th>Discount (₹)</th>}
                    <th>Taxable (₹)</th>
                    {taxCols.map((column) => (
                      <th key={column}>{TAX_COLUMN_LABEL[column]} (₹)</th>
                    ))}
                    <th>Amount (₹)</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td
                    colSpan={columnCount}
                    className="empty"
                    role="status"
                    aria-live="polite"
                    aria-busy="true"
                  >
                    <span className="altrex-spinner" aria-hidden="true" />{" "}
                    Loading document preview details...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={columnCount} className="empty">
                    No items in document.
                  </td>
                </tr>
              ) : (
                items.map((item: any, idx: number) => {
                  const f = lineFigures(item, idx);
                  // The item's name, with the line's description (else the
                  // item's own) underneath.
                  const master =
                    itemById.get(lineItemId(item)) ??
                    extraItems.get(lineItemId(item));
                  const text = lineText(item, itemDisplayName(master));
                  const title = text.title;
                  const masterNote = String(
                    master?.item_description ?? "",
                  ).trim();
                  const note =
                    text.note ??
                    (masterNote && masterNote !== title ? masterNote : "");
                  return (
                    <tr key={idx}>
                      <td className="sno">{idx + 1}</td>
                      <td>
                        <div className="item-name">{title}</div>
                        {note && <div className="item-desc">{note}</div>}
                      </td>
                      <td>{item.hsn_code ?? ""}</td>
                      <td className="num">
                        {qtyText(f.quantity)} {f.uom}
                      </td>
                      {!isDeliveryChallan && (
                        <>
                          <td className="num">{money(f.rate)}</td>
                          {hasDiscountInItems && (
                            <td className="num">
                              {money(f.discAmt)}
                              {f.pctDiscount > 0 && (
                                <div className="sub">
                                  {pctText(f.pctDiscount)}%
                                </div>
                              )}
                            </td>
                          )}
                          <td className="num">{money(f.taxable)}</td>
                          {taxCols.map((column) => {
                            const cell = f.lineTax[column];
                            return (
                              <td key={column} className="num">
                                {money(cell?.amount ?? 0)}
                                {cell && (
                                  <div className="sub">
                                    {pctText(cell.pct)}%
                                  </div>
                                )}
                              </td>
                            );
                          })}
                          <td className="num amount">{money(f.lineTotal)}</td>
                        </>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          {!isDeliveryChallan && (
            <div className="sheet-summary">
              <div className="sheet-summary-left">
                <div>
                  <div className="sheet-label">Amount in words</div>
                  <div className="sheet-words">{words}</div>
                </div>
                {bankLines.length > 0 && (
                  <div>
                    <div className="sheet-label">Bank details</div>
                    <div className="sheet-bank">
                      {bankLines.map((line, i) => (
                        <Fragment key={line}>
                          {i > 0 && <br />}
                          {line}
                        </Fragment>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="sheet-totals">
                {totalRows.map(([label, value]) => (
                  <div key={label} className="sheet-total-row">
                    <span>{label}</span>
                    <span>{value}</span>
                  </div>
                ))}
                <div className="sheet-grand">
                  <span>Total (INR)</span>
                  <strong>₹ {money(total)}</strong>
                </div>
              </div>
            </div>
          )}

          <div className="sheet-bottom">
            {isCreditNote ? (
              <div className="sigs">
                <div className="sig">
                  <div className="sig-space" />
                  <div className="sig-line">Provider signature</div>
                </div>
                <div className="sig">
                  <div className="sig-space" />
                  <div className="sig-line">Receiver signature</div>
                </div>
              </div>
            ) : (
              <>
                {docType !== "delivery_challan" && (
                  <div className="terms">
                    <div className="sheet-label">Terms &amp; conditions</div>
                    {hasTerms ? (
                      terms.map((term: string, i: number) => (
                        <p key={i}>
                          {i + 1}. {term.replace(/^\d+[.)]\s*/, "")}
                        </p>
                      ))
                    ) : (
                      <p>Payment within 7 Days.</p>
                    )}
                  </div>
                )}
                <div className="sig">
                  {companyName && (
                    <div className="sig-for">For {companyName}</div>
                  )}
                  {signature ? (
                    <img src={signature} alt="" />
                  ) : (
                    <div className="sig-space" />
                  )}
                  <div className="sig-line">Authorised signatory</div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const inlinePane = (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        minHeight: "750px",
        background: "var(--altrex-canvas)",
        borderRadius: "8px",
        border: "1px solid var(--altrex-border)",
        overflow: "hidden",
      }}
    >
      {/* SleekBill Top Action Header Bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "var(--altrex-surface)",
          padding: "10px 20px",
          borderBottom: "1px solid var(--altrex-border)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {(docType === "sales_invoice" || docType === "proforma") && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                marginRight: "6px",
              }}
            >
              <span
                style={{
                  fontSize: "13px",
                  fontWeight: 600,
                  color: "var(--altrex-muted)",
                }}
              >
                Convert:
              </span>
              <select
                value={documentMode}
                onChange={(e) => {
                  const val = e.target.value as "proforma" | "tax_invoice";
                  setDocumentMode(val);
                  setIsConverted(val === "tax_invoice");
                }}
                style={{
                  backgroundColor: "var(--altrex-surface)",
                  color: "var(--altrex-text)",
                  fontWeight: 700,
                  fontSize: "13px",
                  padding: "5px 10px",
                  borderRadius: "5px",
                  border: "1px solid var(--altrex-border)",
                  cursor: "pointer",
                }}
              >
                <option value="proforma">PROFORMA</option>
                <option value="tax_invoice">TAX INVOICE</option>
              </select>
            </div>
          )}
          <button
            type="button"
            onClick={onEdit}
            style={{
              backgroundColor: "#f59e0b",
              color: "#ffffff",
              fontWeight: 600,
              fontSize: "13.5px",
              padding: "6px 14px",
              borderRadius: "5px",
              border: "none",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
            }}
          >
            <Edit size={14} /> Edit
          </button>
          <button
            type="button"
            onClick={() => setFullView(true)}
            style={{
              backgroundColor: "var(--altrex-surface)",
              color: "var(--altrex-text)",
              fontWeight: 500,
              fontSize: "13.5px",
              padding: "6px 14px",
              borderRadius: "5px",
              border: "1px solid var(--altrex-border)",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
            }}
          >
            <Eye size={14} /> Preview
          </button>
          <button
            type="button"
            onClick={() => {
              const printEvt = new CustomEvent("altrex-print-doc", {
                detail: {
                  document: detail,
                  docType,
                  format: pageFormat,
                  output: "pdf",
                },
              });
              window.dispatchEvent(printEvt);
            }}
            style={{
              backgroundColor: "var(--altrex-surface)",
              color: "var(--altrex-text)",
              fontWeight: 500,
              fontSize: "13.5px",
              padding: "6px 14px",
              borderRadius: "5px",
              border: "1px solid var(--altrex-border)",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
            }}
          >
            <FileText size={14} /> PDF
          </button>
          <button
            type="button"
            onClick={() => {
              const printEvt = new CustomEvent("altrex-print-doc", {
                detail: { document: detail, docType, format: pageFormat },
              });
              window.dispatchEvent(printEvt);
            }}
            style={{
              backgroundColor: "var(--altrex-surface)",
              color: "var(--altrex-text)",
              fontWeight: 500,
              fontSize: "13.5px",
              padding: "6px 14px",
              borderRadius: "5px",
              border: "1px solid var(--altrex-border)",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
            }}
          >
            <Printer size={14} /> Print
          </button>
          <button
            type="button"
            onClick={onDelete}
            style={{
              backgroundColor: "rgba(220, 38, 38, 0.08)",
              color: "#dc2626",
              fontWeight: 500,
              fontSize: "13.5px",
              padding: "6px 12px",
              borderRadius: "5px",
              border: "1px solid rgba(220, 38, 38, 0.2)",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
            }}
          >
            <Trash2 size={14} /> Delete
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          title="Close preview"
          aria-label="Close preview"
          style={{
            background: "transparent",
            border: "none",
            color: "var(--altrex-muted)",
            cursor: "pointer",
            padding: "4px 8px",
            borderRadius: "4px",
          }}
        >
          <X size={22} />
        </button>
      </div>

      {/* Paper Container */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "24px 16px",
          display: "flex",
          justifyContent: "center",
          background: "var(--altrex-canvas)",
        }}
      >
        {renderPaperCard()}
      </div>
    </div>
  );

  const dialog = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${config?.label ?? "Document"} Preview`}
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.75)",
        backdropFilter: "blur(4px)",
        zIndex: 999,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      {/* Top Action Header Bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          background: "var(--altrex-surface)",
          padding: "10px 24px",
          borderBottom: "1px solid var(--altrex-border)",
          boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          {(docType === "sales_invoice" || docType === "proforma") && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                marginRight: "6px",
              }}
            >
              <span
                style={{
                  fontSize: "13px",
                  fontWeight: 600,
                  color: "var(--altrex-muted)",
                }}
              >
                Convert:
              </span>
              <select
                value={documentMode}
                onChange={(e) => {
                  const val = e.target.value as "proforma" | "tax_invoice";
                  setDocumentMode(val);
                  setIsConverted(val === "tax_invoice");
                }}
                style={{
                  backgroundColor: "var(--altrex-surface)",
                  color: "var(--altrex-text)",
                  fontWeight: 700,
                  fontSize: "13px",
                  padding: "5px 10px",
                  borderRadius: "5px",
                  border: "1px solid var(--altrex-border)",
                  cursor: "pointer",
                }}
              >
                <option value="proforma">PROFORMA</option>
                <option value="tax_invoice">TAX INVOICE</option>
              </select>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              if (inline) setFullView(false);
              onEdit();
            }}
            style={{
              backgroundColor: "#f59e0b",
              color: "#ffffff",
              fontWeight: 600,
              fontSize: "13.5px",
              padding: "6px 14px",
              borderRadius: "5px",
              border: "none",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
            }}
          >
            <Edit size={14} /> Edit
          </button>

          <button
            type="button"
            onClick={() => {
              const printEvt = new CustomEvent("altrex-print-doc", {
                detail: {
                  document: detail,
                  docType,
                  format: pageFormat,
                  output: "pdf",
                },
              });
              window.dispatchEvent(printEvt);
            }}
            style={{
              backgroundColor: "var(--altrex-surface)",
              color: "var(--altrex-text)",
              fontWeight: 500,
              fontSize: "13.5px",
              padding: "6px 14px",
              borderRadius: "5px",
              border: "1px solid var(--altrex-border)",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
            }}
          >
            <FileText size={14} /> PDF
          </button>

          <button
            type="button"
            onClick={() => {
              const printEvt = new CustomEvent("altrex-print-doc", {
                detail: { document: detail, docType, format: pageFormat },
              });
              window.dispatchEvent(printEvt);
            }}
            style={{
              backgroundColor: "var(--altrex-surface)",
              color: "var(--altrex-text)",
              fontWeight: 500,
              fontSize: "13.5px",
              padding: "6px 14px",
              borderRadius: "5px",
              border: "1px solid var(--altrex-border)",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
            }}
          >
            <Printer size={14} /> Print
          </button>

          <button
            type="button"
            onClick={onDelete}
            style={{
              backgroundColor: "rgba(220, 38, 38, 0.08)",
              color: "#dc2626",
              fontWeight: 500,
              fontSize: "13.5px",
              padding: "6px 12px",
              borderRadius: "5px",
              border: "1px solid rgba(220, 38, 38, 0.2)",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
            }}
          >
            <Trash2 size={14} /> Delete
          </button>
        </div>

        <button
          type="button"
          onClick={closeDialog}
          aria-label="Close preview"
          style={{
            background: "transparent",
            border: "none",
            color: "var(--altrex-muted)",
            cursor: "pointer",
            padding: "4px",
            borderRadius: "6px",
          }}
        >
          <X size={22} />
        </button>
      </div>

      {/* Format choices on the left, the paper on the right */}
      <div style={{ flex: 1, minHeight: 0, display: "flex" }}>
        {renderFormatPanel()}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            overflowY: "auto",
            padding: "32px 24px",
            display: "flex",
            justifyContent: "center",
            background: "var(--altrex-canvas)",
          }}
        >
          {renderPaperCard()}
        </div>
      </div>
    </div>
  );

  if (!inline) return dialog;
  return (
    <>
      {inlinePane}
      {fullView && dialog}
    </>
  );
}

/** Fixed column widths for the item table (see lineColumnWidths). */
function LineColGroup({
  moneyColumns,
  challan,
}: {
  moneyColumns: number;
  challan: boolean;
}) {
  const w = lineColumnWidths(moneyColumns, challan);
  const money = challan ? 0 : moneyColumns;
  return (
    <colgroup>
      <col style={{ width: `${w.sno}%` }} />
      <col style={{ width: `${w.item}%` }} />
      <col style={{ width: `${w.hsn}%` }} />
      <col style={{ width: `${w.qty}%` }} />
      {Array.from({ length: money }, (_, i) => (
        <col key={i} style={{ width: `${w.money}%` }} />
      ))}
    </colgroup>
  );
}
