"use client";

import {
  Button,
  DataTable,
  FilterBar,
  TableSkeleton,
  confirmDialog,
} from "@altrex/ui";
import { KeyRound, Plus, Shield, Trash2, UserPlus, UserX } from "lucide-react";
import { useMemo, useState } from "react";
import { RolePermissionsDialog } from "../../permissions/components/RolePermissionSummary";
import { UserPermissionMatrixModal } from "../../permissions/components/UserPermissionMatrixModal";
import { useRoles } from "../../roles/api";
import { useDeleteUser, useUsers } from "../api";
import type { User } from "../schema";
import { ChangePasswordModal } from "./ChangePasswordModal";
import { UserFormDrawer } from "./UserFormDrawer";

import { Select } from "@/components/shared/Select";

const getFirstName = (u: User) => u.firstName ?? u.first_name ?? "";
const getLastName = (u: User) => u.lastName ?? u.last_name ?? "";
const getRoleId = (u: User) => u.roleId ?? u.role_id;
const getUserId = (u: User) => u.user_id ?? u.id;

export function UserList() {
  const [search, setSearch] = useState("");
  const [activeUser, setActiveUser] = useState<User | null>(null);
  const [isOpenDrawer, setIsOpenDrawer] = useState(false);
  const [isOpenPasswordModal, setIsOpenPasswordModal] = useState(false);
  const [activePermissionUser, setActivePermissionUser] = useState<User | null>(
    null,
  );

  const { data: responseData, isLoading, error } = useUsers();
  const users: User[] = Array.isArray(responseData)
    ? responseData
    : ((responseData as any)?.users ?? (responseData as any)?.data ?? []);
  const { mutate: deleteUser, isPending: isDeleting } = useDeleteUser();

  // Filter status state
  const [statusFilter, setStatusFilter] = useState<string>("all");
  // User whose role permissions are shown read-only (row click / role chip).
  const [roleViewUser, setRoleViewUser] = useState<User | null>(null);
  const { data: rolesData } = useRoles();
  const roleNames = useMemo(() => {
    const list: { role_id?: number; role_name?: string }[] = Array.isArray(
      rolesData,
    )
      ? rolesData
      : ((rolesData as any)?.roles ?? (rolesData as any)?.data ?? []);
    return new Map(list.map((r) => [String(r.role_id), r.role_name ?? ""]));
  }, [rolesData]);
  const roleNameOf = (u: User) => {
    const id = getRoleId(u);
    return (
      u.role_name ||
      (id != null ? roleNames.get(String(id)) : undefined) ||
      (id != null ? `Role #${id}` : "")
    );
  };

  const filtered = useMemo(() => {
    return users.filter((u) => {
      const fn = getFirstName(u);
      const ln = getLastName(u);
      const matchSearch =
        !search.trim() ||
        fn.toLowerCase().includes(search.toLowerCase()) ||
        ln.toLowerCase().includes(search.toLowerCase()) ||
        u.email?.toLowerCase().includes(search.toLowerCase()) ||
        u.phone?.toLowerCase().includes(search.toLowerCase());

      const matchStatus = statusFilter === "all" || u.status === statusFilter;

      return matchSearch && matchStatus;
    });
  }, [users, search, statusFilter]);

  // Single-pass statistics calculation inside useMemo
  // Replaces 3 separate inline passes (.filter, .filter, .map+.filter) in render body,
  // preventing redundant $O(N)$ traversals and array allocations on every keystroke or state update.
  const { activeCount, inactiveCount, uniqueRolesCount } = useMemo(() => {
    let active = 0;
    let inactive = 0;
    const rolesSet = new Set<unknown>();
    for (const u of users) {
      if (u.status === "active") active++;
      if (u.status === "inactive") inactive++;
      const roleId = getRoleId(u);
      if (roleId) rolesSet.add(roleId);
    }
    return {
      activeCount: active,
      inactiveCount: inactive,
      uniqueRolesCount: rolesSet.size,
    };
  }, [users]);

  const getInitials = (firstName: string, lastName?: string) => {
    const f = firstName?.[0] || "";
    const l = lastName?.[0] || "";
    return (f + l).toUpperCase() || "U";
  };

  const getAvatarBg = (name: string) => {
    const colors = [
      "linear-gradient(135deg, #3b82f6, #1d4ed8)",
      "linear-gradient(135deg, #10b981, #047857)",
      "linear-gradient(135deg, #8b5cf6, #6d28d9)",
      "linear-gradient(135deg, #f59e0b, #b45309)",
      "linear-gradient(135deg, #ec4899, #be185d)",
    ];
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash += name.charCodeAt(i);
    return colors[hash % colors.length];
  };

  const columns = [
    {
      key: "firstName" as const,
      label: "User",
      render: (u: User) => {
        const fn = getFirstName(u);
        const ln = getLastName(u);
        const fullName = `${fn} ${ln}`.trim() || u.email;
        return (
          <div
            style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}
          >
            <div
              style={{
                width: "min(100%, 2.25rem)",
                height: "2.25rem",
                borderRadius: "50%",
                background: getAvatarBg(fullName),
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 700,
                fontSize: "0.875rem",
                flexShrink: 0,
                boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
              }}
            >
              {getInitials(fn, ln)}
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontWeight: 600,
                  color: "var(--altrex-text)",
                  fontSize: "0.9375rem",
                }}
              >
                {fullName}
              </span>
              <span
                style={{ fontSize: "0.8125rem", color: "var(--altrex-muted)" }}
              >
                {u.email}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: "role_name" as const,
      label: "Role",
      render: (u: User) => {
        const name = roleNameOf(u);
        if (!name) {
          return <span style={{ color: "var(--altrex-muted)" }}>No role</span>;
        }
        return (
          <button
            type="button"
            className="user-role-chip"
            onClick={() => setRoleViewUser(u)}
            title="Show this role's permissions"
          >
            <Shield size={12} />
            {name}
          </button>
        );
      },
    },
    {
      key: "status" as const,
      label: "Status",
      render: (u: User) => (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.375rem",
            padding: "0.1875rem 0.625rem",
            borderRadius: "0.75rem",
            fontSize: "0.8125rem",
            fontWeight: 600,
            background:
              u.status === "active"
                ? "rgba(16, 185, 129, 0.12)"
                : "rgba(100, 116, 139, 0.12)",
            color: u.status === "active" ? "#10b981" : "var(--altrex-muted)",
          }}
        >
          <span
            style={{
              width: "min(100%, 0.375rem)",
              height: "0.375rem",
              borderRadius: "50%",
              backgroundColor: u.status === "active" ? "#10b981" : "#94a3b8",
            }}
          />
          {u.status === "active" ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      key: "phone" as const,
      label: "Phone",
      render: (u: User) => (
        <span style={{ fontSize: "0.875rem", color: "var(--altrex-text)" }}>
          {u.phone || "—"}
        </span>
      ),
    },
    {
      key: "user_id" as const,
      label: "Actions",
      render: (u: User) => {
        const userId = getUserId(u)?.toString() ?? "";
        const fn = getFirstName(u);
        return (
          <div
            className="altrex-row-actions"
            style={{ display: "flex", gap: "0.5rem" }}
          >
            <Button
              variant="outline"
              onClick={() => {
                setActiveUser(u);
                setIsOpenDrawer(true);
              }}
              style={{ fontSize: "0.8125rem", padding: "0.25rem 0.625rem" }}
            >
              Edit
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setActivePermissionUser(u);
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.3125rem",
                fontSize: "0.8125rem",
                padding: "0.25rem 0.625rem",
              }}
            >
              <Shield size={13} />
              Permissions
            </Button>
            <Button
              variant="outline"
              onClick={async () => {
                if (
                  await confirmDialog({
                    title: `Are you sure you want to delete user ${fn || u.email}?`,
                    destructive: true,
                  })
                ) {
                  deleteUser(userId);
                }
              }}
              disabled={isDeleting}
              style={{
                color: "var(--altrex-danger-text)",
                borderColor: "rgba(220, 38, 38, 0.2)",
                fontSize: "0.8125rem",
                padding: "0.25rem 0.625rem",
              }}
            >
              <Trash2 size={13} />
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <>
      <div className="altrex-page-header">
        <div>
          <span className="altrex-eyebrow">Enterprise Access</span>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0 }}>
            User Management
          </h1>
          <p
            style={{
              margin: "0.25rem 0 0",
              color: "var(--altrex-muted)",
              fontSize: "0.9375rem",
            }}
          >
            Manage user accounts, credentials, status, and custom security
            roles.
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
          <Button
            variant="outline"
            onClick={() => setIsOpenPasswordModal(true)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.375rem",
            }}
          >
            <KeyRound size={15} />
            Change Password
          </Button>
          <Button
            onClick={() => {
              setActiveUser(null);
              setIsOpenDrawer(true);
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.375rem",
            }}
          >
            <Plus size={16} />
            Add User
          </Button>
        </div>
      </div>

      {/* KPI Cards Summary */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 13.75rem), 1fr))",
          gap: "1rem",
          marginBottom: "1.5rem",
        }}
      >
        <div
          className="altrex-detail-card"
          style={{
            padding: "1rem 1.25rem",
            display: "flex",
            alignItems: "center",
            gap: "1rem",
          }}
        >
          <div
            style={{
              width: "min(100%, 2.625rem)",
              height: "2.625rem",
              borderRadius: "0.625rem",
              background: "rgba(37, 99, 235, 0.1)",
              color: "var(--altrex-primary)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <UserPlus size={20} />
          </div>
          <div>
            <div
              style={{
                fontSize: "0.8125rem",
                color: "var(--altrex-muted)",
                fontWeight: 600,
              }}
            >
              TOTAL USERS
            </div>
            <div
              style={{
                fontSize: "1.375rem",
                fontWeight: 700,
                color: "var(--altrex-text)",
              }}
            >
              {users.length}
            </div>
          </div>
        </div>

        <div
          className="altrex-detail-card"
          style={{
            padding: "1rem 1.25rem",
            display: "flex",
            alignItems: "center",
            gap: "1rem",
          }}
        >
          <div
            style={{
              width: "min(100%, 2.625rem)",
              height: "2.625rem",
              borderRadius: "0.625rem",
              background: "rgba(16, 185, 129, 0.1)",
              color: "#10b981",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Shield size={20} />
          </div>
          <div>
            <div
              style={{
                fontSize: "0.8125rem",
                color: "var(--altrex-muted)",
                fontWeight: 600,
              }}
            >
              ACTIVE USERS
            </div>
            <div
              style={{
                fontSize: "1.375rem",
                fontWeight: 700,
                color: "var(--altrex-text)",
              }}
            >
              {activeCount}
            </div>
          </div>
        </div>

        <div
          className="altrex-detail-card"
          style={{
            padding: "1rem 1.25rem",
            display: "flex",
            alignItems: "center",
            gap: "1rem",
          }}
        >
          <div
            style={{
              width: "min(100%, 2.625rem)",
              height: "2.625rem",
              borderRadius: "0.625rem",
              background: "rgba(239, 68, 68, 0.1)",
              color: "#ef4444",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <UserX size={20} />
          </div>
          <div>
            <div
              style={{
                fontSize: "0.8125rem",
                color: "var(--altrex-muted)",
                fontWeight: 600,
              }}
            >
              INACTIVE USERS
            </div>
            <div
              style={{
                fontSize: "1.375rem",
                fontWeight: 700,
                color: "var(--altrex-text)",
              }}
            >
              {inactiveCount}
            </div>
          </div>
        </div>

        <div
          className="altrex-detail-card"
          style={{
            padding: "1rem 1.25rem",
            display: "flex",
            alignItems: "center",
            gap: "1rem",
          }}
        >
          <div
            style={{
              width: "min(100%, 2.625rem)",
              height: "2.625rem",
              borderRadius: "0.625rem",
              background: "rgba(139, 92, 246, 0.1)",
              color: "#8b5cf6",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <KeyRound size={20} />
          </div>
          <div>
            <div
              style={{
                fontSize: "0.8125rem",
                color: "var(--altrex-muted)",
                fontWeight: 600,
              }}
            >
              ROLES ASSIGNED
            </div>
            <div
              style={{
                fontSize: "1.375rem",
                fontWeight: 700,
                color: "var(--altrex-text)",
              }}
            >
              {uniqueRolesCount}
            </div>
          </div>
        </div>
      </div>

      <FilterBar>
        <div style={{ display: "flex", gap: "0.75rem", width: "100%" }}>
          <input
            className="altrex-input"
            placeholder="Search by name, email, phone..."
            aria-label="Search users by name, email, or phone"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: "min(100%, 20rem)" }}
          />
          <Select
            className="altrex-input altrex-select"
            aria-label="Filter users by account status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ width: "min(100%, 10rem)" }}
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </Select>
        </div>
      </FilterBar>

      {isLoading ? (
        <TableSkeleton columns={columns.length} message="Loading users..." />
      ) : error ? (
        <div className="altrex-table-state altrex-table-state-error">
          Failed to load users from the server.
        </div>
      ) : (
        <DataTable
          defaultSort={{ key: "firstName", dir: "asc" }}
          columns={columns.map((c) => ({
            key: c.key,
            label: c.label,
            ...(c.render ? { render: c.render } : {}),
          }))}
          data={filtered}
          rowKey={(u, idx) => getUserId(u) ?? idx}
          onRowClick={(u) => getRoleId(u) != null && setRoleViewUser(u)}
          rowTitle="Show this user's role permissions"
        />
      )}

      {isOpenDrawer && (
        <UserFormDrawer
          user={activeUser}
          onClose={() => {
            setIsOpenDrawer(false);
            setActiveUser(null);
          }}
        />
      )}

      {isOpenPasswordModal && (
        <ChangePasswordModal onClose={() => setIsOpenPasswordModal(false)} />
      )}

      {roleViewUser && getRoleId(roleViewUser) != null && (
        <RolePermissionsDialog
          roleId={String(getRoleId(roleViewUser))}
          roleName={roleNameOf(roleViewUser)}
          subtitle={`${
            `${getFirstName(roleViewUser)} ${getLastName(roleViewUser)}`.trim() ||
            roleViewUser.email
          } has these permissions through the ${roleNameOf(roleViewUser)} role. User-specific overrides are under Permissions.`}
          onClose={() => setRoleViewUser(null)}
        />
      )}

      {activePermissionUser && (
        <UserPermissionMatrixModal
          userId={(getUserId(activePermissionUser) ?? "").toString()}
          userName={
            `${getFirstName(activePermissionUser)} ${getLastName(activePermissionUser)}`.trim() ||
            activePermissionUser.email
          }
          roleId={(getRoleId(activePermissionUser) ?? "").toString()}
          onClose={() => {
            setActivePermissionUser(null);
          }}
        />
      )}
    </>
  );
}
