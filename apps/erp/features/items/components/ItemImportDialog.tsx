"use client";

import { FormSheet } from "@/components/shared/FormSheet";
import { apiClient } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { downloadWorkbook, readSheetRows } from "@/lib/spreadsheet";
import { Button, toast } from "@altrex/ui";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  XCircle,
} from "lucide-react";
import { useRef, useState } from "react";
import {
  IMPORT_COLUMNS,
  type ImportMasters,
  type ParsedItemRow,
  buildItemTemplate,
  parseItemRows,
} from "../import";
import { toItemPayload } from "../payload";

type Result = { line: number; name: string; ok: boolean; message?: string };

const PREVIEW_LIMIT = 200;

/**
 * Bulk-create items from an Excel sheet. There is no bulk endpoint yet, so
 * rows are sent one at a time to the normal item create API.
 */
export function ItemImportDialog({
  masters,
  onClose,
}: {
  masters: ImportMasters;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ParsedItemRow[] | null>(null);
  const [readError, setReadError] = useState("");
  const [progress, setProgress] = useState<{ done: number; total: number }>();
  const [results, setResults] = useState<Result[] | null>(null);
  const importing = progress !== undefined && results === null;

  const ready = rows?.filter((r) => r.values) ?? [];
  const invalid = rows?.filter((r) => !r.values) ?? [];

  const downloadTemplate = async () => {
    try {
      await downloadWorkbook(
        "item_import_template",
        buildItemTemplate(masters),
      );
    } catch {
      toast.error("Could not build the template.");
    }
  };

  const readFile = async (file: File) => {
    setFileName(file.name);
    setRows(null);
    setResults(null);
    setProgress(undefined);
    setReadError("");
    try {
      const sheet = await readSheetRows(file);
      if (sheet.rows.length === 0) {
        setReadError("The first sheet has no rows under the header.");
        return;
      }
      const parsed = parseItemRows(sheet.rows, masters, sheet.lines);
      if (parsed.missingName) {
        setReadError(
          `No "Item Name" column on sheet "${sheet.sheet}". Use the template's header row.`,
        );
        return;
      }
      setRows(parsed.rows);
    } catch {
      setReadError("This file could not be read. Use .xlsm, .xlsx or .csv.");
    }
  };

  const runImport = async () => {
    const done: Result[] = [];
    setProgress({ done: 0, total: ready.length });
    for (const row of ready) {
      try {
        await apiClient.post(
          endpoints.items.items,
          toItemPayload(row.values as NonNullable<ParsedItemRow["values"]>),
        );
        done.push({ line: row.line, name: row.name, ok: true });
      } catch (error) {
        done.push({
          line: row.line,
          name: row.name,
          ok: false,
          message: error instanceof Error ? error.message : "Not saved",
        });
      }
      setProgress({ done: done.length, total: ready.length });
    }
    setResults(done);
    await qc.invalidateQueries({ queryKey: ["items"] });
    const saved = done.filter((r) => r.ok).length;
    if (saved === done.length) toast.success(`${saved} items imported`);
    else toast.error(`${saved} of ${done.length} items imported`);
  };

  const failed = results?.filter((r) => !r.ok) ?? [];

  return (
    <FormSheet
      open
      onClose={() => !importing && onClose()}
      size="xl"
      icon={<FileSpreadsheet size={18} />}
      title="Import items"
      description="Create many items at once from an Excel sheet."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={importing}>
            {results ? "Close" : "Cancel"}
          </Button>
          {!results && (
            <Button
              onClick={runImport}
              disabled={importing || ready.length === 0}
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <Upload size={15} />
              {importing
                ? `Importing ${progress?.done ?? 0} of ${progress?.total ?? 0}…`
                : `Import ${ready.length} item${ready.length === 1 ? "" : "s"}`}
            </Button>
          )}
        </>
      }
    >
      <div className="item-import">
        <div className="item-import-note" role="note">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>
            <strong>Bulk import API pending on the backend.</strong> Until it
            ships, items are created one by one through the normal item API, so
            a large file takes a while and a failed row does not undo the
            others.
          </span>
        </div>

        <ol className="item-import-steps">
          <li>
            <div>
              <strong>Download the template</strong>
              <p>
                It lists the columns, an example row, and the item types,
                categories, units, taxes and currencies you can use. An item
                export can also be edited and imported back.
              </p>
            </div>
            <Button variant="outline" onClick={downloadTemplate}>
              <Download size={15} /> Template (.xlsm)
            </Button>
          </li>
          <li>
            <div>
              <strong>Upload the filled sheet</strong>
              <p>
                The first sheet is read; row 1 must be the header. Required:{" "}
                {IMPORT_COLUMNS.filter((c) => c.required)
                  .map((c) => c.header)
                  .join(", ")}
                .
              </p>
            </div>
            <Button
              variant="outline"
              onClick={() => fileInput.current?.click()}
              disabled={importing}
            >
              <Upload size={15} /> {fileName ? "Choose another" : "Choose file"}
            </Button>
            <input
              ref={fileInput}
              type="file"
              hidden
              accept=".xlsm,.xlsx,.xls,.csv"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void readFile(file);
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
        {readError && (
          <p className="item-import-error" role="alert">
            {readError}
          </p>
        )}

        {rows && !results && (
          <>
            <div className="item-import-summary">
              <span className="ok">
                <CheckCircle2 size={15} /> {ready.length} ready
              </span>
              {invalid.length > 0 && (
                <span className="bad">
                  <XCircle size={15} /> {invalid.length} with errors (skipped)
                </span>
              )}
            </div>
            <div className="item-import-table">
              <table>
                <thead>
                  <tr>
                    <th>Row</th>
                    <th>Item</th>
                    <th>Status</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, PREVIEW_LIMIT).map((row) => (
                    <tr key={row.line} className={row.values ? "" : "bad"}>
                      <td>{row.line}</td>
                      <td>{row.name || "—"}</td>
                      <td>{row.values ? "Ready" : "Error"}</td>
                      <td>{[...row.errors, ...row.warnings].join(" ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length > PREVIEW_LIMIT && (
                <p className="item-import-more">
                  Showing the first {PREVIEW_LIMIT} of {rows.length} rows.
                </p>
              )}
            </div>
          </>
        )}

        {results && (
          <div className="item-import-summary">
            <span className="ok">
              <CheckCircle2 size={15} /> {results.length - failed.length}{" "}
              imported
            </span>
            {failed.length > 0 && (
              <span className="bad">
                <XCircle size={15} /> {failed.length} failed
              </span>
            )}
            {failed.length > 0 && (
              <ul className="item-import-failed">
                {failed.map((r) => (
                  <li key={r.line}>
                    Row {r.line} ({r.name}): {r.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </FormSheet>
  );
}
