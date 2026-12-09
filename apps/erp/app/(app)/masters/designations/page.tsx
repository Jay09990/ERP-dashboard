"use client";

import { departmentApi, designationApi } from "@/features/masters/api";
import { MasterListModal } from "@/features/masters/components/MasterListModal";
import { lookupLabel, toOptions } from "@/features/masters/options";

export default function DesignationsPage() {
  const { data: departmentData } = departmentApi.useDropdown();
  const departments = toOptions(
    departmentData,
    ["department_id"],
    ["department_name", "name"],
  );

  return (
    <MasterListModal
      title="Designations"
      subtitle="Manage job titles and designations used when assigning employees and users."
      eyebrow="Organization & HR"
      idField="designation_id"
      columns={[
        { key: "designation_name", label: "Designation" },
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
          name: "designation_name",
          label: "Designation Name",
          required: true,
          placeholder: "e.g. Manager, Executive",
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
      useList={designationApi.useList}
      useCreate={designationApi.useCreate}
      useUpdate={designationApi.useUpdate}
      useDelete={designationApi.useDelete}
    />
  );
}
