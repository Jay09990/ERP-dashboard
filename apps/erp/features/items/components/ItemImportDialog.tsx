"use client";

import { FormSheet } from "@/components/shared/FormSheet";
import { http } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { apiErrorMessage, downloadFromApi } from "@/lib/api/files";
import { Button, Checkbox, toast } from "@altrex/ui";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Info,
  Upload,
  XCircle,
} from "lucide-react";
import { useRef, useState } from "react";
import {
  IMPORT_COLUMNS,
  IMPORT_EXTENSIONS,
  IMPORT_MAX_ROWS,
  type ImportIssue,
  type ImportOutcome,
  checkImportFile,
  groupByRow,
  readImportResult,
} from "../import";

/** Send the file to the import API; error bodies are read like successes. */
async function sendImport(
  file: File,
  options: { dryRun?: boolean; skipInvalid?: boolean },
): Promise<ImportOutcome> {
  const form = new FormData();
  form.append("file", file);
  try {
    const response = await http.post(endpoints.items.itemsImport, form, {
      params: {
        ...(options.dryRun ? { dryRun: true } : {}),
        ...(options.skipInvalid ? { skipInvalid: true } : {}),
      },
      // Not JSON: axios then sends multipart with the right boundary.
      headers: { "Content-Type": "multipart/form-data" },
    });
    return readImportResult(response.data, true);
  } catch (error) {
    const response = (
      error as { response?: { data?: unknown; status?: number } }
    )?.response;
    // Only a rejected file (400/422 …) is a result; an expired session,
    // missing permission or server failure is an error with its own message.
    const status = response?.status ?? 0;
    const outcome = readImportResult(response?.data, false);
    const fileRejected =
      status >= 400 && status < 500 && ![401, 403, 404].includes(status);
    if (outcome.errors.length || (fileRejected && outcome.message)) {
      return outcome;
    }
    throw error;
  }
}

