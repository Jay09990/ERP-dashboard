/**
 * A party's billing and shipping addresses for a printed document: "Bill
 * To" / "Quote To" gets the billing address, "Ship To" the shipping one.
 */

type Rec = Record<string, unknown>;

/** The party's addresses, under whichever key the backend used. */
export function partyAddresses(party: Rec | null | undefined): Rec[] {
  if (!party) return [];
  for (const key of ["addresses", "tbl_party_addresses", "party_addresses"]) {
    const list = party[key];
    if (Array.isArray(list)) {
      return list.filter((a): a is Rec => Boolean(a) && typeof a === "object");
    }
  }
  return [];
}

const typeOf = (a: Rec) =>
  String(a.address_type ?? a.type ?? a.addressType ?? "")
    .trim()
    .toLowerCase();
const isBillingType = (a: Rec) => /bill/.test(typeOf(a));
const isShippingType = (a: Rec) => /ship|deliver/.test(typeOf(a));
const isBoth = (a: Rec) => /both|all/.test(typeOf(a));
const isPrimary = (a: Rec) =>
  [a.is_primary, a.is_default].some((v) => v === true || v === 1 || v === "1");

/** An address's id as text, "" when it has none. */
export const addressIdOf = (a: Rec) => String(a.address_id ?? a.id ?? "");

export type AddressKind = "billing" | "shipping";

const fits = (a: Rec, kind: AddressKind) =>
  isBoth(a) || !(kind === "billing" ? isShippingType(a) : isBillingType(a));

/**
 * The addresses a document can use for billing or shipping: those of that
 * type, "both" or no type; every address when the party has none of them.
 */
export function addressChoices(
  party: Rec | null | undefined,
  kind: AddressKind,
): Rec[] {
  const list = partyAddresses(party);
  const fitting = list.filter((a) => fits(a, kind));
  return fitting.length > 0 ? fitting : list;
}

/** One line for a dropdown: "Pune Works – 12 GIDC Estate, 382445". */
export function addressLabel(a: Rec, heading: string): string {
  const text = (v: unknown) => String(v ?? "").trim();
  const where = [a.address_line1, a.address_line2, a.pincode]
    .map(text)
    .filter(Boolean)
    .join(", ");
  return (
    [heading.trim(), where].filter(Boolean).join(" – ") ||
    `Address ${addressIdOf(a)}`.trim()
  );
}

/**
 * The heading of a Bill To / Ship To block. The billing address is headed by
 * the party's name, also when goods ship to it. A shipping address has its
 * own label, else the party's name.
 */
export const addressHeading = (a: Rec, billing: Rec, partyName: string) =>
  (a === billing ? "" : String(a.address_label ?? "").trim()) || partyName;

/** The GST number a block prints: the address's own, else the party's. */
export const addressGstNo = (a: Rec, partyGstNo: unknown) =>
  String(a.gst_no ?? "").trim() || String(partyGstNo ?? "").trim();

/**
 * Billing and shipping addresses. A document's own address ids win when
 * they are among the choices for that kind. Otherwise the one marked
 * primary, else: billing is the first billing address (else "both", else
 * the first); shipping is the first shipping address (else "both", else
 * another address with no billing type, else the billing address).
 */
export function pickPartyAddresses(
  party: Rec | null | undefined,
  doc?: Rec | null,
): { billing: Rec; shipping: Rec } {
  const list = partyAddresses(party);
  const forBilling = addressChoices(party, "billing");
  const forShipping = addressChoices(party, "shipping");
  const byId = (id: unknown, choices: Rec[]) =>
    id == null || id === ""
      ? undefined
      : choices.find((a) => addressIdOf(a) === String(id));

  const billing =
    byId(doc?.billing_address_id, forBilling) ??
    forBilling.find((a) => isPrimary(a) && fits(a, "billing")) ??
    list.find(isBillingType) ??
    list.find(isBoth) ??
    forBilling[0] ??
    {};
  const shipping =
    byId(doc?.shipping_address_id, forShipping) ??
    forShipping.find((a) => isPrimary(a) && fits(a, "shipping")) ??
    list.find(isShippingType) ??
    list.find(isBoth) ??
    list.find((a) => a !== billing && !isBillingType(a)) ??
    billing;
  return { billing, shipping };
}
