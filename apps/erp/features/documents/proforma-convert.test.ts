import { beforeEach, describe, expect, it } from "vitest";
import {
  isProformaConverted,
  markProformaConverted,
  proformaToInvoiceSource,
} from "./proforma-convert";

describe("proforma conversion", () => {
  beforeEach(() => window.localStorage.clear());

  it("drops ids so the invoice form creates a new document", () => {
    const source = proformaToInvoiceSource({
      proforma_id: 7,
      sales_order_id: 3,
      proforma_no: "PF-7",
      party_id: 12,
      proforma_date: "2026-01-01",
      itemsDetails: [{ proforma_item_id: 1, item_id: 5 }],
    });
    expect(source.proforma_id).toBeUndefined();
    expect(source.sales_order_id).toBeUndefined();
    expect(source.party_id).toBe(12);
    expect(source.status).toBe("draft");
    expect(source.itemsDetails).toHaveLength(1);
  });

  it("flags converted proformas from the server or this browser", () => {
    expect(isProformaConverted({ proforma_id: 1, status: "Converted" })).toBe(
      true,
    );
    expect(isProformaConverted({ proforma_id: 2, status: "draft" })).toBe(
      false,
    );
    markProformaConverted("2", 40);
    expect(isProformaConverted({ proforma_id: 2, status: "draft" })).toBe(true);
  });
});
