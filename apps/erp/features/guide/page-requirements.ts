import { statusLabel } from "@altrex/ui";
import type { DocumentType } from "@/features/documents/components/DocumentForm";
import { documentStatuses } from "@/features/documents/status-flows";
import type { GuideLink } from "./content";

/** What must exist before a record can be created on a given screen. */
export type PageRequirement = {
  /** What this screen creates, e.g. "a credit note". */
  creates: string;
  /** Overrides "What you need to create …" for read-only screens. */
  heading?: string;
  needs: GuideLink[];
  /** Short ordered steps. */
  steps?: string[];
  notes?: string[];
  /** Anchor in /guide for the full walkthrough. */
  guide?: string;
};

const L = {
  countries: { label: "Countries", href: "/masters/countries" },
  states: { label: "States", href: "/masters/states" },
  cities: { label: "Cities", href: "/masters/cities" },
  currencies: { label: "Currencies", href: "/masters/currencies" },
  taxes: { label: "Taxes", href: "/masters/taxes" },
  uom: { label: "Units of Measure", href: "/masters/uom" },
  paymentTerms: { label: "Payment Terms", href: "/masters/payment-terms" },
  series: { label: "Document Series", href: "/masters/document-series" },
  docTypes: { label: "Document Types", href: "/masters/document-types" },
  fy: {
    label: "Current Financial Year",
    href: "/masters/financial-years",
  },
  crdr: { label: "Cr/Dr Reasons", href: "/masters/cr-dr-reasons" },
  departments: { label: "Departments", href: "/masters/departments" },
  designations: { label: "Designations", href: "/masters/designations" },
  branches: { label: "Branches", href: "/masters/branches" },
  shifts: { label: "Shifts", href: "/masters/shifts" },
  holidays: { label: "Holidays", href: "/masters/holidays" },
  banks: { label: "Banks", href: "/masters/banks" },
  customers: { label: "Customers", href: "/parties/customers" },
  vendors: { label: "Vendors", href: "/parties/vendors" },
  items: { label: "Items", href: "/items" },
  itemTypes: { label: "Item Types", href: "/items/types" },
  categories: { label: "Item Categories", href: "/items/categories" },
  warehouses: { label: "Warehouses", href: "/inventory/warehouses" },
  batches: { label: "Item Batches", href: "/inventory/batches" },
  users: { label: "Users", href: "/users" },
  roles: { label: "Roles", href: "/roles" },
  projects: { label: "Project", href: "/projects" },
  employees: { label: "Employees", href: "/hrms/employees" },
} satisfies Record<string, GuideLink>;

const withNote = (link: GuideLink, note: string): GuideLink => ({
  ...link,
  note,
});

const salesDocNeeds = [L.customers, L.items, L.taxes, L.series, L.fy];
const purchaseDocNeeds = [L.vendors, L.items, L.taxes, L.series, L.fy];
const docSteps = [
  "Click New and pick the party, dates and currency.",
  "Add line items: item, quantity, rate, discount and the taxes for each line.",
  "Click Save Document — it starts as Draft. Change its status from the list.",
];
/** The document type's own statuses, from status-flows.ts. */
const docNotes = (type: DocumentType) => [
  `Statuses: ${documentStatuses(type).map(statusLabel).join(", ")}. The status menu in the list offers only the moves allowed next.`,
  "Tax amounts are calculated by the server on save; on-screen totals are a preview.",
];

const masterNoPrereq = (creates: string): PageRequirement => ({
  creates,
  needs: [],
  steps: ["Click Add Record, fill the fields and click Create."],
  guide: "setup",
});

const partyReq = (kind: "customer" | "vendor"): PageRequirement => ({
  creates: `a ${kind}`,
  needs: [L.currencies, L.countries, L.states, L.cities],
  steps: [
    `Click Add ${kind === "customer" ? "Customer" : "Vendor"}; fill name, phone, email and currency.`,
    "Fill the billing address (Country → State → City), then add shipping addresses if there are any.",
    "Optionally add contact persons, then create.",
  ],
  notes:
    kind === "customer"
      ? ["Converting a qualified CRM lead also creates a customer."]
      : undefined,
  guide: "parties",
});

const hrmsReq: PageRequirement = {
  creates: "employees, attendance, leave and payroll",
  needs: [L.departments, L.designations, L.branches, L.shifts, L.holidays],
  steps: [
    "Review HR Settings and Work Locations once.",
    "Add New Employee with department, designation, branch and shift.",
    "Then record attendance, leave/overtime requests and run payroll.",
  ],
  guide: "hrms",
};

