"use client";

import "../boq.css";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  confirmDialog,
  toast,
} from "@altrex/ui";
import {
  FileDown,
  FileSpreadsheet,
  GitBranchPlus,
  MoreVertical,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { apiErrorText } from "@/lib/api/error-message";
import { useBoqAccess } from "../access";
import { fetchBoq, useBoqs, useDeleteBoq, useReviseBoq } from "../api";
import { formatBoqDate, formatMoney, revisionLabel } from "../format";
import { useCustomerOptions, useUnits, withUnitNames } from "../lookups";
import { headerFromApi, rowsFromApi } from "../tree";
import type { BoqSummary } from "../types";
import { BrowserOnlyNotice, useBoqExport } from "./BoqTools";

const PAGE_SIZE = 20;

function RowActions({ boq }: { boq: BoqSummary }) {
  const router = useRouter();
  const units = useUnits();
  const { canUpdate, canDelete } = useBoqAccess();
  const revise = useReviseBoq();
  const remove = useDeleteBoq();
  const { busy, run } = useBoqExport(async () => {
    const full = await fetchBoq(boq.boq_id);
    return {
      boq_no: full.boq_no,
      revision_no: full.revision_no,
      header: headerFromApi(full),
      rows: withUnitNames(rowsFromApi(full.rows), units),
    };
  });

  const newRevision = async () => {
    const next = Number(boq.revision_no) + 1;
    if (
      !(await confirmDialog({
        title: `Create revision R${next} of ${boq.boq_no}?`,
        description: `${revisionLabel(boq.revision_no)} will be locked. You can still open and export it.`,
        confirmLabel: "Create revision",
      }))
    )
      return;
    revise.mutate(boq.boq_id, {
      onSuccess: (made) => router.push(`/projects/boq/${made.boq_id}`),
      onError: (error) =>
        toast.error(apiErrorText(error, "Could not create the revision.")),
    });
  };

  const deleteBoq = async () => {
    if (
      !(await confirmDialog({
        title: `Delete ${boq.boq_no}?`,
        description: "This deletes the BOQ and all its revisions.",
        destructive: true,
      }))
    )
      return;
    remove.mutate(boq.boq_id, {
      onSuccess: () => toast.success(`${boq.boq_no} deleted.`),
      onError: (error) =>
        toast.error(apiErrorText(error, "Could not delete the BOQ.")),
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="altrex-icon-button"
          aria-label={`Actions for ${boq.boq_no}`}
          disabled={busy !== null || revise.isPending || remove.isPending}
        >
          <MoreVertical size={16} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => run("xlsx")}>
          <FileSpreadsheet size={15} /> Excel
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => run("pdf")}>
          <FileDown size={15} /> PDF
        </DropdownMenuItem>
        {canUpdate && (
          <DropdownMenuItem onSelect={newRevision}>
            <GitBranchPlus size={15} /> New revision
          </DropdownMenuItem>
        )}
        {canDelete && (
          <DropdownMenuItem onSelect={deleteBoq}>
            <Trash2 size={15} /> Delete
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The rows of a BOQ list; also used on a project's BOQ tab. */
export function BoqTable({
  boqs,
  showProject = true,
}: {
  boqs: BoqSummary[];
  showProject?: boolean;
}) {
  const customers = useCustomerOptions();
  const customerOf = (boq: BoqSummary) =>
    boq.party_name ??
    customers.find((c) => c.value === String(boq.party_id))?.label ??
    "—";
  return (
    <div className="altrex-table-wrap">
      <table className="altrex-table">
        <thead>
          <tr>
            <th>BOQ No</th>
            <th>Document</th>
            {showProject && <th>Project</th>}
            {showProject && <th>Customer</th>}
            <th>Revision</th>
            <th>Date</th>
            <th style={{ textAlign: "right" }}>Grand Total</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {boqs.map((boq) => (
            <tr key={boq.boq_id}>
              <td>
                <Link
                  href={`/projects/boq/${boq.boq_id}`}
                  style={{ color: "var(--altrex-link)", fontWeight: 600 }}
                >
                  {boq.boq_no}
                </Link>
              </td>
              <td>{boq.document_title}</td>
              {showProject && <td>{boq.project_name}</td>}
              {showProject && <td>{customerOf(boq)}</td>}
              <td>{revisionLabel(boq.revision_no)}</td>
              <td>{formatBoqDate(boq.boq_date)}</td>
              <td
                style={{
                  textAlign: "right",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {formatMoney(boq.grand_total)}
              </td>
              <td style={{ textAlign: "right" }}>
                <RowActions boq={boq} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function BoqList() {
  const { canCreate } = useBoqAccess();
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(typed.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [typed]);

  const { data, error, isLoading } = useBoqs({
    search,
    page,
    limit: PAGE_SIZE,
  });
  const boqs = data?.boqs ?? [];
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));

  // Deleting the last BOQ on the last page steps back to one that exists.
  useEffect(() => {
    if (data && page > pages) setPage(pages);
  }, [data, page, pages]);

  return (
    <div>
      <div className="altrex-page-header">
        <div>
          <span className="altrex-eyebrow">Project Management</span>
          <h1>Bill of Quantities</h1>
          <p>Build sectioned BOQs, keep revisions, and export them.</p>
        </div>
        {canCreate && (
          <Link
            href="/projects/boq/new"
            className="altrex-button altrex-button-primary"
          >
            <Plus size={15} /> New BOQ
          </Link>
        )}
      </div>
      <BrowserOnlyNotice />
      <section className="altrex-card" style={{ marginBottom: "1rem" }}>
        <input
          type="search"
          className="altrex-input"
          style={{ width: "min(100%, 24rem)" }}
          placeholder="Search by number, document or project…"
          aria-label="Search BOQs"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
      </section>
      {error ? (
        <div role="alert" className="altrex-table-state-error">
          {apiErrorText(error, "Could not load BOQs.")}
        </div>
      ) : isLoading ? (
        <div className="altrex-table-state">Loading BOQs...</div>
      ) : boqs.length === 0 ? (
        <div className="altrex-table-state">
          {search
            ? "No BOQ matches your search."
            : "No BOQs yet. Click New BOQ to make the first one."}
        </div>
      ) : (
        <>
          <BoqTable boqs={boqs} />
          {pages > 1 && (
            <div
              className="boq-bar-actions"
              style={{ justifyContent: "flex-end", marginTop: "0.75rem" }}
            >
              <Button
                variant="outline"
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </Button>
              <span>
                Page {page} of {pages}
              </span>
              <Button
                variant="outline"
                disabled={page === pages}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
