"use client";

import { invoiceApi } from "@/features/documents/api";
import { DocumentList } from "@/features/documents/components/DocumentList";

export default function SalesInvoicesPage() {
  return (
    <DocumentList
      docType="sales_invoice"
      title="Tax Invoices"
      subtitle="Final tax invoices: created directly or converted from a proforma."
      eyebrow="Sales Module"
      useList={invoiceApi.useList}
      useCreate={invoiceApi.useCreate}
      useUpdate={invoiceApi.useUpdate}
      useDelete={invoiceApi.useDelete}
    />
  );
}
