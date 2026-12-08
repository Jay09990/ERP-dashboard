import { beforeEach, describe, expect, it, vi } from "vitest";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiClient: { get } }));

import { fetchDocumentParty, partyFromResponse } from "./document-party";

describe("partyFromResponse", () => {
  it("unwraps lists and envelopes", () => {
    const v = { vendor_id: 7, company_name: "Steel Co" };
    expect(partyFromResponse({ vendors: [v] })).toBe(v);
    expect(partyFromResponse({ data: { vendor: v } })).toBe(v);
    expect(partyFromResponse(v)).toBe(v);
  });

  it("finds nothing in an empty response", () => {
    expect(partyFromResponse({ customers: [] })).toBeNull();
    expect(partyFromResponse({ message: "Not found" })).toBeNull();
  });
});

describe("fetchDocumentParty", () => {
  beforeEach(() => get.mockReset());

  it("asks vendors first for purchase documents", async () => {
    const v = { vendor_id: 7, company_name: "Steel Co" };
    get.mockImplementation(async (u: string) =>
      String(u).includes("/vendors/") ? { vendors: [v] } : { customers: [] },
    );
    await expect(fetchDocumentParty(7, true)).resolves.toBe(v);
    expect(get.mock.calls[0][0]).toContain("/vendors/7");
  });

  it("moves on when the first API has no party", async () => {
    const v = { vendor_id: 7, company_name: "Steel Co" };
    get.mockImplementation(async (u: string) =>
      String(u).includes("/vendors/") ? { vendors: [v] } : { customers: [] },
    );
    await expect(fetchDocumentParty(7, false)).resolves.toBe(v);
  });

  it("returns an empty record without an id", async () => {
    await expect(fetchDocumentParty(null, true)).resolves.toEqual({});
    expect(get).not.toHaveBeenCalled();
  });
});
