"use client";

import { projectApi } from "@/features/projects/api";
import {
  type ReferenceOption,
  useProjectChildLookups,
} from "@/features/projects/lookups";
import type {
  DailyProgressReport,
  Project,
  ProjectBoqItem,
  ProjectCost,
  ProjectDocument,
  ProjectFinancials,
  ProjectMilestone,
  ProjectSite,
  ProjectTask,
} from "@/features/projects/schema";
import { Button, LoadingState } from "@altrex/ui";
import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  EntityFormDialog,
  type FieldDefinition,
  MutationError,
  errorMessage,
  extractRecord,
  extractRecords,
  recordId,
} from "./ProjectUi";

type Section =
  | "overview"
  | "sites"
  | "boq"
  | "milestones"
  | "tasks"
  | "manpower"
  | "equipment"
  | "reports"
  | "documents";

const sectionFields: Partial<Record<Section, FieldDefinition[]>> = {
  sites: [
    { name: "site_name", label: "Site name", required: true },
    { name: "address_line1", label: "Address" },
    { name: "city_id", label: "City", type: "reference" },
    { name: "state_id", label: "State", type: "reference" },
    { name: "country_id", label: "Country", type: "reference" },
    { name: "pincode", label: "Postal code" },
    { name: "contact_person", label: "Contact person" },
    { name: "contact_phone", label: "Contact phone" },
  ],
  boq: [
    {
      name: "boq_type",
      label: "Type (material, service, labour)",
      type: "select",
      required: true,
      options: ["material", "service", "labour"].map((value) => ({
        value,
        label: value[0].toUpperCase() + value.slice(1),
      })),
    },
    { name: "item_id", label: "Item", type: "reference" },
    { name: "description", label: "Description", required: true },
    {
      name: "quantity",
      label: "Quantity",
      type: "number",
      min: 0.0001,
      required: true,
    },
    { name: "unit_id", label: "Unit", type: "reference" },
    {
      name: "unit_rate",
      label: "Unit rate",
      type: "number",
      min: 0,
      required: true,
    },
    {
      name: "consumed_quantity",
      label: "Consumed quantity",
      type: "number",
      min: 0,
    },
  ],
  milestones: [
    { name: "milestone_name", label: "Milestone", required: true },
    { name: "due_date", label: "Due date", type: "date", required: true },
    { name: "completion_date", label: "Completion date", type: "date" },
    {
      name: "payment_percent",
      label: "Payment percent",
      type: "number",
      min: 0,
      max: 100,
    },
    { name: "payment_amount", label: "Payment amount", type: "number", min: 0 },
    { name: "sort_order", label: "Sort order", type: "number", min: 1 },
    {
      name: "status",
      label: "Status",
      type: "select",
      options: ["pending", "in_progress", "completed", "invoiced"].map(
        (value) => ({
          value,
          label: value.replaceAll("_", " "),
        }),
      ),
    },
    { name: "remarks", label: "Remarks", type: "textarea" },
  ],
  tasks: [
    { name: "site_id", label: "Project site", type: "reference" },
    { name: "task_name", label: "Task", required: true },
    { name: "assigned_to", label: "Assigned user", type: "reference" },
    { name: "start_date", label: "Start date", type: "date" },
    { name: "due_date", label: "Due date", type: "date" },
    {
      name: "priority",
      label: "Priority",
      type: "select",
      options: ["low", "medium", "high"].map((value) => ({
        value,
        label: value[0].toUpperCase() + value.slice(1),
      })),
    },
    {
      name: "progress_percent",
      label: "Progress (%)",
      type: "number",
      min: 0,
      max: 100,
    },
    {
      name: "status",
      label: "Status",
      type: "select",
      options: ["pending", "in_progress", "completed", "cancelled"].map(
        (value) => ({
          value,
          label: value.replaceAll("_", " "),
        }),
      ),
    },
    { name: "remarks", label: "Remarks", type: "textarea" },
  ],
  manpower: [
    { name: "site_id", label: "Project site", type: "reference" },
    { name: "log_date", label: "Work date", type: "date", required: true },
    {
      name: "trade_id",
      label: "Labour trade",
      type: "reference",
      required: true,
    },
    {
      name: "headcount",
      label: "Headcount (workers)",
      type: "number",
      min: 1,
      required: true,
    },
    { name: "regular_hours", label: "Regular hours", type: "number", min: 0 },
    {
      name: "rate_per_hour",
      label: "Hourly rate (₹)",
      type: "number",
      min: 0,
      required: true,
    },
    { name: "overtime_hours", label: "Overtime hours", type: "number", min: 0 },
    {
      name: "ot_rate_per_hour",
      label: "OT rate/hr (₹)",
      type: "number",
      min: 0,
    },
    {
      name: "subcontractor_id",
      label: "Subcontractor",
      type: "reference",
    },
    { name: "remarks", label: "Work remarks", type: "textarea" },
  ],
  equipment: [
    {
      name: "equipment_id",
      label: "Equipment",
      type: "reference",
      required: true,
    },
    { name: "site_id", label: "Project site", type: "reference" },
    { name: "log_date", label: "Usage date", type: "date", required: true },
    {
      name: "hours_used",
      label: "Hours used",
      type: "number",
      min: 0.0001,
      required: true,
    },
    {
      name: "rate_per_hour",
      label: "Rate per hour (₹)",
      type: "number",
      min: 0,
      required: true,
    },
    { name: "fuel_cost", label: "Fuel cost (₹)", type: "number", min: 0 },
    { name: "operator_name", label: "Operator name" },
    { name: "remarks", label: "Usage notes", type: "textarea" },
  ],
  reports: [
    {
      name: "site_id",
      label: "Project site",
      type: "select",
      valueType: "number",
      placeholder: "Select project site",
    },
    { name: "report_date", label: "Report date", type: "date", required: true },
    {
      name: "weather",
      label: "Weather",
      type: "select",
      placeholder: "Select weather",
      options: [
        "Clear",
        "Sunny",
        "Cloudy",
        "Rainy",
        "Windy",
        "Stormy",
        "Other",
      ].map((value) => ({ value, label: value })),
    },
    {
      name: "manpower_count",
      label: "Manpower count",
      type: "number",
      min: 0,
    },
    {
      name: "equipment_used",
      label: "Equipment used",
      type: "textarea",
      rows: 2,
    },
    {
      name: "work_completed",
      label: "Work completed",
      type: "textarea",
      rows: 2,
      required: true,
    },
    {
      name: "material_used",
      label: "Material used",
      type: "textarea",
      rows: 2,
    },
    {
      name: "material_shortage",
      label: "Material shortage",
      type: "textarea",
      rows: 2,
    },
    {
      name: "work_planned_next",
      label: "Next planned work",
      type: "textarea",
      rows: 2,
    },
    {
      name: "progress_percent",
      label: "Progress (%)",
      type: "number",
      min: 0,
      max: 100,
    },
    { name: "issues", label: "Issues", type: "textarea", rows: 2 },
    {
      name: "safety_issues",
      label: "Safety issues",
      type: "textarea",
      rows: 2,
    },
    {
      name: "client_instructions",
      label: "Client instructions",
      type: "textarea",
      rows: 2,
    },
    { name: "remarks", label: "Remarks", type: "textarea", rows: 2 },
  ],
  documents: [
    { name: "site_id", label: "Project site", type: "reference" },
    { name: "document_name", label: "Document name", required: true },
    { name: "document_type", label: "Document type" },
    { name: "file_url", label: "File URL", required: true },
    { name: "description", label: "Description", type: "textarea" },
  ],
};