/** Keyed by route. Dynamic segments use `[id]`. */
export const pageRequirements: Record<string, PageRequirement> = {
  // ── Sales ────────────────────────────────────────────────────────────
  "/sales/quotations": {
    creates: "a quotation",
    needs: salesDocNeeds,
    steps: docSteps,
    notes: docNotes("quotation"),
    guide: "sales",
  },
  "/sales/orders": {
    creates: "a sales order",
    needs: [...salesDocNeeds, L.paymentTerms],
    steps: [
      ...docSteps,
      "Approve it when confirmed. A project can optionally be created from an approved sales order.",
    ],
    notes: [
      "Can reference an existing quotation; add customer PO no. and delivery date.",
      ...docNotes("sales_order"),
    ],
    guide: "sales",
  },
  "/sales/proformas": {
    creates: "a proforma invoice",
    needs: salesDocNeeds,
    steps: docSteps,
    notes: [
      "Use Convert on a proforma to issue its tax invoice. The proforma stays, marked Converted; a tax invoice cannot be turned back into a proforma.",
      ...docNotes("proforma"),
    ],
    guide: "sales",
  },
  "/sales/challans": {
    creates: "a delivery challan",
    needs: salesDocNeeds,
    steps: docSteps,
    notes: [
      "Usually raised against a sales order when goods are dispatched.",
      ...docNotes("delivery_challan"),
    ],
    guide: "sales",
  },
  "/sales/invoices": {
    creates: "a tax invoice",
    needs: [...salesDocNeeds, L.paymentTerms],
    steps: docSteps,
    notes: [
      "Create a tax invoice here directly, or convert one from Proforma Invoices.",
      "Add PO no., PO date and due date.",
      ...docNotes("sales_invoice"),
    ],
    guide: "sales",
  },
  "/sales/credit-notes": {
    creates: "a credit note",
    needs: [
      L.customers,
      withNote(
        { label: "Sales Invoice", href: "/sales/invoices" },
        "the invoice being credited",
      ),
      withNote(L.crdr, "type Credit"),
      L.items,
      L.taxes,
      L.series,
    ],
    steps: [
      "Click New, pick the customer and the sales invoice it is against.",
      "Choose the credit reason and add the returned / adjusted lines.",
      "Save, then approve.",
    ],
    notes: [
      "Only reasons of type Credit appear here.",
      ...docNotes("credit_note"),
    ],
    guide: "sales",
  },

  // ── Purchase ─────────────────────────────────────────────────────────
  "/purchase/orders": {
    creates: "a purchase order",
    needs: [...purchaseDocNeeds, L.paymentTerms],
    steps: [...docSteps, "Approve it so goods can be received with a GRN."],
    notes: docNotes("purchase_order"),
    guide: "purchase",
  },
  "/purchase/invoices": {
    creates: "a purchase invoice",
    needs: purchaseDocNeeds,
    steps: docSteps,
    notes: [
      "Editing a saved purchase invoice may fail until the backend confirms its update format.",
      ...docNotes("purchase_invoice"),
    ],
    guide: "purchase",
  },
  "/purchase/debit-notes": {
    creates: "a debit note",
    needs: [
      L.vendors,
      withNote(
        { label: "Purchase Invoice", href: "/purchase/invoices" },
        "the bill being debited",
      ),
      withNote(L.crdr, "type Debit"),
      L.items,
      L.taxes,
      L.series,
    ],
    steps: [
      "Click New, pick the vendor and the purchase invoice it is against.",
      "Choose the debit reason and add the returned / overcharged lines.",
      "Save, then approve.",
    ],
    notes: [
      "Only reasons of type Debit appear here.",
      ...docNotes("debit_note"),
    ],
    guide: "purchase",
  },

  // ── Procurement ──────────────────────────────────────────────────────
  "/procurement/requisitions": {
    creates: "a material requisition",
    needs: [L.projects, L.items, L.uom],
    steps: [
      "Choose the project, request date and required-by date.",
      "Add the items, quantities and units needed.",
      "Save, then approve before raising a purchase order.",
    ],
    notes: ["Draft → Approved, or Cancelled."],
    guide: "procurement",
  },
  "/procurement/materials": {
    creates: "a material journey",
    heading: "What feeds this view",
    needs: [L.projects, L.items, L.warehouses],
    steps: [
      "Add material lines to the project's BOQ.",
      "Raise and approve requisitions for those items.",
      "Approve goods receipts so stock is available, then issue it to site.",
    ],
    notes: [
      "Each item shows planned → requested → issued → consumed, and the next action.",
    ],
    guide: "procurement",
  },
  "/procurement/grn": {
    creates: "a goods receipt (GRN)",
    needs: [
      withNote(
        { label: "Approved Purchase Order", href: "/purchase/orders" },
        "goods are received against it",
      ),
      L.warehouses,
      withNote(L.batches, "only if you track batches"),
    ],
    steps: [
      "Pick the purchase order and the receiving warehouse.",
      "Enter received quantities per PO line.",
      "Save, then Approve — approval adds the stock.",
    ],
    notes: [
      "Received quantity cannot exceed the PO quantity.",
      "Draft GRNs do not change stock.",
    ],
    guide: "procurement",
  },
  "/procurement/site-issues": {
    creates: "a site issue",
    needs: [
      withNote(L.projects, "status Approved or In progress"),
      withNote(
        { label: "Project Site", href: "/projects" },
        "added on the project",
      ),
      withNote(
        { label: "Project BOQ line", href: "/projects" },
        "added on the project",
      ),
      L.warehouses,
      withNote(
        { label: "Stock", href: "/inventory/stock" },
        "from an approved GRN",
      ),
    ],
    steps: [
      "Pick the project, its site and the warehouse to issue from.",
      "Add items with quantity and the BOQ line each one is for.",
      "Save, then Approve — approval deducts stock and updates BOQ consumption.",
    ],
    notes: ["Fails if the warehouse does not have enough approved stock."],
    guide: "procurement",
  },

  // ── Projects ─────────────────────────────────────────────────────────
  "/projects": {
    creates: "a project",
    needs: [
      L.customers,
      withNote(L.users, "project manager & engineer"),
      L.currencies,
    ],
    steps: [
      "Click New project — no sales order needed. If one exists you can link it, or use Create from sales order to copy its details.",
      "Fill name, type, location, manager, engineer, dates, contract value and estimated cost.",
      "Open it to add sites, BOQ, milestones and tasks; then move it Planning → Approved → In progress.",
    ],
    guide: "projects",
  },
  "/projects/[id]": {
    creates: "sites, BOQ, milestones, tasks and daily progress",
    needs: [
      withNote(L.cities, "for site addresses"),
      withNote(L.items, "for BOQ material lines"),
      L.uom,
      withNote(L.users, "task assignees"),
      withNote(
        { label: "Equipment", href: "/projects/equipment" },
        "for equipment logs",
      ),
    ],
    steps: [
      "Add Sites first — site issues and DPRs refer to them.",
      "Add BOQ items (material / service / labour) — site issues consume them.",
      "Add milestones and tasks; log daily progress, manpower and equipment during execution.",
    ],
    notes: [
      "Status flow: Planning → Approved → In progress → Completed → Closed.",
    ],
    guide: "projects",
  },
  "/projects/boq": {
    creates: "a bill of quantities",
    needs: [
      withNote(L.uom, "for the unit of each row"),
      withNote(L.customers, "optional"),
      withNote({ label: "Project", href: "/projects" }, "optional"),
    ],
    steps: [
      "Click New BOQ and fill in the heading once: project name, architect, document title and date.",
      "Add sections, then subsections inside them, as deep as you need. Numbers such as 1.1.2 are given for you.",
      "Save, then download it as Excel or PDF.",
    ],
    notes: [
      "New revision locks the current one and starts a copy; older revisions can still be opened and exported.",
    ],
    guide: "projects",
  },
  "/projects/boq/new": {
    creates: "a bill of quantities",
    needs: [withNote(L.uom, "for the unit of each row")],
    steps: [
      "Fill in the heading, then give Section 1 a title. A heading row needs only a description.",
      "Add subsection adds the next numbered row; the arrow button on a row adds one under it.",
      "Add description line adds text without a number. Tick R.O. for a rate-only row, which is left out of the totals.",
    ],
    guide: "projects",
  },
  "/projects/boq/[id]": {
    creates: "changes to this BOQ",
    needs: [withNote(L.uom, "for the unit of each row")],
    steps: [
      "Edit any row and click Save BOQ. Use the ⋮ menu on a row to move, duplicate or delete it.",
      "Use New revision before changing a BOQ that has already been sent.",
    ],
    notes: ["Only the latest revision can be edited."],
    guide: "projects",
  },
  "/projects/equipment": {
    creates: "an equipment record",
    needs: [withNote(L.vendors, "only for rented equipment")],
    steps: [
      "Click Add equipment with name, type, ownership and hourly rate.",
      "Use it later in a project's equipment logs.",
    ],
    guide: "projects",
  },

  // ── CRM ──────────────────────────────────────────────────────────────
  "/crm/leads": {
    creates: "a lead",
    needs: [
      withNote(
        { label: "Lead Sources", href: "/crm/leads" },
        "Sources tab on this page",
      ),
      withNote(
        { label: "Industries", href: "/crm/leads" },
        "Industries tab on this page",
      ),
      withNote(L.users, "to assign the lead"),
      withNote(L.cities, "optional address"),
    ],
    steps: [
      "Click Add lead: company, contact, phone/email, source, industry, rating, value, follow-up date.",
      "Change status New → Contacted → Qualified; log activities.",
      "Convert the lead to create the customer.",
    ],
    guide: "crm",
  },

  // ── Parties ──────────────────────────────────────────────────────────
  "/parties/customers": partyReq("customer"),
  "/customers": partyReq("customer"),
  "/parties/vendors": partyReq("vendor"),
  "/vendors": partyReq("vendor"),

  // ── Items & inventory ────────────────────────────────────────────────
  "/items": {
    creates: "an item",
    needs: [L.itemTypes, L.categories, L.uom, L.currencies, L.taxes],
    steps: [
      "Click Add New Item; fill name, HSN/SAC, type and category.",
      "Pick base and conversion units, then the sales and purchase pricing.",
      "Pick the tax and save.",
    ],
    guide: "items",
  },
  "/items/types": {
    creates: "an item type",
    needs: [],
    steps: ["Click Add Item Type, enter a name and save."],
    guide: "items",
  },
  "/items/categories": {
    creates: "an item category",
    needs: [],
    steps: [
      "Click Add Root Category for a top-level category.",
      "Use + Sub-Category under it to build the hierarchy.",
    ],
    guide: "items",
  },
  "/inventory/warehouses": {
    creates: "a warehouse",
    needs: [],
    steps: ["Click Add Warehouse with name, address and status."],
    guide: "inventory",
  },
  "/inventory/batches": {
    creates: "an item batch",
    needs: [L.items],
    steps: [
      "Click Add Item Batch; pick the item, batch number and mfg/expiry dates.",
    ],
    guide: "inventory",
  },
  "/inventory/transfers": {
    creates: "a stock transfer",
    needs: [
      withNote(L.warehouses, "at least two"),
      L.items,
      withNote(
        { label: "Stock", href: "/inventory/stock" },
        "in the source warehouse",
      ),
    ],
    steps: [
      "Pick the transfer date, from-warehouse and to-warehouse.",
      "Add items and quantities, save as Draft.",
      "Start Transit, then Mark Complete (or Cancel).",
    ],
    guide: "inventory",
  },
  "/inventory/adjustments": {
    creates: "a stock adjustment",
    needs: [L.warehouses, L.items],
    steps: [
      "Pick the date, warehouse and reason.",
      "Add items with increase / decrease quantities, save as Draft.",
      "Approve to apply it to stock.",
    ],
    guide: "inventory",
  },
  "/inventory/stock": {
    creates: "stock",
    heading: "Where stock levels come from",
    needs: [
      withNote(
        { label: "GRN", href: "/procurement/grn" },
        "approved GRNs add stock",
      ),
      withNote(
        { label: "Stock Adjustments", href: "/inventory/adjustments" },
        "approved corrections",
      ),
    ],
    guide: "inventory",
  },
  "/inventory/ledger": {
    creates: "stock",
    heading: "Where stock movements come from",
    needs: [
      withNote({ label: "GRN", href: "/procurement/grn" }, "stock in"),
      withNote(
        { label: "Site Issues", href: "/procurement/site-issues" },
        "stock out",
      ),
      withNote(
        { label: "Transfers", href: "/inventory/transfers" },
        "between warehouses",
      ),
    ],
    guide: "inventory",
  },

  // ── HRMS ─────────────────────────────────────────────────────────────
  "/hrms": hrmsReq,
  "/hrms/employees": {
    ...hrmsReq,
    creates: "an employee",
    steps: [
      "Click Add New Employee.",
      "Fill personal details, then department, designation, branch and shift.",
      "Save; set leave balances if needed.",
    ],
  },
  "/hrms/attendance": {
    creates: "attendance records",
    needs: [L.employees, L.shifts, L.holidays],
    steps: [
      "Pick the employee and date, fill in/out times, Submit Attendance.",
    ],
    guide: "hrms",
  },
  "/hrms/leaves": {
    creates: "leave and overtime requests",
    needs: [L.employees, L.holidays],
    steps: ["Fill the request and Submit Request; HR approves or rejects it."],
    guide: "hrms",
  },
  "/hrms/payroll": {
    creates: "a payroll run",
    needs: [
      L.employees,
      withNote(
        { label: "Attendance", href: "/hrms/attendance" },
        "for the month",
      ),
      withNote(
        { label: "HR Settings", href: "/hrms/settings" },
        "overtime & deduction rules",
      ),
    ],
    steps: ["Choose the month, Run Payroll, review, then approve."],
    guide: "hrms",
  },
  "/hrms/work-locations": {
    creates: "a work location",
    needs: [],
    steps: ["Fill the location name and address, then Save Location."],
    guide: "hrms",
  },
  "/hrms/settings": {
    creates: "HR policy settings",
    needs: [L.shifts],
    steps: [
      "Set weekly offs, shift timings, late grace and overtime rules, then Save HR Settings.",
    ],
    guide: "hrms",
  },

  // ── Administration ───────────────────────────────────────────────────
  "/users": {
    creates: "a user",
    needs: [L.roles],
    steps: [
      "Add a user with name, phone, email, password and role.",
      "Fine-tune access per user from Permissions if needed.",
    ],
    notes: ["Only a super admin can create or delete users."],
    guide: "setup",
  },
  "/roles": {
    creates: "a role",
    needs: [],
    steps: [
      "Create the role, then open its Permissions to grant module access.",
    ],
    guide: "setup",
  },
  "/roles/[id]/permissions": {
    creates: "role permissions",
    needs: [withNote(L.roles, "this role")],
    steps: ["Tick the allowed actions per module and Save Permissions."],
  },
  "/users/[id]/permissions": {
    creates: "per-user permission overrides",
    needs: [withNote(L.roles, "the user's role sets the defaults")],
    steps: ["Tick or untick actions for this user and Save Permissions."],
  },
  "/profile": {
    creates: "the company profile",
    needs: [L.countries, L.states, L.cities, L.banks],
    steps: [
      "Click Edit Company Profile; fill identity, address and banking details, then save.",
    ],
    notes: ["These details print on every sales and purchase document."],
    guide: "setup",
  },

  // ── Masters ──────────────────────────────────────────────────────────
  "/masters/countries": masterNoPrereq("a country"),
  "/masters/states": {
    creates: "a state",
    needs: [L.countries],
    steps: ["Click Add Record, enter the state name, pick its country."],
    guide: "setup",
  },
  "/masters/cities": {
    creates: "a city",
    needs: [L.states],
    steps: ["Click Add Record, enter the city name, pick its state."],
    guide: "setup",
  },
  "/masters/currencies": masterNoPrereq("a currency"),
  "/masters/taxes": masterNoPrereq("a tax rate"),
  "/masters/uom": masterNoPrereq("a unit of measure"),
  "/masters/payment-terms": masterNoPrereq("a payment term"),
  "/masters/banks": masterNoPrereq("a bank"),
  "/masters/branches": masterNoPrereq("a branch"),
  "/masters/departments": masterNoPrereq("a department"),
  "/masters/designations": masterNoPrereq("a designation"),
  "/masters/shifts": masterNoPrereq("a shift"),
  "/masters/holidays": masterNoPrereq("a holiday"),
  "/masters/cost-centers": masterNoPrereq("a cost center"),
  "/masters/chart-of-accounts": masterNoPrereq("an account"),
  "/masters/document-types": masterNoPrereq("a document type"),
  "/masters/financial-years": {
    creates: "a financial year",
    needs: [],
    steps: [
      "Click Add Record; name (max 20 chars), start and end dates.",
      "Only one year can be Current — set the existing one to No first.",
    ],
    guide: "setup",
  },
  "/masters/cr-dr-reasons": {
    creates: "a credit / debit reason",
    needs: [],
    steps: [
      "Click Add Record; name it and choose Credit or Debit.",
      "Credit reasons appear on credit notes, Debit reasons on debit notes.",
    ],
    guide: "setup",
  },
  "/masters/document-series": {
    creates: "a document numbering series",
    needs: [L.docTypes, L.fy],
    steps: [
      "Click Add Record; pick the document type, set prefix and numbering.",
    ],
    notes: ["Every document type you use needs a series in the current year."],
    guide: "setup",
  },
};

/** Finds requirements for a pathname, matching `[id]` segments. */
export function findPageRequirement(
  pathname: string,
): PageRequirement | undefined {
  const exact = pageRequirements[pathname];
  if (exact) return exact;
  const parts = pathname.split("/");
  for (const [route, req] of Object.entries(pageRequirements)) {
    if (!route.includes("[")) continue;
    const pattern = route.split("/");
    if (
      pattern.length === parts.length &&
      pattern.every((seg, i) => seg.startsWith("[") || seg === parts[i])
    ) {
      return req;
    }
  }
  return undefined;
}
