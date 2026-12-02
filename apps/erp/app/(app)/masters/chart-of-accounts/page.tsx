"use client";

import { chartOfAccountsApi } from "@/features/masters/api";
import { MasterListModal } from "@/features/masters/components/MasterListModal";
import { lookupLabel, toOptions } from "@/features/masters/options";

export default function ChartOfAccountsPage() {
  // Parent accounts come from this same master.
  const { data } = chartOfAccountsApi.useList();
  const accounts = toOptions(data, ["account_id"], (row) =>
    [row.account_code, row.account_name].filter(Boolean).join(" · "),
  );

  return (
    <MasterListModal
      title="Chart of Accounts"
      subtitle="Maintain ledger accounts used for financial posting and reporting."
      eyebrow="Financial Master"
      idField="account_id"
      columns={[
        { key: "account_name", label: "Account Name" },
        { key: "account_code", label: "Account Code" },
        { key: "account_type", label: "Account Type" },
        {
          key: "parent_account_id",
          label: "Parent Account",
          render: (row: any) =>
            row.parent_account_id == null || row.parent_account_id === ""
              ? "—"
              : lookupLabel(
                  row,
                  "parent_account_name",
                  "parent_account_id",
                  accounts,
                ),
        },
      ]}
      fields={[
        {
          name: "account_name",
          label: "Account Name",
          required: true,
          placeholder: "e.g. Cash in Hand",
        },
        {
          name: "account_code",
          label: "Account Code",
          required: true,
          placeholder: "e.g. 1001",
        },
        {
          name: "account_type",
          label: "Account Type",
          type: "select",
          required: true,
          options: [
            { label: "Asset", value: "asset" },
            { label: "Liability", value: "liability" },
            { label: "Income", value: "income" },
            { label: "Expense", value: "expense" },
            { label: "Equity", value: "equity" },
          ],
        },
        {
          name: "parent_account_id",
          label: "Parent Account",
          type: "select",
          numeric: true,
          options: accounts,
          getHint: () => "Leave empty for a top-level account.",
        },
        { name: "status", label: "Status", type: "status", editOnly: true },
      ]}
      useList={chartOfAccountsApi.useList}
      useCreate={chartOfAccountsApi.useCreate}
      useUpdate={chartOfAccountsApi.useUpdate}
      useDelete={chartOfAccountsApi.useDelete}
    />
  );
}
