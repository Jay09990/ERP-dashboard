"use client";

import { StatusBoard } from "@/components/shared/StatusBoard";
import { projectApi } from "@/features/projects/api";
import { useProjectHeaderLookups } from "@/features/projects/lookups";
import type { Project, ProjectStatus } from "@/features/projects/schema";
import {
  Button,
  TableSkeleton,
  confirmDialog,
  statusRowClass,
} from "@altrex/ui";
import {
  ArrowRight,
  Columns3,
  List,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  EntityFormDialog,
  type FieldDefinition,
  MutationError,
  SearchableReferencePicker,
  extractRecords,
  recordId,
} from "./ProjectUi";

import { Select } from "@/components/shared/Select";

const statuses: ProjectStatus[] = [
  "planning",
  "approved",
  "in_progress",
  "on_hold",
  "delayed",
  "completed",
  "closed",
  "cancelled",
];

const transitions: Record<string, ProjectStatus[]> = {
  planning: ["approved", "cancelled"],
  approved: ["in_progress", "cancelled"],
  in_progress: ["on_hold", "delayed", "completed", "cancelled"],
  on_hold: ["in_progress", "cancelled"],
  delayed: ["in_progress", "completed", "cancelled"],
  completed: ["closed"],
  closed: [],
  cancelled: [],
};

const projectTypes = [
  "electrical",
  "mechanical",
  "mep",
  "industrial",
  "commercial",
  "plumbing",
  "piping",
  "hvac",
  "fabrication",
  "installation",
  "erection",
  "commissioning",
  "maintenance",
  "turnkey",
  "other",
];

const projectFields: FieldDefinition[] = [
  { name: "project_name", label: "Project name", required: true },
  { name: "party_id", label: "Customer", type: "reference", required: true },
  { name: "quotation_id", label: "Quotation (optional)", type: "reference" },
  {
    name: "sales_order_id",
    label: "Sales order (optional)",
    type: "reference",
  },
  { name: "contract_no", label: "Contract number" },
  { name: "customer_po_no", label: "Customer PO number" },
  { name: "customer_po_date", label: "Customer PO date", type: "date" },
  {
    name: "project_type",
    label: "Project type",
    type: "select",
    required: true,
    options: projectTypes.map((value) => ({
      value,
      label: value[0].toUpperCase() + value.slice(1),
    })),
  },
  { name: "project_location", label: "Project location", required: true },
  { name: "site_address", label: "Site address" },
  {
    name: "project_manager_id",
    label: "Project manager",
    type: "reference",
    required: true,
  },
  {
    name: "project_engineer_id",
    label: "Project engineer",
    type: "reference",
  },
  { name: "start_date", label: "Start date", type: "date", required: true },
  {
    name: "planned_end_date",
    label: "Planned end date",
    type: "date",
    required: true,
  },
  { name: "actual_end_date", label: "Actual end date", type: "date" },
  {
    name: "currency_id",
    label: "Currency",
    type: "reference",
    required: true,
  },
  {
    name: "contract_value",
    label: "Contract value",
    type: "number",
    min: 0,
    required: true,
  },
  {
    name: "estimated_cost",
    label: "Estimated cost",
    type: "number",
    min: 0,
    required: true,
  },
  { name: "actual_cost", label: "Actual cost", type: "number", min: 0 },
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
    options: statuses.map((value) => ({
      value,
      label: value.replaceAll("_", " "),
    })),
  },
  { name: "description", label: "Description", type: "textarea" },
  { name: "terms_conditions", label: "Terms and conditions", type: "textarea" },
  { name: "notes", label: "Notes", type: "textarea" },
  {
    name: "boqItems",
    label: "Initial bill of quantities",
    type: "collection",
    itemFields: [
      {
        name: "boq_type",
        label: "Type",
        type: "select",
        required: true,
        options: ["material", "service", "labour"].map((value) => ({
          value,
          label: value[0].toUpperCase() + value.slice(1),
        })),
      },
      {
        name: "item_id",
        label: "Item",
        type: "reference",
        nullable: true,
      },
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
        label: "Rate per unit",
        type: "number",
        min: 0,
        required: true,
      },
    ],
  },
  {
    name: "costBudget",
    label: "Initial cost budgets",
    type: "collection",
    itemFields: [
      {
        name: "category",
        label: "Category",
        type: "select",
        required: true,
        options: [
          "material",
          "labour",
          "equipment",
          "subcontract",
          "other",
        ].map((value) => ({
          value,
          label: value[0].toUpperCase() + value.slice(1),
        })),
      },
      {
        name: "budget_amount",
        label: "Budget amount",
        type: "number",
        min: 0,
        required: true,
      },
      {
        name: "actual_amount",
        label: "Actual amount",
        type: "number",
        min: 0,
      },
      { name: "remarks", label: "Notes" },
    ],
  },
  {
    name: "milestones",
    label: "Initial milestones",
    type: "collection",
    itemFields: [
      { name: "milestone_name", label: "Milestone name", required: true },
      { name: "due_date", label: "Due date", type: "date" },
      {
        name: "payment_percent",
        label: "Payment share (%)",
        type: "number",
        min: 0,
        max: 100,
      },
      {
        name: "payment_amount",
        label: "Payment amount",
        type: "number",
        min: 0,
      },
      { name: "sort_order", label: "Order", type: "number", min: 1 },
      {
        name: "status",
        label: "Status",
        type: "select",
        options: ["pending", "in_progress", "completed", "invoiced"].map(
          (value) => ({ value, label: value.replaceAll("_", " ") }),
        ),
      },
      { name: "remarks", label: "Notes" },
    ],
  },
];

