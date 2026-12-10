"use client";

import { FormSheet } from "@/components/shared/FormSheet";
import { cityApi, countryApi, stateApi } from "@/features/masters/api";
import { apiErrorMessage } from "@/lib/api/files";
import { downloadWorkbook } from "@/lib/spreadsheet";
import { Button, toast } from "@altrex/ui";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Info,
  Upload,
  XCircle,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import {
  type CheckedRow,
  type ExistingParty,
  PARTY_IMPORT_COLUMNS,
  PARTY_IMPORT_EXTENSIONS,
  PARTY_IMPORT_MAX_ROWS,
  checkPartyImportFile,
  checkPartyRows,
  missingHeaders,
  partyTemplateSheets,
} from "../import";
import type { PartyFormValues } from "../schema";
import type { PartyType } from "../types";

type Phase = "idle" | "checked" | "importing" | "done";
type Failure = { row: CheckedRow; reason: string };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Master lists come wrapped in different keys; find the first array. */
function records(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== "object") return [];
  for (const nested of Object.values(value)) {
    const found = records(nested);
    if (found.length) return found;
  }
  return [];
}

/** The first sheet's rows as objects keyed by header, plus the headers. */
async function readSheet(file: File) {
  const XLSX = await import("xlsx");
  const book = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheet = book.Sheets[book.SheetNames[0] ?? ""];
  if (!sheet) return { headers: [] as string[], rows: [] };
  const headerRow =
    XLSX.utils.sheet_to_json<string[]>(sheet, {
      header: 1,
      blankrows: false,
    })[0] ?? [];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
    raw: false,
    // Keep blank rows so each row's index matches its sheet row number.
    blankrows: true,
  });
  return { headers: headerRow.map(String), rows };
}

/**
 * Add many customers or vendors from an Excel or CSV file. The file is read
 * and checked in the browser; nothing is saved until Import, which creates
 * each valid row through the normal create API, one at a time.
 */
