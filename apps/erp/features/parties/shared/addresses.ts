/**
 * How the party form's address list is laid out: the first address is the
 * billing address, every one after it a shipping address.
 */
import type { PartyAddressFormValues } from "./schema";

/** An address as the backend returns it. */
// biome-ignore lint/suspicious/noExplicitAny: untyped backend JSON
type SavedAddress = Record<string, any>;

type AddressSlot = "billing" | "shipping";

const slotOf = (index: number): AddressSlot =>
  index === 0 ? "billing" : "shipping";

/** Stands in until saving, when the billing label becomes the party name. */
const BILLING_LABEL = "Billing Address";

/** An empty address for the billing or the shipping section. */
export function blankAddress(slot: AddressSlot): PartyAddressFormValues {
  return {
    address_type: slot,
    address_label: slot === "billing" ? BILLING_LABEL : "",
    attention_to: "",
    phone: "",
    gst_no: "",
    address_line1: "",
    address_line2: "",
    country_id: null,
    state_id: null,
    city_id: null,
    pincode: "",
  };
}

/** Saved addresses for the form, with the party's billing address first. */
export function addressesForForm(
  saved: SavedAddress[],
): PartyAddressFormValues[] {
  const rows = saved.map((a) => ({
    address_id: a.address_id || a.id,
    address_type: a.address_type || "billing",
    address_label: a.address_label || "Office",
    attention_to: a.attention_to || "",
    phone: a.phone || "",
    gst_no: a.gst_no || "",
    address_line1: a.address_line1 || "",
    address_line2: a.address_line2 || "",
    country_id: a.country_id || null,
    state_id: a.state_id || null,
    city_id: a.city_id || null,
    pincode: a.pincode || "",
  }));
  const billing =
    rows.find((a) => a.address_type === "billing") ??
    rows.find((a) => a.address_type === "both") ??
    rows[0];
  return billing ? [billing, ...rows.filter((a) => a !== billing)] : [];
}

/**
 * The form's addresses as they are saved. The billing address is labelled
 * with the party's name; the form does not ask for one. Each address takes its section's type,
 * except an already saved address of another type: that becomes "both", so
 * documents that use it keep their address. `gst_no` goes along only when
 * filled in, or when the backend already returns the field, because a
 * backend without it could refuse the whole save.
 */
export function addressesToSave(
  addresses: PartyAddressFormValues[],
  partyName: string,
  saved: SavedAddress[] = [],
): PartyAddressFormValues[] {
  const backendHasGst = saved.some((a) => "gst_no" in a);
  return addresses.map(({ gst_no, ...address }, index) => {
    const slot = slotOf(index);
    const gst = gst_no?.trim().toUpperCase() ?? "";
    return {
      ...address,
      address_label:
        slot === "billing" ? partyName.trim() : address.address_label,
      address_type:
        address.address_id && address.address_type !== slot ? "both" : slot,
      ...(gst || backendHasGst ? { gst_no: gst } : {}),
    };
  });
}
