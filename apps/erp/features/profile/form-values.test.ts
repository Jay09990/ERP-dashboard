import { describe, expect, it } from "vitest";
import { toProfileFormValues } from "./form-values";
import { profileSchema } from "./schema";

describe("profile form values", () => {
  it("turns backend nulls and numbers into values that pass validation", () => {
    const raw = {
      data: {
        company_name: "Test Corp",
        trade_name: null,
        gst_no: "24AABCT1234F1Z5",
        email: "accounts@test.com",
        website: null,
        pincode: 400057,
        phone: 9876543210,
        state_id: 27,
        city_id: null,
        logo: null,
        opening_balance: 1500000,
        currency_id: 3,
        bank_details: { bank_id: 5, account_no: 50200012345678 },
      },
    };
    // As sent, the profile fails validation (this blocked Save).
    expect(profileSchema.safeParse(raw.data).success).toBe(false);
    const values = toProfileFormValues(raw);
    expect(profileSchema.safeParse(values).success).toBe(true);
    expect(values).toMatchObject({
      trade_name: "",
      pincode: "400057",
      phone: "9876543210",
      state_id: "27",
      city_id: null,
      opening_balance: "1500000",
      logo: null,
    });
  });

  it("reads bank details kept beside the profile", () => {
    const values = toProfileFormValues({
      profile_details: { company_name: "A" },
      bank_details: { bank_id: 5, account_no: "123", ifsc_code: "HDFC0001234" },
    });
    expect(values).toMatchObject({
      company_name: "A",
      bank_id: "5",
      account_no: "123",
      ifsc_code: "HDFC0001234",
    });
  });
});
