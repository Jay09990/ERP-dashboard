"use client";

import { Button } from "@altrex/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Shield, X } from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { useCreateRole, useUpdateRole } from "../api";
import { type Role, type RoleValues, roleSchema } from "../schema";

interface Props {
  role: Role | null;
  onClose: () => void;
}

export function RoleFormModal({ role, onClose }: Props) {
  const isEdit = !!role;
  const { mutate: createRole, isPending: isCreating } = useCreateRole();
  const { mutate: updateRole, isPending: isUpdating } = useUpdateRole();

  const form = useForm<RoleValues>({
    resolver: zodResolver(roleSchema),
    defaultValues: {
      role_name: "",
      description: "",
    },
  });

  useEffect(() => {
    if (role) {
      form.reset({
        role_name: role.role_name,
        description: role.description ?? "",
      });
    }
  }, [role, form]);

  const onSubmit = (values: RoleValues) => {
    if (isEdit && role) {
      updateRole(
        { id: role.role_id.toString(), body: values },
        { onSuccess: () => onClose() },
      );
    } else {
      createRole(values, { onSuccess: () => onClose() });
    }
  };

  const isPending = isCreating || isUpdating;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isPending) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, isPending]);

  return (
    <div className="altrex-dialog-backdrop">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        className="fixed inset-0 border-none bg-transparent"
        onClick={() => !isPending && onClose()}
      />
      <div
        className="altrex-dialog altrex-dialog-md relative z-10"
        role="dialog"
        aria-modal="true"
        aria-labelledby="role-dialog-title"
      >
        <div className="altrex-dialog-header">
          <div
            style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}
          >
            <div
              style={{
                width: "min(100%, 2.5rem)",
                height: "2.5rem",
                borderRadius: "0.625rem",
                background: "rgba(37, 99, 235, 0.1)",
                color: "var(--altrex-primary)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Shield size={20} />
            </div>
            <div>
              <h3 id="role-dialog-title" className="altrex-dialog-title">
                {isEdit ? "Edit Role" : "Create New Role"}
              </h3>
              <p className="altrex-dialog-subtitle">
                {isEdit
                  ? "Modify existing role details and description."
                  : "Define a new role with specialized access rules."}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="altrex-icon-button"
            onClick={onClose}
            aria-label="Close"
            disabled={isPending}
          >
            <X size={18} />
          </button>
        </div>

        <div className="altrex-dialog-body">
          <form
            id="role-form"
            onSubmit={form.handleSubmit(onSubmit)}
            style={{ display: "grid", gap: "1.25rem" }}
          >
            <div className="altrex-field">
              <label htmlFor="role-name-input">
                Role Name{" "}
                <span style={{ color: "var(--altrex-danger-text)" }}>*</span>
              </label>
              <input
                id="role-name-input"
                className="altrex-input"
                placeholder="e.g. Sales Manager, Warehouse Lead"
                {...form.register("role_name")}
              />
              {form.formState.errors.role_name && (
                <span className="altrex-form-error">
                  {form.formState.errors.role_name.message}
                </span>
              )}
            </div>

            <div className="altrex-field">
              <label htmlFor="role-description-input">Description</label>
              <textarea
                id="role-description-input"
                className="altrex-input altrex-textarea"
                rows={3}
                placeholder="Brief summary of what this role is responsible for and what access level it grants..."
                {...form.register("description")}
              />
              <span
                style={{ fontSize: "0.75rem", color: "var(--altrex-muted)" }}
              >
                After creating this role, open Permissions to configure its
                access rights.
              </span>
            </div>
          </form>
        </div>

        <div className="altrex-dialog-footer">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="role-form"
            disabled={isPending}
            aria-busy={isPending}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.375rem",
            }}
          >
            {isPending && <Loader2 className="animate-spin" size={16} />}
            {isPending ? "Saving..." : isEdit ? "Update Role" : "Create Role"}
          </Button>
        </div>
      </div>
    </div>
  );
}
