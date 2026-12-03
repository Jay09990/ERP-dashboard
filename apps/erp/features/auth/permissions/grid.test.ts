import { describe, expect, it } from "vitest";
import {
  buildPermissionGrid,
  checkState,
  filterGrid,
  summarizeGranted,
} from "./grid";

const p = (
  permission_name: string,
  module_name: string,
  is_allowed = false,
) => ({
  permission_name,
  module_name,
  is_allowed,
});

const perms = [
  p("lead:view", "CRM", true),
  p("lead:create", "CRM"),
  p("lead:status:update", "CRM", true),
  p("lead_source:view", "CRM"),
  p("bank:view", "Masters", true),
  p("bank:create", "Masters"),
  p("bank:delete", "Masters"),
];

describe("permission grid", () => {
  it("groups resources into module sections with action columns", () => {
    const grid = buildPermissionGrid(perms);
    expect(grid.columns.slice(0, 3)).toEqual(["view", "create", "delete"]);
    expect(grid.sections.map((s) => s.name)).toEqual(["CRM", "Masters"]);
    const lead = grid.sections[0].rows.find((r) => r.key === "lead");
    expect(lead?.cells.get("view")?.is_allowed).toBe(true);
    // A one-off action becomes a chip on its row, not a column.
    expect(lead?.extra.map((x) => x.permission_name)).toEqual([
      "lead:status:update",
    ]);
  });

  it("filters by module, resource or permission name", () => {
    const grid = buildPermissionGrid(perms);
    expect(filterGrid(grid, "bank").map((s) => s.name)).toEqual(["Masters"]);
    expect(filterGrid(grid, "crm")[0].rows).toHaveLength(2);
    expect(filterGrid(grid, "status:update")[0].rows[0].key).toBe("lead");
  });

  it("reports mixed selections and summaries", () => {
    expect(checkState(perms)).toBe("indeterminate");
    expect(checkState(perms.map((x) => ({ ...x, is_allowed: true })))).toBe(
      true,
    );
    const summary = summarizeGranted(perms.filter((x) => x.is_allowed));
    expect(summary.count).toBe(3);
    expect(summary.sections[0]).toEqual({ name: "CRM", count: 2 });
  });
});