type Phase = "idle" | "checking" | "checked" | "importing" | "done";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function IssueList({ title, list }: { title: string; list: ImportIssue[] }) {
  if (list.length === 0) return null;
  return (
    <section className="item-import-issues">
      <h4 className="item-import-caption">{title}</h4>
      <div className="item-import-table">
        <table>
          <thead>
            <tr>
              <th>Row</th>
              <th>Column</th>
              <th>Problem</th>
            </tr>
          </thead>
          <tbody>
            {groupByRow(list).flatMap(({ row, items }) =>
              items.map((issue, i) => (
                <tr key={`${row ?? "file"}-${i}`}>
                  <td>{i === 0 ? (row ?? "File") : ""}</td>
                  <td>{issue.column ?? "—"}</td>
                  <td>{issue.message}</td>
                </tr>
              )),
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/**
 * Create and update items from an Excel (.xlsx) or CSV file. The file is
 * checked first (nothing saved), then imported. A blank Item Code makes a
 * new item; an existing code updates that item.
 */
export function ItemImportDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [problem, setProblem] = useState("");
  const [check, setCheck] = useState<ImportOutcome | null>(null);
  const [result, setResult] = useState<ImportOutcome | null>(null);
  const [skipInvalid, setSkipInvalid] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const busy = phase === "checking" || phase === "importing";

  const downloadTemplate = async () => {
    setDownloading(true);
    try {
      await downloadFromApi(
        endpoints.items.itemsImportTemplate,
        "item_import_template.xlsx",
      );
    } catch (error) {
      toast.error(
        await apiErrorMessage(error, "Could not download the template."),
      );
    } finally {
      setDownloading(false);
    }
  };

  const chooseFile = async (next: File) => {
    setFile(next);
    setCheck(null);
    setResult(null);
    setSkipInvalid(false);
    const invalid = checkImportFile(next);
    setProblem(invalid ?? "");
    if (invalid) {
      setPhase("idle");
      return;
    }
    setPhase("checking");
    try {
      setCheck(await sendImport(next, { dryRun: true }));
      setPhase("checked");
    } catch (error) {
      setProblem(
        await apiErrorMessage(error, "The file could not be checked."),
      );
      setPhase("idle");
    }
  };

  const runImport = async () => {
    if (!file) return;
    setPhase("importing");
    try {
      const outcome = await sendImport(file, { skipInvalid });
      setResult(outcome);
      setPhase("done");
      if (outcome.ok) {
        await qc.invalidateQueries({ queryKey: ["items"] });
        toast.success(outcome.message || "Items imported");
      } else {
        toast.error(outcome.message || "Nothing was imported");
      }
    } catch (error) {
      setProblem(await apiErrorMessage(error, "The import failed."));
      setPhase("checked");
    }
  };

  const checkErrors = check?.errors.length ?? 0;
  const checkPassed = Boolean(check?.ok) && checkErrors === 0;
  const canImport =
    phase === "checked" &&
    Boolean(check) &&
    (checkPassed || (checkErrors > 0 && skipInvalid));
  const savedCount = (result?.created ?? 0) + (result?.updated ?? 0);

  return (
    <FormSheet
      open
      onClose={() => !busy && onClose()}
      size="xl"
      icon={<FileSpreadsheet size={18} />}
      title="Import items"
      description="Create or update many items at once from an Excel or CSV file."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            {phase === "done" ? "Close" : "Cancel"}
          </Button>
          {phase !== "done" && (
            <Button
              onClick={runImport}
              disabled={!canImport}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.375rem",
              }}
            >
              <Upload size={15} />
              {phase === "importing"
                ? "Importing…"
                : checkErrors > 0
                  ? "Import valid rows"
                  : "Import"}
            </Button>
          )}
        </>
      }
    >
      <div className="item-import">
        <div className="item-import-note item-import-info" role="note">
          <Info size={16} aria-hidden="true" />
          <span>
            Leave <strong>Item Code</strong> blank to add a new item; its code
            is generated. Fill in an existing code to update that item (needs
            permission to edit items) — columns left out of the file keep their
            current values. Export, edit in Excel and import the same file back.
          </span>
        </div>

        <ol className="item-import-steps">
          <li>
            <div>
              <strong>Download the template</strong>
              <p>
                It has dropdowns for item types, categories, units, currencies
                and taxes, and an instructions sheet. Required:{" "}
                {IMPORT_COLUMNS.filter((c) => c.required)
                  .map((c) => c.header)
                  .join(", ")}
                .
              </p>
            </div>
            <Button
              variant="outline"
              onClick={downloadTemplate}
              disabled={downloading}
            >
              <Download size={15} />
              {downloading ? "Downloading…" : "Template (.xlsx)"}
            </Button>
          </li>
          <li>
            <div>
              <strong>Upload the filled file</strong>
              <p>
                .xlsx or .csv, up to 5 MB and{" "}
                {IMPORT_MAX_ROWS.toLocaleString("en-IN")} rows. It is checked
                first and nothing is saved until you import.
              </p>
            </div>
            <Button
              variant="outline"
              onClick={() => fileInput.current?.click()}
              disabled={busy}
            >
              <Upload size={15} /> {file ? "Choose another" : "Choose file"}
            </Button>
            <input
              ref={fileInput}
              type="file"
              hidden
              accept={[
                ...IMPORT_EXTENSIONS,
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                "text/csv",
              ].join(",")}
              onChange={(e) => {
                const next = e.target.files?.[0];
                if (next) void chooseFile(next);
                e.target.value = "";
              }}
            />
          </li>
        </ol>

        {file && (
          <p className="item-import-file">
            <FileSpreadsheet size={15} /> {file.name}
            {phase === "checking" && <span> · checking…</span>}
          </p>
        )}
        {problem && (
          <p className="item-import-error" role="alert">
            {problem}
          </p>
        )}

        {check && phase !== "done" && (
          <>
            <div className="item-import-summary">
              {checkPassed ? (
                <span className="ok">
                  <CheckCircle2 size={15} />
                  {check.total !== undefined
                    ? `${plural(check.total, "row")} checked, no problems`
                    : "File checked, no problems"}
                </span>
              ) : (
                <span className="bad">
                  <XCircle size={15} />
                  {checkErrors > 0
                    ? plural(checkErrors, "problem")
                    : check.message || "The file was not accepted"}
                  {check.valid !== undefined &&
                    ` · ${plural(check.valid, "valid row")}`}
                </span>
              )}
              {check.warnings.length > 0 && (
                <span className="warn">
                  <AlertTriangle size={15} />
                  {plural(check.warnings.length, "warning")}
                </span>
              )}
            </div>
            {checkErrors > 0 && (
              <>
                <p className="item-import-hint">
                  By default nothing is saved while any row has a problem. Fix
                  the rows and choose the file again, or import only the valid
                  rows.
                </p>
                <label className="item-import-skip" htmlFor="item-import-skip">
                  <Checkbox
                    id="item-import-skip"
                    checked={skipInvalid}
                    onCheckedChange={(v) => setSkipInvalid(v === true)}
                    disabled={busy}
                  />
                  Import the valid rows and skip the rows with problems
                </label>
              </>
            )}
            <IssueList title="Problems" list={check.errors} />
            <IssueList title="Warnings" list={check.warnings} />
          </>
        )}

        {result && (
          <>
            <div className="item-import-summary">
              {result.ok ? (
                <span className="ok">
                  <CheckCircle2 size={15} />
                  {result.created !== undefined || result.updated !== undefined
                    ? `${plural(result.created ?? 0, "item")} added, ${result.updated ?? 0} updated`
                    : result.message || "Import finished"}
                </span>
              ) : (
                <span className="bad">
                  <XCircle size={15} />
                  {result.message || "Nothing was imported"}
                </span>
              )}
              {result.ok && (result.skipped ?? result.errors.length) > 0 && (
                <span className="bad">
                  <XCircle size={15} />
                  {plural(result.skipped ?? result.errors.length, "row")}{" "}
                  skipped
                </span>
              )}
            </div>
            {result.ok && savedCount === 0 && result.created !== undefined && (
              <p className="item-import-hint">No rows were saved.</p>
            )}
            <IssueList title="Rows not imported" list={result.errors} />
            <IssueList title="Warnings" list={result.warnings} />
          </>
        )}
      </div>
    </FormSheet>
  );
}
