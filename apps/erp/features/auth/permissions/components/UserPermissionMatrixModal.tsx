"use client";

import { FormSheet } from "@/components/shared/FormSheet";
import { Button, LoadingState, toast } from "@altrex/ui";
import { Check, UserCog } from "lucide-react";
import { useEffect, useState } from "react";
import {
  useAllPermissions,
  useRolePermissions,
  useUpdateUserPermissions,
  useUserPermissions,
} from "../api";
import type { PermissionItem } from "../api";
import { userOverrides } from "../user-overrides";
import { PermissionGrid } from "./PermissionGrid";

interface Props {
  userId: string;
  userName: string;
  roleId?: string;
  onClose: () => void;
}

export function UserPermissionMatrixModal({
  userId,
  userName,
  roleId,
  onClose,
}: Props) {
  const { data: allPermissions, isLoading: isLoadingAll } = useAllPermissions();
  const { data: userPermissions, isLoading: isLoadingUser } =
    useUserPermissions(userId);
  const { data: rolePermissions, isLoading: isLoadingRole } =
    useRolePermissions(roleId || "");
  const { mutate: updatePermissions, isPending: isSaving } =
    useUpdateUserPermissions(userId);

  const [permissions, setPermissions] = useState<PermissionItem[]>([]);

  useEffect(() => {
    if (allPermissions) {
      const roleMap = new Map(
        (rolePermissions || []).map(
          (p: { permission_name: string; is_allowed: boolean }) => [
            p.permission_name,
            p.is_allowed,
          ],
        ),
      );
      const userMap = new Map(
        (userPermissions || []).map(
          (p: { permission_name: string; is_allowed: boolean }) => [
            p.permission_name,
            p.is_allowed,
          ],
        ),
      );

      const merged = allPermissions.map((p: PermissionItem) => {
        const hasUserOverride = userMap.has(p.permission_name);
        const userAllowed = userMap.get(p.permission_name);
        const roleAllowed = roleMap.get(p.permission_name) || false;

        const effectiveAllowed = hasUserOverride ? !!userAllowed : roleAllowed;
        const isInherited = !hasUserOverride && roleAllowed;

        return {
          ...p,
          is_allowed: effectiveAllowed,
          inherited: isInherited,
        };
      });
      setPermissions(merged);
    }
  }, [allPermissions, rolePermissions, userPermissions]);

  const handleSave = () => {
    // Only the user's own settings are saved (see userOverrides), so the
    // rest keeps following the role.
    const toSave = userOverrides(
      permissions,
      rolePermissions ?? [],
      userPermissions ?? [],
    );
    updatePermissions(toSave, {
      onSuccess: () => {
        toast.success(`Permissions saved for ${userName}`);
        onClose();
      },
      onError: (error: Error) =>
        toast.error(error.message || "Could not save permissions"),
    });
  };

  const inheritedCount = permissions.filter(
    (p) => p.is_allowed && p.inherited,
  ).length;
  const loading = isLoadingAll || isLoadingUser || (!!roleId && isLoadingRole);

  return (
    <FormSheet
      open
      onClose={() => !isSaving && onClose()}
      size="xl"
      icon={<UserCog size={18} />}
      title={`Permissions — ${userName}`}
      description={
        roleId
          ? `${inheritedCount} granted through the user's role (outlined). Changing a box makes it this user's own setting.`
          : "Tick what this user can do."
      }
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
        <LoadingState message="Loading user permissions..." />
      ) : (
        <PermissionGrid permissions={permissions} onChange={setPermissions} />
      )}
    </FormSheet>
  );
}
