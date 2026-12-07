"use client";

import { Button } from "@altrex/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, KeyRound, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useChangePassword } from "../api";
import { type PasswordChangeValues, passwordChangeSchema } from "../schema";

interface Props {
  onClose: () => void;
}

export function ChangePasswordModal({ onClose }: Props) {
  const { mutate: changePassword, isPending, error } = useChangePassword();
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  const form = useForm<PasswordChangeValues>({
    resolver: zodResolver(passwordChangeSchema),
    defaultValues: {
      current_password: "",
      new_password: "",
    },
  });

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isPending) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, isPending]);

  const onSubmit = (values: PasswordChangeValues) => {
    changePassword(values, {
      onSuccess: () => onClose(),
    });
  };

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
        aria-labelledby="change-password-title"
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
                background: "rgba(245,158,11,0.1)",
                color: "#f59e0b",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <KeyRound size={20} />
            </div>
            <div>
              <h3 id="change-password-title" className="altrex-dialog-title">
                Change Password
              </h3>
              <p className="altrex-dialog-subtitle">
                Enter your current password and choose a secure new one.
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
            id="password-form"
            onSubmit={form.handleSubmit(onSubmit)}
            style={{ display: "grid", gap: "1rem" }}
          >
            <div className="altrex-field">
              <label htmlFor="current-password-input">Current Password</label>
              <div className="altrex-password-row">
                <input
                  id="current-password-input"
                  className="altrex-input"
                  type={showCurrent ? "text" : "password"}
                  placeholder="Enter current password"
                  {...form.register("current_password")}
                />
                <button
                  type="button"
                  className="altrex-password-toggle"
                  onClick={() => setShowCurrent(!showCurrent)}
                  aria-label={
                    showCurrent
                      ? "Hide current password"
                      : "Show current password"
                  }
                >
                  {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {form.formState.errors.current_password && (
                <span className="altrex-form-error">
                  {form.formState.errors.current_password.message}
                </span>
              )}
            </div>

            <div className="altrex-field">
              <label htmlFor="new-password-input">New Password</label>
              <div className="altrex-password-row">
                <input
                  id="new-password-input"
                  className="altrex-input"
                  type={showNew ? "text" : "password"}
                  placeholder="Enter new password (min 6 characters)"
                  {...form.register("new_password")}
                />
                <button
                  type="button"
                  className="altrex-password-toggle"
                  onClick={() => setShowNew(!showNew)}
                  aria-label={
                    showNew ? "Hide new password" : "Show new password"
                  }
                >
                  {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {form.formState.errors.new_password && (
                <span className="altrex-form-error">
                  {form.formState.errors.new_password.message}
                </span>
              )}
            </div>

            {error && (
              <p className="altrex-form-error" role="alert">
                {error.message}
              </p>
            )}
          </form>
        </div>

        <div className="altrex-dialog-footer">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="password-form"
            disabled={isPending}
            aria-busy={isPending}
          >
            {isPending ? "Updating..." : "Update Password"}
          </Button>
        </div>
      </div>
    </div>
  );
}
