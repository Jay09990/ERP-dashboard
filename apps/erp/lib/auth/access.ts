/**
 * Page-level access from the signed-in user's permissions.
 *
 * Permission names look like `module:action` (e.g. `credit_note:view`). A page
 * is open to a user who holds any permission in one of the page's modules.
 * The backend's exact module names are not fixed yet, so each page lists the
 * likely spellings; matching ignores case, separators and a plural "s", and a
 * module also matches when it extends a keyword (`stock_transfer_item` →
 * `stock_transfer`).
 */

/** Routes everyone signed in can open. */
const OPEN_ROUTES = ["/", "/guide", "/administration"];

/** Module keywords per route prefix. The longest matching prefix wins. */
export const routeModules: Record<string, string[]> = {
  "/sales/quotations": ["quotation", "sales_quotation"],
  "/sales/orders": ["sales_order"],
  "/sales/challans": ["delivery_challan", "challan"],
  "/sales/invoices": ["sales_invoice", "tax_invoice", "invoice"],
  "/sales/proformas": ["proforma_invoice", "proforma", "invoice"],
  "/sales/credit-notes": ["credit_note"],
  "/purchase/orders": ["purchase_order"],
  "/purchase/invoices": ["purchase_invoice", "purchase_bill", "bill"],
  "/purchase/debit-notes": ["debit_note"],
  "/projects": ["project"],
  "/projects/boq": ["boq", "project"],
  "/procurement/requisitions": [
    "material_requisition",
    "requisition",
    "project",
  ],
  "/procurement/grn": ["grn", "goods_receipt", "project"],
  "/procurement/site-issues": ["site_issue", "material_issue", "project"],
  "/procurement/materials": ["material_requisition", "requisition", "project"],
  "/projects/equipment": ["equipment", "project_equipment", "project"],
  "/crm": ["lead", "crm"],
  "/hrms/employees": ["hr_employee", "employee"],
  "/hrms/attendance": ["hr_attendance", "attendance", "hr_employee"],
  "/hrms/leaves": ["hr_leave", "leave"],
  "/hrms/payroll": ["hr_payroll", "payroll", "hr_salary"],
  "/hrms/work-locations": ["hr_config", "work_location"],
  "/hrms/settings": ["hr_settings", "hr_config"],
  "/hrms": ["hr_employee", "hr_settings", "hr_self", "hr", "employee"],
  "/parties/customers": ["customer"],
  "/customers": ["customer"],
  "/parties/vendors": ["vendor"],
  "/vendors": ["vendor"],
  "/items/categories": ["item_category", "category"],
  "/items/types": ["item_type"],
  "/items": ["item"],
  "/inventory/warehouses": ["warehouse"],
  "/inventory/batches": ["item_batch", "batch"],
  "/inventory/transfers": ["stock_transfer", "transfer"],
  "/inventory/adjustments": ["stock_adjustment", "adjustment"],
  "/inventory/stock": ["stock", "inventory"],
  "/inventory/ledger": ["stock_ledger", "stock", "inventory"],
  "/users": ["user"],
  "/roles": ["role", "permission"],
  "/profile": ["company", "profile"],
  "/masters/branches": ["branch"],
  "/masters/departments": ["department"],
  "/masters/designations": ["designation"],
  "/masters/shifts": ["shift"],
  "/masters/holidays": ["holiday"],
  "/masters/financial-years": ["financial_year"],
  "/masters/currencies": ["currency"],
  "/masters/banks": ["bank"],
  "/masters/payment-terms": ["payment_term"],
  "/masters/cost-centers": ["cost_center"],
  "/masters/chart-of-accounts": ["chart_of_account", "account"],
  "/masters/taxes": ["tax", "tax_type"],
  "/masters/uom": ["uom", "unit"],
  "/masters/cr-dr-reasons": ["cr_dr_reason", "reason"],
  "/masters/countries": ["country"],
  "/masters/states": ["state"],
  "/masters/cities": ["city"],
  "/masters/document-types": ["document_type"],
  "/masters/document-series": ["document_series", "series"],
};

/** Section overviews open when any page in the section is open. */
const SECTION_OVERVIEWS: Record<string, string> = {
  "/sales": "/sales/",
  "/purchase": "/purchase/",
  "/parties": "/parties/",
  "/inventory": "/inventory/",
  "/masters": "/masters/",
  "/projects/overview": "/projects",
};

/** Lower-case letters only, singular ("categories" → "category"). */
export const normModule = (value: string) => {
  const s = value.toLowerCase().replace(/[^a-z]/g, "");
  if (s.endsWith("ies")) return `${s.slice(0, -3)}y`;
  if (/(ses|xes|ches|shes)$/.test(s)) return s.slice(0, -2);
  if (s.endsWith("s") && !s.endsWith("ss")) return s.slice(0, -1);
  return s;
};

/** Modules (normalised) the user holds at least one permission in. */
export function heldModules(permissions: Iterable<string>): Set<string> {
  const modules = new Set<string>();
  for (const name of permissions) {
    const module = name.split(":")[0];
    if (module) modules.add(normModule(module));
  }
  return modules;
}

function holdsAny(modules: Set<string>, keywords: string[]) {
  for (const keyword of keywords) {
    const k = normModule(keyword);
    for (const m of modules) {
      // Prefix matches only for specific keywords, so "tax" or "item" do not
      // unlock "tax_invoice" or "item_category".
      if (m === k || (k.length >= 5 && m.startsWith(k))) return true;
    }
  }
  return false;
}

/** Module keywords for a route (longest matching prefix), if any. */
export function modulesFor(path: string): string[] | null {
  let best: string | null = null;
  for (const prefix of Object.keys(routeModules)) {
    if (path === prefix || path.startsWith(`${prefix}/`)) {
      if (!best || prefix.length > best.length) best = prefix;
    }
  }
  return best ? routeModules[best] : null;
}

export type AccessInput = {
  permissions: Iterable<string>;
  isSuperAdmin: boolean;
};

/** Whether a user may open a route. Unknown routes stay open. */
export function canAccessRoute(path: string, access: AccessInput): boolean {
  if (access.isSuperAdmin) return true;
  const list = [...access.permissions];
  if (list.includes("*") || list.includes("all")) return true;
  if (OPEN_ROUTES.includes(path)) return true;

  const modules = heldModules(list);
  const overviewPrefix = SECTION_OVERVIEWS[path];
  if (overviewPrefix) {
    return Object.keys(routeModules).some(
      (route) =>
        route.startsWith(overviewPrefix) &&
        route !== path &&
        holdsAny(modules, routeModules[route]),
    );
  }

  const keywords = modulesFor(path);
  if (!keywords) return true;
  return holdsAny(modules, keywords);
}
