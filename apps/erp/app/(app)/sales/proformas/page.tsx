"use client";

import { proformaApi } from "@/features/documents/api";
import { DocumentList } from "@/features/documents/components/DocumentList";

export default function ProformasPage() {
  return (
    <DocumentList
      docType="proforma"
      title="Proforma Invoices"
      subtitle="Advance payment requests. Convert a proforma to issue its tax invoice."
      eyebrow="Sales Module"
      useList={proformaApi.useList}
      useCreate={proformaApi.useCreate}
      useUpdate={proformaApi.useUpdate}
      useDelete={proformaApi.useDelete}
    />
  );
}
