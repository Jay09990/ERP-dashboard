"use client";

import { statusLabel, statusTone } from "@altrex/ui";
import { ChevronDown, Loader2 } from "lucide-react";
import {
  DOCUMENT_STATUSES,
  type DocumentStatus,
  isDocumentStatus,
} from "../status-update";

import { Select } from "@/components/shared/Select";

/**
 * The status pill as a dropdown: picking a status saves it straight from
 * the list. Keeps the pill's colour for the current status.
 */
export function DocumentStatusSelect({
  status,
  onChange,
  busy = false,
  docNo,
}: {
  status: string;
  onChange: (next: DocumentStatus) => void;
  busy?: boolean;
  docNo?: string;
}) {
  const current = status.toLowerCase();
  const known = isDocumentStatus(current);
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
          const next = e.target.value;
          if (isDocumentStatus(next)) onChange(next);
        }}
      >
        {!known && <option value={current}>{statusLabel(current)}</option>}
        {DOCUMENT_STATUSES.map((s) => (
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