const sectionLabels: Record<Section, string> = {
  overview: "Overview",
  sites: "Sites",
  boq: "BOQ & budget",
  milestones: "Milestones",
  tasks: "Tasks",
  manpower: "Manpower logs",
  equipment: "Equipment logs",
  reports: "Daily progress",
  documents: "Documents",
};

const sectionKeys: Partial<Record<Section, string[]>> = {
  sites: ["sites", "project_sites", "tbl_project_sites"],
  boq: ["boqItems", "boq_items", "project_boq_items"],
  milestones: ["milestones", "project_milestones"],
  tasks: ["tasks", "project_tasks"],
};
const costKeys = ["costBudget", "costs", "project_costs", "projectCosts"];

const idKeys: Partial<Record<Section, string[]>> = {
  sites: ["site_id", "project_site_id", "id"],
  boq: ["boq_item_id", "project_boq_item_id", "boq_id", "id"],
  milestones: ["milestone_id", "id"],
  tasks: ["task_id", "project_task_id", "id"],
  manpower: ["manpower_log_id", "id"],
  equipment: ["equipment_log_id", "id"],
  documents: ["document_id", "project_document_id", "id"],
};

function childRows(value: unknown, keys: string[]): Record<string, unknown>[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  const record = value as Record<string, unknown>;
  for (const key of keys) {
    const matchedKey = Object.keys(record).find(
      (recordKey) => recordKey.toLowerCase() === key.toLowerCase(),
    );
    const rows = matchedKey ? record[matchedKey] : undefined;
    if (Array.isArray(rows)) {
      return rows.filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) && typeof item === "object" && !Array.isArray(item),
      );
    }
  }
  return [];
}

