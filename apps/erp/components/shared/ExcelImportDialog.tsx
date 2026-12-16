"use client";

import { FormSheet } from "@/components/shared/FormSheet";
import { http } from "@/lib/api/client";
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
import { type ReactNode, useId, useRef, useState } from "react";
import {
  IMPORT_EXTENSIONS,
  type ImportIssue,
  type ImportOutcome,
  checkImportFile,
  groupByRow,
  readImportResult,
} from "@/lib/excel-import";

/** Send the file to the import API; error bodies are read like successes. */
async function sendImport(
  url: string,
  file: File,
  options: { dryRun?: boolean; skipInvalid?: boolean },
): Promise<ImportOutcome> {
  const form = new FormData();
  form.append("file", file);
  try {
    const response = await http.post(url, form, {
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

const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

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

export type ExcelImportConfig = {
  /** "item", "customer"… — used in the title and the result line. */
  noun: string;
  plural: string;
  importUrl: string;
  templateUrl: string;
  templateFileName: string;
  /** Lists to refresh after a successful import. */
  queryKeys: string[][];
  /** How rows become records (add vs update), shown at the top. */
  note: ReactNode;
  /** What the template offers, under "Download the template". */
  templateHint: ReactNode;
  /** Template columns, to list the required ones. */
  columns: { header: string; required?: boolean }[];
  /** Subtitle; defaults to "Add many … at once from an Excel or CSV file." */
  description?: string;
  /** Row limit, when the backend has a known one. */
  maxRows?: number;
};

/**
 * Create (and update) records from an Excel (.xlsx) or CSV file through the
 * backend: the file is checked first (nothing saved), then imported.
 */
export function ExcelImportDialog({
  config,
  onClose,
}: {
  config: ExcelImportConfig;
  onClose: () => void;
}) {
  const skipId = useId();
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
      await downloadFromApi(config.templateUrl, config.templateFileName);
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
      setCheck(await sendImport(config.importUrl, next, { dryRun: true }));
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
      const outcome = await sendImport(config.importUrl, file, { skipInvalid });
      setResult(outcome);
      setPhase("done");
      if (outcome.ok) {
        await Promise.all(
          config.queryKeys.map((queryKey) =>
            qc.invalidateQueries({ queryKey }),
          ),
        );
        toast.success(outcome.message || `${cap(config.plural)} imported`);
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
      title={`Import ${config.plural}`}
      description={
        config.description ??
        `Add many ${config.plural} at once from an Excel or CSV file.`
      }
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
          <span>{config.note}</span>
        </div>

        <ol className="item-import-steps">
          <li>
            <div>
              <strong>Download the template</strong>
              <p>
                {config.templateHint} Required:{" "}
                {config.columns
                  .filter((c) => c.required)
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
                .xlsx or .csv, up to 5 MB
                {config.maxRows
                  ? ` and ${config.maxRows.toLocaleString("en-IN")} rows`
                  : ""}
                . It is checked first and nothing is saved until you import.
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
                <label className="item-import-skip" htmlFor={skipId}>
                  <Checkbox
                    id={skipId}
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
                    ? `${plural(result.created ?? 0, config.noun)} added, ${result.updated ?? 0} updated`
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
