"use client";

import { countryApi } from "@/features/masters/api";
import { MasterListModal } from "@/features/masters/components/MasterListModal";

/** Countries used by company, party, lead and site addresses. */
export default function CountriesPage() {
  return (
    <MasterListModal
      title="Countries"
      subtitle="Manage countries available in company and party addresses."
      eyebrow="Location Master"
      idField="country_id"
      columns={[
        { key: "country_name", label: "Country Name" },
        { key: "country_code", label: "Code" },
        { key: "phone_code", label: "Phone Code" },
      ]}
      fields={[
        {
          name: "country_name",
          label: "Country Name",
          required: true,
          placeholder: "e.g. India",
        },
        {
          name: "country_code",
          label: "Country Code",
          placeholder: "e.g. IN",
        },
        {
          name: "phone_code",
          label: "Phone Code",
          placeholder: "e.g. +91",
        },
        { name: "status", label: "Status", type: "status", editOnly: true },
      ]}
      useList={countryApi.useList}
      useCreate={countryApi.useCreate}
      useUpdate={countryApi.useUpdate}
      useDelete={countryApi.useDelete}
    />
  );
}
