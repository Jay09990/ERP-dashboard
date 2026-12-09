"use client";

import { cityApi, stateApi } from "@/features/masters/api";
import { MasterListModal } from "@/features/masters/components/MasterListModal";
import { lookupLabel, toOptions } from "@/features/masters/options";

/** Provides city records, each assigned to a state. */
export default function CitiesPage() {
  const { data } = stateApi.useDropdown();
  const states = toOptions(data, ["state_id"], ["state_name", "name"]);

  return (
    <MasterListModal
      title="Cities"
      subtitle="Manage cities and associate each city with a state."
      eyebrow="Location Master"
      idField="city_id"
      columns={[
        { key: "city_name", label: "City Name" },
        {
          key: "state_id",
          label: "State",
          render: (row: any) => lookupLabel(row, "state_name", "state_id", states),
        },
        { key: "pincode", label: "Pincode" },
      ]}
      fields={[
        {
          name: "city_name",
          label: "City Name",
          required: true,
          placeholder: "e.g. Ahmedabad",
        },
        {
          name: "state_id",
          label: "State",
          type: "select",
          required: true,
          options: states,
        },
        { name: "pincode", label: "Pincode", placeholder: "e.g. 380054" },
        { name: "status", label: "Status", type: "status", editOnly: true },
      ]}
      useList={cityApi.useList}
      useCreate={cityApi.useCreate}
      useUpdate={cityApi.useUpdate}
      useDelete={cityApi.useDelete}
    />
  );
}