function titleOf(record: Record<string, unknown>, section: Section) {
  const candidates: Partial<Record<Section, string[]>> = {
    sites: ["site_name", "name"],
    boq: ["description", "item_name"],
    milestones: ["milestone_name"],
    tasks: ["task_name"],
    manpower: ["trade_name", "log_date"],
    equipment: ["equipment_name", "log_date"],
    reports: ["report_date"],
    documents: ["document_name", "file_name"],
  };
  for (const key of candidates[section] ?? []) {
    const value = record[key];
    if (typeof value === "string" || typeof value === "number")
      return String(value);
  }
  return "Record";
}

// Module-scoped Intl formatters to avoid ICU locale initialization and GC churn on every render
const inrCurrencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const mediumDateFormatter = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
});

function currency(value: unknown) {
  const number = Number(value ?? 0);
  return inrCurrencyFormatter.format(Number.isFinite(number) ? number : 0);
}

function dateLabel(value: string | undefined) {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : mediumDateFormatter.format(date);
}

function displayLabel(key: string) {
  const knownLabels: Record<string, string> = {
    site_id: "Project site reference",
    item_id: "Item reference",
    unit_id: "Unit reference",
    assigned_to: "Assigned user reference",
    city_id: "City reference",
    state_id: "State reference",
    country_id: "Country reference",
    progress_percent: "Progress",
    payment_percent: "Payment share",
    payment_amount: "Payment amount",
    unit_rate: "Rate per unit",
    consumed_quantity: "Used quantity",
    manpower_count: "People on site",
    trade_id: "Labour trade",
    equipment_id: "Equipment reference",
    subcontractor_id: "Subcontractor party",
    hours_used: "Hours used",
    regular_hours: "Regular hours",
    overtime_hours: "Overtime hours",
    rate_per_hour: "Hourly rate",
    ot_rate_per_hour: "Overtime rate",
    headcount: "Workers (headcount)",
    fuel_cost: "Fuel cost",
  };
  return (
    knownLabels[key] ??
    key.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
  );
}

