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
const idOf = (a: Rec) => String(a.address_id ?? a.id ?? "");

/**
 * Billing and shipping addresses. A document's own address ids win when
 * they are this party's and of a fitting type. Otherwise: billing is the
 * billing address (else "both", else the first); shipping is the shipping
 * address (else "both", else another address with no billing type, else
 * the billing address).
 */
export function pickPartyAddresses(
  party: Rec | null | undefined,
  doc?: Rec | null,
): { billing: Rec; shipping: Rec } {
  const list = partyAddresses(party);
  const byId = (id: unknown, fits: (a: Rec) => boolean) =>
    id == null || id === ""
      ? undefined
      : list.find((a) => idOf(a) === String(id) && fits(a));

  const billing =
    byId(doc?.billing_address_id, (a) => !isShippingType(a) || isBoth(a)) ??
    list.find(isBillingType) ??
    list.find(isBoth) ??
    list.find((a) => !isShippingType(a)) ??
    list[0] ??
    {};
  const shipping =
    byId(doc?.shipping_address_id, (a) => isShippingType(a) || isBoth(a)) ??
    list.find(isShippingType) ??
    list.find(isBoth) ??
    list.find((a) => a !== billing && !isBillingType(a)) ??
    billing;
  return { billing, shipping };
}
