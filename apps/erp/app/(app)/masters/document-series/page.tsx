"use client";

import {
  documentSeriesApi,
  documentTypeApi,
  financialYearApi,
} from "@/features/masters/api";
import { MasterListModal } from "@/features/masters/components/MasterListModal";
import { lookupLabel, toOptions } from "@/features/masters/options";

const DEFAULT_PADDING = 5;

/**
 * Number format: prefix + zero-padded current number + postfix, e.g.
 * EMP/00002/2026-27. With no postfix the backend appends the financial year.
 */
function previewNumber(
  form: Record<string, any>,
  yearLabel: (id: string) => string | undefined,
): string {
  const padding = Number(form.padding_length) || DEFAULT_PADDING;
  const current = Math.max(0, Number(form.current_number) || 0);
  const number = String(current).padStart(padding, "0");
  const postfix = form.postfix
    ? String(form.postfix)
    : (yearLabel(String(form.financial_year_id ?? "")) ?? "");
  return `${form.prefix ?? ""}${number}${postfix}`;
}

export default function DocumentSeriesPage() {
  const { data: typeData } = documentTypeApi.useDropdown();
  const { data: yearData } = financialYearApi.useDropdown();
  const documentTypes = toOptions(
    typeData,
    ["doc_type_id", "document_type_id"],
    ["document_type_name", "type_name", "name"],
  );
  const years = toOptions(
    yearData,
    ["financial_year_id", "fy_id"],
    ["fy_name", "year_name", "name"],
  );
  // "FY 2026-27" → "/2026-27", as in the backend's example EMP/00002/2026-27.
  const yearLabel = (id: string) => {
    const label = years.find((y) => y.value === id)?.label;
    return label ? `/${label.replace(/^FY\s*/i, "")}` : undefined;
  };

  return (
    <MasterListModal
      title="Document Series"
      subtitle="Configure how quotation, order and invoice numbers are generated."
      eyebrow="Document Numbering"
      idField="sequence_id"
      columns={[
        {
          key: "document_type_id",
          label: "Document Type",
          render: (row: any) =>
            lookupLabel(row, "type_name", "document_type_id", documentTypes),
        },
        { key: "prefix", label: "Prefix" },
        { key: "postfix", label: "Postfix" },
        { key: "current_number", label: "Current No." },
        { key: "padding_length", label: "Padding" },
        {
          key: "financial_year_id",
          label: "Financial Year",
          render: (row: any) =>
            lookupLabel(row, "fy_name", "financial_year_id", years),
        },
      ]}
      fields={[
        {
          name: "document_type_id",
          label: "Document Type",
          type: "select",
          required: true,
          options: documentTypes,
        },
        {
          name: "prefix",
          label: "Prefix",
          required: true,
          placeholder: "e.g. EMP/",
        },
        {
          name: "postfix",
          label: "Postfix",
          placeholder: "Leave empty to add the financial year",
        },
        {
          name: "current_number",
          label: "Current Number",
          type: "number",
          required: true,
          defaultValue: 1,
          placeholder: "1",
        },
        {
          name: "padding_length",
          label: "Padding Length",
          type: "number",
          required: true,
          defaultValue: DEFAULT_PADDING,
          placeholder: "5",
          getHint: (form) => `Next number looks like ${previewNumber(form, yearLabel)}`,
        },
        {
          name: "financial_year_id",
          label: "Financial Year",
          type: "select",
          required: true,
          numeric: true,
          options: years,
        },
        { name: "status", label: "Status", type: "status", editOnly: true },
      ]}
      useList={documentSeriesApi.useList}
      useCreate={documentSeriesApi.useCreate}
      useUpdate={documentSeriesApi.useUpdate}
      useDelete={documentSeriesApi.useDelete}
    />
  );
}
