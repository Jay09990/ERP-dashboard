import { describe, expect, it } from "vitest";
import {
  canResendForStatus,
  documentRecord,
  isDocumentStatus,
  statusUpdatePayload,
} from "./status-update";

const ctx = { userId: 7, companyId: 3 };

describe("statusUpdatePayload", () => {
  it("resends the invoice as the edit form would, with the new status", () => {
    const detail = {
      invoice_id: 12,
      invoice_no: "INV/00004",
      party_id: 5,
      invoice_date: "2026-12-08",
      due_date: "2026-12-15",
      po_no: "PO-1",
      notes: "Thanks",
      terms_conditions: "Net 7",
      round_off: "0.20",
      currency_id: 1,
      status: "draft",
      total_amount: 86,
      party_name: "Vikram Aditya",
      itemsDetails: [
        {
          invoice_item_id: 31,
          invoice_id: 12,
          item_id: 9,
          description: "MS Pipe",
          quantity: 2,
          hsn_code: "7306",
          unit_id: 4,
          unit_rate: 36.5,
          discount_percent: 0,
          discount_flat: 0,
          tax_percent: 18,
          tax_amount: 13,
          item_name: "MS Pipe 2in",
        },
      ],
      taxDetails: [
        {
          invoice_tax_detail_id: 51,
          invoice_item_id: 31,
          tax_id: 2,
          tax_amount: 13,
        },
      ],
    };
    const body = statusUpdatePayload("sales_invoice", detail, "approved", ctx);
    expect(body).toEqual({
      party_id: 5,
      invoice_date: "2026-12-08",
      due_date: "2026-12-15",
      po_no: "PO-1",
      currency_id: 1,
      round_off: "0.20",
      notes: "Thanks",
      terms_conditions: "Net 7",
      status: "approved",
      user_id: 7,
      company_id: 3,
      itemsDetails: [
        {
          invoice_item_id: 31,
          invoice_id: 12,
          item_id: 9,
          description: "MS Pipe",
          quantity: 2,
          hsn_code: "7306",
          unit_id: 4,
          unit_rate: 36.5,
          discount_percent: 0,
          discount_flat: 0,
          tax_percent: 18,
          tax_amount: 13,
        },
      ],
      taxDetails: [{ tax_detail_id: 51, invoice_item_id: 31, tax_id: 2 }],
    });
  });

  it("uses the document type's own id names", () => {
    const body = statusUpdatePayload(
      "delivery_challan",
      {
        delivery_challan_id: 4,
        party_id: 1,
        delivery_date: "2026-12-07",
        itemsDetails: [
          { delivery_challan_item_id: 8, item_id: 2, quantity: 5 },
        ],
        taxDetails: [
          { tax_detail_id: 3, delivery_challan_item_id: 8, tax_id: 1 },
        ],
      },
      "sent",
      ctx,
    );
    expect(body.itemsDetails).toEqual([
      {
        delivery_challan_item_id: 8,
        delivery_challan_id: 4,
        item_id: 2,
        quantity: 5,
      },
    ]);
    expect(body.taxDetails).toEqual([
      { tax_detail_id: 3, delivery_challan_item_id: 8, tax_id: 1 },
    ]);
  });

  it("copes with a document that has no lines", () => {
    const body = statusUpdatePayload(
      "quotation",
      { quotation_id: 1 },
      "cancelled",
      ctx,
    );
    expect(body.itemsDetails).toEqual([]);
    expect(body.taxDetails).toEqual([]);
    expect(body.status).toBe("cancelled");
  });

  it("knows the statuses the list offers", () => {
    expect(isDocumentStatus("sent")).toBe(true);
    expect(isDocumentStatus("converted")).toBe(false);
  });
});

describe("documentRecord", () => {
  const invoice = {
    invoice_id: 502,
    party_id: 102,
    itemsDetails: [{ item_id: 301, quantity: 100 }],
  };

  it("takes a bare record as it is, not its first line", () => {
    expect(documentRecord(invoice)).toBe(invoice);
  });

  it("unwraps data, named and one-item list envelopes", () => {
    expect(documentRecord({ success: true, data: invoice })).toBe(invoice);
    expect(documentRecord({ invoice }, ["invoice"])).toBe(invoice);
    expect(documentRecord({ data: [invoice] })).toBe(invoice);
  });

  it("finds nothing in a list of lines", () => {
    expect(documentRecord({ data: [{ item_id: 1 }, { item_id: 2 }] })).toBe(
      null,
    );
  });

  it("only resends a record with its party and lines", () => {
    expect(canResendForStatus(invoice)).toBe(true);
    expect(canResendForStatus({ ...invoice, itemsDetails: [] })).toBe(false);
    expect(canResendForStatus({ item_id: 301, quantity: 100 })).toBe(false);
    expect(canResendForStatus(null)).toBe(false);
  });
});