export function PartyImportDialog({
  type,
  existing,
  create,
  onClose,
}: {
  type: PartyType;
  existing: ExistingParty[];
  create: (values: PartyFormValues) => Promise<unknown>;
  onClose: () => void;
}) {
  const noun = type === "customer" ? "customer" : "vendor";
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [problem, setProblem] = useState("");
  const [rows, setRows] = useState<CheckedRow[]>([]);
  const [done, setDone] = useState(0);
  const [saved, setSaved] = useState<CheckedRow[]>([]);
  const [failures, setFailures] = useState<Failure[]>([]);

  const { data: countries } = countryApi.useDropdown();
  const { data: states } = stateApi.useDropdown();
  const { data: cities } = cityApi.useDropdown();
  const lookups = useMemo(
    () => ({
      countries: records(countries),
      states: records(states),
      cities: records(cities),
    }),
    [countries, states, cities],
  );

  const valid = rows.filter((r) => r.values);
  const invalid = rows.filter((r) => !r.values);
  const busy = phase === "importing";

  const reset = () => {
    setProblem("");
    setRows([]);
    setSaved([]);
    setFailures([]);
    setDone(0);
    setPhase("idle");
  };

  const chooseFile = async (file: File) => {
    reset();
    setFileName(file.name);
    const fileProblem = checkPartyImportFile(file);
    if (fileProblem) return setProblem(fileProblem);
    try {
      const sheet = await readSheet(file);
      const missing = missingHeaders(sheet.headers);
      if (missing.length)
        return setProblem(
          `The file has no ${missing.join(" or ")} column. Use the template's header row.`,
        );
      const checked = checkPartyRows(sheet.rows, lookups, existing);
      if (checked.length === 0)
        return setProblem("The file has no rows to import.");
      if (checked.length > PARTY_IMPORT_MAX_ROWS)
        return setProblem(
          `The file has ${checked.length} rows; up to ${PARTY_IMPORT_MAX_ROWS} can be imported at a time. Split it into smaller files.`,
        );
      setRows(checked);
      setPhase("checked");
    } catch {
      setProblem("The file could not be read. Save it as .xlsx and try again.");
    }
  };

  const runImport = async () => {
    setPhase("importing");
    const ok: CheckedRow[] = [];
    const failed: Failure[] = invalid.map((row) => ({
      row,
      reason: row.problems.join(" "),
    }));
    for (const row of valid) {
      try {
        await create(row.values as PartyFormValues);
        ok.push(row);
      } catch (error) {
        failed.push({
          row,
          reason: await apiErrorMessage(error, "The server did not save it."),
        });
      }
      setDone((n) => n + 1);
    }
    failed.sort((a, b) => a.row.row - b.row.row);
    setSaved(ok);
    setFailures(failed);
    setPhase("done");
    if (ok.length) toast.success(`${plural(ok.length, noun)} added`);
  };

  const downloadFailed = () =>
    downloadWorkbook(`${noun}s-not-imported`, [
      {
        name: type === "customer" ? "Customers" : "Vendors",
        rows: [
          [...PARTY_IMPORT_COLUMNS.map((c) => c.header), "Problem"],
          ...failures.map(({ row, reason }) => [
            ...PARTY_IMPORT_COLUMNS.map((c) => row.cells[c.header] ?? ""),
            reason,
          ]),
        ],
      },
    ]);

  const list =
    phase === "done"
      ? failures
      : invalid.map((row) => ({ row, reason: row.problems.join(" ") }));

  return (
    <FormSheet
      open
      onClose={() => !busy && onClose()}
      size="xl"
      icon={<FileSpreadsheet size={18} />}
      title={`Import ${noun}s`}
      description={`Add up to ${PARTY_IMPORT_MAX_ROWS} ${noun}s at once from an Excel or CSV file.`}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            {phase === "done" ? "Close" : "Cancel"}
          </Button>
          {phase !== "done" && (
            <Button
              onClick={runImport}
              disabled={phase !== "checked" || valid.length === 0}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.375rem",
              }}
            >
              <Upload size={15} />
              {busy
                ? `Importing ${done} of ${valid.length}…`
                : invalid.length > 0 && valid.length > 0
                  ? `Import ${plural(valid.length, "valid row")}`
                  : `Import ${plural(valid.length, noun)}`}
            </Button>
          )}
        </>
      }
    >
      <div className="item-import">
        <div className="item-import-note item-import-info" role="note">
          <Info size={16} aria-hidden="true" />
          <span>
            Each row becomes a new {noun}. Rows whose name or GSTIN already
            exists are skipped, so importing the same file twice adds nothing
            new. Country, state and city must match the names in Masters.
          </span>
        </div>

        <ol className="item-import-steps">
          <li>
            <div>
              <strong>Download the template</strong>
              <p>
                Required:{" "}
                {PARTY_IMPORT_COLUMNS.filter((c) => c.required)
                  .map((c) => c.header)
                  .join(", ")}
                . The Instructions sheet explains each column.
              </p>
            </div>
            <Button
              variant="outline"
              onClick={() =>
                downloadWorkbook(
                  `${noun}-import-template`,
                  partyTemplateSheets(type),
                )
              }
            >
              <Download size={15} /> Template (.xlsx)
            </Button>
          </li>
          <li>
            <div>
              <strong>Upload the filled file</strong>
              <p>
                .xlsx or .csv, up to {PARTY_IMPORT_MAX_ROWS} rows. It is checked
                first and nothing is saved until you import.
              </p>
            </div>
            <Button
              variant="outline"
              onClick={() => fileInput.current?.click()}
              disabled={busy}
            >
              <Upload size={15} /> {fileName ? "Choose another" : "Choose file"}
            </Button>
            <input
              ref={fileInput}
              type="file"
              hidden
              accept={[
                ...PARTY_IMPORT_EXTENSIONS,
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

        {fileName && (
          <p className="item-import-file">
            <FileSpreadsheet size={15} /> {fileName}
          </p>
        )}
        {problem && (
          <p className="item-import-error" role="alert">
            {problem}
          </p>
        )}

        {rows.length > 0 && (
          <div className="item-import-summary">
            {phase === "done" ? (
              <>
                <span className="ok">
                  <CheckCircle2 size={15} />
                  {plural(saved.length, noun)} added
                </span>
                {failures.length > 0 && (
                  <span className="bad">
                    <XCircle size={15} />
                    {plural(failures.length, "row")} not imported
                  </span>
                )}
              </>
            ) : (
              <>
                <span className="ok">
                  <CheckCircle2 size={15} />
                  {plural(valid.length, "row")} ready
                </span>
                {invalid.length > 0 && (
                  <span className="bad">
                    <XCircle size={15} />
                    {plural(invalid.length, "row")} with problems, will be
                    skipped
                  </span>
                )}
              </>
            )}
          </div>
        )}

        {busy && (
          <progress
            className="party-import-progress"
            max={valid.length}
            value={done}
            aria-label="Import progress"
          />
        )}

        {list.length > 0 && (
          <section className="item-import-issues">
            <h4 className="item-import-caption">
              {phase === "done" ? "Rows not imported" : "Rows with problems"}
            </h4>
            <div className="item-import-table">
              <table>
                <thead>
                  <tr>
                    <th>Row</th>
                    <th>Name</th>
                    <th>Problem</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map(({ row, reason }) => (
                    <tr key={row.row}>
                      <td>{row.row}</td>
                      <td>{row.name}</td>
                      <td>{reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {phase === "done" && (
              <Button variant="outline" onClick={downloadFailed}>
                <Download size={15} /> Download these rows to fix
              </Button>
            )}
          </section>
        )}
      </div>
    </FormSheet>
  );
}
