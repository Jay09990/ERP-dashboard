"use client";

import { type Dispatch, type ReactNode, memo } from "react";

import { Combobox } from "@/components/shared/Combobox";
import type { EditorAction } from "../editor-state";
import { useCustomerOptions, useProjects } from "../lookups";
import type { BoqHeader } from "../types";

function Field({
  label,
  id,
  error,
  children,
}: {
  label: string;
  id: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="altrex-field" style={{ alignContent: "start" }}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error && (
        <span className="boq-hint is-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

/** The heading of the BOQ, filled in once. */
export const BoqHeaderFields = memo(function BoqHeaderFields({
  header,
  errors,
  dispatch,
}: {
  header: BoqHeader;
  errors: Partial<Record<keyof BoqHeader, string>>;
  dispatch: Dispatch<EditorAction>;
}) {
  const customers = useCustomerOptions();
  const projects = useProjects();
  const set = (patch: Partial<BoqHeader>) =>
    dispatch({ type: "header", patch });

  const pickProject = (project_id: string) => {
    const byId = (id: string) =>
      projects.find((p) => String(p.project_id ?? p.id) === id);
    const next = byId(project_id);
    const typed = header.project_name.trim();
    // A name the user typed stays; one filled in from a project is replaced.
    const replace =
      !typed || typed === byId(header.project_id)?.project_name?.trim();
    set({
      project_id,
      ...(next && replace ? { project_name: next.project_name } : {}),
      ...(next?.party_id != null ? { party_id: String(next.party_id) } : {}),
    });
  };

  const input = (
    field: "project_name" | "architect_name" | "document_title" | "boq_date",
    label: string,
    placeholder = "",
  ) => (
    <Field label={label} id={`boq-${field}`} error={errors[field]}>
      <input
        id={`boq-${field}`}
        type={field === "boq_date" ? "date" : "text"}
        className="altrex-input"
        maxLength={field === "boq_date" ? undefined : 255}
        placeholder={placeholder}
        aria-invalid={Boolean(errors[field])}
        value={header[field]}
        onChange={(event) => set({ [field]: event.target.value })}
      />
    </Field>
  );

  return (
    <section
      className="altrex-card"
      style={{ marginBottom: "1rem" }}
      aria-label="BOQ heading"
    >
      <div className="boq-header-grid">
        <Field label="Customer" id="boq-party">
          <Combobox
            id="boq-party"
            value={header.party_id}
            options={customers}
            placeholder="Select customer (optional)"
            searchPlaceholder="Search customers…"
            onChange={(party_id) => set({ party_id })}
          />
        </Field>
        <Field label="Linked project" id="boq-project">
          <Combobox
            id="boq-project"
            value={header.project_id}
            options={projects.map((p) => ({
              value: String(p.project_id ?? p.id),
              label: p.project_name,
            }))}
            placeholder="Select project (optional)"
            searchPlaceholder="Search projects…"
            onChange={pickProject}
          />
        </Field>
        {input("boq_date", "Date *")}
        {input("project_name", "Project name *", "Printed on the BOQ")}
        {input("architect_name", "Architect")}
        {input("document_title", "Document title *", "e.g. ELECTRICAL BOQ")}
      </div>
    </section>
  );
});
