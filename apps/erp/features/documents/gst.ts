/**
 * GST split for a document: a party in the company's own state is charged
 * CGST + SGST (half the GST rate each); a party in another state or country
 * is charged IGST (the full rate). The taxes are the company's own tax
 * masters, found by name (CGST/SGST/IGST) and rate.
 */

type Rec = Record<string, unknown>;

export type GstRegime = "intra" | "inter";

/** GSTIN state codes (first two digits) → state name. */
const GST_STATE_CODES: Record<string, string> = {
  "01": "Jammu and Kashmir",
  "02": "Himachal Pradesh",
  "03": "Punjab",
  "04": "Chandigarh",
  "05": "Uttarakhand",
  "06": "Haryana",
  "07": "Delhi",
  "08": "Rajasthan",
  "09": "Uttar Pradesh",
  "10": "Bihar",
  "11": "Sikkim",
  "12": "Arunachal Pradesh",
  "13": "Nagaland",
  "14": "Manipur",
  "15": "Mizoram",
  "16": "Tripura",
  "17": "Meghalaya",
  "18": "Assam",
  "19": "West Bengal",
  "20": "Jharkhand",
  "21": "Odisha",
  "22": "Chhattisgarh",
  "23": "Madhya Pradesh",
  "24": "Gujarat",
  "26": "Dadra and Nagar Haveli and Daman and Diu",
  "27": "Maharashtra",
  "29": "Karnataka",
  "30": "Goa",
  "31": "Lakshadweep",
  "32": "Kerala",
  "33": "Tamil Nadu",
  "34": "Puducherry",
  "35": "Andaman and Nicobar Islands",
  "36": "Telangana",
  "37": "Andhra Pradesh",
  "38": "Ladakh",
};

const text = (v: unknown) =>
  typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "";

/** Comparable state name: case, spaces, "&" and punctuation ignored. */
export const stateKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z]/g, "");

/** A state's GST code ("Maharashtra" → "27"), or undefined. */
export function gstCodeOfState(name: unknown): string | undefined {
  const key = stateKey(text(name));
  return key
    ? Object.entries(GST_STATE_CODES).find(([, n]) => stateKey(n) === key)?.[0]
    : undefined;
}

export function stateFromGstin(gstin: unknown): string | null {
  const code = /^\s*(\d{2})/.exec(text(gstin))?.[1];
  return code ? (GST_STATE_CODES[code] ?? null) : null;
}

export type Place = {
  stateId?: string;
  stateName?: string;
  countryId?: string;
  gstin?: string;
};

/**
 * Where a party is: the document's billing address when given, else the
 * party's own billing address, its first address or itself.
 */
export function partyPlace(
  party: Rec | null | undefined,
  documentBilling?: Rec,
): Place {
  if (!party) return {};
  const list = [party.addresses, party.tbl_party_addresses, party.address]
    .flatMap((v) =>
      Array.isArray(v) ? v : v && typeof v === "object" ? [v] : [],
    )
    .filter((v): v is Rec => Boolean(v) && typeof v === "object");
  const billing =
    (documentBilling && Object.keys(documentBilling).length > 0
      ? documentBilling
      : undefined) ??
    list.find((a) => ["billing", "both"].includes(text(a.address_type))) ??
    list[0] ??
    party;
  const pick = (...keys: string[]) => {
    for (const source of [billing, party]) {
      for (const k of keys) {
        const v = text(source[k]);
        if (v) return v;
      }
    }
    return undefined;
  };
  return {
    stateId: pick("state_id"),
    stateName: pick("state_name", "state"),
    countryId: pick("country_id"),
    gstin: pick("gst_no", "gstin", "gst_number"),
  };
}

/**
 * Intra-state, inter-state, or null when either side's state is unknown.
 * State ids are compared first, then state names (from the record, the
 * States master or the GSTIN code).
 */
