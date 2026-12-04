import { describe, expect, it } from "vitest";
import { buildPermissionTree } from "./nav-tree";

const p = (
  permission_name: string,
  module_name: string,
  is_allowed = false,
) => ({
  permission_name,
  module_name,
  is_allowed,
});

const where = (
  tree: ReturnType<typeof buildPermissionTree>,
  name: string,
): string | undefined => {
  for (const section of tree) {
    for (const child of section.children) {
      if (child.permissions.some((x) => x.permission_name === name)) {
        return `${section.id}/${child.id}`;
      }
    }
  }
  return undefined;
};

describe("permission tree", () => {
  const perms = [
    p("hr_employee:view", "HRMS"),
    p("hr_leave:approve", "HRMS"),
    p("hr_payroll:run", "HRMS"),
    p("lead:view", "CRM"),
    p("lead_source:view", "CRM"),
    p("quotation:create", "Quotation"),
    p("sales_invoice:view", "Sales Invoice"),
    p("bank:view", "Bank Master"),
    p("city:view", "City Master"),
    p("customer:view", "Customer"),
    p("mystery_widget:view", "Mystery Widget"),
  ];
  const tree = buildPermissionTree(perms);

  it("puts each permission under the page that uses it", () => {
    const hrms = tree.find((s) => s.id === "hrms");
    expect(hrms).toBeDefined();
    expect(where(tree, "hr_employee:view")).toMatch(/^hrms\//);
    expect(where(tree, "hr_leave:approve")).toMatch(/^hrms\//);
    expect(where(tree, "quotation:create")).toMatch(/^sales\//);
    expect(where(tree, "sales_invoice:view")).toMatch(/^sales\//);
    expect(where(tree, "bank:view")).toMatch(/^masters\//);
    expect(where(tree, "city:view")).toMatch(/^masters\//);
    expect(where(tree, "customer:view")).toMatch(/^parties\//);
  });

  it("prefers a real page over a section overview", () => {
    const crm = tree.find((s) => s.id === "crm");
    const owner = crm?.children.find((c) =>
      c.permissions.some((x) => x.permission_name === "lead:view"),
    );
    expect(owner?.label).toBe("Leads");
    // Matched through its module name.
    expect(where(tree, "lead_source:view")).toBe(`crm/${owner?.id}`);
  });

  it("collects unmatched permissions under Other by module", () => {
    const other = tree.find((s) => s.id === "other");
    expect(other?.children.map((c) => c.label)).toEqual(["Mystery Widget"]);
  });

  it("hides empty pages and sections, and totals each section", () => {
    expect(tree.some((s) => s.id === "purchase")).toBe(false);
    const hrms = tree.find((s) => s.id === "hrms");
    expect(hrms?.children.every((c) => c.permissions.length > 0)).toBe(true);
    expect(hrms?.permissions).toHaveLength(3);
    const total = tree.reduce((n, s) => n + s.permissions.length, 0);
    expect(total).toBe(perms.length);
  });
});
