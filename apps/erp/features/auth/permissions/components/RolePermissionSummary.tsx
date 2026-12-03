"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  LoadingState,
} from "@altrex/ui";
import { useMemo } from "react";
import { useRolePermissions } from "../api";
import type { PermissionItem } from "../api";
import { summarizeGranted } from "../grid";
import { PermissionGrid } from "./PermissionGrid";

const MAX_CHIPS = 3;

/** "13 permissions · CRM 9 · Dashboard 1 +2" for a role, in a table cell. */
export function RolePermissionSummary({
  roleId,
  onOpen,
}: {
  roleId: string;
  onOpen?: () => void;
}) {
  const { data, isLoading, error } = useRolePermissions(roleId);
  const summary = useMemo(
    () => summarizeGranted((data ?? []) as PermissionItem[]),
    [data],
  );

  if (isLoading) {
    return <span className="role-perm-muted">Loading…</span>;
  }
  if (error) {
    return <span className="role-perm-muted">Unavailable</span>;
  }
  if (summary.count === 0) {
    return <span className="role-perm-muted">No permissions</span>;
  }

  const shown = summary.sections.slice(0, MAX_CHIPS);
  const more = summary.sections.length - shown.length;
  const content = (
    <>
      <strong className="role-perm-count">{summary.count}</strong>
      <span className="role-perm-label">
        permission{summary.count === 1 ? "" : "s"}
      </span>
      {shown.map((s) => (
        <span key={s.name} className="role-perm-chip">
          {s.name} <b>{s.count}</b>
        </span>
      ))}
      {more > 0 && <span className="role-perm-chip">+{more} more</span>}
    </>
  );

  return onOpen ? (
    <button
      type="button"
      className="role-perm-summary"
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      title="Show permissions"
    >
      {content}
    </button>
  ) : (
    <span className="role-perm-summary">{content}</span>
  );
}

/** Read-only view of what a role allows (used from the users table). */
export function RolePermissionsDialog({
  roleId,
  roleName,
  subtitle,
  onClose,
}: {
  roleId: string;
  roleName: string;
  subtitle?: string;
  onClose: () => void;
}) {
  const { data, isLoading, error } = useRolePermissions(roleId);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[960px]">
        <DialogHeader>
          <DialogTitle>{roleName} permissions</DialogTitle>
          <DialogDescription>
            {subtitle ?? "What this role is allowed to do."}
          </DialogDescription>
        </DialogHeader>
        {isLoading ? (
          <LoadingState message="Loading permissions..." />
        ) : error ? (
          <p className="role-perm-muted">
            Could not load this role's permissions.
          </p>
        ) : (
          <PermissionGrid
            permissions={(data ?? []) as PermissionItem[]}
            grantedOnly
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