const fromOrderFields: FieldDefinition[] = [
  {
    name: "sales_order_id",
    label: "Sales order",
    type: "reference",
    required: true,
  },
  ...projectFields.filter(
    (field) =>
      ![
        "sales_order_id",
        "quotation_id",
        "party_id",
        "boqItems",
        "costBudget",
        "milestones",
      ].includes(field.name),
  ),
];

// Module-scoped Intl formatters to avoid ICU locale initialization and GC churn on every render
const inrCurrencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const mediumDateFormatter = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
});

function money(value: number | undefined) {
  if (value == null) return "—";
  return inrCurrencyFormatter.format(Number(value));
}

function dateLabel(value: string | undefined) {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : mediumDateFormatter.format(date);
}

function statusLabel(value: string) {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

const VIEW_KEY = "altrex_projects_view";

function ProjectCard({
  project,
  id,
  customer,
}: {
  project: Project;
  id: string | number | undefined;
  customer: string;
}) {
  const progress = Math.max(
    0,
    Math.min(100, Number(project.progress_percent ?? 0)),
  );
  const estimate = Number(project.estimated_cost ?? 0);
  const actual = Number(project.actual_cost ?? 0);
  const budgetUsed =
    estimate > 0 ? Math.round((actual / estimate) * 100) : null;
  const overBudget = budgetUsed != null && budgetUsed > 100;
  const end = project.planned_end_date
    ? new Date(project.planned_end_date)
    : null;
  const overdue =
    end != null &&
    !Number.isNaN(end.getTime()) &&
    end.getTime() < Date.now() &&
    !["completed", "closed", "cancelled"].includes(project.status);
  return (
    <div className={`project-card ${overBudget || overdue ? "is-risk" : ""}`}>
      <div className="project-card-head">
        <strong>{project.project_name}</strong>
        <small>
          {project.project_code ?? (id != null ? `Project ${id}` : "")}
        </small>
        <small>{customer}</small>
      </div>
      <div className="project-card-meter" title={`${progress}% complete`}>
        <span>Progress</span>
        <div className="meter">
          <i style={{ width: `${progress}%` }} />
        </div>
        <b>{progress}%</b>
      </div>
      {budgetUsed != null && (
        <div
          className={`project-card-meter ${overBudget ? "is-over" : ""}`}
          title={`${money(actual)} of ${money(estimate)} estimated cost`}
        >
          <span>Budget</span>
          <div className="meter">
            <i style={{ width: `${Math.min(100, budgetUsed)}%` }} />
          </div>
          <b>{budgetUsed}%</b>
        </div>
      )}
      <div className="project-card-foot">
        <span className={overdue ? "money-bad" : undefined}>
          {overdue ? "Past due " : "Ends "}
          {dateLabel(project.planned_end_date)}
        </span>
        {id != null && (
          <Link href={`/projects/${id}`} className="project-card-open">
            Open <ArrowRight size={12} />
          </Link>
        )}
      </div>
    </div>
  );
}

export function ProjectList() {
  const [view, setView] = useState<"board" | "table">("board");
  useEffect(() => {
    try {
      if (localStorage.getItem(VIEW_KEY) === "table") setView("table");
    } catch {
      // view preference is optional
    }
  }, []);
  const chooseView = (next: "board" | "table") => {
    setView(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      // view preference is optional
    }
  };
  const [status, setStatus] = useState("");
  const [partyId, setPartyId] = useState("");
  const [dialog, setDialog] = useState<"create" | "from-order" | "edit" | null>(
    null,
  );
  const [selected, setSelected] = useState<Project | null>(null);
  const filters = {
    ...(status ? { status } : {}),
    ...(partyId.trim() ? { partyId: partyId.trim() } : {}),
  };
  const projectsQuery = projectApi.useList(filters);
  const lookups = useProjectHeaderLookups(
    dialog !== null,
    dialog === "from-order",
  );
  const projects = useMemo(
    () => extractRecords<Project>(projectsQuery.data),
    [projectsQuery.data],
  );
  const createProject = projectApi.useCreate();
  const createFromSalesOrder = projectApi.useCreateFromSalesOrder();
  const updateProject = projectApi.useUpdate();
  const deleteProject = projectApi.useDelete();
  const changeStatus = projectApi.useChangeStatus();
  const customerName = (project: Project) =>
    project.party_name ??
    lookups.options.party_id?.find(
      (option) => option.value === String(project.party_id),
    )?.label ??
    "—";

  const closeDialog = () => {
    setDialog(null);
    setSelected(null);
  };

  const submit = (values: Record<string, unknown>) => {
    if (dialog === "from-order") {
      const { sales_order_id, ...body } = values;
      if (sales_order_id == null) return;
      createFromSalesOrder.mutate(
        { id: sales_order_id as number, body },
        { onSuccess: closeDialog },
      );
      return;
    }
    if (dialog === "edit" && selected) {
      const id = recordId(selected as unknown as Record<string, unknown>, [
        "project_id",
        "id",
      ]);
      if (id == null) return;
      updateProject.mutate({ id, body: values }, { onSuccess: closeDialog });
      return;
    }
    createProject.mutate(
      { body: { status: "planning", ...values } },
      { onSuccess: closeDialog },
    );
  };

  const busy =
    createProject.isPending ||
    createFromSalesOrder.isPending ||
    updateProject.isPending;
  const mutationError =
    createProject.error ||
    createFromSalesOrder.error ||
    updateProject.error ||
    deleteProject.error ||
    changeStatus.error;

  return (
    <div>
      <div className="altrex-page-header">
        <div>
          <span className="altrex-eyebrow">Project Management</span>
          <h1>Projects</h1>
          <p>Plan delivery, manage project execution, and track financials.</p>
        </div>
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <fieldset className="view-toggle" aria-label="Project view">
            <button
              type="button"
              aria-pressed={view === "board"}
              onClick={() => chooseView("board")}
            >
              <Columns3 size={14} /> Board
            </button>
            <button
              type="button"
              aria-pressed={view === "table"}
              onClick={() => chooseView("table")}
            >
              <List size={14} /> Table
            </button>
          </fieldset>
          <Button variant="outline" onClick={() => projectsQuery.refetch()}>
            <RefreshCw size={15} /> Refresh
          </Button>
          <Button onClick={() => setDialog("create")}>
            <Plus size={15} /> New project
          </Button>
          <Button variant="outline" onClick={() => setDialog("from-order")}>
            From sales order
          </Button>
        </div>
      </div>

      <MutationError error={mutationError} />
      {!dialog && <MutationError error={lookups.error} />}
      <section className="altrex-card" style={{ marginBottom: "1rem" }}>
        <div
          style={{
            display: "flex",
            alignItems: "end",
            gap: "0.75rem",
            flexWrap: "wrap",
          }}
        >
          <label className="altrex-field" style={{ maxWidth: "17.5rem" }}>
            <span>Filter by status</span>
            <Select
              className="altrex-input"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="">All statuses</option>
              {statuses.map((value) => (
                <option value={value} key={value}>
                  {value.replaceAll("_", " ")}
                </option>
              ))}
            </Select>
          </label>
          <div className="altrex-field" style={{ maxWidth: "20rem" }}>
            <label htmlFor="project-customer-filter">Filter by customer</label>
            <SearchableReferencePicker
              id="project-customer-filter"
              label="customer"
              value={partyId}
              options={lookups.options.party_id}
              onChange={setPartyId}
            />
            {lookups.isCustomersLoading && (
              <output style={{ color: "var(--altrex-muted)" }}>
                Loading customers...
              </output>
            )}
          </div>
        </div>
      </section>

      {projectsQuery.isLoading ? (
        <TableSkeleton columns={7} message="Loading projects..." />
      ) : projectsQuery.error ? (
        <MutationError error={projectsQuery.error} />
      ) : view === "board" ? (
        <StatusBoard<Project>
          columns={statuses
            .filter((value) => !status || value === status)
            .map((value) => ({
              id: value,
              compact: ["on_hold", "delayed", "closed", "cancelled"].includes(
                value,
              ),
            }))}
          items={projects}
          getId={(project) =>
            String(
              recordId(project as unknown as Record<string, unknown>, [
                "project_id",
                "id",
              ]) ?? project.project_name,
            )
          }
          getStatus={(project) => project.status}
          getTitle={(project) => project.project_name}
          transitions={transitions}
          confirmStatuses={["cancelled", "closed"]}
          emptyLabel="No projects"
          sideLabel="Paused, delayed or finished"
          renderColumnSummary={(items) =>
            items.length > 0
              ? money(
                  items.reduce(
                    (sum, project) => sum + Number(project.contract_value ?? 0),
                    0,
                  ),
                )
              : null
          }
          renderCard={(project) => (
            <ProjectCard
              project={project}
              id={recordId(project as unknown as Record<string, unknown>, [
                "project_id",
                "id",
              ])}
              customer={customerName(project)}
            />
          )}
          onMove={(project, to) => {
            const id = recordId(project as unknown as Record<string, unknown>, [
              "project_id",
              "id",
            ]);
            if (id == null)
              return Promise.reject(new Error("Project has no ID"));
            return changeStatus.mutateAsync({ id, status: to });
          }}
        />
      ) : (
        <div className="altrex-card altrex-table-wrap">
          <table className="altrex-table">
            <thead>
              <tr>
                <th>Project</th>
                <th>Customer</th>
                <th>Schedule</th>
                <th>Contract value</th>
                <th>Progress</th>
                <th>Status</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {projects.map((project) => {
                const row = project as unknown as Record<string, unknown>;
                const id = recordId(row, ["project_id", "id"]);
                const allowed = transitions[project.status] ?? [];
                return (
                  <tr
                    key={id ?? project.project_code ?? project.project_name}
                    className={statusRowClass(project.status)}
                  >
                    <td>
                      <strong>{project.project_name}</strong>
                      <small
                        style={{
                          display: "block",
                          color: "var(--altrex-muted)",
                        }}
                      >
                        {project.project_code ?? `Project #${id ?? "—"}`}
                      </small>
                    </td>
                    <td>{customerName(project)}</td>
                    <td>
                      {dateLabel(project.start_date)} –{" "}
                      {dateLabel(project.planned_end_date)}
                    </td>
                    <td>{money(project.contract_value)}</td>
                    <td>{Number(project.progress_percent ?? 0)}%</td>
                    <td>
                      <Select
                        className="altrex-input"
                        aria-label={`Change ${project.project_name} status`}
                        value=""
                        disabled={
                          !id || allowed.length === 0 || changeStatus.isPending
                        }
                        onChange={(event) => {
                          if (event.target.value && id) {
                            changeStatus.mutate({
                              id,
                              status: event.target.value,
                            });
                          }
                        }}
                      >
                        <option value="">{statusLabel(project.status)}</option>
                        {allowed.map((value) => (
                          <option key={value} value={value}>
                            {statusLabel(value)}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td>
                      <div
                        style={{
                          display: "flex",
                          gap: "0.375rem",
                          alignItems: "center",
                        }}
                      >
                        {id != null && (
                          <Link
                            className="altrex-button altrex-button-secondary"
                            href={`/projects/${id}`}
                          >
                            <ArrowRight size={14} /> Open
                          </Link>
                        )}
                        <Button
                          variant="outline"
                          aria-label={`Edit ${project.project_name}`}
                          onClick={() => {
                            setSelected(project);
                            setDialog("edit");
                          }}
                        >
                          <Pencil size={14} />
                        </Button>
                        <Button
                          variant="outline"
                          aria-label={`Delete ${project.project_name}`}
                          disabled={id == null || deleteProject.isPending}
                          onClick={async () => {
                            if (
                              id != null &&
                              (await confirmDialog({
                                title: `Delete project "${project.project_name}"?`,
                                destructive: true,
                              }))
                            ) {
                              deleteProject.mutate({ id });
                            }
                          }}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {projects.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    style={{ textAlign: "center", padding: "1.75rem" }}
                  >
                    No projects match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {dialog && (
        <EntityFormDialog
          title={
            dialog === "create"
              ? "Create project"
              : dialog === "from-order"
                ? "Create project from sales order"
                : "Update project"
          }
          fields={dialog === "from-order" ? fromOrderFields : projectFields}
          initialValues={
            dialog === "edit" && selected
              ? (selected as unknown as Record<string, unknown>)
              : undefined
          }
          fieldOptions={lookups.options}
          lookupLoading={lookups.isLoading}
          lookupError={lookups.error}
          isPending={busy}
          submitEmptyValues={dialog === "edit"}
          onClose={closeDialog}
          onSubmit={submit}
        />
      )}
    </div>
  );
}
