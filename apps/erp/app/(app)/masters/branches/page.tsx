"use client";

import { branchApi, cityApi } from "@/features/masters/api";
import { MasterListModal } from "@/features/masters/components/MasterListModal";
import { lookupLabel, toOptions } from "@/features/masters/options";

export default function BranchesPage() {
  const { data: cityData } = cityApi.useDropdown();
  const cities = toOptions(cityData, ["city_id"], ["city_name", "name"]);

  return (
    <MasterListModal
      title="Branches"
      subtitle="Manage company branches and office locations used across HR and operations."
      eyebrow="Organization & HR"
      idField="branch_id"
      columns={[
        { key: "branch_name", label: "Branch Name" },
        { key: "branch_code", label: "Branch Code" },
        {
          key: "city_id",
          label: "City",
          render: (row: any) => lookupLabel(row, "city_name", "city_id", cities),
        },
        { key: "address", label: "Address" },
      ]}
      fields={[
        {
          name: "branch_name",
          label: "Branch Name",
          required: true,
          placeholder: "e.g. Ahmedabad HO",
        },
        {
          name: "branch_code",
          label: "Branch Code",
          required: true,
          placeholder: "e.g. AMD-HO",
        },
        {
          name: "city_id",
          label: "City",
          type: "select",
          numeric: true,
          options: cities,
        },
        {
          name: "address",
          label: "Address",
          placeholder: "e.g. SG Highway, Ahmedabad",
        },
      ]}
      useList={branchApi.useList}
      useCreate={branchApi.useCreate}
      useUpdate={branchApi.useUpdate}
      useDelete={branchApi.useDelete}
    />
  );
}
