import { describe, expect, it } from "vitest";
import { normalizeProfile } from "../profile/form-values";
import {
  applyGst,
  gstKind,
  gstRegime,
  gstTaxesFor,
  lineGstRate,
  partyPlace,
  stateFromGstin,
} from "./gst";

const taxes = [
  {
    tax_id: 1,
    tax_name: "GST 18%",
    tax_percentage: 18,
    tax_type: "percentage",
  },
  { tax_id: 2, tax_name: "CGST 9%", tax_percentage: 9, tax_type: "percentage" },
  { tax_id: 3, tax_name: "SGST 9%", tax_percentage: 9, tax_type: "percentage" },
  {
    tax_id: 4,
    tax_name: "IGST 18%",
    tax_percentage: 18,
    tax_type: "percentage",
  },
  {
    tax_id: 5,
    tax_name: "Environmental Cess",
    tax_percentage: 2,
    tax_type: "percentage",
  },
  {
    tax_id: 6,
    tax_name: "CGST 2.5%",
    tax_percentage: 2.5,
    tax_type: "percentage",
  },
  {
    tax_id: 7,
    tax_name: "SGST 2.5%",
    tax_percentage: "2.5",
    tax_type: "percentage",
  },
];
const byId = new Map(taxes.map((t) => [String(t.tax_id), t]));

describe("GST regime", () => {
  it("compares state ids when both sides have one", () => {
    expect(gstRegime({ stateId: "7" }, { stateId: "7" }).regime).toBe("intra");
    expect(gstRegime({ stateId: "7" }, { stateId: "9" }).regime).toBe("inter");
  });

  it("falls back to state names and GSTIN codes", () => {
    const names = new Map([["7", "Gujarat"]]);
    expect(
      gstRegime({ stateId: "7" }, { gstin: "24AABCW5678G1Z2" }, names).regime,
    ).toBe("intra");
    expect(
      gstRegime({ gstin: "24AABCA6789M1Z2" }, { stateName: "maharashtra" })
        .regime,
    ).toBe("inter");
    expect(stateFromGstin("27ABCDE1234F1Z5")).toBe("Maharashtra");
  });

  it("treats another country as inter-state and unknown as null", () => {
    expect(
      gstRegime(
        { stateId: "7", countryId: "1" },
        { stateId: "7", countryId: "2" },
      ).regime,
    ).toBe("inter");
    expect(gstRegime({ stateId: "7" }, {}).regime).toBeNull();
  });

  it("reads a party's billing address", () => {
    expect(
      partyPlace({
        gst_no: "24AAA",
        addresses: [
          { address_type: "shipping", state_id: 9 },
          { address_type: "billing", state_id: 7, state_name: "Gujarat" },
        ],
      }),
    ).toEqual({
      stateId: "7",
      stateName: "Gujarat",
      countryId: undefined,
      gstin: "24AAA",
    });
  });
});

describe("GST taxes", () => {
  it("knows GST components by name", () => {
    expect(taxes.map((t) => gstKind(t))).toEqual([
      "gst",
      "cgst",
      "sgst",
      "igst",
      null,
      "cgst",
      "sgst",
    ]);
  });

  it("reads the full rate a line carries", () => {
    expect(lineGstRate([2, 3], byId)).toBe(18);
    expect(lineGstRate([4, 5], byId)).toBe(18);
    expect(lineGstRate([6, 7], byId)).toBe(5);
    expect(lineGstRate([5], byId)).toBe(18);
  });

  it("splits into CGST + SGST in the same state, IGST otherwise", () => {
    expect(applyGst([1], "intra", byId, taxes).taxIds).toEqual([2, 3]);
    expect(applyGst([2, 3], "inter", byId, taxes).taxIds).toEqual([4]);
    expect(applyGst([4, 5], "intra", byId, taxes).taxIds).toEqual([5, 2, 3]);
    expect(applyGst([6, 7], "intra", byId, taxes).taxIds).toEqual([6, 7]);
  });

  it("leaves the line alone and names missing masters", () => {
    const onlyGst = [taxes[0]];
    expect(gstTaxesFor("intra", 18, onlyGst).missing).toEqual([
      "CGST 9%",
      "SGST 9%",
    ]);
    expect(applyGst([1], "inter", byId, onlyGst)).toEqual({
      taxIds: [1],
      missing: ["IGST 18%"],
    });
  });
});

describe("company place from the profile response", () => {
  it("finds the state inside profile_details", () => {
    const response = {
      profile_details: {
        company_name: "Altrex",
        state_id: 12,
        country_id: 1,
        gst_no: "",
      },
      bank_details: { account_no: "1" },
    };
    const company = partyPlace(normalizeProfile(response));
    expect(company.stateId).toBe("12");
    expect(
      gstRegime(company, { stateId: "12" }, new Map([["12", "Gujarat"]])),
    ).toMatchObject({ regime: "intra", companyState: "Gujarat" });
  });
});

describe("company place from an enveloped profile response", () => {
  it("unwraps data before profile_details", () => {
    const company = partyPlace(
      normalizeProfile({
        success: true,
        data: { profile_details: { state_id: 7 }, bank_details: {} },
      }),
    );
    expect(company.stateId).toBe("7");
  });
});
