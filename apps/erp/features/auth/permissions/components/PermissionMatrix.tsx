"use client";

import { Button } from "@altrex/ui";
import { Check, Shield } from "lucide-react";
import { useEffect, useState } from "react";
import type { PermissionItem } from "../api";
import { PermissionGrid } from "./PermissionGrid";

interface Props {
  initialPermissions: PermissionItem[];
  onSave: (permissions: PermissionItem[]) => Promise<void> | void;
  isSaving?: boolean;
  title: string;
}

/** Full-page permission editor (role or user), using the shared grid. */
export function PermissionMatrix({
  initialPermissions,
  onSave,
  isSaving,
  title,
}: Props) {
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);

  useEffect(() => {
    setPermissions(initialPermissions);
  }, [initialPermissions]);

  return (
    <div className="altrex-detail-card" style={{ padding: "1.25rem" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "0.75rem",
          flexWrap: "wrap",
          marginBottom: "1rem",
        }}
      >
        <h2
          style={{
            margin: 0,
            fontSize: "1.25rem",
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            gap: "0.625rem",
          }}
        >
          <Shield size={20} style={{ color: "var(--altrex-primary)" }} />
          {title}
        </h2>
        <Button
          onClick={() => onSave(permissions)}
          disabled={isSaving}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.375rem",
          }}
        >
          <Check size={16} />
          {isSaving ? "Saving..." : "Save permissions"}
        </Button>
      </div>
      <PermissionGrid permissions={permissions} onChange={setPermissions} />
    </div>
  );
}
