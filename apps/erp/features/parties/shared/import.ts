/**
 * Customer / vendor import from an Excel or CSV sheet, done in the browser:
 * the sheet is read and checked here, and each valid row is then saved
 * through the normal create API, one at a time. There is no backend import
 * endpoint for parties yet.
 */
import { type PartyFormValues, partySchema } from "./schema";
import type { PartyType } from "./types";

export const PARTY_IMPORT_MAX_ROWS = 100;
export const PARTY_IMPORT_MAX_BYTES = 2 * 1024 * 1024;
export const PARTY_IMPORT_EXTENSIONS = [".xlsx", ".xls", ".csv"] as const;

type ColumnKey =
  | "party_name"
  | "phone"
  | "email"
  | "gst_no"
  | "pan_no"
  | "website"
  | "contact_name"
  | "contact_phone"
  | "contact_email"
  | "address_line1"
  | "address_line2"
  | "city"
  | "state"
  | "country"
  | "pincode"
  | "opening_balance"
  | "notes";

/** The template's columns, in order. */
export const PARTY_IMPORT_COLUMNS: {
  key: ColumnKey;
  header: string;
  required?: boolean;
  note?: string;
}[] = [
  { key: "party_name", header: "Party Name", required: true },
  { key: "phone", header: "Phone", required: true },
  { key: "email", header: "Email" },
  {
    key: "gst_no",
    header: "GSTIN",
    note: "15 characters, e.g. 24ABCDE1234F1Z5",
  },
  { key: "pan_no", header: "PAN" },
  { key: "website", header: "Website" },
  { key: "contact_name", header: "Contact Person" },
  {
    key: "contact_phone",
    header: "Contact Phone",
    note: "Blank uses the party's phone",
  },
  { key: "contact_email", header: "Contact Email" },
  {
    key: "address_line1",
    header: "Address Line 1",
    note: "Needed when any address column is filled",
  },
  { key: "address_line2", header: "Address Line 2" },
  { key: "city", header: "City", note: "As named in the City master" },
  { key: "state", header: "State", note: "As named in the State master" },
  { key: "country", header: "Country", note: "As named in the Country master" },
  { key: "pincode", header: "Pincode" },
  {
    key: "opening_balance",
    header: "Opening Balance",
    note: "A number; blank is 0",
  },
  { key: "notes", header: "Notes" },
];

type MasterRow = Record<string, unknown>;

export type LocationLookups = {
  countries: MasterRow[];
  states: MasterRow[];
  cities: MasterRow[];
};

export type ExistingParty = {
  party_name?: unknown;
  company_name?: unknown;
  gst_no?: unknown;
};

export type CheckedRow = {
  /** The sheet's row number, counting the header as row 1. */
  row: number;
  /** The row's cells by template header, for the failed-rows download. */
  cells: Record<string, string>;
  name: string;
  values: PartyFormValues | null;
  problems: string[];
};

/** Why a file can't be read, or null when it can. */
export function checkPartyImportFile(file: { name: string; size: number }) {
  const name = file.name.toLowerCase();
  if (!PARTY_IMPORT_EXTENSIONS.some((ext) => name.endsWith(ext)))
    return "Choose an Excel (.xlsx) or CSV file.";
  if (file.size === 0) return "The file is empty.";
  if (file.size > PARTY_IMPORT_MAX_BYTES)
    return "The file is larger than 2 MB.";
  return null;
}

/** "Party Name *" → "partyname", for matching headers loosely. */
const headerKey = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]/g, "");

const HEADER_ALIASES: Record<string, ColumnKey> = {
  name: "party_name",
  partyname: "party_name",
  customername: "party_name",
  vendorname: "party_name",
  companyname: "party_name",
  mobile: "phone",
  phoneno: "phone",
  phonenumber: "phone",
  gst: "gst_no",
  gstno: "gst_no",
  gstnumber: "gst_no",
  pan: "pan_no",
  panno: "pan_no",
  contactname: "contact_name",
  contactpersonname: "contact_name",
  contactpersonphone: "contact_phone",
  contactpersonemail: "contact_email",
  address: "address_line1",
  address1: "address_line1",
  address2: "address_line2",
  pin: "pincode",
  pincodepostalcode: "pincode",
  postalcode: "pincode",
  zip: "pincode",
};
for (const column of PARTY_IMPORT_COLUMNS)
  HEADER_ALIASES[headerKey(column.header)] = column.key;

