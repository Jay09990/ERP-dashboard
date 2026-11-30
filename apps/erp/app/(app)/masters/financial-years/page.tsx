"use client";

import { financialYearApi } from "@/features/masters/api";
import { MasterListModal } from "@/features/masters/components/MasterListModal";

export default function FinancialYearsPage() {
  return (
    <MasterListModal
      title="Financial Years"
      subtitle="Define accounting periods and mark the active financial year for transactions."
      eyebrow="Financial Master"
      idField="financial_year_id"
      columns={[
        { key: "fy_name", label: "Year Name" },
        { key: "start_date", label: "Start Date" },
        { key: "end_date", label: "End Date" },
        {
          key: "is_current",
          label: "Status",
          render: (row: any) =>
            row.is_current === true || row.is_current === 1 || row.is_current === "1" || row.is_current === "true"
              ? "Current"
              : "Not current",
        },
      ]}
      fields={[
        { name: "fy_name", label: "Year Name", required: true, placeholder: "e.g. 2025-26 (max 20 chars)" },
        { name: "start_date", label: "Start Date", type: "date", required: true },
        { name: "end_date", label: "End Date", type: "date", required: true },
        {
          name: "is_current",
          label: "Current Year",
          type: "select",
          required: true,
          options: [
            { label: "Yes (only one year can be current)", value: "true" },
            { label: "No", value: "false" },
          ],
        },
      ]}
      useList={financialYearApi.useList}
      useCreate={financialYearApi.useCreate}
      useUpdate={financialYearApi.useUpdate}
      useDelete={financialYearApi.useDelete}
    />
  );
}
