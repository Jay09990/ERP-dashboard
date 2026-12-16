"use client";

import { StatusPill, statusLabel, statusTone } from "@altrex/ui";
import { ChevronDown, Loader2 } from "lucide-react";

import { Select } from "@/components/shared/Select";
import { nextStatuses } from "../status-flows";
import type { DocumentType } from "./DocumentForm";

/**
 * The status pill as a dropdown: picking a status saves it straight from
 * the list. It offers only the moves this document type allows from its
 * current status; a final status is a plain pill. Keeps the pill's colour.
 */
export function DocumentStatusSelect({
  docType,
  status,
  onChange,
  busy = false,
  docNo,
}: {
  docType: DocumentType;
  status: string;
  onChange: (next: string) => void;
  busy?: boolean;
  docNo?: string;
}) {
  const current = status.toLowerCase();
  const next = nextStatuses(docType, current);
  if (next.length === 0) return <StatusPill status={current} />;
  return (
    <span
      className={`altrex-status altrex-status-tone-${statusTone(current)} doc-status-select${busy ? " is-busy" : ""}`}
      // Picking a status must not open the row's preview.
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <Select
        hideChevron
        value={current}
        disabled={busy}
        aria-label={docNo ? `Status of ${docNo}` : "Status"}
        onChange={(e) => {
          const picked = e.target.value;
          if (next.includes(picked)) onChange(picked);
        }}
      >
        <option value={current}>{statusLabel(current)}</option>
        {next.map((s) => (
          <option key={s} value={s}>
            {statusLabel(s)}
          </option>
        ))}
      </Select>
      {busy ? (
        <Loader2 size={12} className="doc-status-select-icon is-spinning" />
      ) : (
        <ChevronDown size={12} className="doc-status-select-icon" />
      )}
    </span>
  );
}