const text = (value: unknown) =>
  value == null ? "" : String(value).replace(/\s+/g, " ").trim();
const same = (a: unknown, b: unknown) =>
  text(a).toLowerCase() === text(b).toLowerCase();
const idOf = (row: MasterRow, key: string) =>
  row[key] ?? row.id ?? row.value ?? null;
const nameOf = (row: MasterRow, key: string) =>
  row[key] ?? row.name ?? row.label ?? "";

const GSTIN = /^[0-9]{2}[A-Z0-9]{13}$/;

/** Rows that have at least one filled cell, keyed by column. */
function readRows(sheet: Record<string, unknown>[]) {
  return sheet
    .map((raw, i) => {
      const values: Partial<Record<ColumnKey, string>> = {};
      const cells: Record<string, string> = {};
      for (const [header, value] of Object.entries(raw)) {
        const key = HEADER_ALIASES[headerKey(header)];
        if (!key) continue;
        values[key] = text(value);
        const column = PARTY_IMPORT_COLUMNS.find((c) => c.key === key);
        if (column) cells[column.header] = text(value);
      }
      return { row: i + 2, values, cells };
    })
    .filter(({ values }) => Object.values(values).some(Boolean));
}

/** Headers the file is missing, of the required ones. */
export function missingHeaders(headers: string[]): string[] {
  const found = new Set(headers.map((h) => HEADER_ALIASES[headerKey(h)]));
  return PARTY_IMPORT_COLUMNS.filter(
    (c) => c.required && !found.has(c.key),
  ).map((c) => c.header);
}

/**
 * Checks every row of the sheet and builds the create payload for the good
 * ones. A row that matches an existing party (same GSTIN or name), or an
 * earlier row of the file, is a problem so it isn't added twice.
 */