export function gstRegime(
  company: Place,
  party: Place,
  stateNames: Map<string, string> = new Map(),
): { regime: GstRegime | null; companyState?: string; partyState?: string } {
  const nameOf = (p: Place) =>
    p.stateName ||
    (p.stateId ? stateNames.get(p.stateId) : undefined) ||
    stateFromGstin(p.gstin) ||
    undefined;
  const companyState = nameOf(company);
  const partyState = nameOf(party);
  const result = { companyState, partyState };

  if (
    company.countryId &&
    party.countryId &&
    company.countryId !== party.countryId
  ) {
    return { regime: "inter", ...result };
  }
  if (company.stateId && party.stateId) {
    return {
      regime: company.stateId === party.stateId ? "intra" : "inter",
      ...result,
    };
  }
  if (companyState && partyState) {
    return {
      regime:
        stateKey(companyState) === stateKey(partyState) ? "intra" : "inter",
      ...result,
    };
  }
  return { regime: null, ...result };
}

export type TaxMaster = Rec;
export type GstKind = "cgst" | "sgst" | "igst" | "gst";

export const taxIdOf = (tax: TaxMaster) => Number(tax.tax_id ?? tax.id);
export const taxRateOf = (tax: TaxMaster) =>
  Number(tax.tax_percentage ?? tax.percentage ?? tax.rate ?? tax.value ?? 0);

/** Which GST component a tax master is, by name; null for other taxes. */
export function gstKind(tax: TaxMaster | undefined): GstKind | null {
  if (!tax || text(tax.tax_type).toLowerCase() === "fixed") return null;
  const name = text(tax.tax_name ?? tax.name).toLowerCase();
  if (/\bcgst\b|central\s+gst/.test(name)) return "cgst";
  if (/\b(sgst|utgst)\b|state\s+gst/.test(name)) return "sgst";
  if (/\bigst\b|integrated\s+gst/.test(name)) return "igst";
  if (/\bgst\b/.test(name)) return "gst";
  return null;
}

/**
 * The full GST rate a line carries now (e.g. 18 for CGST 9 + SGST 9 or
 * IGST 18), else `fallback`.
 */
export function lineGstRate(
  taxIds: number[],
  byId: Map<string, TaxMaster>,
  fallback = 18,
): number {
  let split = 0;
  let whole = 0;
  for (const id of taxIds) {
    const tax = byId.get(String(id));
    const kind = gstKind(tax);
    if (!tax || !kind) continue;
    if (kind === "cgst" || kind === "sgst") split += taxRateOf(tax);
    else whole = Math.max(whole, taxRateOf(tax));
  }
  return whole || split || fallback;
}

const sameRate = (a: number, b: number) => Math.abs(a - b) < 0.001;

/** The tax masters for `rate` under `regime`, or what is missing. */
export function gstTaxesFor(
  regime: GstRegime,
  rate: number,
  taxes: TaxMaster[],
): { ids: number[]; missing: string[] } {
  const find = (kind: GstKind, r: number) =>
    taxes.find((t) => gstKind(t) === kind && sameRate(taxRateOf(t), r));
  const fmt = (r: number) => `${Number(r.toFixed(2))}%`;
  if (regime === "intra") {
    const cgst = find("cgst", rate / 2);
    const sgst = find("sgst", rate / 2);
    return {
      ids: cgst && sgst ? [taxIdOf(cgst), taxIdOf(sgst)] : [],
      missing: [
        ...(cgst ? [] : [`CGST ${fmt(rate / 2)}`]),
        ...(sgst ? [] : [`SGST ${fmt(rate / 2)}`]),
      ],
    };
  }
  const igst = find("igst", rate);
  return {
    ids: igst ? [taxIdOf(igst)] : [],
    missing: igst ? [] : [`IGST ${fmt(rate)}`],
  };
}

/**
 * A line's taxes with its GST swapped for the regime's components. Other
 * taxes (cess …) stay. When a needed master is missing the line is left
 * as it is.
 */
export function applyGst(
  taxIds: number[],
  regime: GstRegime,
  byId: Map<string, TaxMaster>,
  taxes: TaxMaster[],
  fallbackRate = 18,
): { taxIds: number[]; missing: string[] } {
  const rate = lineGstRate(taxIds, byId, fallbackRate);
  const { ids, missing } = gstTaxesFor(regime, rate, taxes);
  if (missing.length) return { taxIds, missing };
  const others = taxIds.filter((id) => !gstKind(byId.get(String(id))));
  return { taxIds: [...others, ...ids], missing: [] };
}
