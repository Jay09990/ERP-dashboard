"use client";

import { countryApi, stateApi } from "@/features/masters/api";
import { MasterListModal } from "@/features/masters/components/MasterListModal";
import { lookupLabel, toOptions } from "@/features/masters/options";

/** Provides state records, each assigned to a country. */
export default function StatesPage() {
  const { data } = countryApi.useDropdown();
  const countries = toOptions(data, ["country_id"], ["country_name", "name"]);

  return (
    <MasterListModal
      title="States"
      subtitle="Manage states and associate each state with a country."
      eyebrow="Location Master"
      idField="state_id"
      columns={[
        { key: "state_name", label: "State Name" },
        { key: "state_code", label: "Code" },
        {
          key: "country_id",
          label: "Country",
          render: (row: any) =>
            lookupLabel(row, "country_name", "country_id", countries),
        },
      ]}
      fields={[
        {
          name: "state_name",
          label: "State Name",
          required: true,
          placeholder: "e.g. Gujarat",
        },
        {
          name: "state_code",
          label: "State Code",
          placeholder: "e.g. GUJ",
        },
        {
          name: "country_id",
          label: "Country",
          type: "select",
          required: true,
          options: countries,
        },
        { name: "status", label: "Status", type: "status", editOnly: true },
      ]}
      useList={stateApi.useList}
      useCreate={stateApi.useCreate}
      useUpdate={stateApi.useUpdate}
      useDelete={stateApi.useDelete}
    />
  );
}
