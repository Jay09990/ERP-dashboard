"use client";

import { sortByName } from "@/lib/sort-options";
import { X } from "lucide-react";

import { Select } from "@/components/shared/Select";

export type TaxOption = { id: number; label: string };

type TaxTagInputProps = {
  options: TaxOption[];
  selected: number[];
  onAdd: (id: number) => void;
  onRemove: (id: number) => void;
  ariaLabel: string;
};

/**
 * A line's taxes in one input-like box: each chosen tax is a tag with a
 * remove button, and a dropdown at the end adds one of the rest.
 */
export function TaxTagInput({
  options,
  selected,
  onAdd,
  onRemove,
  ariaLabel,
}: TaxTagInputProps) {
  if (options.length === 0) {
    return <span className="doc-tax-empty">No tax types configured</span>;
  }
  const chosen = selected
    .map((id) => options.find((o) => o.id === Number(id)))
    .filter((o): o is TaxOption => Boolean(o));
  const rest = options.filter((o) => !chosen.some((c) => c.id === o.id));

  return (
    <div className="altrex-input doc-tax-tags">
      {chosen.map((tax) => (
        <span key={tax.id} className="doc-tax-tag">
          {tax.label}
          <button
            type="button"
            aria-label={`Remove ${tax.label}`}
            onClick={() => onRemove(tax.id)}
          >
            <X size={11} aria-hidden="true" />
          </button>
        </span>
      ))}
      {rest.length > 0 && (
        <Select
          className="doc-tax-add"
          aria-label={ariaLabel}
          value=""
          onChange={(e) => {
            if (e.target.value) onAdd(Number(e.target.value));
          }}
        >
          <option value="">{chosen.length ? "Add…" : "Select tax…"}</option>
          {sortByName(rest).map((tax) => (
            <option key={tax.id} value={tax.id}>
              {tax.label}
            </option>
          ))}
        </Select>
      )}
    </div>
  );
}
