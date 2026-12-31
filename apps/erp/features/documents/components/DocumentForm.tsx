"use client";

import { toDateInput } from "@/lib/date-input";
import { sortByName } from "@/lib/sort-options";
import {
  DUE_DAY_PRESETS,
  addDays,
  daysBetween,
} from "@/features/documents/due-date";
import { useItems } from "@/features/items/api";
import { ItemFormDrawer } from "@/features/items/components/ItemFormDrawer";
import { stateApi, taxTypesApi, uomApi } from "@/features/masters/api";
import { useCompanyProfile } from "@/features/profile/api";
import { normalizeProfile } from "@/features/profile/form-values";
import { apiClient } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import type { ApiErrorInfo } from "@/lib/api/error-message";
import { useCanOpen } from "@/lib/auth/use-can-open";
import { useSessionStore } from "@/stores/session-store";
import { Button, StatusPill, statusLabel, toast } from "@altrex/ui";
import {
  documentIdOf,
  documentLabelOf,
} from "@/features/documents/document-ref";
import { nextStatuses } from "@/features/documents/status-flows";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Eye,
  EyeOff,
  FileText,
  PackagePlus,
  Plus,
  Receipt,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { applyGst, gstRegime, gstTaxesFor, partyPlace } from "../gst";
import {
  type AddressKind,
  addressChoices,
  addressHeading,
  addressIdOf,
  addressLabel,
  pickPartyAddresses,
} from "../party-addresses";
import { fetchDocumentParty } from "../document-party";
import { documentRecord } from "../status-update";
import { DOCUMENT_PRINT_CONFIG } from "./DocumentList";
import { newPartyId } from "../new-party";
import { DocumentLivePreview } from "./DocumentLivePreview";
import { NewPartyDrawer } from "./NewPartyDrawer";
import { TaxTagInput } from "./TaxTagInput";

import { Select } from "@/components/shared/Select";

export type DocumentType =
  | "quotation"
  | "sales_order"
  | "proforma"
  | "delivery_challan"
  | "sales_invoice"
  | "purchase_order"
  | "purchase_invoice"
  | "credit_note"
  | "debit_note";

export type DocumentFormLineItemDraft = {
  quotation_item_id?: number;
  sales_order_item_id?: number;
  proforma_item_id?: number;
  delivery_challan_item_id?: number;
  invoice_item_id?: number;
  purchase_order_item_id?: number;
  purchase_invoice_item_id?: number;
  credit_note_item_id?: number;
  debit_note_item_id?: number;
  item_id: string;
  description: string;
  quantity: number;
  hsn_code: string;
  unit_id: string;
  unit_rate: number;
  discount_type: "percent" | "flat";
  discount_value: number;
  selected_taxes: number[];
};

export type DocumentFormDraft = {
  partyId: string;
  partyName: string;
  /** Missing in drafts saved before addresses could be picked. */
  billingAddressId?: string;
  shippingAddressId?: string;
  selectedInvoiceId: string;
  reasonId: string;
  reasonText: string;
  docDate: string;
  validUntil: string;
  customerPoNo: string;
  customerPoDate: string;
  poNo: string;
  poDate: string;
  notes: string;
  terms: string;
  status: string;
  lineItems: DocumentFormLineItemDraft[];
};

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

interface DocumentFormProps {
  docType: DocumentType;
  title: string;
  subtitle: string;
  initialData?: any;
  draftData?: DocumentFormDraft;
  onClose: () => void;
  onSubmit: (payload: any) => void;
  /** Omit to hide "Save as draft" (e.g. when converting a proforma). */
  onSaveDraft?: (draft: DocumentFormDraft) => void;
  isSaving: boolean;
  /** Why the last save failed, as the backend explained it. */
  submitError?: ApiErrorInfo | null;
  onDismissError?: () => void;
}

function getTaxValue(tax: any) {
  return Number(
    tax?.tax_percentage ??
      tax?.percentage ??
      tax?.tax_amount ??
      tax?.amount ??
      tax?.value ??
      0,
  );
}

function calculateTaxAmount(taxableAmount: number, tax: any) {
  const taxValue = getTaxValue(tax);
  return String(tax?.tax_type ?? "").toLowerCase() === "fixed"
    ? taxValue
    : (taxableAmount * taxValue) / 100;
}

function calculateLineDiscount(
  quantity: number,
  unitRate: number,
  discountType: "percent" | "flat",
  discountValue: number,
) {
  const gross = quantity * unitRate;
  return discountType === "percent"
    ? (gross * discountValue) / 100
    : discountValue;
}

