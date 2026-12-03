"use client";

import { Checkbox } from "@altrex/ui";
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
export function PermissionGrid({ permissions, onChange, grantedOnly }: Props) {
  const [search, setSearch] = useState("");
  const readOnly = !onChange;

  const model = useMemo(
    () =>
      buildPermissionGrid(
        grantedOnly ? permissions.filter((p) => p.is_allowed) : permissions,
      ),
    [permissions, grantedOnly],
  );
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

  return (
    <div className="perm-grid">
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
              Grant {search ? "shown" : "all"}
            </button>
            <button type="button" onClick={() => setAllowed(visible, false)}>
              Clear {search ? "shown" : "all"}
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
                  {grantedOnly
                    ? "No permissions granted."
                    : "No permissions match."}
                </td>
              </tr>
            )}
            {sections.map((section) => {
              const sectionItems = section.rows.flatMap((r) => r.all);
              const sectionOn = sectionItems.filter((p) => p.is_allowed).length;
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
    </div>
  );
}
