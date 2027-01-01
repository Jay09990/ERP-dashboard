/**
 * In-app user guide: what must exist before each record can be created, and
 * the steps to create it. Order follows the documented business flow in
 * HELPER/Projects_api_doc.md ("FLOW OF THE SOFTWARE PROCESS").
 */

export type GuideLink = {
  label: string;
  href: string;
  note?: string;
  /** Set by visibleSections when the user cannot open this page. */
  locked?: boolean;
};

export type GuideSection = {
  id: string;
  title: string;
  summary: string;
  /** Records/masters that must exist first. */
  needs: GuideLink[];
  /** Ordered steps. `href` links the step to the screen where it happens. */
  steps: { text: string; href?: string }[];
  /** Rules and common reasons a save fails. */
  notes?: string[];
};

export type FlowStage = "setup" | "sell" | "deliver" | "buy" | "bill";

export type FlowStep = GuideLink & {
  stage: FlowStage;
  /** Guide section that explains this step. */
  section: string;
};

export const flowStages: Record<FlowStage, string> = {
  setup: "Set up",
  sell: "Win the work",
  deliver: "Deliver",
  buy: "Buy & stock",
  bill: "Bill",
};

export const businessFlow: FlowStep[] = [
  { label: "Masters", href: "/masters", stage: "setup", section: "setup" },
  {
    label: "Customers & Items",
    href: "/parties",
    stage: "setup",
    section: "parties",
  },
  { label: "Lead", href: "/crm/leads", stage: "sell", section: "crm" },
  {
    label: "Quotation",
    href: "/sales/quotations",
    stage: "sell",
    section: "sales",
  },
  {
    label: "Sales Order",
    href: "/sales/orders",
    stage: "sell",
    section: "sales",
  },
  {
    label: "Project",
    href: "/projects",
    stage: "deliver",
    section: "projects",
  },
  {
    label: "Requisition",
    href: "/procurement/requisitions",
    stage: "buy",
    section: "procurement",
  },
  {
    label: "Purchase Order",
    href: "/purchase/orders",
    stage: "buy",
    section: "purchase",
  },
  {
    label: "GRN → Stock",
    href: "/procurement/grn",
    stage: "buy",
    section: "procurement",
  },
  {
    label: "Site Issue",
    href: "/procurement/site-issues",
    stage: "deliver",
    section: "procurement",
  },
  {
    label: "Invoice",
    href: "/sales/invoices",
    stage: "bill",
    section: "sales",
  },
  {
    label: "Credit / Debit Note",
    href: "/sales/credit-notes",
    stage: "bill",
    section: "sales",
  },
];

export const setupChecklist: GuideLink[] = [
  {
    label: "Company Profile",
    href: "/profile",
    note: "Name, address, GST and bank details printed on every document.",
  },
  {
    label: "Financial Year",
    href: "/masters/financial-years",
    note: "Exactly one year must be marked current; documents are numbered within it.",
  },
  {
    label: "Countries, States, Cities",
    href: "/masters/countries",
    note: "Needed for every address (company, customers, vendors, leads, project sites).",
  },
  {
    label: "Currencies",
    href: "/masters/currencies",
    note: "Used by customers, vendors, items, documents and projects.",
  },
  {
    label: "Taxes",
    href: "/masters/taxes",
    note: "Attached to items and to each document line.",
  },
  {
    label: "Units of Measure",
    href: "/masters/uom",
    note: "Base and conversion unit for every item.",
  },
  {
    label: "Payment Terms",
    href: "/masters/payment-terms",
    note: "Used by sales orders, purchase orders and invoices.",
  },
  {
    label: "Document Types & Series",
    href: "/masters/document-series",
    note: "Number prefixes for quotations, orders, invoices and more.",
  },
  {
    label: "Users & Roles",
    href: "/users",
    note: "Needed to assign leads, project managers and engineers.",
  },
];

