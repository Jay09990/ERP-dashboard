"use client";

import { bankApi } from "@/features/masters/api";
import { MasterListModal } from "@/features/masters/components/MasterListModal";

/**
 * Bank names only: this master feeds bank dropdowns. IFSC and branch belong
 * to the company's own account, entered on the Company Profile.
 */
export default function BanksPage() {
  return (
    <MasterListModal
      title="Bank Master"
      subtitle="Manage the list of banks offered in bank dropdowns across the software."
      eyebrow="Banking Master"
      idField="bank_id"
      columns={[{ key: "bank_name", label: "Bank Name" }]}
      fields={[
        {
          name: "bank_name",
          label: "Bank Name",
          required: true,
          placeholder: "e.g. HDFC Bank, ICICI Bank",
        },
        { name: "status", label: "Status", type: "status", editOnly: true },
      ]}
      useList={bankApi.useList}
      useCreate={bankApi.useCreate}
      useUpdate={bankApi.useUpdate}
      useDelete={bankApi.useDelete}
    />
  );
}
