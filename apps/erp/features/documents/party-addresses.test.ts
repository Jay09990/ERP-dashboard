import { describe, expect, it } from "vitest";
import { pickPartyAddresses } from "./party-addresses";

const bill = { address_id: 10, address_type: "billing", address_line1: "Bill" };
const ship = {
  address_id: 11,
  address_type: "shipping",
  address_line1: "Ship",
};

describe("pickPartyAddresses", () => {
  it("uses the billing and shipping addresses by type", () => {
    expect(pickPartyAddresses({ addresses: [ship, bill] })).toEqual({
      billing: bill,
      shipping: ship,
    });
  });

  it("reads other keys and loose type spellings", () => {
    const b = { id: 1, type: "Billing Address" };
    const s = { id: 2, type: "Shipping Address" };
    expect(pickPartyAddresses({ tbl_party_addresses: [b, s] })).toEqual({
      billing: b,
      shipping: s,
    });
  });

  it("uses one 'both' address for both", () => {
    const both = { address_id: 3, address_type: "both" };
    expect(pickPartyAddresses({ addresses: [both] })).toEqual({
      billing: both,
      shipping: both,
    });
  });

  it("takes the other address as shipping when types are missing", () => {
    const a = { address_id: 1 };
    const b = { address_id: 2 };
    expect(pickPartyAddresses({ addresses: [a, b] })).toEqual({
      billing: a,
      shipping: b,
    });
  });

  it("prefers the document's address ids when they fit", () => {
    const ship2 = { address_id: 12, address_type: "shipping" };
    expect(
      pickPartyAddresses(
        { addresses: [bill, ship, ship2] },
        { billing_address_id: 10, shipping_address_id: 12 },
      ).shipping,
    ).toBe(ship2);
    // A placeholder id pointing at the billing address is ignored.
    expect(
      pickPartyAddresses(
        { addresses: [bill, ship] },
        { billing_address_id: 10, shipping_address_id: 10 },
      ).shipping,
    ).toBe(ship);
  });

  it("falls back to the billing address, or nothing", () => {
    expect(pickPartyAddresses({ addresses: [bill] }).shipping).toBe(bill);
    expect(pickPartyAddresses({})).toEqual({ billing: {}, shipping: {} });
  });
});