export const guideSections: GuideSection[] = [
  {
    id: "parties",
    title: "Customers & Vendors",
    summary:
      "Customers are who you sell to; vendors are who you buy from. Both use the same form.",
    needs: [
      { label: "Currencies", href: "/masters/currencies" },
      { label: "Countries / States / Cities", href: "/masters/countries" },
    ],
    steps: [
      { text: "Open Customers (or Vendors).", href: "/parties/customers" },
      { text: "Click Add Customer / Add Vendor." },
      {
        text: "Fill name, phone, email and currency. GSTIN and PAN are optional but print on documents.",
      },
      {
        text: "Fill the billing address: Country → State → City in that order. For other delivery locations, click Add Shipping Address below it; each can have its own GST number, printed under Shipped To.",
      },
      { text: "Optionally add contact persons with Add Contact." },
      { text: "Click Create Customer / Create Vendor." },
    ],
    notes: [
      "A customer can also be created automatically by converting a qualified CRM lead.",
      "State and City lists stay empty until a Country (then State) is chosen.",
    ],
  },
  {
    id: "items",
    title: "Items",
    summary:
      "Products, materials and services used on every sales, purchase, stock and project line.",
    needs: [
      { label: "Item Types", href: "/items/types" },
      { label: "Item Categories", href: "/items/categories" },
      { label: "Units of Measure", href: "/masters/uom" },
      { label: "Currencies", href: "/masters/currencies" },
      { label: "Taxes", href: "/masters/taxes" },
    ],
    steps: [
      {
        text: "Create the item types you use (e.g. Raw material, Finished goods).",
        href: "/items/types",
      },
      {
        text: "Create categories; use Sub-Category to build a hierarchy.",
        href: "/items/categories",
      },
      { text: "Open Items and click Add New Item.", href: "/items" },
      { text: "Fill name, HSN/SAC code, type, parent category and category." },
      {
        text: "Choose the base unit and conversion unit, then fill both the Sales and Purchase pricing blocks (currency, quantity, rate).",
      },
      { text: "Pick the applicable tax and save." },
    ],
    notes: ["The item code (e.g. ITEM/00004) is generated automatically."],
  },
  {
    id: "crm",
    title: "CRM Leads",
    summary: "Track prospects before they become customers.",
    needs: [
      { label: "Lead Sources", href: "/crm/leads", note: "Sources tab" },
      { label: "Industries", href: "/crm/leads", note: "Industries tab" },
      { label: "Users", href: "/users", note: "to assign the lead" },
    ],
    steps: [
      {
        text: "Open Leads and add lead sources and industries once.",
        href: "/crm/leads",
      },
      {
        text: "Click Add lead: company, contact person, phone/email, source, industry, rating, estimated value, next follow-up date.",
      },
      {
        text: "Move it through Change status: New → Contacted → Qualified (or Lost, which can be reopened).",
      },
      {
        text: "Log calls and meetings as activities; due ones appear under Follow-Ups.",
      },
      {
        text: "When the deal is real, Convert the lead — this creates the customer for you.",
      },
    ],
    notes: [
      "A converted lead cannot change status again.",
      "Enquiries (Lead → Enquiry → Quotation) exist in the backend but have no screen yet; go straight from customer to quotation.",
    ],
  },
  {
    id: "sales",
    title: "Sales Documents",
    summary:
      "Quotation → Sales Order → (Proforma) → Delivery Challan → Sales Invoice → Credit Note.",
    needs: [
      { label: "Customer", href: "/parties/customers" },
      { label: "Items", href: "/items" },
      { label: "Taxes", href: "/masters/taxes" },
      { label: "Payment Terms", href: "/masters/payment-terms" },
      { label: "Document Series", href: "/masters/document-series" },
      { label: "Current Financial Year", href: "/masters/financial-years" },
    ],
    steps: [
      {
        text: "Quotation: open Quotations and click New.",
        href: "/sales/quotations",
      },
      {
        text: "Pick the customer (or choose Add new customer at the bottom of the list), check the billing and shipping address, set the dates and currency, then add line items: item, quantity, rate, discount and the taxes that apply to that line.",
      },
      {
        text: "Check the preview totals and click Save Document. It starts as Draft; approve it once agreed.",
      },
      {
        text: "Sales Order: create one for the customer (optionally referencing the quotation) with customer PO number, delivery date and payment term.",
        href: "/sales/orders",
      },
      {
        text: "Approve the sales order. Projects can be created on their own, or copied from an approved order.",
      },
      {
        text: "Delivery Challan when goods are dispatched, Tax Invoice to bill.",
        href: "/sales/invoices",
      },
      {
        text: "Proforma Invoice for advance payment; Convert turns it into a tax invoice and marks the proforma Converted.",
        href: "/sales/proformas",
      },
      {
        text: "Credit Note against an invoice for returns or rate differences.",
        href: "/sales/credit-notes",
      },
    ],
    notes: [
      "Each document has its own statuses (e.g. a quotation goes Sent → Viewed → Accepted, an invoice Approved → Sent → Paid); the status menu in the list offers only the moves allowed next.",
      "Tax amounts are calculated by the server on save; the on-screen totals are a preview.",
      "Credit notes need a Cr/Dr Reason of type Credit.",
    ],
  },
  {
    id: "purchase",
    title: "Purchase Documents",
    summary:
      "Purchase Order → GRN (receive goods) → Purchase Invoice → Debit Note.",
    needs: [
      { label: "Vendor", href: "/parties/vendors" },
      { label: "Items", href: "/items" },
      { label: "Taxes", href: "/masters/taxes" },
      { label: "Payment Terms", href: "/masters/payment-terms" },
      { label: "Document Series", href: "/masters/document-series" },
    ],
    steps: [
      { text: "Open Purchase Orders and click New.", href: "/purchase/orders" },
      {
        text: "Pick the vendor (or choose Add new vendor at the bottom of the list), check the billing and shipping address, and add item lines with quantity, rate and taxes.",
      },
      { text: "Save and approve the PO." },
      {
        text: "Receive the goods with a GRN against the PO (see Project Procurement).",
        href: "/procurement/grn",
      },
      {
        text: "Record the vendor's bill as a Purchase Invoice.",
        href: "/purchase/invoices",
      },
      {
        text: "Raise a Debit Note against the purchase invoice for returns or overcharges.",
        href: "/purchase/debit-notes",
      },
    ],
    notes: [
      "Debit notes need a Cr/Dr Reason of type Debit.",
      "Editing a saved purchase invoice may fail until the backend confirms its update format.",
    ],
  },
  {
    id: "inventory",
    title: "Inventory",
    summary: "Warehouses, batches, stock movements and corrections.",
    needs: [
      { label: "Items", href: "/items" },
      { label: "Warehouses", href: "/inventory/warehouses" },
    ],
    steps: [
      {
        text: "Create at least one warehouse (Add Warehouse).",
        href: "/inventory/warehouses",
      },
      {
        text: "If you track lots, add batches per item with manufacturing/expiry dates.",
        href: "/inventory/batches",
      },
      {
        text: "Stock comes in when a GRN is approved and goes out when a site issue is approved.",
        href: "/inventory/stock",
      },
      {
        text: "Stock Transfer moves stock between warehouses: Draft → In transit → Completed (or Cancelled).",
        href: "/inventory/transfers",
      },
      {
        text: "Stock Adjustment corrects stock (increase/decrease) with a reason: Draft → Approved.",
        href: "/inventory/adjustments",
      },
      {
        text: "Check balances in Stock Summary and every movement in Stock Ledger.",
        href: "/inventory/ledger",
      },
    ],
    notes: ["Only approved transactions change stock; drafts do not."],
  },
  {
    id: "projects",
    title: "Projects",
    summary:
      "Execution of a won order: sites, BOQ, budget, milestones, tasks and daily progress.",
    needs: [
      { label: "Customer", href: "/parties/customers" },
      {
        label: "Approved Sales Order",
        href: "/sales/orders",
        note: "for Create from sales order",
      },
      { label: "Users", href: "/users", note: "project manager & engineer" },
      { label: "Currencies", href: "/masters/currencies" },
      { label: "Items & Units", href: "/items", note: "for BOQ lines" },
    ],
    steps: [
      {
        text: "Open Projects and click New project. A sales order is optional: link one, or use Create from sales order to copy its details.",
        href: "/projects",
      },
      {
        text: "Fill name, type, location, manager, engineer, start/end dates, contract value and estimated cost.",
      },
      {
        text: "Open the project and add Sites, BOQ items (material / service / labour), Milestones and Tasks.",
      },
      {
        text: "For a full BOQ with sections and subsections, open Projects → BOQ, build it, and download it as Excel or PDF.",
        href: "/projects/boq",
      },
      {
        text: "Move status Planning → Approved → In progress. Site issues are only allowed on approved or in-progress projects.",
      },
      {
        text: "During execution add Daily progress reports, manpower logs and equipment logs; costs roll into Actual cost.",
      },
      {
        text: "Watch the Overview tab: budget used, profit so far, schedule, collections, BOQ use and milestones in one view.",
      },
      { text: "Finish with In progress → Completed → Closed." },
    ],
    notes: [
      "Register machines under Projects → Equipment before logging equipment use.",
      "Labour trades must exist before manpower logs.",
    ],
  },
  {
    id: "procurement",
    title: "Project Procurement",
    summary:
      "Requisition → GRN → Site Issue: getting material from vendor to site.",
    needs: [
      { label: "Project", href: "/projects" },
      {
        label: "Approved Purchase Order",
        href: "/purchase/orders",
        note: "for GRN",
      },
      { label: "Warehouse", href: "/inventory/warehouses" },
      {
        label: "Project Site & BOQ",
        href: "/projects",
        note: "for Site Issue",
      },
    ],
    steps: [
      {
        text: "Requisition: choose the project, request and required-by dates, and the items/quantities needed.",
        href: "/procurement/requisitions",
      },
      {
        text: "Approve the requisition, then raise a Purchase Order to the vendor.",
        href: "/purchase/orders",
      },
      {
        text: "GRN: pick the purchase order and warehouse, enter received quantities, save, then Approve — this adds stock.",
        href: "/procurement/grn",
      },
      {
        text: "Site Issue: pick the project, site and warehouse, then items with quantity and the BOQ line they are for; Approve to deduct stock.",
        href: "/procurement/site-issues",
      },
      {
        text: "Track every BOQ material from plan to site in Material Journey; it tells you what to request, order or issue next.",
        href: "/procurement/materials",
      },
    ],
    notes: [
      "All three go Draft → Approved, and can be Cancelled.",
      "A site issue fails if the warehouse does not have enough approved stock.",
      "GRN quantities cannot exceed the purchase order quantities.",
    ],
  },
  {
    id: "hrms",
    title: "HRMS",
    summary: "Employees, attendance, leave, overtime and payroll.",
    needs: [
      { label: "Departments", href: "/masters/departments" },
      { label: "Designations", href: "/masters/designations" },
      { label: "Branches", href: "/masters/branches" },
      { label: "Shifts", href: "/masters/shifts" },
      { label: "Holidays", href: "/masters/holidays" },
    ],
    steps: [
      {
        text: "Review HR settings (weekly offs, shift timings, overtime rules) once.",
        href: "/hrms/settings",
      },
      {
        text: "Add work locations if attendance is location-based.",
        href: "/hrms/work-locations",
      },
      {
        text: "Add employees (Add New Employee) with department, designation, branch and shift.",
        href: "/hrms/employees",
      },
      {
        text: "Record daily attendance (Mark Attendance). The month heatmap shows gaps at a glance, and the HRMS overview shows who's in today.",
        href: "/hrms/attendance",
      },
      {
        text: "Employees request leave or overtime (Submit Request); HR approves.",
        href: "/hrms/leaves",
      },
      {
        text: "At month end, Run Payroll, review and approve it.",
        href: "/hrms/payroll",
      },
    ],
  },
];

