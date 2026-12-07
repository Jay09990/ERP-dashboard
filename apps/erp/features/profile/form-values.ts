import type { ProfileValues } from "./schema";

type Rec = Record<string, unknown>;

/** The profile response in one flat object (profile and bank details). */
export function normalizeProfile(data: unknown): Rec {
  if (!data || typeof data !== "object") return {};
  const d = data as Rec;
  const pick = (v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : undefined;
  // An outer envelope ({ data: { profile_details, bank_details } }).
  const inner = pick(d.data) ?? pick(d.result);
  if (inner && (pick(inner.profile_details) || pick(inner.bank_details))) {
    return normalizeProfile(inner);
  }
  const profileDetails =
    pick(d.profile_details) ??
    pick(d.company) ??
    pick(d.profile) ??
    pick(d.data) ??
    (d.company_name ? d : {});
  const bankDetails =
    pick(d.bank_details) ?? pick(d.bank) ?? (d.account_no ? d : {});
  return {
    ...profileDetails,
    ...bankDetails,
    bank_id: bankDetails.bank_id ?? profileDetails.bank_id ?? null,
  };
}

const TEXT_FIELDS = [
  "company_name",
  "trade_name",
  "registration_number",
  "gst_no",
  "pan_no",
  "phone",
  "email",
  "website",
  "contact_name",
  "address_line1",
  "address_line2",
  "pincode",
  "account_holder_name",
  "account_no",
  "ifsc_code",
  "swift_code",
  "branch_name",
  "upi_no",
] as const;

const ID_FIELDS = [
  "city_id",
  "state_id",
  "country_id",
  "bank_id",
  "currency_id",
  "financial_year_id",
  "opening_balance",
] as const;

const text = (v: unknown) =>
  v === null || v === undefined ? "" : typeof v === "object" ? "" : String(v);

const idOrNull = (v: unknown) =>
  v === null || v === undefined || v === "" || typeof v === "object"
    ? null
    : String(v);

/**
 * Form values from the profile response. The backend sends null (and
 * numbers, e.g. a pincode) where the form expects text; left as they are
 * they fail validation and Save silently does nothing.
 */
export function toProfileFormValues(data: unknown): ProfileValues {
  const p = normalizeProfile(data);
  const values: Rec = {};
  for (const key of TEXT_FIELDS) values[key] = text(p[key]);
  for (const key of ID_FIELDS) values[key] = idOrNull(p[key]);
  for (const key of ["logo", "authorized_signature"]) {
    values[key] = typeof p[key] === "string" && p[key] ? p[key] : null;
  }
  return values as ProfileValues;
}

/** Which tab of the profile form holds each field. */
export const PROFILE_FIELD_TAB: Record<
  string,
  "identity" | "contact" | "banking" | "branding"
> = {
  company_name: "identity",
  trade_name: "identity",
  gst_no: "identity",
  pan_no: "identity",
  registration_number: "identity",
  contact_name: "identity",
  email: "contact",
  phone: "contact",
  website: "contact",
  address_line1: "contact",
  address_line2: "contact",
  country_id: "contact",
  state_id: "contact",
  city_id: "contact",
  pincode: "contact",
  bank_id: "banking",
  account_holder_name: "banking",
  account_no: "banking",
  ifsc_code: "banking",
  swift_code: "banking",
  branch_name: "banking",
  upi_no: "banking",
  opening_balance: "banking",
  currency_id: "banking",
  financial_year_id: "banking",
  logo: "branding",
  authorized_signature: "branding",
};
