"use client";

import { currencyApi } from "@/features/masters/api";
import { MasterListModal } from "@/features/masters/components/MasterListModal";

export default function CurrenciesPage() {
  return (
    <MasterListModal
      title="Currencies"
      subtitle="Manage transaction currencies, symbols and exchange rates against the base currency."
      eyebrow="Financial Master"
      idField="currency_id"
      columns={[
        { key: "currency_name", label: "Currency Name" },
        { key: "currency_code", label: "Code" },
        { key: "symbol", label: "Symbol" },
        { key: "exchange_rate", label: "Exchange Rate" },
        { key: "is_base_currency", label: "Base Currency" },
      ]}
      fields={[
        {
          name: "currency_name",
          label: "Currency Name",
          required: true,
          placeholder: "e.g. Indian Rupee, US Dollar",
        },
        {
          name: "currency_code",
          label: "Currency Code",
          required: true,
          placeholder: "e.g. INR, USD, EUR",
        },
        {
          name: "symbol",
          label: "Symbol",
          required: true,
          placeholder: "e.g. ₹, $, €",
        },
        {
          name: "exchange_rate",
          label: "Exchange Rate",
          type: "number",
          step: "0.0001",
          required: true,
          defaultValue: 1,
          placeholder: "e.g. 87.2500",
          getHint: (form) =>
            form.is_base_currency
              ? "The base currency is always 1."
              : "Value of 1 unit in the base currency, e.g. 87.2500 for US Dollar when the base is INR.",
        },
        {
          name: "is_base_currency",
          label: "This is the base currency",
          type: "boolean",
        },
        { name: "status", label: "Status", type: "status", editOnly: true },
      ]}
      useList={currencyApi.useList}
      useCreate={currencyApi.useCreate}
      useUpdate={currencyApi.useUpdate}
      useDelete={currencyApi.useDelete}
    />
  );
}
