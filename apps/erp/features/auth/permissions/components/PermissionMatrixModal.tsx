"use client";

import { FormSheet } from "@/components/shared/FormSheet";
import { Button, LoadingState, toast } from "@altrex/ui";
import { Check, Shield } from "lucide-react";
import { useEffect, useState } from "react";
import {
  useAllPermissions,
  useRolePermissions,
  useUpdateRolePermissions,
} from "../api";
import type { PermissionItem } from "../api";
import { PermissionGrid } from "./PermissionGrid";

interface Props {
  roleId: string;
  roleName: string;
  onClose: () => void;
}

/** Edit a role's permissions as a modules × actions grid. */
export function PermissionMatrixModal({ roleId, roleName, onClose }: Props) {
  const { data: allPermissions, isLoading: isLoadingAll } = useAllPermissions();
  const { data: rolePermissions, isLoading: isLoadingRole } =
    useRolePermissions(roleId);
  const { mutate: updatePermissions, isPending: isSaving } =
    useUpdateRolePermissions(roleId);

  const [permissions, setPermissions] = useState<PermissionItem[]>([]);

  useEffect(() => {
    if (!allPermissions) return;
    const granted = new Map<string, boolean>(
      (rolePermissions ?? []).map((p: PermissionItem) => [
        p.permission_name,
        p.is_allowed,
      ]),
    );
    setPermissions(
      allPermissions.map((p: PermissionItem) => ({
        ...p,
        is_allowed: granted.get(p.permission_name) ?? false,
      })),
    );
  }, [allPermissions, rolePermissions]);

  const handleSave = () => {
    updatePermissions(permissions, {
      onSuccess: () => {
        toast.success(`Permissions saved for ${roleName}`);
        onClose();
      },
      onError: (error: Error) =>
        toast.error(error.message || "Could not save permissions"),
    });
  };

  const loading = isLoadingAll || isLoadingRole;

  return (
    <FormSheet
      open
      onClose={() => !isSaving && onClose()}
      size="xl"
      icon={<Shield size={18} />}
      title={`Permissions — ${roleName}`}
      description="Tick what this role can do. Row, column and module boxes select everything they cover."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving || loading}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.375rem",
            }}
          >
            <Check size={16} />
            {isSaving ? "Saving..." : "Save permissions"}
          </Button>
        </>
      }
    >
      {loading ? (
        <LoadingState message="Loading role permissions..." />
      ) : (
        <PermissionGrid permissions={permissions} onChange={setPermissions} />
      )}
    </FormSheet>
  );
}
