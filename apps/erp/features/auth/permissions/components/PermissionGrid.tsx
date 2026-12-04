"use client";

import { Checkbox } from "@altrex/ui";
import { ChevronRight, ListChecks, Search, ShieldCheck } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import type { PermissionItem } from "../api";
import { buildPermissionGrid, checkState, filterGrid, humanize } from "../grid";
import { buildPermissionTree } from "../nav-tree";

type Props = {
  permissions: PermissionItem[];
  /** Omit for a read-only grid. */
  onChange?: (next: PermissionItem[]) => void;
  /** Only show rows with at least one granted permission (read-only use). */
  grantedOnly?: boolean;
};

/**
 * Permission editor laid out like the app: a sidebar of the app's sections
 * (Sales, HRMS …) that open to their pages, beside a modules × actions
 * grid. Picking a section shows all its permissions, picking a page only
 * that page's. Row, column and section checkboxes grant or clear
 * everything they cover.
 */
const ALL = "__all";
const GRANTED = "__granted";

const countLabel = (items: PermissionItem[], grantedOnly?: boolean) => {
  const on = items.filter((p) => p.is_allowed).length;
  return {
    on,
    text: grantedOnly ? String(items.length) : `${on}/${items.length}`,
  };
};

export function PermissionGrid({ permissions, onChange, grantedOnly }: Props) {
  const [search, setSearch] = useState("");
  // ALL, GRANTED, a section id, or "section/page".
  const [selected, setSelected] = useState(ALL);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  // Names granted when Given permissions was opened, so unticking one there
  // does not make its row vanish under the cursor.
  const [grantedSnapshot, setGrantedSnapshot] = useState<Set<string>>(
    () => new Set(),
  );
  const readOnly = !onChange;

  const base = useMemo(
    () => (grantedOnly ? permissions.filter((p) => p.is_allowed) : permissions),
    [permissions, grantedOnly],
  );
  const tree = useMemo(() => buildPermissionTree(base), [base]);

  const [sectionId, pageId] = selected.split("/");
  const navSection = tree.find((s) => s.id === sectionId);
  const navPage = pageId
    ? navSection?.children.find((c) => c.id === pageId)
    : undefined;
  // A selection that no longer exists falls back to everything.
  const activeKey =
    selected === GRANTED || (navSection && (!pageId || navPage))
      ? selected
      : ALL;

  const selectedPermissions = useMemo(() => {
    if (activeKey === ALL) return base;
    if (activeKey === GRANTED) {
      return base.filter((p) => grantedSnapshot.has(p.permission_name));
    }
    // Re-read from base so edits show up in the current view.
    const names = new Set(
      (navPage ?? navSection)?.permissions.map((p) => p.permission_name),
    );
    return base.filter((p) => names.has(p.permission_name));
  }, [base, activeKey, grantedSnapshot, navPage, navSection]);

  const model = useMemo(
    () => buildPermissionGrid(selectedPermissions),
    [selectedPermissions],
  );
  const sections = useMemo(() => filterGrid(model, search), [model, search]);
  const visible = useMemo(
    () => sections.flatMap((s) => s.rows.flatMap((r) => r.all)),
    [sections],
  );

  const select = (key: string) => {
    if (key === GRANTED) {
      setGrantedSnapshot(
        new Set(
          permissions.filter((p) => p.is_allowed).map((p) => p.permission_name),
        ),
      );
    }
    setSelected(key);
  };

  /** A section click shows all of it and opens or closes its pages. */
  const clickSection = (id: string) => {
    const isOpen = expanded.has(id);
    const next = new Set(expanded);
    if (isOpen && activeKey === id) next.delete(id);
    else next.add(id);
    setExpanded(next);
    select(id);
  };

  const viewTitle =
    activeKey === ALL
      ? grantedOnly
        ? "All granted permissions"
        : "All permissions"
      : activeKey === GRANTED
        ? "Given permissions"
        : navPage
          ? `${navSection?.label} › ${navPage.label}`
          : (navSection?.label ?? "");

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
  const narrowed = Boolean(search) || activeKey !== ALL;
  const allCount = countLabel(base, grantedOnly);

  return (
    <div className="perm-layout">
      <nav className="perm-nav" aria-label="Permission sections">
        <button
          type="button"
          className={`altrex-nav-parent-btn ${
            activeKey === ALL ? "altrex-nav-parent-active" : ""
          }`}
          onClick={() => select(ALL)}
          aria-current={activeKey === ALL ? "true" : undefined}
        >
          <ListChecks size={18} style={{ flexShrink: 0 }} />
          <span>{grantedOnly ? "All granted" : "All permissions"}</span>
          <span className="perm-nav-count">{allCount.text}</span>
        </button>
        {!grantedOnly && (
          <button
            type="button"
            className={`altrex-nav-parent-btn ${
              activeKey === GRANTED ? "altrex-nav-parent-active" : ""
            }`}
            onClick={() => select(GRANTED)}
            aria-current={activeKey === GRANTED ? "true" : undefined}
          >
            <ShieldCheck size={18} style={{ flexShrink: 0 }} />
            <span>Given permissions</span>
            <span className="perm-nav-count perm-nav-count-on">{granted}</span>
          </button>
        )}
        <div className="perm-nav-divider" aria-hidden="true" />
        {tree.map((s) => {
          const Icon = s.icon;
          const open = expanded.has(s.id);
          const count = countLabel(s.permissions, grantedOnly);
          return (
            <div key={s.id} className="altrex-nav-group">
              <button
                type="button"
                className={`altrex-nav-parent-btn ${
                  activeKey === s.id ? "altrex-nav-parent-active" : ""
                }`}
                onClick={() => clickSection(s.id)}
                aria-expanded={open}
                aria-current={activeKey === s.id ? "true" : undefined}
              >
                <Icon size={18} style={{ flexShrink: 0 }} />
                <span className="perm-nav-label">{s.label}</span>
                <span
                  className={
                    count.on > 0 && !grantedOnly
                      ? "perm-nav-count perm-nav-count-on"
                      : "perm-nav-count"
                  }
                >
                  {count.text}
                </span>
                <ChevronRight
                  size={15}
                  className={`altrex-nav-chevron perm-nav-chevron ${
                    open ? "altrex-nav-chevron-rotated" : ""
                  }`}
                />
              </button>
              {open && (
                <div className="altrex-nav-children">
                  {s.children.map((child) => {
                    const key = `${s.id}/${child.id}`;
                    const ChildIcon = child.icon;
                    const childCount = countLabel(
                      child.permissions,
                      grantedOnly,
                    );
                    return (
                      <button
                        key={child.id}
                        type="button"
                        className={`altrex-nav-child-link perm-nav-child ${
                          activeKey === key ? "altrex-nav-child-active" : ""
                        }`}
                        onClick={() => select(key)}
                        aria-current={activeKey === key ? "true" : undefined}
                      >
                        {ChildIcon && (
                          <ChildIcon size={14} style={{ flexShrink: 0 }} />
                        )}
                        <span className="perm-nav-label">{child.label}</span>
                        <span className="perm-nav-count">
                          {childCount.text}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <section className="perm-grid perm-grid-panel" aria-label={viewTitle}>
        <h3 className="perm-grid-title">{viewTitle}</h3>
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
                    {activeKey === GRANTED || grantedOnly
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
      </section>
    </div>
  );
}