export function DocumentForm({
  docType,
  title,
  subtitle,
  initialData,
  draftData,
  onClose,
  onSubmit,
  onSaveDraft,
  isSaving,
  submitError,
  onDismissError,
}: DocumentFormProps) {
  const session = useSessionStore((s) => s.session);
  const sessionUserId = Number(session?.user?.id || 1);
  const sessionCompanyId = Number(session?.company?.id || 1);

  const isVendorDoc =
    docType === "purchase_order" ||
    docType === "purchase_invoice" ||
    docType === "debit_note";
  const partyEndpoint = isVendorDoc
    ? endpoints.party.vendors
    : endpoints.party.customers;

  // Fetch Parties
  const queryClient = useQueryClient();
  const partiesQuery = {
    queryKey: [isVendorDoc ? "vendors-list" : "customers-list"],
    queryFn: async () => {
      const res = await apiClient.get<any>(partyEndpoint);
      return extractList(res, ["customers", "vendors", "data"]);
    },
  };
  const { data: partiesData = [] } = useQuery(partiesQuery);

  // Use the same catalog query as the Items page so the dropdown shares its
  // cache and response handling with the item management screen.
  const {
    data: itemsResponse,
    isLoading: isItemsLoading,
    error: itemsError,
  } = useItems();
  const itemsData = useMemo(
    () =>
      extractList(itemsResponse, ["items", "Items", "rows", "records", "list"]),
    [itemsResponse],
  );

  const { data: taxTypesData = [] } = taxTypesApi.useDropdown();
  // Memoize taxTypes to avoid recreating array references on every render
  const taxTypes = useMemo(
    () =>
      extractList(taxTypesData, [
        "taxes",
        "taxTypes",
        "tax_types",
        "rows",
        "records",
        "list",
        "data",
      ]),
    [taxTypesData],
  );

  // Unit codes by id, shown beside each line's quantity.
  const { data: unitsResponse } = uomApi.useDropdown();
  const unitCodeById = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of extractList(unitsResponse, [
      "units",
      "uom",
      "data",
      "rows",
    ])) {
      const id = u.unit_id ?? u.id ?? u.value;
      const code = u.unit_code ?? u.code ?? u.unit_name ?? u.label;
      if (id != null && code) map.set(String(id), String(code));
    }
    return map;
  }, [unitsResponse]);

  // "CGST (9%)" etc., for the tax picker on each line.
  const taxOptions = useMemo(
    () =>
      taxTypes.map((t: any) => ({
        id: Number(t.tax_id ?? t.id),
        label: `${t.tax_name} (${getTaxValue(t)}${String(t.tax_type).toLowerCase() === "fixed" ? "" : "%"})`,
      })),
    [taxTypes],
  );

  // O(1) Map lookups for taxTypes and itemsData to avoid O(N) Array.find scans on renders & submits
  const taxTypesMap = useMemo(() => {
    const map = new Map<string, any>();
    for (const tax of taxTypes) {
      const id = String(tax.tax_id ?? tax.id);
      map.set(id, tax);
    }
    return map;
  }, [taxTypes]);

  // GST split: the company's state (profile, else its GSTIN) against the
  // party's billing state decides CGST + SGST or IGST on every line.
  const { data: profileData } = useCompanyProfile();
  const { data: statesData } = stateApi.useDropdown();
  const stateNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const st of extractList(statesData, ["states", "data"])) {
      const name = st.state_name ?? st.name;
      if (name) map.set(String(st.state_id ?? st.id), String(name));
    }
    return map;
  }, [statesData]);
  const companyPlace = useMemo(() => {
    // The backend wraps the profile (in profile_details); read it the way
    // the profile page does, or the company's state is never found.
    const place = partyPlace(normalizeProfile(profileData));
    return { ...place, gstin: place.gstin || session?.company?.gstNo };
  }, [profileData, session?.company?.gstNo]);

  const itemsMap = useMemo(() => {
    const map = new Map<string, any>();
    for (const item of itemsData) {
      const id = String(item.item_id ?? item.id);
      map.set(id, item);
    }
    return map;
  }, [itemsData]);

  // The line's unit, or else its item's, as a code such as "KGS".
  const lineUnitCode = (line: DocumentFormLineItemDraft) =>
    unitCodeById.get(
      line.unit_id || String(itemsMap.get(line.item_id)?.unit_id ?? ""),
    ) ?? "";

  // Fetch Sales Invoices for Credit Note dropdown
  const { data: salesInvoicesRes = [] } = useQuery({
    queryKey: ["sales-invoices-dropdown"],
    queryFn: async () => {
      const res = await apiClient.get<any>(endpoints.documents.invoice);
      return extractList(res, [
        "invoices",
        "invoice",
        "data",
        "rows",
        "records",
        "list",
      ]);
    },
    enabled: docType === "credit_note",
  });

  // Fetch Purchase Invoices for Debit Note dropdown
  const { data: purchaseInvoicesRes = [] } = useQuery({
    queryKey: ["purchase-invoices-dropdown"],
    queryFn: async () => {
      const res = await apiClient.get<any>(endpoints.documents.purchaseInvoice);
      return extractList(res, [
        "purchase_invoices",
        "purchase_invoice",
        "invoices",
        "data",
        "rows",
        "records",
        "list",
      ]);
    },
    enabled: docType === "debit_note",
  });

  // Fetch CR/DR Reasons for Credit/Debit Note dropdown
  const { data: crDrReasonsRes = [] } = useQuery({
    queryKey: ["cr-dr-reasons-dropdown"],
    queryFn: async () => {
      const res = await apiClient.get<any>(
        endpoints.masterDropdown("cr-dr-reason"),
      );
      return extractList(res, [
        "reasons",
        "crDrReasons",
        "cr_dr_reasons",
        "data",
        "rows",
        "records",
        "list",
      ]);
    },
    enabled: docType === "credit_note" || docType === "debit_note",
  });

  const filteredReasons = useMemo(() => {
    return crDrReasonsRes.filter((r: any) => {
      const typeStr = String(
        r.form_type ??
          r.type ??
          r.reason_type ??
          r.applicable_to ??
          r.applicable_on ??
          "both",
      ).toLowerCase();
      if (!typeStr || typeStr === "both" || typeStr === "all") return true;
      if (docType === "credit_note")
        return (
          typeStr === "credit" || typeStr === "credit_note" || typeStr === "cr"
        );
      if (docType === "debit_note")
        return (
          typeStr === "debit" || typeStr === "debit_note" || typeStr === "dr"
        );
      return true;
    });
  }, [crDrReasonsRes, docType]);

  // Form states
  const [partyId, setPartyId] = useState<string>(
    draftData?.partyId ?? initialData?.party_id?.toString() ?? "",
  );
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>(
    draftData?.selectedInvoiceId ??
      (initialData?.invoice_id?.toString() ||
        initialData?.purchase_invoice_id?.toString() ||
        initialData?.pi_id?.toString() ||
        initialData?.sales_invoice_id?.toString() ||
        ""),
  );
  const [reasonId, setReasonId] = useState<string>(
    draftData?.reasonId ?? initialData?.reason_id?.toString() ?? "1",
  );
  const [reasonText, setReasonText] = useState<string>(
    draftData?.reasonText ??
      (initialData?.reason || initialData?.reason_text || ""),
  );
  const [docDate, setDocDate] = useState<string>(
    toDateInput(
      draftData?.docDate ??
        (initialData?.debit_date ||
          initialData?.debit_note_date ||
          initialData?.credit_date ||
          initialData?.credit_note_date ||
          initialData?.quotation_date ||
          initialData?.sales_order_date ||
          initialData?.proforma_date ||
          initialData?.delivery_date ||
          initialData?.invoice_date ||
          initialData?.purchase_order_date ||
          initialData?.pi_date ||
          initialData?.document_date ||
          initialData?.date ||
          new Date().toISOString().split("T")[0]),
    ),
  );
  const [validUntil, setValidUntil] = useState<string>(
    toDateInput(
      draftData?.validUntil ??
        (initialData?.valid_until ||
          initialData?.due_date ||
          initialData?.expected_delivery_date ||
          ""),
    ),
  );
  // Due date = document date + the chosen number of days (7 by default).
  // Picking a date by hand switches the preset to "Custom".
  // A challan's shipping date starts as its delivery date and follows it
  // until picked by hand.
  const [dueDays, setDueDays] = useState<string>(() => {
    if (docType === "delivery_challan")
      return validUntil && validUntil !== docDate ? "custom" : "0";
    if (!validUntil) return "7";
    const diff = daysBetween(docDate, validUntil);
    return diff != null && DUE_DAY_PRESETS.includes(diff)
      ? String(diff)
      : "custom";
  });
  useEffect(() => {
    if (dueDays === "custom" || !docDate) return;
    setValidUntil(addDays(docDate, Number(dueDays)));
  }, [docDate, dueDays]);
  const [customerPoNo, setCustomerPoNo] = useState<string>(
    draftData?.customerPoNo ?? initialData?.customer_po_no ?? "",
  );
  const [customerPoDate, setCustomerPoDate] = useState<string>(
    toDateInput(draftData?.customerPoDate ?? initialData?.customer_po_date),
  );
  const [poNo, setPoNo] = useState<string>(
    draftData?.poNo ?? initialData?.po_no ?? "",
  );
  const [poDate, setPoDate] = useState<string>(
    toDateInput(draftData?.poDate ?? initialData?.po_date),
  );
  const [notes, setNotes] = useState<string>(
    draftData?.notes ?? initialData?.notes ?? "",
  );
  const [terms, setTerms] = useState<string>(
    draftData?.terms ?? initialData?.terms_conditions ?? "",
  );
  const [status, setStatus] = useState<string>(
    initialData ? String(initialData.status ?? "draft").toLowerCase() : "draft",
  );
  // The saved status and the moves this document type allows from it.
  const savedStatus = String(initialData?.status ?? "draft").toLowerCase();
  const statusChoices = [savedStatus, ...nextStatuses(docType, savedStatus)];
  const [showLivePreview, setShowLivePreview] = useState(true);
  const [draftError, setDraftError] = useState("");

  // Anything typed, picked or added since the form opened. Closing then asks
  // first, so work isn't lost by a stray click.
  const [dirty, setDirty] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const requestClose = () => {
    if (isSaving) return;
    if (dirty) setConfirmClose(true);
    else onClose();
  };
  const markDirtyFromClick = (e: React.MouseEvent) => {
    const button = (e.target as HTMLElement).closest("button");
    if (button && button.type !== "submit" && button.closest("#doc-form")) {
      setDirty(true);
    }
  };
  // Show the save error where the user is looking.
  useEffect(() => {
    if (submitError) errorRef.current?.scrollIntoView({ block: "nearest" });
  }, [submitError]);

  // Line items state
  const [lineItems, setLineItems] = useState<DocumentFormLineItemDraft[]>(
    (draftData?.lineItems.length ? draftData.lineItems : undefined) ??
      initialData?.itemsDetails?.map((item: any, itemIndex: number) => ({
        quotation_item_id: item.quotation_item_id,
        sales_order_item_id: item.sales_order_item_id,
        proforma_item_id: item.proforma_item_id,
        delivery_challan_item_id: item.delivery_challan_item_id,
        invoice_item_id: item.invoice_item_id,
        purchase_order_item_id: item.purchase_order_item_id,
        purchase_invoice_item_id: item.purchase_invoice_item_id,
        credit_note_item_id: item.credit_note_item_id,
        debit_note_item_id: item.debit_note_item_id,
        item_id: item.item_id?.toString() || "",
        description: item.description || "",
        quantity: Number(item.quantity || 1),
        hsn_code: item.hsn_code || "",
        unit_id: item.unit_id?.toString() || "",
        unit_rate: Number(item.unit_rate || 0),
        discount_type: Number(item.discount_flat || 0) > 0 ? "flat" : "percent",
        discount_value:
          Number(item.discount_flat || 0) > 0
            ? Number(item.discount_flat || 0)
            : Number(item.discount_percent || 0),
        selected_taxes: (initialData?.taxDetails ?? [])
          .filter((tax: any) => {
            const ref =
              tax.quotation_item_id ??
              tax.sales_order_item_id ??
              tax.proforma_item_id ??
              tax.delivery_challan_item_id ??
              tax.invoice_item_id ??
              tax.purchase_order_item_id ??
              tax.purchase_invoice_item_id ??
              tax.credit_note_item_id ??
              tax.debit_note_item_id ??
              tax.quotation_item_index ??
              tax.sales_order_item_index ??
              tax.proforma_item_index ??
              tax.delivery_challan_item_index ??
              tax.invoice_item_index ??
              tax.purchase_invoice_item_index ??
              tax.credit_note_item_index ??
              tax.debit_note_item_index;
            return (
              String(ref) ===
              String(
                item.quotation_item_id ??
                  item.sales_order_item_id ??
                  item.proforma_item_id ??
                  item.delivery_challan_item_id ??
                  item.invoice_item_id ??
                  item.purchase_order_item_id ??
                  item.purchase_invoice_item_id ??
                  item.credit_note_item_id ??
                  item.debit_note_item_id ??
                  item.item_id ??
                  itemIndex,
              )
            );
          })
          .map((tax: any) => Number(tax.tax_id))
          .filter(
            (taxId: number) =>
              Number.isFinite(taxId) &&
              taxTypes.some((t: any) => Number(t.tax_id ?? t.id) === taxId),
          ),
      })) ?? [
        {
          item_id: "",
          description: "",
          quantity: 1,
          hsn_code: "",
          unit_id: "",
          unit_rate: 0,
          discount_type: "percent",
          discount_value: 0,
          selected_taxes: [],
        },
      ],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || creatingItem || creatingParty) return;
      e.preventDefault();
      if (confirmClose) setConfirmClose(false);
      else requestClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const handleSaveDraft = () => {
    setDraftError("");
    try {
      const selectedParty = partiesData.find(
        (party) => String(party.party_id ?? party.id) === partyId,
      );
      onSaveDraft?.({
        partyId,
        partyName:
          selectedParty?.company_name ??
          selectedParty?.party_name ??
          selectedParty?.name ??
          "",
        billingAddressId: addressIdOf(addresses.billing),
        shippingAddressId: addressIdOf(addresses.shipping),
        selectedInvoiceId,
        reasonId,
        reasonText,
        docDate,
        validUntil,
        customerPoNo,
        customerPoDate,
        poNo,
        poDate,
        notes,
        terms,
        status,
        lineItems: lineItems.map((line) => ({
          ...line,
          selected_taxes: [...line.selected_taxes],
        })),
      });
    } catch (error) {
      setDraftError(
        error instanceof Error ? error.message : "Unable to save this draft.",
      );
    }
  };

  // A new item created from this form goes onto the first empty line (or a
  // new line); the document and everything typed in it stay open.
  const [creatingItem, setCreatingItem] = useState(false);

  // A new customer / vendor added from the party dropdown is picked here
  // once saved; the document and everything typed in it stay open.
  const partyType = isVendorDoc ? "vendor" : "customer";
  const canOpen = useCanOpen();
  const canAddParty = canOpen(
    isVendorDoc ? "/parties/vendors" : "/parties/customers",
  );
  const [creatingParty, setCreatingParty] = useState(false);
  const handlePartyCreated = async (response: unknown, name: string) => {
    const before = partiesData;
    // The party is saved by now, so a failed refresh is not a failed save.
    const after = await queryClient
      .fetchQuery({ ...partiesQuery, staleTime: 0 })
      .catch(() => before);
    const id = newPartyId(response, before, after, name);
    if (id) {
      setPartyId(id);
      setDirty(true);
      toast.success(`${name} added and selected`);
    } else {
      toast.success(`${name} added. Pick it from the ${partyType} list.`);
    }
  };
  const handleItemCreated = (created: Record<string, any>) => {
    const id = String(created.item_id ?? created.id ?? "");
    if (!id) return;
    const rate = Number(
      (isVendorDoc ? created.purchase_rate : created.sales_rate) || 0,
    );
    const filled = {
      item_id: id,
      description: created.item_description || "",
      hsn_code: created.hsn_code || "",
      unit_id: created.unit_id?.toString() || "",
      unit_rate: rate,
    };
    setLineItems((prev) => {
      const empty = prev.findIndex((l) => !l.item_id);
      if (empty >= 0) {
        return prev.map((l, i) => (i === empty ? { ...l, ...filled } : l));
      }
      return [
        ...prev,
        {
          ...filled,
          quantity: 1,
          discount_type: "percent",
          discount_value: 0,
          selected_taxes: [],
        },
      ];
    });
  };

  const handleAddLine = () => {
    setLineItems((prev) => [
      ...prev,
      {
        item_id: "",
        description: "",
        quantity: 1,
        hsn_code: "",
        unit_id: "",
        unit_rate: 0,
        discount_type: "percent",
        discount_value: 0,
        selected_taxes: [],
      },
    ]);
  };

  const listedParty = useMemo(
    () =>
      partiesData.find(
        (party: any) => String(party.party_id ?? party.id) === partyId,
      ),
    [partiesData, partyId],
  );
  // The party's own record has all its addresses; the list may not. The
  // live preview reads the same cached record.
  const { data: partyDetail, isLoading: isPartyLoading } = useQuery({
    queryKey: ["doc-live-party", isVendorDoc ? "vendor" : "customer", partyId],
    queryFn: () => fetchDocumentParty(partyId, isVendorDoc),
    enabled: Boolean(partyId),
    staleTime: 60_000,
  });
  const party = useMemo(
    () => (partyId ? { ...listedParty, ...partyDetail } : {}),
    [partyId, listedParty, partyDetail],
  );

  // The backend stores addresses on every document but credit / debit notes.
  const takesAddresses = docType !== "credit_note" && docType !== "debit_note";
  // An edit opens from the list row. When that row has no address ids, read
  // them from the document, so saving doesn't reset the ones picked before.
  const savedId = initialData ? documentIdOf(initialData, docType) : "";
  const lacksSavedAddresses =
    takesAddresses &&
    Boolean(savedId) &&
    initialData?.billing_address_id === undefined &&
    initialData?.shipping_address_id === undefined;
  const { data: savedDetail } = useQuery({
    queryKey: ["document-addresses", docType, String(savedId)],
    queryFn: async () => {
      const config = DOCUMENT_PRINT_CONFIG[docType];
      const res = await apiClient.get<unknown>(config.endpoint(savedId));
      return documentRecord(res, config.keys) as Record<string, any> | null;
    },
    enabled: lacksSavedAddresses,
    staleTime: 0,
    gcTime: 0,
  });
  const savedAddresses = lacksSavedAddresses ? savedDetail : initialData;

  // Addresses picked by hand; they only count for the party they are of.
  const [picked, setPicked] = useState<{
    partyId: string;
    billing?: string;
    shipping?: string;
  }>({
    partyId: draftData?.partyId ?? "",
    billing: draftData?.billingAddressId,
    shipping: draftData?.shippingAddressId,
  });
  const pickedHere = picked.partyId === partyId ? picked : undefined;
  const addressIds = useMemo(
    () => ({
      billing_address_id:
        pickedHere?.billing || savedAddresses?.billing_address_id,
      shipping_address_id:
        pickedHere?.shipping || savedAddresses?.shipping_address_id,
    }),
    [pickedHere, savedAddresses],
  );
  const addresses = useMemo(
    () => pickPartyAddresses(party, addressIds),
    [party, addressIds],
  );
  const partyName = String(
    party?.party_name ?? party?.company_name ?? party?.name ?? "",
  );
  /** The address id to save; undefined leaves the saved one as it is. */
  const addressIdToSave = (kind: AddressKind) => {
    const sameParty = partyId === String(initialData?.party_id ?? "");
    if (
      lacksSavedAddresses &&
      !savedDetail &&
      sameParty &&
      !pickedHere?.[kind]
    ) {
      return undefined;
    }
    const id = addressIdOf(addresses[kind]);
    if (id) return Number(id) || id;
    const saved = sameParty
      ? savedAddresses?.[`${kind}_address_id`]
      : undefined;
    // 1 is a placeholder the backend may require on a sales order whose
    // party has no address.
    return saved ?? (docType === "sales_order" ? 1 : undefined);
  };
  const gst = useMemo(
    () =>
      gstRegime(companyPlace, partyPlace(party, addresses.billing), stateNames),
    [companyPlace, party, addresses.billing, stateNames],
  );
  const handleAddressPick = (kind: AddressKind, id: string) => {
    const next = { ...pickedHere, partyId, [kind]: id };
    if (kind === "billing") {
      const { billing } = pickPartyAddresses(party, { billing_address_id: id });
      const { regime } = gstRegime(
        companyPlace,
        partyPlace(party, billing),
        stateNames,
      );
      // Another state: a saved document's taxes need splitting again too.
      if (regime && regime !== gst.regime) openedPartyId.current = null;
    }
    setPicked(next);
  };

  /** A line's taxes with GST split for the party, when the states are known. */
  const withGst = (taxIds: number[]) =>
    gst.regime
      ? applyGst(taxIds, gst.regime, taxTypesMap, taxTypes).taxIds
      : taxIds;

  // Re-split every line when the party (and so the regime) changes. A saved
  // document keeps its taxes until its party is changed.
  const openedPartyId = useRef(initialData ? partyId : null);
  const appliedGstKey = useRef("");
  useEffect(() => {
    if (!gst.regime || taxTypes.length === 0) return;
    if (openedPartyId.current !== null && partyId === openedPartyId.current) {
      return;
    }
    const key = `${partyId}:${gst.regime}:${taxTypes.length}`;
    if (appliedGstKey.current === key) return;
    appliedGstKey.current = key;
    const regime = gst.regime;
    setLineItems((prev) =>
      prev.map((line) =>
        line.item_id
          ? {
              ...line,
              selected_taxes: applyGst(
                line.selected_taxes,
                regime,
                taxTypesMap,
                taxTypes,
              ).taxIds,
            }
          : line,
      ),
    );
  }, [gst.regime, partyId, taxTypes, taxTypesMap]);

  /** GST masters this document needs but the company has not set up. */
  const missingGstTaxes = useMemo(() => {
    if (!gst.regime || taxTypes.length === 0) return [];
    const regime = gst.regime;
    const lines = lineItems.filter((line) => line.item_id);
    const missing = new Set(
      lines.length
        ? lines.flatMap(
            (line) =>
              applyGst(line.selected_taxes, regime, taxTypesMap, taxTypes)
                .missing,
          )
        : gstTaxesFor(regime, 18, taxTypes).missing,
    );
    return [...missing];
  }, [gst.regime, lineItems, taxTypes, taxTypesMap]);

  const handleRemoveLine = (idx: number) => {
    if (lineItems.length === 1) return;
    setLineItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleItemSelect = (idx: number, selectedId: string) => {
    const item = itemsMap.get(selectedId);
    setLineItems((prev) =>
      prev.map((line, i) => {
        if (i !== idx) return line;
        const rate = isVendorDoc
          ? Number(item?.purchase_rate || 0)
          : Number(item?.sales_rate || 0);
        const rawTaxId = item?.tax_id ? Number(item.tax_id) : null;
        const isValidTax =
          rawTaxId != null &&
          Number.isFinite(rawTaxId) &&
          taxTypesMap.has(String(rawTaxId));
        return {
          ...line,
          item_id: selectedId,
          // Starts from the item's own description; editable per line and
          // printed under the item name on the document.
          description: item?.item_description || "",
          hsn_code: item?.hsn_code || "",
          unit_id: item?.unit_id?.toString() || "",
          unit_rate: rate,
          selected_taxes: withGst(
            isValidTax ? [rawTaxId] : line.selected_taxes,
          ),
        };
      }),
    );
  };

  const handleToggleTax = (lineIdx: number, rawTaxId: number | string) => {
    const taxId = Number(rawTaxId);
    setLineItems((prev) =>
      prev.map((line, i) => {
        if (i !== lineIdx) return line;
        const exists = line.selected_taxes.some((id) => Number(id) === taxId);
        const updated = exists
          ? line.selected_taxes.filter((id) => Number(id) !== taxId)
          : [...line.selected_taxes, taxId];
        return { ...line, selected_taxes: updated };
      }),
    );
  };

  /**
   * Called when the user picks an invoice on a credit / debit note.
   * Auto-populates line items from the invoice's itemsDetails so every
   * item carries the required invoice_item_id (or purchase_invoice_item_id).
   */
  const handleInvoiceSelect = async (
    invoiceIdStr: string,
    sourceList: any[],
  ) => {
    setSelectedInvoiceId(invoiceIdStr);
    if (!invoiceIdStr) {
      // Reset to a single blank line when invoice is deselected
      setLineItems([
        {
          item_id: "",
          description: "",
          quantity: 1,
          hsn_code: "",
          unit_id: "",
          unit_rate: 0,
          discount_type: "percent",
          discount_value: 0,
          selected_taxes: [],
        },
      ]);
      return;
    }

    let inv = sourceList.find(
      (i: any) =>
        String(i.invoice_id ?? i.purchase_invoice_id ?? i.pi_id ?? i.id) ===
        invoiceIdStr,
    );

    let invItems: any[] = Array.isArray(inv?.itemsDetails)
      ? inv.itemsDetails
      : [];
    let invTaxDetails: any[] = Array.isArray(inv?.taxDetails)
      ? inv.taxDetails
      : [];

    // If summary item list doesn't include itemsDetails, fetch single invoice detail from API
    if (invItems.length === 0) {
      try {
        const endpoint =
          docType === "debit_note"
            ? endpoints.documents.purchaseInvoiceDetail(invoiceIdStr)
            : endpoints.documents.invoiceDetail(invoiceIdStr);
        const res: any = await apiClient.get(endpoint);
        const detailedInv =
          res?.invoice ||
          res?.purchase_invoice ||
          res?.data ||
          res?.Invoice ||
          res?.Invoices?.[0] ||
          res?.PurchaseInvoice ||
          res;

        if (detailedInv) {
          inv = detailedInv;
          invItems = Array.isArray(detailedInv.itemsDetails)
            ? detailedInv.itemsDetails
            : Array.isArray(detailedInv.items)
              ? detailedInv.items
              : [];
          invTaxDetails = Array.isArray(detailedInv.taxDetails)
            ? detailedInv.taxDetails
            : Array.isArray(detailedInv.taxes)
              ? detailedInv.taxes
              : [];
        }
      } catch (err) {
        console.error("Failed to fetch invoice details:", err);
      }
    }

    if (invItems.length === 0) return;

    setLineItems(
      invItems.map((item: any) => {
        // Resolve taxes that belong to this item
        const itemInvItemId =
          item.invoice_item_id ??
          item.purchase_invoice_item_id ??
          item.pi_item_id ??
          item.id;
        const taxIds = invTaxDetails
          .filter(
            (td: any) =>
              String(
                td.invoice_item_id ??
                  td.purchase_invoice_item_id ??
                  td.pi_item_id,
              ) === String(itemInvItemId),
          )
          .map((td: any) => Number(td.tax_id))
          .filter(
            (taxId: number) =>
              Number.isFinite(taxId) &&
              taxTypes.some((t: any) => Number(t.tax_id ?? t.id) === taxId),
          );

        return {
          invoice_item_id: item.invoice_item_id ?? undefined,
          purchase_invoice_item_id:
            item.purchase_invoice_item_id ?? item.pi_item_id ?? undefined,
          item_id: item.item_id?.toString() || "",
          description: item.description || "",
          quantity: Number(item.quantity || 1),
          hsn_code: item.hsn_code || "",
          unit_id: item.unit_id?.toString() || "",
          unit_rate: Number(item.unit_rate || 0),
          discount_type:
            Number(item.discount_flat || 0) > 0 ? "flat" : "percent",
          discount_value:
            Number(item.discount_flat || 0) > 0
              ? Number(item.discount_flat || 0)
              : Number(item.discount_percent || 0),
          selected_taxes: taxIds,
        };
      }),
    );
  };

  // Preview calculations (memoized with O(1) Map lookups to avoid recalculating on unrelated form state changes)
  const { subtotal, estimatedTax, grandTotal } = useMemo(() => {
    let sub = 0;
    let taxAmt = 0;

    lineItems.forEach((line) => {
      const lineSub =
        line.quantity * line.unit_rate -
        calculateLineDiscount(
          line.quantity,
          line.unit_rate,
          line.discount_type,
          line.discount_value,
        );
      sub += lineSub;

      line.selected_taxes.forEach((taxId) => {
        const taxObj = taxTypesMap.get(String(taxId));
        taxAmt += calculateTaxAmount(lineSub, taxObj);
      });
    });

    return {
      subtotal: sub,
      estimatedTax: taxAmt,
      grandTotal: sub + taxAmt,
    };
  }, [lineItems, taxTypesMap]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partyId) {
      toast.error("Please select a Party / Customer");
      return;
    }

    const itemIdKey =
      docType === "sales_order"
        ? "sales_order_item_id"
        : docType === "purchase_order"
          ? "purchase_order_item_id"
          : docType === "proforma"
            ? "proforma_item_id"
            : docType === "delivery_challan"
              ? "delivery_challan_item_id"
              : docType === "sales_invoice"
                ? "invoice_item_id"
                : docType === "purchase_invoice"
                  ? "purchase_invoice_item_id"
                  : docType === "credit_note"
                    ? "credit_note_item_id"
                    : docType === "debit_note"
                      ? "debit_note_item_id"
                      : "quotation_item_id";

    const docIdKey =
      docType === "sales_order"
        ? "sales_order_id"
        : docType === "purchase_order"
          ? "purchase_order_id"
          : docType === "proforma"
            ? "proforma_id"
            : docType === "delivery_challan"
              ? "delivery_challan_id"
              : docType === "sales_invoice"
                ? "invoice_id"
                : docType === "purchase_invoice"
                  ? "purchase_invoice_id"
                  : docType === "credit_note"
                    ? "credit_note_id"
                    : docType === "debit_note"
                      ? "debit_note_id"
                      : "quotation_id";

    const parentDocId =
      initialData?.[docIdKey] ??
      initialData?.purchase_invoice_id ??
      initialData?.pi_id ??
      initialData?.invoice_id ??
      initialData?.quotation_id ??
      initialData?.sales_order_id ??
      initialData?.purchase_order_id ??
      initialData?.proforma_id ??
      initialData?.delivery_challan_id ??
      initialData?.credit_note_id ??
      initialData?.debit_note_id ??
      initialData?.id;

    const itemsDetailsPayload = lineItems.map((line, lineIdx) => {
      const lineSub =
        line.quantity * line.unit_rate -
        calculateLineDiscount(
          line.quantity,
          line.unit_rate,
          line.discount_type,
          line.discount_value,
        );
      let lineTaxPercent = 0;
      let lineTaxAmt = 0;

      line.selected_taxes.forEach((taxId) => {
        const taxObj = taxTypesMap.get(String(taxId));
        if (taxObj) {
          lineTaxPercent += getTaxValue(taxObj);
          lineTaxAmt += calculateTaxAmount(lineSub, taxObj);
        }
      });

      // credit_note  → backend expects invoice_item_id
      // debit_note   → backend expects purchase_invoice_item_id
      const srcCreditItemId =
        (line as any).invoice_item_id ??
        (initialData?.itemsDetails?.[lineIdx] as any)?.invoice_item_id;

      const srcDebitItemId =
        (line as any).purchase_invoice_item_id ??
        (initialData?.itemsDetails?.[lineIdx] as any)?.purchase_invoice_item_id;

      return {
        ...(line[itemIdKey as keyof typeof line]
          ? { [itemIdKey]: line[itemIdKey as keyof typeof line] }
          : {}),
        ...(parentDocId != null ? { [docIdKey]: Number(parentDocId) } : {}),
        ...(docType === "credit_note" && srcCreditItemId != null
          ? { invoice_item_id: Number(srcCreditItemId) }
          : {}),
        ...(docType === "debit_note" && srcDebitItemId != null
          ? { purchase_invoice_item_id: Number(srcDebitItemId) }
          : {}),
        item_id: Number(line.item_id),
        description:
          line.description.trim() ||
          itemsMap.get(line.item_id)?.item_name ||
          "Line item",
        quantity: Number(line.quantity),
        // An HSN typed on the line wins; a blank one sends the item's own.
        hsn_code:
          line.hsn_code.trim() ||
          String(itemsMap.get(line.item_id)?.hsn_code ?? ""),
        unit_id: line.unit_id ? Number(line.unit_id) : undefined,
        unit_rate: Number(line.unit_rate),
        discount_percent:
          line.discount_type === "percent" ? Number(line.discount_value) : 0,
        discount_flat:
          line.discount_type === "flat" ? Number(line.discount_value) : 0,
        tax_percent: lineTaxPercent,
        tax_amount: Math.round(lineTaxAmt),
      };
    });

    // Build tax details array linked by item index (POST) or item ID (PUT)
    const taxDetailsPayload: any[] = [];
    const indexKey =
      docType === "sales_order"
        ? "sales_order_item_index"
        : docType === "purchase_order"
          ? "purchase_order_item_index"
          : docType === "proforma"
            ? "proforma_item_index"
            : docType === "delivery_challan"
              ? "delivery_challan_item_index"
              : docType === "sales_invoice"
                ? "invoice_item_index"
                : docType === "purchase_invoice"
                  ? "purchase_invoice_item_index"
                  : docType === "credit_note"
                    ? "credit_note_item_index"
                    : docType === "debit_note"
                      ? "debit_note_item_index"
                      : "quotation_item_index";

    const taxDetailIdKey =
      docType === "sales_order"
        ? "sales_order_tax_detail_id"
        : docType === "purchase_order"
          ? "purchase_order_tax_detail_id"
          : docType === "proforma"
            ? "proforma_tax_detail_id"
            : docType === "delivery_challan"
              ? "delivery_challan_tax_detail_id"
              : docType === "sales_invoice"
                ? "invoice_tax_detail_id"
                : docType === "purchase_invoice"
                  ? "purchase_invoice_tax_detail_id"
                  : docType === "credit_note"
                    ? "credit_note_tax_detail_id"
                    : docType === "debit_note"
                      ? "debit_note_tax_detail_id"
                      : "quotation_tax_detail_id";

    const isEditMode = Boolean(
      initialData?.quotation_id ||
        initialData?.sales_order_id ||
        initialData?.purchase_order_id ||
        initialData?.proforma_id ||
        initialData?.delivery_challan_id ||
        initialData?.invoice_id ||
        initialData?.pi_id ||
        initialData?.credit_note_id ||
        initialData?.debit_note_id ||
        initialData?.id,
    );

    lineItems.forEach((line, idx) => {
      line.selected_taxes.forEach((rawTaxId) => {
        const numericTaxId = Number(rawTaxId);
        if (!Number.isFinite(numericTaxId)) return;

        // Ensure selected tax_id is active in Tax Master using O(1) map lookup
        const activeTaxObj = taxTypesMap.get(String(numericTaxId));
        if (!activeTaxObj) return;

        if (!isEditMode) {
          // POST payload: exact format required by backend API docs
          taxDetailsPayload.push({
            [indexKey]: idx,
            tax_id: numericTaxId,
          });
        } else {
          // PUT payload: exact format required by backend API docs
          const existingTax = initialData?.taxDetails?.find((tax: any) => {
            const ref =
              tax[itemIdKey] ??
              tax[`${docType}_item_id`] ??
              tax.quotation_item_id ??
              tax.quotation_item_index;
            return (
              String(ref) ===
                String(line[itemIdKey as keyof typeof line] ?? idx) &&
              Number(tax.tax_id) === numericTaxId
            );
          });

          const detailId =
            existingTax?.[taxDetailIdKey] ?? existingTax?.tax_detail_id;

          taxDetailsPayload.push({
            ...(detailId ? { tax_detail_id: Number(detailId) } : {}),
            ...(line[itemIdKey as keyof typeof line]
              ? { [itemIdKey]: Number(line[itemIdKey as keyof typeof line]) }
              : { [indexKey]: idx }),
            tax_id: numericTaxId,
          });
        }
      });
    });

    const dateKey =
      docType === "sales_order"
        ? "sales_order_date"
        : docType === "purchase_order"
          ? "purchase_order_date"
          : docType === "proforma"
            ? "proforma_date"
            : docType === "delivery_challan"
              ? "delivery_date"
              : docType === "sales_invoice"
                ? "invoice_date"
                : docType === "purchase_invoice"
                  ? "pi_date"
                  : docType === "credit_note"
                    ? "credit_date"
                    : docType === "debit_note"
                      ? "debit_date"
                      : "quotation_date";

    const payload = {
      party_id: Number(partyId),
      [dateKey]: docDate,
      ...(docType === "debit_note"
        ? {
            debit_date: docDate,
            ...(selectedInvoiceId
              ? {
                  purchase_invoice_id: Number(selectedInvoiceId),
                  invoice_id: Number(selectedInvoiceId),
                  pi_id: Number(selectedInvoiceId),
                }
              : {}),
            reason_id: Number(reasonId || 1),
          }
        : {}),
      ...(docType === "credit_note"
        ? {
            credit_date: docDate,
            ...(selectedInvoiceId
              ? {
                  invoice_id: Number(selectedInvoiceId),
                  sales_invoice_id: Number(selectedInvoiceId),
                }
              : {}),
            reason_id: Number(reasonId || 1),
          }
        : {}),
      ...(docType === "purchase_invoice" ? { invoice_date: docDate } : {}),
      ...(docType === "quotation" || docType === "proforma"
        ? { valid_until: validUntil || undefined }
        : {}),
      ...(docType === "sales_invoice"
        ? {
            due_date: validUntil || undefined,
            po_no: poNo || undefined,
            po_date: poDate || undefined,
          }
        : {}),
      ...(docType === "sales_order"
        ? {
            expected_delivery_date: validUntil || null,
            quotation_id: initialData?.quotation_id ?? null,
            quotation_no: initialData?.quotation_no ?? null,
            customer_po_no: customerPoNo || null,
            customer_po_date: customerPoDate || null,
            shipping_charges: Number(initialData?.shipping_charges ?? 0),
            paid_amount: Number(initialData?.paid_amount ?? 0),
            payment_term_id: initialData?.payment_term_id ?? null,
          }
        : {}),
      ...(docType === "purchase_order" ||
      docType === "purchase_invoice" ||
      docType === "credit_note" ||
      docType === "debit_note"
        ? { due_date: validUntil || undefined }
        : {}),
      ...(docType === "delivery_challan"
        ? { expected_delivery_date: validUntil || undefined }
        : {}),
      ...(takesAddresses
        ? {
            billing_address_id: addressIdToSave("billing"),
            shipping_address_id: addressIdToSave("shipping"),
          }
        : {}),
      currency_id: 1,
      round_off: Number(
        (Math.round(grandTotal) - grandTotal).toFixed(2),
      ).toFixed(2),
      notes: notes
        ? reasonText
          ? `${notes}\nReason: ${reasonText}`
          : notes
        : reasonText
          ? `Reason: ${reasonText}`
          : "",
      terms_conditions: terms,
      status,
      user_id: sessionUserId,
      company_id: sessionCompanyId,
      itemsDetails: itemsDetailsPayload,
      taxDetails: taxDetailsPayload,
    };

    onSubmit(payload);
  };

  const selectedInvoice = useMemo(() => {
    if (!selectedInvoiceId) return undefined;
    const list =
      docType === "debit_note"
        ? purchaseInvoicesRes
        : docType === "credit_note"
          ? salesInvoicesRes
          : [];
    return list.find(
      (inv: any) =>
        String(
          inv.invoice_id ?? inv.purchase_invoice_id ?? inv.pi_id ?? inv.id,
        ) === String(selectedInvoiceId),
    );
  }, [docType, purchaseInvoicesRes, salesInvoicesRes, selectedInvoiceId]);

  return (
    <div className="altrex-dialog-backdrop" onClick={requestClose}>
      <div
        className={`altrex-dialog altrex-dialog-lg altrex-document-dialog altrex-document-fullscreen${showLivePreview ? "" : " altrex-document-no-preview"}`}
        onClick={(e) => e.stopPropagation()}
        onInputCapture={(e) => {
          if ((e.target as HTMLElement).closest("#doc-form")) setDirty(true);
        }}
        onChangeCapture={(e) => {
          if ((e.target as HTMLElement).closest("#doc-form")) setDirty(true);
        }}
        onClickCapture={markDirtyFromClick}
        style={{
          maxHeight: "94vh",
          display: "flex",
          flexDirection: "column",
          width: "min(62.5rem, calc(100vw - 2rem))",
          maxWidth: "calc(100vw - 2rem)",
          minWidth: 0,
          boxSizing: "border-box",
        }}
      >
        {/* Header */}
        <div className="altrex-dialog-header" style={{ flexShrink: 0 }}>
          <div
            style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}
          >
            <div
              style={{
                width: "min(100%, 2.5rem)",
                height: "2.5rem",
                borderRadius: "0.625rem",
                background: "rgba(37,99,235,0.1)",
                color: "var(--altrex-primary)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <FileText size={20} />
            </div>
            <div>
              <h3 className="altrex-dialog-title">{title}</h3>
              <p className="altrex-dialog-subtitle" style={{ margin: 0 }}>
                {subtitle}
              </p>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowLivePreview((prev) => !prev)}
              aria-pressed={showLivePreview}
              style={{
                minHeight: "2rem",
                padding: "0 0.75rem",
                fontSize: "0.8125rem",
              }}
            >
              {showLivePreview ? (
                <>
                  <EyeOff size={14} /> Hide Preview
                </>
              ) : (
                <>
                  <Eye size={14} /> Live Preview
                </>
              )}
            </Button>
            <button
              type="button"
              className="altrex-icon-button"
              aria-label="Close document dialog"
              onClick={requestClose}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div
          className={`altrex-dialog-body altrex-document-body doc-editor-body${showLivePreview ? " has-preview" : ""}`}
          style={{ flex: 1, minHeight: 0, minWidth: 0 }}
        >
          <form id="doc-form" className="doc-form" onSubmit={handleSubmit}>
            {/* Top Details */}
            <div className="altrex-document-top-details doc-top-details">
              <label className="altrex-field doc-top-party">
                <span>
                  {isVendorDoc ? "Vendor / Supplier *" : "Customer / Party *"}
                </span>
                <Select
                  className="altrex-input altrex-select"
                  value={partyId}
                  onChange={(e) => setPartyId(e.target.value)}
                  required
                  action={
                    canAddParty
                      ? {
                          label: `Add new ${partyType}`,
                          icon: <Plus size={15} aria-hidden />,
                          onSelect: () => setCreatingParty(true),
                        }
                      : undefined
                  }
                >
                  <option value="">Select Party...</option>
                  {sortByName(partiesData).map((p: any) => (
                    <option
                      key={p.party_id ?? p.id}
                      value={(p.party_id ?? p.id).toString()}
                    >
                      {p.company_name ?? p.party_name ?? p.name}
                    </option>
                  ))}
                </Select>
              </label>

              {takesAddresses &&
                partyId &&
                (["billing", "shipping"] as const).map((kind) => {
                  const choices = addressChoices(party, kind);
                  return (
                    <label key={kind} className="altrex-field doc-top-address">
                      <span>
                        {kind === "billing"
                          ? "Billing Address"
                          : "Shipping Address"}
                      </span>
                      <Select
                        className="altrex-input altrex-select"
                        value={addressIdOf(addresses[kind])}
                        disabled={choices.length === 0}
                        onChange={(e) =>
                          handleAddressPick(kind, e.target.value)
                        }
                      >
                        {choices.length === 0 && (
                          <option value="">
                            {isPartyLoading
                              ? "Loading addresses..."
                              : `No address saved for this ${partyType}`}
                          </option>
                        )}
                        {choices.map((a) => (
                          <option key={addressIdOf(a)} value={addressIdOf(a)}>
                            {addressLabel(
                              a,
                              kind === "billing"
                                ? partyName
                                : addressHeading(
                                    a,
                                    addresses.billing,
                                    partyName,
                                  ),
                            )}
                          </option>
                        ))}
                      </Select>
                    </label>
                  );
                })}

              <label className="altrex-field">
                <span>
                  {docType === "debit_note"
                    ? "Debit Date *"
                    : docType === "credit_note"
                      ? "Credit Date *"
                      : docType === "quotation"
                        ? "Quotation Date *"
                        : docType === "sales_order"
                          ? "Order Date *"
                          : docType === "proforma"
                            ? "Proforma Date *"
                            : docType === "delivery_challan"
                              ? "Delivery Date *"
                              : docType === "sales_invoice"
                                ? "Invoice Date *"
                                : docType === "purchase_order"
                                  ? "PO Date *"
                                  : docType === "purchase_invoice"
                                    ? "Purchase Invoice Date *"
                                    : "Document Date *"}
                </span>
                <input
                  type="date"
                  className="altrex-input"
                  value={docDate}
                  onChange={(e) => setDocDate(e.target.value)}
                  required
                />
              </label>

              {docType === "delivery_challan" ? (
                <label className="altrex-field">
                  <span>Shipping Date</span>
                  <input
                    type="date"
                    className="altrex-input"
                    value={validUntil}
                    min={docDate || undefined}
                    onChange={(e) => {
                      setValidUntil(e.target.value);
                      setDueDays("custom");
                    }}
                  />
                </label>
              ) : (
                <div className="altrex-field doc-top-due">
                  <label htmlFor="doc-due-days">Valid Until / Due Date</label>
                  <div className="doc-due-row">
                    <Select
                      id="doc-due-days"
                      className="altrex-input altrex-select"
                      aria-label="Due in"
                      value={dueDays}
                      onChange={(e) => setDueDays(e.target.value)}
                    >
                      {DUE_DAY_PRESETS.map((d) => (
                        <option key={d} value={d}>
                          {d} days
                        </option>
                      ))}
                      <option value="custom">Custom date</option>
                    </Select>
                    <input
                      type="date"
                      className="altrex-input"
                      aria-label="Due date"
                      value={validUntil}
                      min={docDate || undefined}
                      onChange={(e) => {
                        setValidUntil(e.target.value);
                        setDueDays("custom");
                      }}
                    />
                  </div>
                </div>
              )}

              {!initialData ? (
                <div className="altrex-field">
                  <span>Status</span>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.5rem",
                      minHeight: "var(--ctl-h)",
                    }}
                  >
                    <StatusPill status="draft" />
                    <small style={{ color: "var(--altrex-muted)" }}>
                      New documents start as Draft. Change it from the list when
                      final.
                    </small>
                  </div>
                </div>
              ) : (
                <label className="altrex-field">
                  <span>Status</span>
                  <Select
                    className="altrex-input altrex-select"
                    value={status}
                    disabled={statusChoices.length === 1}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    {statusChoices.map((s) => (
                      <option key={s} value={s}>
                        {statusLabel(s)}
                      </option>
                    ))}
                  </Select>
                </label>
              )}

              {docType === "sales_order" && (
                <>
                  <label className="altrex-field">
                    <span>Customer PO Number</span>
                    <input
                      className="altrex-input"
                      placeholder="e.g. PO-8801"
                      value={customerPoNo}
                      onChange={(e) => setCustomerPoNo(e.target.value)}
                    />
                  </label>
                  <label className="altrex-field">
                    <span>Customer PO Date</span>
                    <input
                      type="date"
                      className="altrex-input"
                      value={customerPoDate}
                      onChange={(e) => setCustomerPoDate(e.target.value)}
                    />
                  </label>
                </>
              )}

              {docType === "sales_invoice" && (
                <>
                  <label className="altrex-field">
                    <span>PO Number</span>
                    <input
                      className="altrex-input"
                      placeholder="e.g. PO-8801"
                      value={poNo}
                      onChange={(e) => setPoNo(e.target.value)}
                    />
                  </label>
                  <label className="altrex-field">
                    <span>PO Date</span>
                    <input
                      type="date"
                      className="altrex-input"
                      value={poDate}
                      onChange={(e) => setPoDate(e.target.value)}
                    />
                  </label>
                </>
              )}

              {docType === "credit_note" && (
                <label className="altrex-field">
                  <span>Against Sales Invoice *</span>
                  <Select
                    className="altrex-input altrex-select"
                    value={selectedInvoiceId}
                    onChange={(e) =>
                      handleInvoiceSelect(e.target.value, salesInvoicesRes)
                    }
                  >
                    <option value="">Select Sales Invoice...</option>
                    {salesInvoicesRes
                      .filter(
                        (inv: any) =>
                          !partyId ||
                          String(
                            inv.party_id ??
                              inv.customer_id ??
                              inv.party?.party_id,
                          ) === String(partyId),
                      )
                      .map((inv: any) => {
                        const invId = inv.invoice_id ?? inv.id;
                        const invNo = documentLabelOf(inv, "sales_invoice");
                        return (
                          <option key={invId} value={invId.toString()}>
                            {invNo}{" "}
                            {inv.total_amount ? `(₹${inv.total_amount})` : ""}
                          </option>
                        );
                      })}
                  </Select>
                </label>
              )}

              {docType === "debit_note" && (
                <label className="altrex-field">
                  <span>Against Purchase Invoice *</span>
                  <Select
                    className="altrex-input altrex-select"
                    value={selectedInvoiceId}
                    onChange={(e) =>
                      handleInvoiceSelect(e.target.value, purchaseInvoicesRes)
                    }
                  >
                    <option value="">Select Purchase Invoice...</option>
                    {purchaseInvoicesRes
                      .filter(
                        (inv: any) =>
                          !partyId ||
                          String(
                            inv.party_id ??
                              inv.vendor_id ??
                              inv.party?.party_id,
                          ) === String(partyId),
                      )
                      .map((inv: any) => {
                        const invId =
                          inv.purchase_invoice_id ?? inv.pi_id ?? inv.id;
                        const invNo = documentLabelOf(inv, "purchase_invoice");
                        return (
                          <option key={invId} value={invId.toString()}>
                            {invNo}{" "}
                            {inv.total_amount ? `(₹${inv.total_amount})` : ""}
                          </option>
                        );
                      })}
                  </Select>
                </label>
              )}

              {(docType === "credit_note" || docType === "debit_note") && (
                <label className="altrex-field">
                  <span>Reason *</span>
                  <Select
                    className="altrex-input altrex-select"
                    value={reasonId}
                    onChange={(e) => {
                      setReasonId(e.target.value);
                      const selectedObj = filteredReasons.find(
                        (r: any) =>
                          String(r.reason_id ?? r.id) === e.target.value,
                      );
                      if (selectedObj) {
                        setReasonText(
                          selectedObj.reason_name ??
                            selectedObj.reason ??
                            selectedObj.name ??
                            "",
                        );
                      }
                    }}
                  >
                    <option value="">Select Reason...</option>
                    {sortByName(filteredReasons).map((r: any) => (
                      <option
                        key={r.reason_id ?? r.id}
                        value={(r.reason_id ?? r.id).toString()}
                      >
                        {r.reason_name ?? r.reason ?? r.name}
                      </option>
                    ))}
                  </Select>
                </label>
              )}
            </div>

            {partyId && taxTypes.length > 0 && (
              <div
                className={
                  missingGstTaxes.length || !gst.regime
                    ? "doc-gst-note doc-gst-note-warn"
                    : "doc-gst-note"
                }
                role="status"
              >
                {missingGstTaxes.length || !gst.regime ? (
                  <AlertTriangle size={16} aria-hidden="true" />
                ) : (
                  <Receipt size={16} aria-hidden="true" />
                )}
                <span>
                  {!gst.regime ? (
                    <>
                      GST can't be split automatically: the{" "}
                      {gst.companyState ? "party's" : "company's"} state is not
                      set. Add it to the{" "}
                      {gst.companyState
                        ? "party's billing address"
                        : "company profile"}
                      , or pick the taxes on each line.
                    </>
                  ) : (
                    <>
                      {gst.regime === "intra" ? (
                        <>
                          <strong>Same state</strong>
                          {gst.companyState ? ` (${gst.companyState})` : ""}:
                          CGST + SGST
                        </>
                      ) : (
                        <>
                          <strong>Different state</strong>
                          {gst.companyState && gst.partyState
                            ? ` (${gst.companyState} → ${gst.partyState})`
                            : ""}
                          : IGST
                        </>
                      )}{" "}
                      is applied to each line.
                      {missingGstTaxes.length > 0 &&
                        ` Add ${missingGstTaxes.join(", ")} in Masters › Taxes to apply it; until then the line taxes are left as they are.`}
                    </>
                  )}
                </span>
              </div>
            )}

            {/* Line Items Table Repeater */}
            <div>
              <div className="doc-lines-head">
                <span className="doc-lines-title">Line Items & Products</span>
                <div className="doc-lines-actions">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCreatingItem(true)}
                  >
                    <PackagePlus size={14} /> Create new item
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleAddLine}
                  >
                    <Plus size={14} /> Add Line Item
                  </Button>
                </div>
              </div>

              <div className="altrex-table-wrap">
                <table className="altrex-table altrex-document-line-items doc-lines">
                  <colgroup>
                    <col className="altrex-document-col-item" />
                    <col className="altrex-document-col-qty" />
                    <col className="altrex-document-col-rate" />
                    <col className="altrex-document-col-discount" />
                    <col className="altrex-document-col-taxes" />
                    <col className="altrex-document-col-action" />
                  </colgroup>
                  <thead>
                    <tr>
                      <th>Item / Product</th>
                      <th>Qty</th>
                      <th>Unit Rate (₹)</th>
                      <th>Discount</th>
                      <th>Taxes</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lineItems.map((line, idx) => (
                      <tr key={idx}>
                        <td
                          data-label="Item / Product"
                          className="doc-line-item"
                        >
                          <Select
                            className="altrex-input altrex-select"
                            value={line.item_id}
                            onChange={(e) =>
                              handleItemSelect(idx, e.target.value)
                            }
                            required
                            aria-label={`Line ${idx + 1} item`}
                          >
                            <option value="">
                              {isItemsLoading
                                ? "Loading products..."
                                : itemsError
                                  ? "Unable to load products"
                                  : itemsData.length === 0
                                    ? "No products available"
                                    : "Select Product..."}
                            </option>
                            {!itemsError &&
                              sortByName(itemsData).map((i: any) => (
                                <option
                                  key={i.item_id ?? i.id}
                                  value={(i.item_id ?? i.id).toString()}
                                >
                                  {i.item_name ?? i.name ?? i.product_name}
                                </option>
                              ))}
                          </Select>
                          <textarea
                            className="altrex-input doc-line-description"
                            aria-label={`Line ${idx + 1} description`}
                            placeholder="Description (optional) — printed under the item name"
                            rows={2}
                            value={line.description}
                            onChange={(e) =>
                              setLineItems((prev) =>
                                prev.map((l, i) =>
                                  i === idx
                                    ? { ...l, description: e.target.value }
                                    : l,
                                ),
                              )
                            }
                          />
                          <label className="doc-line-hsn">
                            <span>HSN/SAC</span>
                            <input
                              className="altrex-input"
                              aria-label={`Line ${idx + 1} HSN/SAC code`}
                              placeholder={
                                itemsMap.get(line.item_id)?.hsn_code ||
                                "Item's HSN/SAC"
                              }
                              value={line.hsn_code}
                              onChange={(e) =>
                                setLineItems((prev) =>
                                  prev.map((l, i) =>
                                    i === idx
                                      ? { ...l, hsn_code: e.target.value }
                                      : l,
                                  ),
                                )
                              }
                            />
                          </label>
                        </td>
                        <td data-label="Qty">
                          <div className="doc-qty-unit">
                            <input
                              type="number"
                              aria-label={`Line ${idx + 1} quantity`}
                              min="0.01"
                              step="0.01"
                              className="altrex-input"
                              value={line.quantity}
                              onChange={(e) =>
                                setLineItems((prev) =>
                                  prev.map((l, i) =>
                                    i === idx
                                      ? {
                                          ...l,
                                          quantity: Number(e.target.value),
                                        }
                                      : l,
                                  ),
                                )
                              }
                            />
                            {lineUnitCode(line) && (
                              <span className="doc-qty-unit-code">
                                {lineUnitCode(line)}
                              </span>
                            )}
                          </div>
                        </td>
                        <td data-label="Unit Rate (₹)">
                          <input
                            type="number"
                            step="0.01"
                            className="altrex-input"
                            value={line.unit_rate}
                            onChange={(e) =>
                              setLineItems((prev) =>
                                prev.map((l, i) =>
                                  i === idx
                                    ? {
                                        ...l,
                                        unit_rate: Number(e.target.value),
                                      }
                                    : l,
                                ),
                              )
                            }
                          />
                        </td>
                        <td data-label="Discount">
                          <Select
                            className="altrex-input altrex-select"
                            value={line.discount_type}
                            aria-label="Discount type"
                            onChange={(e) =>
                              setLineItems((prev) =>
                                prev.map((l, i) =>
                                  i === idx
                                    ? {
                                        ...l,
                                        discount_type:
                                          e.target.value === "flat"
                                            ? "flat"
                                            : "percent",
                                      }
                                    : l,
                                ),
                              )
                            }
                          >
                            <option value="percent">Percent (%)</option>
                            <option value="flat">Flat (₹)</option>
                          </Select>
                          <input
                            type="number"
                            min="0"
                            step={
                              line.discount_type === "percent" ? "0.1" : "0.01"
                            }
                            className="altrex-input"
                            placeholder={
                              line.discount_type === "percent"
                                ? "Discount %"
                                : "Flat ₹"
                            }
                            aria-label={
                              line.discount_type === "percent"
                                ? "Discount percentage"
                                : "Flat discount amount in rupees"
                            }
                            value={line.discount_value}
                            onChange={(e) =>
                              setLineItems((prev) =>
                                prev.map((l, i) =>
                                  i === idx
                                    ? {
                                        ...l,
                                        discount_value: Number(e.target.value),
                                      }
                                    : l,
                                ),
                              )
                            }
                          />
                        </td>
                        <td data-label="Taxes">
                          <TaxTagInput
                            options={taxOptions}
                            selected={line.selected_taxes}
                            onAdd={(id) => handleToggleTax(idx, id)}
                            onRemove={(id) => handleToggleTax(idx, id)}
                            ariaLabel={`Line ${idx + 1} add tax`}
                          />
                        </td>
                        <td data-label="Action" className="doc-line-action">
                          <Button
                            type="button"
                            variant="outline"
                            aria-label={`Remove line item ${idx + 1}`}
                            onClick={() => handleRemoveLine(idx)}
                            disabled={lineItems.length === 1}
                            style={{ color: "var(--altrex-danger-text)" }}
                          >
                            <Trash2 size={13} />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Calculations Summary & Notes */}
            <div className="altrex-document-summary doc-summary">
              <div className="doc-summary-notes">
                <label className="altrex-field">
                  <span>Terms & Conditions</span>
                  <textarea
                    className="altrex-input"
                    rows={2}
                    placeholder="Enter standard payment/delivery terms..."
                    value={terms}
                    onChange={(e) => setTerms(e.target.value)}
                  />
                </label>
                <label className="altrex-field">
                  <span>Notes / Internal Comments</span>
                  <textarea
                    className="altrex-input"
                    rows={2}
                    placeholder="Notes visible on document..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </label>
              </div>

              {/* Running total preview */}
              <div
                style={{
                  background: "var(--altrex-raised)",
                  padding: "1rem",
                  borderRadius: "0.625rem",
                  border: "1px solid var(--altrex-line)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.625rem",
                }}
              >
                <div
                  style={{
                    fontSize: "0.8125rem",
                    fontWeight: 700,
                    color: "var(--altrex-muted)",
                    textTransform: "uppercase",
                  }}
                >
                  Estimated Document Totals
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "0.875rem",
                  }}
                >
                  <span>Subtotal:</span>
                  <span style={{ fontWeight: 600 }}>
                    ₹
                    {subtotal.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "0.875rem",
                  }}
                >
                  <span>Est. Taxes:</span>
                  <span style={{ fontWeight: 600, color: "#8b5cf6" }}>
                    ₹
                    {estimatedTax.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
                <div
                  style={{
                    borderTop: "1px solid var(--altrex-line)",
                    paddingTop: "0.625rem",
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: "1rem",
                    fontWeight: 700,
                  }}
                >
                  <span>Grand Total:</span>
                  <span style={{ color: "var(--altrex-primary)" }}>
                    ₹
                    {grandTotal.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
              </div>
            </div>
          </form>

          {showLivePreview && (
            <DocumentLivePreview
              docType={docType}
              initialData={initialData}
              partyId={partyId}
              listedParty={listedParty}
              partyDetail={partyDetail}
              addressIds={addressIds}
              isVendorDoc={isVendorDoc}
              docDate={docDate}
              validUntil={validUntil}
              customerPoNo={customerPoNo}
              poNo={poNo}
              selectedInvoiceId={selectedInvoiceId}
              selectedInvoice={selectedInvoice}
              reasonText={reasonText}
              notes={notes}
              terms={terms}
              status={status}
              lineItems={lineItems}
              itemsMap={itemsMap}
              taxTypesMap={taxTypesMap}
              unitCodeById={unitCodeById}
              profileData={profileData}
              companyGstNo={session?.company?.gstNo}
              stateNames={stateNames}
              gst={gst}
            />
          )}
        </div>

        {submitError && (
          <div ref={errorRef} role="alert" className="doc-save-error">
            <AlertTriangle size={18} aria-hidden="true" />
            <div className="doc-save-error-body">
              <strong>
                {initialData ? "Changes not saved" : "Document not created"}
              </strong>
              {submitError.problems.length > 1 ? (
                <ul>
                  {submitError.problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              ) : (
                <p>{submitError.problems[0] ?? submitError.message}</p>
              )}
              <p className="doc-save-error-hint">
                Your entries are still here. Fix the problem and save again
                {onSaveDraft && !initialData
                  ? ", or save this as a draft for later."
                  : "."}
              </p>
            </div>
            {onDismissError && (
              <button
                type="button"
                className="altrex-icon-button"
                aria-label="Dismiss error"
                onClick={onDismissError}
              >
                <X size={16} />
              </button>
            )}
          </div>
        )}

        {/* Footer */}
        <div
          className="altrex-dialog-footer"
          style={{ flexShrink: 0, flexWrap: "wrap" }}
        >
          {draftError && (
            <p role="alert" style={{ color: "var(--altrex-danger, #dc2626)" }}>
              {draftError}
            </p>
          )}
          <Button variant="outline" onClick={requestClose} disabled={isSaving}>
            Cancel
          </Button>
          {onSaveDraft && (
            <Button
              type="button"
              variant="outline"
              onClick={handleSaveDraft}
              disabled={isSaving}
            >
              Save as draft
            </Button>
          )}
          <Button type="submit" form="doc-form" disabled={isSaving}>
            {isSaving ? "Saving..." : "Save Document"}
          </Button>
        </div>
      </div>
      {confirmClose && (
        <div
          className="altrex-dialog-backdrop altrex-dialog-center doc-close-confirm-backdrop"
          onClick={(e) => {
            e.stopPropagation();
            setConfirmClose(false);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="doc-close-confirm-title"
            aria-describedby="doc-close-confirm-text"
            className="altrex-dialog doc-close-confirm"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="doc-close-confirm-title" className="altrex-dialog-title">
              {initialData ? "Discard your changes?" : "Close without saving?"}
            </h3>
            <p id="doc-close-confirm-text" className="altrex-dialog-subtitle">
              {initialData
                ? "You have changed this document. If you close now, those changes are lost."
                : onSaveDraft
                  ? "This document hasn't been saved. Save it as a draft to finish it later, or discard it."
                  : "This document hasn't been saved. If you close now, it is lost."}
            </p>
            <div className="doc-close-confirm-actions">
              <Button
                type="button"
                variant="outline"
                autoFocus
                onClick={() => setConfirmClose(false)}
              >
                Keep editing
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => {
                  setConfirmClose(false);
                  onClose();
                }}
              >
                Discard
              </Button>
              {initialData ? (
                <Button
                  type="button"
                  onClick={() => {
                    setConfirmClose(false);
                    (
                      document.getElementById(
                        "doc-form",
                      ) as HTMLFormElement | null
                    )?.requestSubmit();
                  }}
                >
                  Save changes
                </Button>
              ) : (
                onSaveDraft && (
                  <Button
                    type="button"
                    onClick={() => {
                      setConfirmClose(false);
                      handleSaveDraft();
                    }}
                  >
                    Save as draft
                  </Button>
                )
              )}
            </div>
          </div>
        </div>
      )}
      {creatingParty && (
        <NewPartyDrawer
          partyType={partyType}
          onClose={() => setCreatingParty(false)}
          onCreated={handlePartyCreated}
        />
      )}
      {creatingItem && (
        <ItemFormDrawer
          item={null}
          stacked
          onClose={() => setCreatingItem(false)}
          onCreated={(created) =>
            handleItemCreated(created as unknown as Record<string, any>)
          }
        />
      )}
    </div>
  );
}
