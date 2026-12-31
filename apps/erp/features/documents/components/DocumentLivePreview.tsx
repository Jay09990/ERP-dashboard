"use client";

import { fetchDocumentParty } from "@/features/documents/document-party";
import {
  documentIdOf,
  documentLabelOf,
  documentNumberOf,
} from "@/features/documents/document-ref";
import {
  type GstRegime,
  gstCodeOfState,
  gstRegime,
  partyPlace,
} from "@/features/documents/gst";
import { itemDisplayName } from "@/features/documents/line-items-lookup";
import {
  PAGE_FORMATS,
  pageEmsAcross,
  pageFormatSpec,
  usePageFormat,
} from "@/features/documents/page-format";
import {
  addressGstNo,
  addressHeading,
  pickPartyAddresses,
} from "@/features/documents/party-addresses";
import {
  companyIdParts,
  hasBrandRightHeader,
  lineColumnWidths,
  sheetFacts,
  sheetTitle,
  taxRowLabel,
} from "@/features/documents/sheet-content";
import {
  TAX_COLUMN_LABEL,
  lineTaxes,
  taxColumns,
  taxTotals,
} from "@/features/documents/tax-columns";
import { bankApi, cityApi, countryApi, stateApi } from "@/features/masters/api";
import { normalizeProfile } from "@/features/profile/form-values";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Circle, FileText } from "lucide-react";
import { Fragment, useMemo } from "react";
import { DOCUMENT_SHEET_CSS, documentSheetFonts } from "../document-sheet-css";
import type { DocumentFormLineItemDraft, DocumentType } from "./DocumentForm";
import {
  DOCUMENT_PRINT_CONFIG,
  numberToWordsIndian,
  toSafeImageUrl,
} from "./DocumentList";

type Rec = Record<string, unknown>;

const asRec = (value: unknown): Rec =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Rec)
    : {};

const str = (value: unknown): string =>
  value == null ? "" : typeof value === "object" ? "" : String(value);

function extractList(value: unknown, keys: string[]): Rec[] {
  if (Array.isArray(value)) return value.map(asRec);
  const rec = asRec(value);
  for (const key of keys) {
    const candidate = rec[key];
    if (Array.isArray(candidate)) return candidate.map(asRec);
  }
  for (const key of ["data", "result", "payload", "response"]) {
    const nested = rec[key];
    if (nested && nested !== value) {
      const found = extractList(nested, keys);
      if (found.length > 0) return found;
    }
  }
  return [];
}

function getTaxValue(tax: Rec | undefined) {
  if (!tax) return 0;
  return Number(
    tax.tax_percentage ??
      tax.percentage ??
      tax.tax_amount ??
      tax.amount ??
      tax.value ??
      0,
  );
}

function calculateTaxAmount(taxableAmount: number, tax: Rec | undefined) {
  const taxValue = getTaxValue(tax);
  return str(tax?.tax_type).toLowerCase() === "fixed"
    ? taxValue
    : (taxableAmount * taxValue) / 100;
}

const DOCUMENT_SHEET_FONTS = documentSheetFonts();

interface DocumentLivePreviewProps {
  docType: DocumentType;
  initialData?: Rec | null;
  partyId: string;
  listedParty?: Rec;
  partyDetail?: Rec;
  /** The billing and shipping addresses picked in the form. */
  addressIds: Rec;
  isVendorDoc: boolean;
  docDate: string;
  validUntil: string;
  customerPoNo: string;
  poNo: string;
  selectedInvoiceId: string;
  selectedInvoice?: Rec;
  reasonText: string;
  notes: string;
  terms: string;
  status: string;
  lineItems: DocumentFormLineItemDraft[];
  itemsMap: Map<string, Rec>;
  taxTypesMap: Map<string, Rec>;
  unitCodeById: Map<string, string>;
  profileData?: unknown;
  companyGstNo?: string;
  stateNames: Map<string, string>;
  gst: {
    regime: GstRegime | null;
    companyState?: string | null;
    partyState?: string | null;
  };
}

