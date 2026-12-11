"use client";

import { apiErrorText } from "@/lib/api/error-message";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { useHardDeleteCompany } from "../api";
import type { Company } from "../types";

interface Props {
  company: Company;
  onClose: () => void;
}

/**
 * Hard-delete confirmation.
 * IRREVERSIBLE — permanently drops the tenant database and all records.
 * Visually distinct from DeactivateDialog: danger/red palette, typed confirmation.
 * Two-step: checkbox + type the company code before the destructive button enables.
 */
export function HardDeleteDialog({ company, onClose }: Props) {
  const { mutate, isPending, error } = useHardDeleteCompany();
  const [typedCode, setTypedCode] = useState("");
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isPending) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, isPending]);

  const expectedCode = (company.company_code ?? "").trim();
  // Case doesn't matter, so Caps Lock on or off both work.
  const codeMatches =
    expectedCode !== "" &&
    typedCode.trim().toLowerCase() === expectedCode.toLowerCase();
  const canSubmit = codeMatches && checked && !isPending;

  const handleConfirm = () => {
    if (!canSubmit) return;
    mutate(
      { id: company.company_id, companyCode: expectedCode },
      {
        onSuccess: () => onClose(),
      },
    );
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
        className="altrex-dialog altrex-dialog-md altrex-dialog-danger relative z-10"
        role="dialog"
        aria-modal="true"
        aria-labelledby="harddelete-title"
      >
        <div className="altrex-dialog-header">
          <div className="altrex-dialog-icon altrex-dialog-icon-danger">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
              <path d="M10 11v6" />
              <path d="M14 11v6" />
              <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
            </svg>
          </div>
          <div>
            <h3
              id="harddelete-title"
              className="altrex-dialog-title altrex-dialog-title-danger"
            >
              Permanently delete company
            </h3>
            <p className="altrex-dialog-subtitle">
              <strong>{company.company_name}</strong> ({company.company_code})
            </p>
          </div>
          <button
            type="button"
            className="altrex-icon-button"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            disabled={isPending}
          >
            <X size={18} />
          </button>
        </div>

        <div className="altrex-dialog-body">
          <div className="altrex-harddelete-warning">
            <p>
              <strong>This action cannot be undone.</strong> It will
              permanently:
            </p>
            <ul className="altrex-harddelete-list">
              <li>
                Drop the company's entire tenant database (
                <code>{company.db_name}</code>)
              </li>
              <li>
                Delete all records for this company from the platform database
              </li>
              <li>Revoke access for all of its users immediately</li>
            </ul>
          </div>

          <label
            className="altrex-dialog-confirm-check"
            htmlFor="harddelete-check"
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              id="harddelete-check"
            />
            <span>
              I understand this will permanently destroy all data and cannot be
              recovered
            </span>
          </label>

          <div className="altrex-field" style={{ marginTop: "16px" }}>
            <label
              htmlFor="harddelete-code"
              className="altrex-harddelete-name-label"
            >
              Type the company code <strong>{company.company_code}</strong> to
              confirm
            </label>
            <input
              id="harddelete-code"
              className="altrex-input altrex-input-danger"
              type="text"
              value={typedCode}
              onChange={(e) => setTypedCode(e.target.value)}
              placeholder={company.company_code}
              autoComplete="off"
              spellCheck={false}
            />
          </div>

          {error && (
            <p
              className="altrex-form-error"
              role="alert"
              style={{ marginTop: "12px" }}
            >
              {apiErrorText(error)}
            </p>
          )}
        </div>

        <div className="altrex-dialog-footer">
          <button
            type="button"
            className="altrex-button altrex-button-neutral"
            onClick={onClose}
            disabled={isPending}
          >
            Cancel
          </button>
          <button
            type="button"
            className="altrex-button altrex-button-danger"
            onClick={handleConfirm}
            disabled={!canSubmit}
            aria-disabled={!canSubmit}
            aria-busy={isPending}
          >
            {isPending ? "Deleting permanently…" : "Delete permanently"}
          </button>
        </div>
      </div>
    </div>
  );
}
