"use client";

import { Button } from "@altrex/ui";
import { Download, Printer, X } from "lucide-react";
import { useEffect, useState } from "react";
import {
  COPY_KINDS,
  type CopyKind,
  getSavedCopies,
  orderCopies,
  saveCopies,
} from "../copies";

/**
 * Asked before every PDF download or print: which copies to include
 * (Original, Duplicate, Triplicate, Quadruplicate). Each copy becomes a
 * page of its own. The choice is remembered for next time.
 */
export function DocumentCopiesDialog({
  output,
  onConfirm,
  onCancel,
}: {
  output: "pdf" | "print";
  onConfirm: (copies: CopyKind[]) => void;
  onCancel: () => void;
}) {
  const [copies, setCopies] = useState<CopyKind[]>(getSavedCopies);
  const isPdf = output === "pdf";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const toggle = (id: CopyKind) =>
    setCopies((current) =>
      current.includes(id)
        ? current.filter((c) => c !== id)
        : orderCopies([...current, id]),
    );

  const confirm = () => {
    if (copies.length === 0) return;
    saveCopies(copies);
    onConfirm(orderCopies(copies));
  };

  return (
    <div
      className="altrex-dialog-backdrop altrex-dialog-center doc-copies-backdrop"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="doc-copies-title"
        className="altrex-dialog doc-copies-dialog"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="doc-copies-header">
          <h3 id="doc-copies-title">
            {isPdf ? "Download PDF file" : "Print PDF file"}
          </h3>
          <button
            type="button"
            className="altrex-icon-button"
            aria-label="Close"
            onClick={onCancel}
          >
            <X size={18} />
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            confirm();
          }}
        >
          <fieldset className="doc-copies-list">
            <legend className="sr-only">Copies to include</legend>
            {COPY_KINDS.map((kind, i) => (
              <label key={kind.id} className="doc-copies-option">
                <input
                  type="checkbox"
                  checked={copies.includes(kind.id)}
                  onChange={() => toggle(kind.id)}
                  // biome-ignore lint/a11y/noAutofocus: the dialog's first choice
                  autoFocus={i === 0}
                />
                <span>{kind.label}</span>
              </label>
            ))}
            {copies.length === 0 && (
              <p className="doc-copies-hint" role="status">
                Pick at least one copy.
              </p>
            )}
          </fieldset>
          <div className="doc-copies-footer">
            <Button type="submit" disabled={copies.length === 0}>
              {isPdf ? <Download size={16} /> : <Printer size={16} />}
              {isPdf ? "Download" : "Print"}
            </Button>
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