export function DocumentLivePreview({
  docType,
  initialData,
  partyId,
  listedParty,
  partyDetail,
  addressIds,
  isVendorDoc,
  docDate,
  validUntil,
  customerPoNo,
  poNo,
  selectedInvoiceId,
  selectedInvoice,
  reasonText,
  notes,
  terms,
  status,
  lineItems,
  itemsMap,
  taxTypesMap,
  unitCodeById,
  profileData,
  companyGstNo,
  stateNames,
  gst,
}: DocumentLivePreviewProps) {
  const config = DOCUMENT_PRINT_CONFIG[docType];
  const [pageFormat, setPageFormat] = usePageFormat();
  const pageSpec = pageFormatSpec(pageFormat);

  // Fetch full party details (addresses, GSTIN, contact persons) when selected.
  const { data: fetchedParty } = useQuery({
    queryKey: ["doc-live-party", isVendorDoc ? "vendor" : "customer", partyId],
    queryFn: () => fetchDocumentParty(partyId, isVendorDoc),
    enabled: Boolean(partyId),
    staleTime: 60_000,
  });

  const { data: banksData } = bankApi.useDropdown();
  const { data: citiesData } = cityApi.useDropdown();
  const { data: statesData } = stateApi.useDropdown();
  const { data: countriesData } = countryApi.useDropdown();

  const bankRows = useMemo(
    () => extractList(banksData, ["banks", "data", "rows"]),
    [banksData],
  );
  const cityRows = useMemo(
    () => extractList(citiesData, ["cities", "data", "rows"]),
    [citiesData],
  );
  const stateRows = useMemo(
    () => extractList(statesData, ["states", "data", "rows"]),
    [statesData],
  );
  const countryRows = useMemo(
    () => extractList(countriesData, ["countries", "data", "rows"]),
    [countriesData],
  );

  const company = useMemo(() => {
    const normalized = normalizeProfile(profileData);
    return {
      ...normalized,
      gst_no: normalized.gst_no || companyGstNo || "",
    } as Rec;
  }, [profileData, companyGstNo]);

  const customerData = useMemo(() => {
    if (!partyId) return {} as Rec;
    return {
      ...asRec(listedParty),
      ...asRec(partyDetail),
      ...asRec(fetchedParty),
    } as Rec;
  }, [partyId, listedParty, partyDetail, fetchedParty]);

  const lookup = (list: Rec[], id: unknown): Rec =>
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

  const money = (val: unknown) =>
    Number(val || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const fmtDate = (d: string) => {
    if (!d) return "";
    try {
      const parsed = new Date(d.length <= 10 ? `${d}T00:00:00` : d);
      if (Number.isNaN(parsed.getTime())) return d;
      return parsed.toLocaleDateString("en-GB").replace(/\//g, " - ");
    } catch {
      return d;
    }
  };

  const docRefNo =
    documentNumberOf(initialData, docType) ??
    (documentIdOf(initialData, docType)
      ? documentLabelOf(initialData, docType)
      : "DRAFT");

  const customerName = partyId
    ? str(
        customerData.party_name ??
          customerData.company_name ??
          customerData.customer_name ??
          customerData.vendor_name ??
          customerData.name,
      ) || "Selected Party"
    : "";

  const { billing: billingAddress, shipping: shippingAddress } =
    pickPartyAddresses(customerData, addressIds);

  const contactPersons: Rec[] = Array.isArray(customerData.contactpersons)
    ? customerData.contactpersons.map(asRec)
    : [];
  const primaryContact = contactPersons[0] ?? null;

  const addressText = (addr: Rec) => {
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
    const name = str(
      stateObj.state_name ??
        stateObj.name ??
        gst.partyState ??
        gst.companyState,
    );
    const gstin =
      billingAddress.state_id != null ? customerData.gst_no : company.gst_no;
    const digits =
      /\d{1,2}/.exec(
        str(stateObj.gst_state_code ?? stateObj.state_code),
      )?.[0] ??
      gstCodeOfState(name) ??
      /^\d{2}/.exec(str(gstin))?.[0];
    return digits ? `${name} (${digits})`.trim() : name;
  };

  const docRegime = useMemo(
    () =>
      gst.regime ??
      gstRegime(
        partyPlace(company),
        partyPlace(
          customerData,
          pickPartyAddresses(customerData, addressIds).billing,
        ),
        stateNames,
      ).regime,
    [gst.regime, company, customerData, addressIds, stateNames],
  );

  // Determine which lines to render on the live sheet:
  // Any line with a product selected, description typed, or non-zero rate.
  const activeLines = lineItems.filter(
    (line) =>
      Boolean(line.item_id) ||
      Boolean(line.description.trim()) ||
      Number(line.unit_rate) > 0,
  );

  const hasDiscountInItems = activeLines.some(
    (line) => Number(line.discount_value || 0) > 0,
  );

  const lineFiguresList = activeLines.map((line, index) => {
    const master = itemsMap.get(line.item_id);
    const quantity = Number(line.quantity || 0);
    const rate = Number(line.unit_rate || 0);
    const gross = quantity * rate;
    const discVal = Number(line.discount_value || 0);
    const discAmt =
      line.discount_type === "percent" ? (gross * discVal) / 100 : discVal;
    const pctDiscount =
      line.discount_type === "percent"
        ? discVal
        : gross > 0
          ? (discAmt / gross) * 100
          : 0;
    const taxable = gross - discAmt;

    const taxRowItems = line.selected_taxes
      .map((taxId) => {
        const taxObj = taxTypesMap.get(String(taxId));
        if (!taxObj) return null;
        const amount = calculateTaxAmount(taxable, taxObj);
        const pct =
          str(taxObj.tax_type).toLowerCase() === "fixed"
            ? undefined
            : getTaxValue(taxObj);
        return {
          tax_name: str(taxObj.tax_name ?? taxObj.name),
          tax_amount: amount,
          tax_percent: pct,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const lineTax = lineTaxes(
      taxRowItems,
      (row) => row.tax_name,
      taxable,
      0,
      docRegime,
    );
    const lineTaxSum = taxRowItems.reduce((sum, t) => sum + t.tax_amount, 0);
    const uom = unitCodeById.get(line.unit_id || str(master?.unit_id)) ?? "NOS";

    const masterName = itemDisplayName(master);
    const title = masterName || line.description.trim() || "Line item";
    const desc = line.description.trim();
    const note = desc && desc !== title ? desc : "";
    const hsn = line.hsn_code.trim() || str(master?.hsn_code).trim() || "";

    return {
      key: `${line.item_id || "custom"}-${index}`,
      line,
      title,
      note,
      hsn,
      quantity,
      rate,
      pctDiscount,
      discAmt,
      taxable,
      lineTax,
      lineTotal: taxable + lineTaxSum,
      uom,
    };
  });

  const lineTaxList = lineFiguresList.map((f) => f.lineTax);
  const taxCols = taxColumns(lineTaxList);
  const colTotals = taxTotals(lineTaxList, taxCols);

  const discountValue = lineFiguresList.reduce((sum, f) => sum + f.discAmt, 0);
  const taxableTotal = lineFiguresList.reduce((sum, f) => sum + f.taxable, 0);
  const totalTaxAmount = taxCols.reduce(
    (sum, column) => sum + colTotals[column],
    0,
  );
  const subtotalBeforeRound = taxableTotal + totalTaxAmount;
  const roundOff = Number(
    (Math.round(subtotalBeforeRound) - subtotalBeforeRound).toFixed(2),
  );
  const total = subtotalBeforeRound + roundOff;
  const words = `${numberToWordsIndian(Math.round(total))} Only`;

  const bank = lookup(bankRows, company.bank_id);
  const termLines = terms
    .split(/\r?\n/)
    .map((t) => t.trim())
    .filter(Boolean);
  const noteLines = [
    notes.trim(),
    reasonText.trim() ? `Reason: ${reasonText.trim()}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const isCreditNote = docType === "credit_note";
  const isDebitNote = docType === "debit_note";
  const isDeliveryChallan = docType === "delivery_challan";
  const isApproved = status === "approved" || status === "sent";

  const safeLogo = toSafeImageUrl(str(company.logo));
  const signature = toSafeImageUrl(str(company.authorized_signature));

  const qtyText = (value: number) =>
    value.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const pctText = (value: unknown) => String(Number(Number(value).toFixed(2)));
  const columnCount = isDeliveryChallan
    ? 4
    : (hasDiscountInItems ? 8 : 7) + taxCols.length;

  const origInvoiceNo = str(
    selectedInvoice?.invoice_no ??
      selectedInvoice?.purchase_invoice_no ??
      selectedInvoice?.pi_no ??
      selectedInvoice?.doc_no ??
      initialData?.invoice_no ??
      initialData?.sales_invoice_no ??
      initialData?.purchase_invoice_no ??
      initialData?.pi_no,
  );
  const origInvoiceDate = fmtDate(
    str(
      selectedInvoice?.invoice_date ??
        selectedInvoice?.pi_date ??
        selectedInvoice?.document_date ??
        initialData?.invoice_date ??
        initialData?.pi_date ??
        initialData?.document_date,
    ),
  );
  const origDocNo = str(
    selectedInvoice?.doc_no ??
      selectedInvoice?.document_no ??
      selectedInvoice?.purchase_invoice_no ??
      selectedInvoice?.pi_no ??
      initialData?.doc_no ??
      initialData?.document_no ??
      initialData?.purchase_invoice_no ??
      initialData?.pi_no,
  );

  const facts = sheetFacts({
    docType,
    docNo: docRefNo,
    date: fmtDate(docDate) || "Pending",
    until: isDeliveryChallan
      ? fmtDate(validUntil || docDate)
      : validUntil
        ? fmtDate(validUntil)
        : "",
    poNo: str(
      customerPoNo || poNo || initialData?.customer_po_no || initialData?.po_no,
    ),
    origInvoiceNo: isCreditNote || isDebitNote ? origInvoiceNo : "",
    origInvoiceDate: isCreditNote ? origInvoiceDate : "",
    origDocNo: isDebitNote ? origDocNo : "",
    origDocDate: isDebitNote ? origInvoiceDate : "",
    placeOfSupply: placeOfSupply() || (partyId ? "" : "Pending"),
  });

  const companyName = str(company.company_name);
  const idParts = companyIdParts(company);
  const bankName = str(bank.bank_name ?? company.bank_name ?? company.bank);
  const bankLines = [
    [bankName, str(company.branch_name ?? company.branch)]
      .filter(Boolean)
      .join(", "),
    [
      (company.account_no ?? company.account_number)
        ? `A/c ${str(company.account_no ?? company.account_number)}`
        : "",
      (company.ifsc_code ?? bank.ifsc_code)
        ? `IFSC ${str(company.ifsc_code ?? bank.ifsc_code)}`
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

  // Completion checklist to help users see what is done vs. what is pending.
  const validItemsCount = lineItems.filter(
    (line) => Boolean(line.item_id) && Number(line.quantity) > 0,
  ).length;
  const hasAnyTax = lineItems.some((line) => line.selected_taxes.length > 0);
  const needsLinkedInvoice =
    docType === "credit_note" || docType === "debit_note";

  const checklist = [
    {
      label: isVendorDoc ? "Vendor" : "Party",
      done: Boolean(partyId),
      required: true,
    },
    ...(needsLinkedInvoice
      ? [
          {
            label: "Invoice",
            done: Boolean(selectedInvoiceId),
            required: true,
          },
        ]
      : []),
    {
      label: "Date",
      done: Boolean(docDate),
      required: true,
    },
    {
      label:
        validItemsCount > 0
          ? `${validItemsCount} Item${validItemsCount > 1 ? "s" : ""}`
          : "Items",
      done: validItemsCount > 0,
      required: true,
    },
    ...(!isDeliveryChallan
      ? [
          {
            label: "Taxes",
            done: hasAnyTax,
            required: false,
          },
        ]
      : []),
    {
      label: "Terms",
      done: termLines.length > 0,
      required: false,
    },
  ];

  const partyBlock = (blockTitle: string, addr: Rec, className?: string) => {
    if (!partyId) {
      return (
        <div className={`sheet-party${className ? ` ${className}` : ""}`}>
          <div className="sheet-label">{blockTitle}</div>
          <div className="sheet-party-name sheet-pending">
            Select {isVendorDoc ? "vendor" : "customer / party"}...
          </div>
          <p className="sheet-pending">
            Address, GSTIN, and place of supply will appear here.
          </p>
        </div>
      );
    }

    const attention = str(
      addr.attention_to ?? addr.contact_name ?? primaryContact?.name,
    );
    const phone = str(
      addr.phone ?? customerData.phone ?? primaryContact?.phone,
    );
    const contactLine = [attention, phone].filter(Boolean).join(" · ");
    const gstNo = addressGstNo(addr, customerData.gst_no);
    return (
      <div className={`sheet-party${className ? ` ${className}` : ""}`}>
        <div className="sheet-label">{blockTitle}</div>
        <div className="sheet-party-name">
          {addressHeading(addr, billingAddress, customerName)}
        </div>
        {addressText(addr) && <p>{addressText(addr)}</p>}
        {gstNo && <p className="strong">GSTIN {gstNo}</p>}
        {contactLine && <p className="strong">Contact: {contactLine}</p>}
      </div>
    );
  };

  const moneyColCount = isDeliveryChallan
    ? 0
    : 3 + (hasDiscountInItems ? 1 : 0) + taxCols.length;
  const w = lineColumnWidths(moneyColCount, isDeliveryChallan);

  return (
    <aside className="doc-live-preview-pane" aria-label="Live document preview">
      {/* Preview Toolbar & Completion Checklist */}
      <div className="doc-live-preview-bar">
        <div className="doc-live-preview-title">
          <FileText size={14} aria-hidden="true" />
          <span>Live Document Preview</span>
        </div>

        <fieldset className="doc-live-format-tabs" aria-label="Paper format">
          {PAGE_FORMATS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={pageFormat === f.id}
              className={pageFormat === f.id ? "is-on" : undefined}
              onClick={() => setPageFormat(f.id)}
            >
              {f.label}
            </button>
          ))}
        </fieldset>
      </div>

      {/* What is done / What is missing checklist */}
      <div className="doc-live-checklist" aria-label="Document readiness">
        {checklist.map((item) => (
          <span
            key={item.label}
            className={`doc-live-check ${
              item.done
                ? "is-done"
                : item.required
                  ? "is-missing"
                  : "is-optional"
            }`}
          >
            {item.done ? (
              <CheckCircle2 size={12} aria-hidden="true" />
            ) : item.required ? (
              <AlertCircle size={12} aria-hidden="true" />
            ) : (
              <Circle size={12} aria-hidden="true" />
            )}
            <span>{item.label}</span>
          </span>
        ))}
      </div>

      {/* Paper Sheet Container */}
      <div className="doc-live-paper-stage">
        <div
          style={{
            width: "100%",
            maxWidth: `${pageSpec.previewMaxRem}rem`,
            containerType: "inline-size",
          }}
        >
          <div
            className={`doc-sheet fmt-${pageFormat}`}
            style={{
              position: "relative",
              fontSize: `clamp(4.5px, calc(100cqi / ${pageEmsAcross(pageFormat) + 4.6}), 10.5px)`,
              minHeight: "fit-content",
              aspectRatio: pageSpec.aspect,
              padding: "2.3em",
              borderRadius: "0.25rem",
              boxShadow: "0 0.6rem 1.9rem rgba(0, 0, 0, 0.28)",
              overflow: "hidden",
            }}
          >
            <style>{`${DOCUMENT_SHEET_FONTS}${DOCUMENT_SHEET_CSS}
              .doc-sheet .sheet-pending { color: #94a3b8 !important; font-style: italic; font-weight: 400 !important; }
              .doc-sheet .sheet-notes { margin-top: 0.5em; padding-top: 0.6em; border-top: 1px dashed #cbd5e1; }
              .doc-sheet .sheet-notes p { margin-top: 0.25em; color: var(--sheet-text); font-size: 1.09em; line-height: 1.45; white-space: pre-line; }
            `}</style>

            {isApproved && (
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
                Approved
              </div>
            )}

            {hasBrandRightHeader(docType) ? (
              <header className="sheet-head brand-right">
                <div className="sheet-seller">
                  <div className="sheet-company">
                    {companyName || "Your Company Name"}
                  </div>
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
                  <div className="sheet-copy">
                    {initialData ? "Original Copy" : "Draft Preview"}
                  </div>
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
                    <div className="sheet-company">
                      {companyName || "Your Company Name"}
                    </div>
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
                  <div className="sheet-copy">
                    {initialData ? "Original Copy" : "Draft Preview"}
                  </div>
                  <div className="sheet-title">{sheetTitle(config.label)}</div>
                </div>
              </header>
            )}

            <div className="sheet-facts">
              {facts.map(([label, value]) => (
                <div key={label} className="sheet-fact">
                  <div className="sheet-label">{label}</div>
                  <div
                    className={`sheet-fact-value${
                      value === "DRAFT" || value === "Pending"
                        ? " sheet-pending"
                        : ""
                    }`}
                  >
                    {value}
                  </div>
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
              {partyId &&
                partyBlock(
                  "Shipped To",
                  shippingAddress,
                  shippingAddress === billingAddress
                    ? "sheet-ship same-as-billing"
                    : "sheet-ship",
                )}
            </div>

            <table className="sheet-lines">
              <colgroup>
                <col style={{ width: `${w.sno}%` }} />
                <col style={{ width: `${w.item}%` }} />
                <col style={{ width: `${w.hsn}%` }} />
                <col style={{ width: `${w.qty}%` }} />
                {Array.from({ length: moneyColCount }, (_, i) => (
                  <col key={`col-${i + 1}`} style={{ width: `${w.money}%` }} />
                ))}
              </colgroup>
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
                {lineFiguresList.length === 0 ? (
                  <tr>
                    <td colSpan={columnCount} className="empty sheet-pending">
                      No line items added yet — select a product on the left to
                      preview items, taxes, and totals.
                    </td>
                  </tr>
                ) : (
                  lineFiguresList.map((f, idx) => (
                    <tr key={f.key}>
                      <td className="sno">{idx + 1}</td>
                      <td>
                        <div className="item-name">{f.title}</div>
                        {f.note && <div className="item-desc">{f.note}</div>}
                      </td>
                      <td>{f.hsn}</td>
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
                  ))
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
                  {noteLines && (
                    <div className="sheet-notes">
                      <div className="sheet-label">Notes</div>
                      <p>{noteLines}</p>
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
                      {termLines.length > 0 ? (
                        termLines.map((term, i) => (
                          <p key={`${i}-${term}`}>
                            {i + 1}. {term.replace(/^\d+[.)]\s*/, "")}
                          </p>
                        ))
                      ) : (
                        <p className="sheet-pending">
                          Default: Payment within 7 Days.
                        </p>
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
    </aside>
  );
}