export function checkPartyRows(
  sheet: Record<string, unknown>[],
  lookups: LocationLookups,
  existing: ExistingParty[],
): CheckedRow[] {
  const seenNames = new Set(
    existing
      .map((p) => text(p.party_name ?? p.company_name).toLowerCase())
      .filter(Boolean),
  );
  const seenGst = new Set(
    existing.map((p) => text(p.gst_no).toUpperCase()).filter(Boolean),
  );

  return readRows(sheet).map(({ row, values: v, cells }) => {
    const problems: string[] = [];
    const name = v.party_name ?? "";
    const gst = (v.gst_no ?? "").toUpperCase().replace(/\s/g, "");
    const pan = (v.pan_no ?? "").toUpperCase().replace(/\s/g, "");

    if (gst && !GSTIN.test(gst))
      problems.push(
        "GSTIN should be 15 letters and digits, e.g. 24ABCDE1234F1Z5.",
      );
    if (name && seenNames.has(name.toLowerCase()))
      problems.push(`"${name}" already exists.`);
    if (gst && seenGst.has(gst)) problems.push(`GSTIN ${gst} already exists.`);

    const opening = v.opening_balance?.replace(/[,₹\s]/g, "") ?? "";
    if (opening && !Number.isFinite(Number(opening)))
      problems.push("Opening Balance should be a number.");

    // Address: country, state and city names become master ids.
    const addressFilled = [
      v.address_line1,
      v.address_line2,
      v.city,
      v.state,
      v.country,
      v.pincode,
    ].some(Boolean);
    let address: PartyFormValues["addresses"][number] | null = null;
    if (addressFilled) {
      let country = v.country
        ? lookups.countries.find((c) =>
            same(nameOf(c, "country_name"), v.country),
          )
        : undefined;
      if (v.country && !country)
        problems.push(`Country "${v.country}" is not in the Country master.`);
      const states = lookups.states.filter(
        (s) =>
          !country ||
          String(s.country_id) === String(idOf(country, "country_id")),
      );
      const state = v.state
        ? states.find((s) => same(nameOf(s, "state_name"), v.state))
        : undefined;
      if (v.state && !state)
        problems.push(
          `State "${v.state}" is not in the State master${country ? ` for ${v.country}` : ""}.`,
        );
      if (state && !country)
        country = lookups.countries.find(
          (c) => String(idOf(c, "country_id")) === String(state.country_id),
        );
      const cities = lookups.cities.filter(
        (c) => !state || String(c.state_id) === String(idOf(state, "state_id")),
      );
      const city = v.city
        ? cities.find((c) => same(nameOf(c, "city_name"), v.city))
        : undefined;
      if (v.city && !city)
        problems.push(
          `City "${v.city}" is not in the City master${state ? ` for ${v.state}` : ""}.`,
        );
      if (!v.address_line1)
        problems.push("Address Line 1 is needed when an address is given.");
      address = {
        address_type: "both",
        address_label: "Main",
        address_line1: v.address_line1 ?? "",
        address_line2: v.address_line2 ?? "",
        attention_to: v.contact_name ?? "",
        phone: v.phone ?? "",
        country_id: country ? Number(idOf(country, "country_id")) : null,
        state_id: state ? Number(idOf(state, "state_id")) : null,
        city_id: city ? Number(idOf(city, "city_id")) : null,
        pincode: v.pincode ?? "",
      };
    }

    const contact = v.contact_name
      ? {
          name: v.contact_name,
          phone: v.contact_phone || v.phone || "",
          email: v.contact_email ?? "",
          is_primary: true,
        }
      : null;

    const parsed = partySchema.safeParse({
      party_name: name,
      phone: v.phone ?? "",
      email: v.email ?? "",
      gst_no: gst,
      pan_no: pan,
      website: v.website ?? "",
      contact_name: contact?.name ?? "",
      notes: v.notes ?? "",
      opening_balance: opening || "0",
      currency_id: 1,
      authorized_signature: "",
      addresses: address ? [address] : [],
      contactPersons: contact ? [contact] : [],
    });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const message =
          issue.path[0] === "contactPersons" && issue.path.includes("email")
            ? "Contact Email is not a valid email."
            : issue.path[0] === "email"
              ? "Email is not a valid email."
              : issue.message;
        // Address problems are already worded above.
        if (issue.path[0] === "addresses") continue;
        const sentence = /[.!?]$/.test(message) ? message : `${message}.`;
        if (!problems.includes(sentence)) problems.push(sentence);
      }
    }

    if (name) seenNames.add(name.toLowerCase());
    if (gst) seenGst.add(gst);
    return {
      row,
      cells,
      name: name || `Row ${row}`,
      values: problems.length === 0 && parsed.success ? parsed.data : null,
      problems,
    };
  });
}

/** The template's header row and an instructions sheet. */
export function partyTemplateSheets(type: PartyType) {
  const noun = type === "customer" ? "customer" : "vendor";
  return [
    {
      name: type === "customer" ? "Customers" : "Vendors",
      rows: [PARTY_IMPORT_COLUMNS.map((c) => c.header)],
      widths: PARTY_IMPORT_COLUMNS.map((c) =>
        Math.max(14, c.header.length + 4),
      ),
    },
    {
      name: "Instructions",
      rows: [
        ["Column", "Required", "Notes"],
        ...PARTY_IMPORT_COLUMNS.map((c) => [
          c.header,
          c.required ? "Yes" : "",
          c.note ?? "",
        ]),
        [],
        [`One ${noun} per row, up to ${PARTY_IMPORT_MAX_ROWS} rows per file.`],
        [`A ${noun} whose name or GSTIN already exists is skipped.`],
        ["Keep the header row as it is; extra columns are ignored."],
      ],
      widths: [20, 10, 48],
    },
  ];
}
