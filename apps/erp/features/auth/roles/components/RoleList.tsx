"use client";

import {
  Button,
  DataTable,
  FilterBar,
  TableSkeleton,
  confirmDialog,
} from "@altrex/ui";
import { Lock, Plus, Settings, Shield, Trash2, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { PermissionMatrixModal } from "../../permissions/components/PermissionMatrixModal";
import { RolePermissionSummary } from "../../permissions/components/RolePermissionSummary";
import { useDeleteRole, useRoles } from "../api";
import type { Role } from "../schema";
import { RoleFormModal } from "./RoleFormModal";

const ROLE_COLORS = [
  { bg: "rgba(37, 99, 235, 0.12)", text: "#2563eb" },
  { bg: "rgba(16, 185, 129, 0.12)", text: "#10b981" },
  { bg: "rgba(139, 92, 246, 0.12)", text: "#8b5cf6" },
  { bg: "rgba(245, 158, 11, 0.12)", text: "#f59e0b" },
  { bg: "rgba(236, 72, 153, 0.12)", text: "#ec4899" },
];

function getRoleColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash += name.charCodeAt(i);
  return ROLE_COLORS[hash % ROLE_COLORS.length];
}

export function RoleList() {
  const [search, setSearch] = useState("");
  const [activeRole, setActiveRole] = useState<Role | null>(null);
  const [isOpenModal, setIsOpenModal] = useState(false);
  const [activePermissionRole, setActivePermissionRole] = useState<Role | null>(
    null,
  );

  const { data: responseData, isLoading, error } = useRoles();
  const roles: Role[] = Array.isArray(responseData)
    ? responseData
    : ((responseData as any)?.roles ?? (responseData as any)?.data ?? []);
  const { mutate: deleteRole, isPending: isDeleting } = useDeleteRole();

  const filtered = useMemo(
    () =>
      search.trim()
        ? roles.filter(
            (r) =>
              r.role_name?.toLowerCase().includes(search.toLowerCase()) ||
              r.description?.toLowerCase().includes(search.toLowerCase()),
          )
        : roles,
    [roles, search],
  );

  const columns = [
    {
      key: "role_name" as const,
      label: "Role",
      render: (r: Role) => {
        const color = getRoleColor(r.role_name);
        return (
          <div
            style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}
          >
            <div
              style={{
                width: "min(100%, 2.25rem)",
                height: "2.25rem",
                borderRadius: "0.625rem",
                background: color.bg,
                color: color.text,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Shield size={17} />
            </div>
            <div>
              <div
                style={{
                  fontWeight: 600,
                  color: "var(--altrex-text)",
                  fontSize: "0.9375rem",
                }}
              >
                {r.role_name}
              </div>
              {r.description && (
                <div
                  style={{
                    fontSize: "0.8125rem",
                    color: "var(--altrex-muted)",
                    marginTop: "2px",
                  }}
                >
                  {r.description}
                </div>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: "description" as const,
      label: "Permissions",
      render: (r: Role) => (
        <RolePermissionSummary
          roleId={r.role_id.toString()}
          onOpen={() => setActivePermissionRole(r)}
        />
      ),
    },
    {
      key: "role_id" as const,
      label: "Actions",
      render: (r: Role) => (
        <div
          className="altrex-row-actions"
          style={{ display: "flex", gap: "0.5rem" }}
        >
          <Button
            variant="outline"
            onClick={() => {
              setActiveRole(r);
              setIsOpenModal(true);
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.3125rem",
              fontSize: "0.8125rem",
              padding: "0.25rem 0.625rem",
            }}
          >
            <Settings size={13} />
            Edit
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setActivePermissionRole(r);
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.3125rem",
              fontSize: "0.8125rem",
              padding: "0.25rem 0.625rem",
            }}
          >
            <Lock size={13} />
            Permissions
          </Button>
          <Button
            variant="outline"
            onClick={async () => {
              if (
                await confirmDialog({
                  title: `Are you sure you want to delete the role "${r.role_name}"?`,
                  destructive: true,
                })
              ) {
                deleteRole(r.role_id.toString());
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
      ),
    },
  ];

  return (
    <>
      <div className="altrex-page-header">
        <div>
          <span className="altrex-eyebrow">Access Control</span>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0 }}>
            Roles & Permissions
          </h1>
          <p
            style={{
              margin: "0.25rem 0 0",
              color: "var(--altrex-muted)",
              fontSize: "0.9375rem",
            }}
          >
            Define access roles and configure permission levels for your
            organization.
          </p>
        </div>
        <Button
          onClick={() => {
            setActiveRole(null);
            setIsOpenModal(true);
          }}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.375rem",
          }}
        >
          <Plus size={16} />
          Add Role
        </Button>
      </div>

      {/* KPI Cards */}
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
              TOTAL ROLES
            </div>
            <div
              style={{
                fontSize: "1.375rem",
                fontWeight: 700,
                color: "var(--altrex-text)",
              }}
            >
              {roles.length}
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
            <Lock size={20} />
          </div>
          <div>
            <div
              style={{
                fontSize: "0.8125rem",
                color: "var(--altrex-muted)",
                fontWeight: 600,
              }}
            >
              CUSTOM ROLES
            </div>
            <div
              style={{
                fontSize: "1.375rem",
                fontWeight: 700,
                color: "var(--altrex-text)",
              }}
            >
              {roles.length}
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
            <Users size={20} />
          </div>
          <div>
            <div
              style={{
                fontSize: "0.8125rem",
                color: "var(--altrex-muted)",
                fontWeight: 600,
              }}
            >
              ROLES IN USE
            </div>
            <div
              style={{
                fontSize: "1.375rem",
                fontWeight: 700,
                color: "var(--altrex-text)",
              }}
            >
              {roles.length}
            </div>
          </div>
        </div>
      </div>

      <FilterBar>
        <input
          className="altrex-input"
          placeholder="Search by role name or description..."
          aria-label="Search roles by name or description"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: "min(100%, 20rem)" }}
        />
      </FilterBar>

      {isLoading ? (
        <TableSkeleton columns={columns.length} message="Loading roles..." />
      ) : error ? (
        <div className="altrex-table-state altrex-table-state-error">
          Failed to load roles from the server.
        </div>
      ) : (
        <DataTable
          defaultSort={{ key: "role_name", dir: "asc" }}
          columns={columns.map((c) => ({
            key: c.key,
            label: c.label,
            ...(c.render ? { render: c.render } : {}),
          }))}
          data={filtered}
        />
      )}

      {isOpenModal && (
        <RoleFormModal
          role={activeRole}
          onClose={() => {
            setIsOpenModal(false);
            setActiveRole(null);
          }}
        />
      )}

      {activePermissionRole && (
        <PermissionMatrixModal
          roleId={activePermissionRole.role_id.toString()}
          roleName={activePermissionRole.role_name}
          onClose={() => {
            setActivePermissionRole(null);
          }}
        />
      )}
    </>
  );
}
