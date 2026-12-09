"use client";

import { costCenterApi, departmentApi } from "@/features/masters/api";
import { MasterListModal } from "@/features/masters/components/MasterListModal";
import { lookupLabel, toOptions } from "@/features/masters/options";

export default function CostCentersPage() {
  const { data: departmentData } = departmentApi.useDropdown();
  const departments = toOptions(
    departmentData,
    ["department_id"],
    ["department_name", "name"],
  );

  return (
    <MasterListModal
      title="Cost Centers"
      subtitle="Track cost centers for departmental expense allocation and reporting."
      eyebrow="Financial Master"
      idField="cost_center_id"
      columns={[
        { key: "cost_center_name", label: "Cost Center Name" },
        {
          key: "department_id",
          label: "Department",
          render: (row: any) =>
            lookupLabel(row, "department_name", "department_id", departments),
        },
        { key: "description", label: "Description" },
      ]}
      fields={[
        {
          name: "cost_center_name",
          label: "Cost Center Name",
          required: true,
          placeholder: "e.g. Marketing",
        },
        {
          name: "department_id",
          label: "Department",
          type: "select",
          numeric: true,
          options: departments,
        },
        {
          name: "description",
          label: "Description",
          placeholder: "Optional short description",
        },
        { name: "status", label: "Status", type: "status", editOnly: true },
      ]}
      useList={costCenterApi.useList}
      useCreate={costCenterApi.useCreate}
      useUpdate={costCenterApi.useUpdate}
      useDelete={costCenterApi.useDelete}
    />
  );
}