function displayDetailValue(key: string, value: unknown) {
  if (value == null || value === "") return "Not provided";
  if (key === "status" || key === "priority" || key.endsWith("_type")) {
    return String(value)
      .replaceAll("_", " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  }
  if (key.endsWith("_date") || key === "report_date" || key === "log_date") {
    const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
    return Number.isNaN(date.getTime())
      ? String(value)
      : mediumDateFormatter.format(date);
  }
  if (key.endsWith("_percent")) return `${value}%`;
  if (
    [
      "unit_rate",
      "payment_amount",
      "rate_per_hour",
      "ot_rate_per_hour",
      "fuel_cost",
    ].includes(key)
  )
    return currency(value);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

export function ProjectDetail({ id }: { id: string }) {
  const [section, setSection] = useState<Section>("overview");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Record<string, unknown> | null>(null);
  const detailQuery = projectApi.useDetail(id);
  const financialsQuery = projectApi.useFinancials(id, section === "overview");
  const manpowerQuery = projectApi.useManpowerLogs(
    id,
    undefined,
    section === "manpower",
  );
  const equipmentQuery = projectApi.useEquipmentLogs(
    id,
    undefined,
    section === "equipment",
  );
  const dprQuery = projectApi.useDprList(id, section === "reports");
  const documentsQuery = projectApi.useDocuments(id, section === "documents");
  const lookups = useProjectChildLookups(dialogOpen);
  const project = useMemo(
    () => extractRecord<Project & Record<string, unknown>>(detailQuery.data),
    [detailQuery.data],
  );
  const financials = useMemo(
    () => extractRecord<ProjectFinancials>(financialsQuery.data),
    [financialsQuery.data],
  );
  const manpowerLogs = useMemo(
    () => extractRecords<Record<string, unknown>>(manpowerQuery.data),
    [manpowerQuery.data],
  );
  const equipmentLogs = useMemo(
    () => extractRecords<Record<string, unknown>>(equipmentQuery.data),
    [equipmentQuery.data],
  );
  const reports = useMemo(
    () => extractRecords<DailyProgressReport>(dprQuery.data),
    [dprQuery.data],
  );
  const documents = useMemo(
    () => extractRecords<ProjectDocument>(documentsQuery.data),
    [documentsQuery.data],
  );

  const createSite = projectApi.useCreateSite();
  const deleteSite = projectApi.useDeleteSite();
  const createBoq = projectApi.useCreateBoq();
  const updateBoq = projectApi.useUpdateBoq();
  const deleteBoq = projectApi.useDeleteBoq();
  const createMilestone = projectApi.useCreateMilestone();
  const updateMilestone = projectApi.useUpdateMilestone();
  const deleteMilestone = projectApi.useDeleteMilestone();
  const createTask = projectApi.useCreateTask();
  const updateTask = projectApi.useUpdateTask();
  const deleteTask = projectApi.useDeleteTask();
  const createManpower = projectApi.useCreateManpowerLog();
  const updateManpower = projectApi.useUpdateManpowerLog();
  const deleteManpower = projectApi.useDeleteManpowerLog();
  const createEquipmentLog = projectApi.useCreateEquipmentLog();
  const updateEquipmentLog = projectApi.useUpdateEquipmentLog();
  const deleteEquipmentLog = projectApi.useDeleteEquipmentLog();
  const createDpr = projectApi.useCreateDpr();
  const createDocument = projectApi.useCreateDocument();
  const deleteDocument = projectApi.useDeleteDocument();

  if (detailQuery.isLoading) {
    return <LoadingState message="Loading project details..." />;
  }
  if (detailQuery.error) return <MutationError error={detailQuery.error} />;
  if (!project) {
    return (
      <div className="altrex-table-state">
        <p>Project data was not returned by the API.</p>
        <Link
          href="/projects"
          className="altrex-button altrex-button-secondary"
        >
          Back to projects
        </Link>
      </div>
    );
  }

  const projectRecord = project as Record<string, unknown>;
  const projectCustomer =
    project.party_name ??
    (project.party_id != null
      ? `Customer #${project.party_id}`
      : "Customer not provided");
  const projectStatus = project.status
    ? String(project.status).replaceAll("_", " ")
    : "Status unavailable";
  const siteOptions: ReferenceOption[] = childRows(
    projectRecord,
    sectionKeys.sites ?? [],
  ).flatMap((site) => {
    const siteId = recordId(site, ["site_id", "id"]);
    if (siteId == null) return [];
    const siteName = site.site_name ?? site.address_line1 ?? "Project site";
    return [
      { value: String(siteId), label: `${String(siteName)} (#${siteId})` },
    ];
  });
  const fieldOptions = { ...lookups.options, site_id: siteOptions };
  const rowsFor = (target: Section) => {
    if (target === "manpower") {
      return manpowerLogs;
    }
    if (target === "equipment") {
      return equipmentLogs;
    }
    if (target === "reports") {
      return reports as unknown as Record<string, unknown>[];
    }
    if (target === "documents") {
      return documents as unknown as Record<string, unknown>[];
    }
    return childRows(projectRecord, sectionKeys[target] ?? []);
  };
  const rows = rowsFor(section);

  const saveRecord = (values: Record<string, unknown>) => {
    const idValue = (record: Record<string, unknown>) =>
      recordId(record, idKeys[section] ?? []);
    const childId = editing ? idValue(editing) : undefined;
    const callbacks = { onSuccess: () => setDialogOpen(false) };

    switch (section) {
      case "sites":
        if (childId != null) return;
        createSite.mutate({ id, body: values }, callbacks);
        break;
      case "boq":
        if (childId != null) {
          updateBoq.mutate({ id, childId, body: values }, callbacks);
        } else {
          createBoq.mutate({ id, body: values }, callbacks);
        }
        break;
      case "milestones":
        if (childId != null) {
          updateMilestone.mutate({ id, childId, body: values }, callbacks);
        } else {
          createMilestone.mutate({ id, body: values }, callbacks);
        }
        break;
      case "tasks":
        if (childId != null) {
          updateTask.mutate({ id, childId, body: values }, callbacks);
        } else {
          createTask.mutate({ id, body: values }, callbacks);
        }
        break;
      case "manpower":
        if (childId != null) {
          updateManpower.mutate({ id, childId, body: values }, callbacks);
        } else {
          createManpower.mutate({ id, body: values }, callbacks);
        }
        break;
      case "equipment":
        if (childId != null) {
          updateEquipmentLog.mutate({ id, childId, body: values }, callbacks);
        } else {
          createEquipmentLog.mutate({ id, body: values }, callbacks);
        }
        break;
      case "reports":
        createDpr.mutate({ id, body: values }, callbacks);
        break;
      case "documents":
        createDocument.mutate({ id, body: values }, callbacks);
        break;
      default:
        break;
    }
  };

  const isSaving = [
    createSite,
    createBoq,
    updateBoq,
    createMilestone,
    updateMilestone,
    createTask,
    updateTask,
    createManpower,
    updateManpower,
    createEquipmentLog,
    updateEquipmentLog,
    createDpr,
    createDocument,
  ].some((mutation) => mutation.isPending);
  const errors = [
    createSite.error,
    deleteSite.error,
    createBoq.error,
    updateBoq.error,
    deleteBoq.error,
    createMilestone.error,
    updateMilestone.error,
    deleteMilestone.error,
    createTask.error,
    updateTask.error,
    deleteTask.error,
    createManpower.error,
    updateManpower.error,
    deleteManpower.error,
    createEquipmentLog.error,
    updateEquipmentLog.error,
    deleteEquipmentLog.error,
    createDpr.error,
    createDocument.error,
    deleteDocument.error,
  ].filter(Boolean);
  const costs = childRows(projectRecord, costKeys);

  const remove = (record: Record<string, unknown>) => {
    const childId = recordId(record, idKeys[section] ?? []);
    if (childId == null || !window.confirm("Delete this record?")) return;
    if (section === "sites") deleteSite.mutate({ id, childId });
    if (section === "boq") deleteBoq.mutate({ id, childId });
    if (section === "milestones") deleteMilestone.mutate({ id, childId });
    if (section === "tasks") deleteTask.mutate({ id, childId });
    if (section === "manpower") deleteManpower.mutate({ id, childId });
    if (section === "equipment") deleteEquipmentLog.mutate({ id, childId });
    if (section === "documents") deleteDocument.mutate({ id, childId });
  };

  const editable = [
    "boq",
    "milestones",
    "tasks",
    "manpower",
    "equipment",
  ].includes(section);
  const deletable = [
    "sites",
    "boq",
    "milestones",
    "tasks",
    "manpower",
    "equipment",
    "documents",
  ].includes(section);
  const allowCreate = sectionFields[section] != null;
  const activeFields = sectionFields[section] ?? [];

  return (
    <div>
      <div className="altrex-page-header">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Link
            href="/projects"
            className="altrex-icon-button"
            aria-label="Back to projects"
          >
            <ArrowLeft size={17} />
          </Link>
          <div>
            <span className="altrex-eyebrow">
              {project.project_code ?? `Project #${project.project_id ?? id}`}
            </span>
            <h1>{project.project_name}</h1>
            <p>
              {projectCustomer} · {projectStatus}
            </p>
          </div>
        </div>
        <Link
          href="/procurement/site-issues"
          className="altrex-button altrex-button-secondary"
        >
          View site issues
        </Link>
      </div>

      {errors.map((error) => (
        <MutationError error={error} key={errorMessage(error)} />
      ))}

      <nav
        aria-label="Project sections"
        style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}
      >
        {(Object.keys(sectionLabels) as Section[]).map((key) => (
          <Button
            key={key}
            variant={section === key ? "default" : "outline"}
            onClick={() => setSection(key)}
          >
            {sectionLabels[key]}
          </Button>
        ))}
      </nav>

      {section === "overview" ? (
        <>
          <div className="project-financial-grid">
            {(
              [
                [
                  "Contract value",
                  financials?.contract_value ?? project.contract_value,
                  "plain",
                ],
                [
                  "Estimated cost",
                  financials?.estimated_cost ?? project.estimated_cost,
                  "plain",
                ],
                [
                  "Actual cost",
                  financials?.actual_cost ?? project.actual_cost,
                  "plain",
                ],
                // API: variance = actual − estimate, so negative means under budget.
                ["Cost variance", financials?.cost_variance, "variance"],
                ["Billed amount", financials?.billed_amount, "plain"],
                ["Received amount", financials?.received_amount, "plain"],
                ["Outstanding", financials?.outstanding_amount, "outstanding"],
                ["Expected profit", financials?.expected_profit, "profit"],
                ["Current profit", financials?.current_profit, "profit"],
              ] as const
            ).map(([label, raw, kind]) => {
              const amount = raw == null ? null : Number(raw);
              let tone: "good" | "bad" | "warn" | undefined;
              let hint: string | undefined;
              if (amount != null && Number.isFinite(amount) && amount !== 0) {
                if (kind === "variance") {
                  tone = amount > 0 ? "bad" : "good";
                  hint = amount > 0 ? "Over budget" : "Under budget";
                } else if (kind === "profit") {
                  tone = amount > 0 ? "good" : "bad";
                  hint = amount > 0 ? undefined : "Loss";
                } else if (kind === "outstanding" && amount > 0) {
                  tone = "warn";
                  hint = "Still to collect";
                }
              }
              return (
                <div className="altrex-card" key={label}>
                  <span className="altrex-eyebrow">{label}</span>
                  <strong
                    className={tone ? `money-${tone}` : undefined}
                    style={{ display: "block", fontSize: 20 }}
                  >
                    {amount == null ? "—" : currency(amount)}
                  </strong>
                  {hint && (
                    <small className={`money-hint money-${tone}`}>{hint}</small>
                  )}
                </div>
              );
            })}
          </div>
          {financialsQuery.error && (
            <MutationError error={financialsQuery.error} />
          )}
          <section className="altrex-card">
            <h2>Project summary</h2>
            <dl className="project-summary-grid">
              <div>
                <dt>Location</dt>
                <dd>{project.project_location || "—"}</dd>
              </div>
              <div>
                <dt>Site address</dt>
                <dd>{project.site_address || "—"}</dd>
              </div>
              <div>
                <dt>Contract</dt>
                <dd>{project.contract_no || "—"}</dd>
              </div>
              <div>
                <dt>Customer PO</dt>
                <dd>{project.customer_po_no || "—"}</dd>
              </div>
              <div>
                <dt>Start date</dt>
                <dd>{dateLabel(project.start_date)}</dd>
              </div>
              <div>
                <dt>Planned finish</dt>
                <dd>{dateLabel(project.planned_end_date)}</dd>
              </div>
              <div>
                <dt>Progress</dt>
                <dd>
                  {Number(
                    project.progress_percent ??
                      financials?.progress_percent ??
                      0,
                  )}
                  %
                </dd>
              </div>
              <div>
                <dt>Sales order</dt>
                <dd>{project.sales_order_id ?? "—"}</dd>
              </div>
            </dl>
            {project.description && <p>{project.description}</p>}
            {project.notes && <p>{project.notes}</p>}
          </section>
        </>
      ) : (
        <section className="altrex-card">
          <div className="altrex-page-header" style={{ marginBottom: 12 }}>
            <div>
              <h2>{sectionLabels[section]}</h2>
              {section === "boq" && <p>Budget categories</p>}
            </div>
            {allowCreate && (
              <Button
                onClick={() => {
                  setEditing(null);
                  setDialogOpen(true);
                }}
              >
                <Plus size={15} /> Add
              </Button>
            )}
          </div>
          {section === "boq" && costs.length > 0 && (
            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                marginBottom: 12,
              }}
            >
              {costs.map((cost, index) => (
                <div
                  className="altrex-stat-card"
                  key={String(cost.id ?? index)}
                >
                  <strong>{String(cost.category ?? "Cost")}</strong>
                  <div>Budget: {currency(cost.budget_amount)}</div>
                  <div>Actual: {currency(cost.actual_amount)}</div>
                </div>
              ))}
            </div>
          )}
          {["reports", "documents", "manpower", "equipment"].some(
            (key) => key === section,
          ) &&
            (section === "reports"
              ? dprQuery.isLoading
              : section === "documents"
                ? documentsQuery.isLoading
                : section === "manpower"
                  ? manpowerQuery.isLoading
                  : equipmentQuery.isLoading) && (
              <div className="altrex-table-state">
                Loading {sectionLabels[section].toLowerCase()}...
              </div>
            )}
          {section === "reports" && dprQuery.error && (
            <MutationError error={dprQuery.error} />
          )}
          {section === "documents" && documentsQuery.error && (
            <MutationError error={documentsQuery.error} />
          )}
          {section === "manpower" && manpowerQuery.error && (
            <MutationError error={manpowerQuery.error} />
          )}
          {section === "equipment" && equipmentQuery.error && (
            <MutationError error={equipmentQuery.error} />
          )}
          {section === "manpower" && rows.length > 0 && (
            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                marginBottom: 12,
              }}
            >
              <div className="altrex-stat-card">
                <strong>Total Logged Labour Cost</strong>
                <div>
                  {currency(
                    rows.reduce((sum, r) => {
                      const hc = Number(r.headcount ?? 1);
                      const rh = Number(r.regular_hours ?? 0);
                      const oh = Number(r.overtime_hours ?? 0);
                      const rate = Number(r.rate_per_hour ?? 0);
                      const otRate = Number(r.ot_rate_per_hour ?? rate * 1.5);
                      return sum + hc * rh * rate + hc * oh * otRate;
                    }, 0),
                  )}
                </div>
              </div>
              <div className="altrex-stat-card">
                <strong>Total Worker Shifts</strong>
                <div>
                  {rows.reduce((sum, r) => sum + Number(r.headcount ?? 1), 0)}{" "}
                  workers
                </div>
              </div>
            </div>
          )}
          {section === "equipment" && rows.length > 0 && (
            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                marginBottom: 12,
              }}
            >
              <div className="altrex-stat-card">
                <strong>Total Equipment Cost</strong>
                <div>
                  {currency(
                    rows.reduce((sum, r) => {
                      const h = Number(r.hours_used ?? 0);
                      const rate = Number(r.rate_per_hour ?? 0);
                      const fuel = Number(r.fuel_cost ?? 0);
                      return sum + h * rate + fuel;
                    }, 0),
                  )}
                </div>
              </div>
              <div className="altrex-stat-card">
                <strong>Total Hours Logged</strong>
                <div>
                  {rows.reduce((sum, r) => sum + Number(r.hours_used ?? 0), 0)}{" "}
                  hrs
                </div>
              </div>
            </div>
          )}
          <div className="altrex-table-wrap">
            <table className="altrex-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Details</th>
                  <th>
                    {section === "manpower" || section === "equipment"
                      ? "Computed Cost"
                      : "Status / Amount"}
                  </th>
                  {(editable || deletable) && <th aria-label="Actions" />}
                </tr>
              </thead>
              <tbody>
                {rows.map((record, index) => {
                  const childId = recordId(record, idKeys[section] ?? []);
                  const displayEntries = Object.entries(record)
                    .filter(
                      ([key, value]) =>
                        !idKeys[section]?.includes(key) &&
                        value !== null &&
                        typeof value !== "object",
                    )
                    .slice(0, 4);
                  return (
                    <tr key={childId ?? `${section}-${index}`}>
                      <td>
                        <strong>{titleOf(record, section)}</strong>
                      </td>
                      <td>
                        {displayEntries.map(([key, value]) => (
                          <span key={key} style={{ display: "block" }}>
                            {key.replaceAll("_", " ")}: {String(value)}
                          </span>
                        ))}
                      </td>
                      <td>
                        {section === "manpower"
                          ? currency(
                              Number(record.headcount ?? 1) *
                                Number(record.regular_hours ?? 0) *
                                Number(record.rate_per_hour ?? 0) +
                                Number(record.headcount ?? 1) *
                                  Number(record.overtime_hours ?? 0) *
                                  Number(
                                    record.ot_rate_per_hour ??
                                      Number(record.rate_per_hour ?? 0) * 1.5,
                                  ),
                            )
                          : section === "equipment"
                            ? currency(
                                Number(record.hours_used ?? 0) *
                                  Number(record.rate_per_hour ?? 0) +
                                  Number(record.fuel_cost ?? 0),
                              )
                            : String(
                                record.status ??
                                  record.payment_amount ??
                                  record.quantity ??
                                  "—",
                              )}
                      </td>
                      {(editable || deletable) && (
                        <td>
                          <div style={{ display: "flex", gap: 6 }}>
                            {editable && (
                              <Button
                                variant="outline"
                                aria-label={`Edit ${titleOf(record, section)}`}
                                onClick={() => {
                                  setEditing(record);
                                  setDialogOpen(true);
                                }}
                              >
                                <Pencil size={14} />
                              </Button>
                            )}
                            {deletable && (
                              <Button
                                variant="outline"
                                aria-label={`Delete ${titleOf(record, section)}`}
                                onClick={() => remove(record)}
                              >
                                <Trash2 size={14} />
                              </Button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td
                      colSpan={editable || deletable ? 4 : 3}
                      style={{ textAlign: "center", padding: 24 }}
                    >
                      No {sectionLabels[section].toLowerCase()} have been added.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {dialogOpen && (
        <EntityFormDialog
          title={`${editing ? "Update" : "Add"} ${sectionLabels[section]}`}
          fields={activeFields}
          dialogClassName={section === "reports" ? "project-dpr-dialog" : ""}
          fieldOptions={fieldOptions}
          lookupLoading={lookups.isLoading}
          lookupError={lookups.error}
          initialValues={editing ?? undefined}
          isPending={isSaving}
          onClose={() => setDialogOpen(false)}
          onSubmit={saveRecord}
        />
      )}
    </div>
  );
}
