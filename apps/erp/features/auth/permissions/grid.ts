import type { PermissionItem } from "./api";

/**
 * Permissions as a grid: one row per resource (the part of the name before
 * the first ":"), one column per action (the rest), grouped into sections by
 * the backend's module name. `lead:status:update` is resource `lead`, action
 * `status:update`.
 */

export type GridRow = {
  /** Resource key, e.g. `lead_activity`. */
  key: string;
  label: string;
  section: string;
  /** Action → permission, for the grid's columns. */
  cells: Map<string, PermissionItem>;
  /** Actions too rare to get a column, shown as chips on the row. */
  extra: PermissionItem[];
  all: PermissionItem[];
};

export type GridSection = { name: string; rows: GridRow[] };

export type PermissionGridModel = {
  columns: string[];
  sections: GridSection[];
};

/** Common actions first, in the order people read them. */
const ACTION_ORDER = [
  "view",
  "read",
  "create",
  "update",
  "edit",
  "delete",
  "approve",
  "cancel",
  "convert",
  "print",
  "export",
  "import",
  "manage",
  "access",
];

const MAX_COLUMNS = 9;

export function splitPermission(name: string): {
  resource: string;
  action: string;
} {
  const at = name.indexOf(":");
  if (at < 0) return { resource: name, action: "access" };
  return { resource: name.slice(0, at), action: name.slice(at + 1) };
}

export function humanize(value: string): string {
  const text = value.replace(/[_:.-]+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function buildPermissionGrid(
  permissions: PermissionItem[],
): PermissionGridModel {
  const rows = new Map<string, GridRow>();
  const frequency = new Map<string, number>();

  for (const permission of permissions) {
    const { resource, action } = splitPermission(permission.permission_name);
    const section = permission.module_name?.trim() || "General";
    const key = `${section}::${resource}`;
    let row = rows.get(key);
    if (!row) {
      row = {
        key: resource,
        label: humanize(resource),
        section,
        cells: new Map(),
        extra: [],
        all: [],
      };
      rows.set(key, row);
    }
    row.all.push(permission);
    if (!row.cells.has(action)) {
      row.cells.set(action, permission);
      frequency.set(action, (frequency.get(action) ?? 0) + 1);
    }
  }

  const rank = (action: string) => {
    const i = ACTION_ORDER.indexOf(action);
    return i < 0 ? ACTION_ORDER.length : i;
  };
  const columns = [...frequency.entries()]
    .filter(([action, count]) => ACTION_ORDER.includes(action) || count >= 2)
    .sort(
      ([a, ca], [b, cb]) => rank(a) - rank(b) || cb - ca || a.localeCompare(b),
    )
    .slice(0, MAX_COLUMNS)
    .map(([action]) => action);
  const columnSet = new Set(columns);

  const sections = new Map<string, GridRow[]>();
  for (const row of rows.values()) {
    for (const [action, permission] of row.cells) {
      if (!columnSet.has(action)) {
        row.extra.push(permission);
        row.cells.delete(action);
      }
    }
    const list = sections.get(row.section) ?? [];
    list.push(row);
    sections.set(row.section, list);
  }

  return {
    columns,
    sections: [...sections.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, list]) => ({
        name,
        rows: list.sort((a, b) => a.label.localeCompare(b.label)),
      })),
  };
}

/** Rows whose resource, section or permission names match the search. */
export function filterGrid(
  model: PermissionGridModel,
  search: string,
): GridSection[] {
  const q = search.trim().toLowerCase();
  if (!q) return model.sections;
  return model.sections
    .map((section) => ({
      name: section.name,
      rows: section.name.toLowerCase().includes(q)
        ? section.rows
        : section.rows.filter(
            (row) =>
              row.label.toLowerCase().includes(q) ||
              row.all.some((p) => p.permission_name.toLowerCase().includes(q)),
          ),
    }))
    .filter((section) => section.rows.length > 0);
}

/** Checkbox state for a set of permissions. */
export function checkState(items: PermissionItem[]): boolean | "indeterminate" {
  if (items.length === 0) return false;
  const on = items.filter((p) => p.is_allowed).length;
  if (on === 0) return false;
  return on === items.length ? true : "indeterminate";
}

/** Short summary of granted permissions per section, for tables. */
export function summarizeGranted(permissions: PermissionItem[]): {
  count: number;
  sections: { name: string; count: number }[];
} {
  const granted = permissions.filter((p) => p.is_allowed !== false);
  const bySection = new Map<string, number>();
  for (const p of granted) {
    const name =
      p.module_name?.trim() || splitPermission(p.permission_name).resource;
    bySection.set(name, (bySection.get(name) ?? 0) + 1);
  }
  return {
    count: granted.length,
    sections: [...bySection.entries()]
      .map(([name, count]) => ({ name: humanize(name), count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
  };
}