export type GuideFaq = {
  question: string;
  answer: string;
  link?: GuideLink;
};

/** Answers to the problems people hit most often. */
export const guideFaq: GuideFaq[] = [
  {
    question: "Why was I signed out?",
    answer:
      "Sessions last 15 minutes and are not renewed automatically. Sign in again and you return to the page you were on.",
  },
  {
    question: "A dropdown in a form is empty.",
    answer:
      "The list it reads from has no records yet. The “What you need” panel at the top of every form page links to the master to fill in first.",
    link: { label: "Masters", href: "/masters" },
  },
  {
    question: "State or City shows no options.",
    answer:
      "Pick the Country first, then the State. Each list only loads once the one above it is chosen.",
  },
  {
    question: "The tax total changed after I saved.",
    answer:
      "Totals on screen are a preview. The server calculates tax on save, and the saved document is the final amount.",
  },
  {
    question: "Do I need a sales order to start a project?",
    answer:
      "No. Click New project and fill in the details. Create from sales order is optional and only lists approved orders.",
    link: { label: "Sales Orders", href: "/sales/orders" },
  },
  {
    question: "My site issue was rejected.",
    answer:
      "The project must be Approved or In progress, and the warehouse needs enough approved stock. Approve the GRN first, or check Material Journey to see what is short.",
    link: { label: "Material Journey", href: "/procurement/materials" },
  },
  {
    question: "A credit or debit note won't save.",
    answer:
      "It needs a Cr/Dr reason of the matching type (Credit for credit notes, Debit for debit notes).",
    link: { label: "Cr/Dr Reasons", href: "/masters/cr-dr-reasons" },
  },
  {
    question: "I can't see a menu item or button that others can.",
    answer:
      "Actions are hidden when your role doesn't have the permission. Ask an admin to update your role or your user permissions.",
    link: { label: "Roles", href: "/roles" },
  },
  {
    question: "The page says the server is unavailable.",
    answer:
      "The backend could not be reached or its database was busy. Wait a moment and reload; if it keeps happening, tell your administrator.",
  },
];
