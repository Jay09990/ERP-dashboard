"use client";

import { Checkbox, Tabs, TabsContent, TabsList, TabsTrigger } from "@altrex/ui";
import { Search } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import type { PermissionItem } from "../api";
import { buildPermissionGrid, checkState, filterGrid, humanize } from "../grid";

type Props = {
  permissions: PermissionItem[];
  /** Omit for a read-only grid. */
  onChange?: (next: PermissionItem[]) => void;
  /** Only show rows with at least one granted permission (read-only use). */
  grantedOnly?: boolean;
};

/**
 * Modules × actions grid. Each row is a resource (Lead, Bank, Credit note);
 * each column an action (view, create, update, delete …). Row, column and
 * section checkboxes grant or clear everything they cover.
 */
const ALL_TAB = "__all";
const GRANTED_TAB = "__granted";

const sectionOf = (p: PermissionItem) => p.module_name?.trim() || "General";

export function PermissionGrid({ permissions, onChange, grantedOnly }: Props) {
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState(ALL_TAB);
  // Names granted when the Granted tab was opened, so unticking one there
  // does not make its row vanish under the cursor.
  const [grantedSnapshot, setGrantedSnapshot] = useState<Set<string>>(
    () => new Set(),
  );
  const readOnly = !onChange;

  const base = useMemo(
    () => (grantedOnly ? permissions.filter((p) => p.is_allowed) : permissions),
    [permissions, grantedOnly],
  );

  /** One tab per module, with granted/total counts. */
  const moduleTabs = useMemo(() => {
    const counts = new Map<string, { on: number; total: number }>();
    for (const p of base) {
      const name = sectionOf(p);
      const c = counts.get(name) ?? { on: 0, total: 0 };
      c.total += 1;
      if (p.is_allowed) c.on += 1;
      counts.set(name, c);
    }
    return [...counts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, c]) => ({ name, ...c }));
  }, [base]);

  // A module tab that no longer exists (e.g. after a search) falls back.
  const activeTab =
    tab === ALL_TAB ||
    tab === GRANTED_TAB ||
    moduleTabs.some((m) => m.name === tab)
      ? tab
      : ALL_TAB;

  const tabPermissions = useMemo(() => {
    if (activeTab === ALL_TAB) return base;
    if (activeTab === GRANTED_TAB) {
      return base.filter((p) => grantedSnapshot.has(p.permission_name));
    }
    return base.filter((p) => sectionOf(p) === activeTab);
  }, [base, activeTab, grantedSnapshot]);

  const model = useMemo(
    () => buildPermissionGrid(tabPermissions),
    [tabPermissions],
  );

  const changeTab = (next: string) => {
    if (next === GRANTED_TAB) {
      setGrantedSnapshot(
        new Set(
          permissions.filter((p) => p.is_allowed).map((p) => p.permission_name),
        ),
      );
    }
    setTab(next);
  };
  const sections = useMemo(() => filterGrid(model, search), [model, search]);
  const visible = useMemo(
    () => sections.flatMap((s) => s.rows.flatMap((r) => r.all)),
    [sections],
  );

  const setAllowed = (items: PermissionItem[], allowed: boolean) => {
    if (!onChange) return;
    const names = new Set(items.map((p) => p.permission_name));
    onChange(
      permissions.map((p) =>
        names.has(p.permission_name)
          ? {
              ...p,
              is_allowed: allowed,
              // A changed permission is the user's own, not the role's.
              ...(p.inherited ? { inherited: false } : {}),
            }
          : p,
      ),
    );
  };

  const toggleGroup = (items: PermissionItem[]) =>
    setAllowed(items, checkState(items) !== true);

  const columnItems = (action: string) =>
    sections.flatMap((s) =>
      s.rows.flatMap((r) => {
        const cell = r.cells.get(action);
        return cell ? [cell] : [];
      }),
    );

  const granted = permissions.filter((p) => p.is_allowed).length;
  const narrowed = Boolean(search) || activeTab !== ALL_TAB;

  return (
    <Tabs value={activeTab} onValueChange={changeTab} className="perm-grid">
      <TabsList className="perm-tabs" aria-label="Permission modules">
        <TabsTrigger value={ALL_TAB}>
          {grantedOnly ? "All granted" : "All permissions"}
          <span className="perm-tab-count">
            {grantedOnly ? base.length : `${granted}/${permissions.length}`}
          </span>
        </TabsTrigger>
        {!grantedOnly && (
          <TabsTrigger value={GRANTED_TAB}>
            Granted
            <span className="perm-tab-count perm-tab-count-on">{granted}</span>
          </TabsTrigger>
        )}
        <span className="perm-tabs-divider" aria-hidden="true" />
        {moduleTabs.map((m) => (
          <TabsTrigger key={m.name} value={m.name}>
            {humanize(m.name)}
            <span
              className={
                m.on > 0 ? "perm-tab-count perm-tab-count-on" : "perm-tab-count"
              }
            >
              {grantedOnly ? m.total : `${m.on}/${m.total}`}
            </span>
          </TabsTrigger>
        ))}
      </TabsList>

      <TabsContent value={activeTab} className="perm-grid-panel">
        <div className="perm-grid-toolbar">
          <div className="perm-grid-search">
            <Search size={15} aria-hidden="true" />
            <input
              className="altrex-input"
              placeholder="Search modules or permissions…"
              aria-label="Search permissions"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {!readOnly && (
            <div className="perm-grid-bulk">
              <button type="button" onClick={() => setAllowed(visible, true)}>
                Grant {narrowed ? "shown" : "all"}
              </button>
              <button type="button" onClick={() => setAllowed(visible, false)}>
                Clear {narrowed ? "shown" : "all"}
              </button>
            </div>
          )}
          <span className="perm-grid-count">
            <strong>{granted}</strong> of {permissions.length} granted
          </span>
        </div>

        <div className="perm-grid-scroll">
          <table className="perm-grid-table">
            <thead>
              <tr>
                <th className="perm-grid-resource" scope="col">
                  Module
                </th>
                {!readOnly && (
                  <th scope="col" className="perm-grid-all">
                    All
                  </th>
                )}
                {model.columns.map((action) => {
                  const items = columnItems(action);
                  return (
                    <th key={action} scope="col">
                      <span className="perm-grid-col">
                        {!readOnly && (
                          <Checkbox
                            checked={checkState(items)}
                            disabled={items.length === 0}
                            onCheckedChange={() => toggleGroup(items)}
                            aria-label={`All ${action} permissions`}
                          />
                        )}
                        {humanize(action)}
                      </span>
                    </th>
                  );
                })}
                <th scope="col">Other</th>
              </tr>
            </thead>
            <tbody>
              {sections.length === 0 && (
                <tr>
                  <td
                    colSpan={model.columns.length + (readOnly ? 2 : 3)}
                    className="perm-grid-empty"
                  >
                    {activeTab === GRANTED_TAB || grantedOnly
                      ? "No permissions granted yet."
                      : "No permissions match."}
                  </td>
                </tr>
              )}
              {sections.map((section) => {
                const sectionItems = section.rows.flatMap((r) => r.all);
                const sectionOn = sectionItems.filter(
                  (p) => p.is_allowed,
                ).length;
                return (
                  <Fragment key={section.name}>
                    <tr className="perm-grid-section">
                      <th
                        scope="rowgroup"
                        colSpan={model.columns.length + (readOnly ? 2 : 3)}
                      >
                        <span className="perm-grid-section-name">
                          {!readOnly && (
                            <Checkbox
                              checked={checkState(sectionItems)}
                              onCheckedChange={() => toggleGroup(sectionItems)}
                              aria-label={`All ${section.name} permissions`}
                            />
                          )}
                          {humanize(section.name)}
                          <span className="perm-grid-badge">
                            {sectionOn}/{sectionItems.length}
                          </span>
                        </span>
                      </th>
                    </tr>
                    {section.rows.map((row) => (
                      <tr key={`${section.name}-${row.key}`}>
                        <th scope="row" className="perm-grid-resource">
                          {row.label}
                        </th>
                        {!readOnly && (
                          <td className="perm-grid-all">
                            <Checkbox
                              checked={checkState(row.all)}
                              onCheckedChange={() => toggleGroup(row.all)}
                              aria-label={`All ${row.label} permissions`}
                            />
                          </td>
                        )}
                        {model.columns.map((action) => {
                          const cell = row.cells.get(action);
                          if (!cell) {
                            return (
                              <td key={action} className="perm-grid-none">
                                —
                              </td>
                            );
                          }
                          return (
                            <td key={action}>
                              {readOnly ? (
                                <span
                                  className={
                                    cell.is_allowed
                                      ? "perm-grid-yes"
                                      : "perm-grid-no"
                                  }
                                  title={cell.permission_name}
                                >
                                  {cell.is_allowed ? "✓" : "·"}
                                </span>
                              ) : (
                                <Checkbox
                                  className={
                                    cell.inherited
                                      ? "perm-cell-inherited"
                                      : undefined
                                  }
                                  checked={cell.is_allowed}
                                  onCheckedChange={() =>
                                    setAllowed([cell], !cell.is_allowed)
                                  }
                                  aria-label={cell.permission_name}
                                  title={cell.permission_name}
                                />
                              )}
                            </td>
                          );
                        })}
                        <td className="perm-grid-extra">
                          {row.extra.length === 0
                            ? null
                            : row.extra.map((p) => (
                                <button
                                  key={p.permission_name}
                                  type="button"
                                  disabled={readOnly}
                                  className={
                                    p.is_allowed
                                      ? "perm-chip perm-chip-on"
                                      : "perm-chip"
                                  }
                                  onClick={() => setAllowed([p], !p.is_allowed)}
                                  title={p.permission_name}
                                  aria-pressed={p.is_allowed}
                                >
                                  {humanize(
                                    p.permission_name.slice(
                                      p.permission_name.indexOf(":") + 1,
                                    ),
                                  )}
                                </button>
                              ))}
                        </td>
                      </tr>
                    ))}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </TabsContent>
    </Tabs>
  );
}
