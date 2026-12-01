"use client";

import { stockApi } from "@/features/inventory/api";
import { procurementApi } from "@/features/projects/api";
import { apiClient } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { useQueries } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { extractRecord, extractRecords } from "./ProjectUi";

import {
  type Row,
  buildMaterialLines,
  fmt,
  lineItems,
  nextGap,
} from "../material-journey";

function Stage({
  label,
  value,
  max,
  tone,
}: {
  label: string;
  value: number;
  max: number;
  tone: string;
}) {
  return (
    <div className={`journey-stage is-${tone}`}>
      <span>{label}</span>
      <div className="journey-bar" aria-hidden="true">
        <i
          style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }}
        />
      </div>
      <b>{fmt(value)}</b>
    </div>
  );
}

/** Material journey for one project, with the next action per item. */
export function MaterialJourney({
  projectId,
  boqItems,
}: {
  projectId: string;
  boqItems: Row[];
}) {
  const reqQuery = procurementApi.useRequisitions();
  const issueQuery = procurementApi.useSiteIssues();
  const stockQuery = stockApi.useSummary();

  const requisitionRows = useMemo(
    () =>
      extractRecords<Row>(reqQuery.data).filter(
        (r) => String(r.project_id) === projectId,
      ),
    [reqQuery.data, projectId],
  );
  const issueRows = useMemo(
    () =>
      extractRecords<Row>(issueQuery.data).filter(
        (r) => String(r.project_id) === projectId,
      ),
    [issueQuery.data, projectId],
  );

  // List rows may omit their item lines; load details only for those.
  const needDetail = (rows: Row[], idKey: string) =>
    rows
      .filter((r) => lineItems(r).length === 0 && r[idKey] != null)
      .map((r) => String(r[idKey]));
  const reqIds = needDetail(requisitionRows, "requisition_id");
  const issueIds = needDetail(issueRows, "issue_id");
  const details = useQueries({
    queries: [
      ...reqIds.map((id) => ({
        queryKey: ["procurement", "requisition", id],
        queryFn: () =>
          apiClient.get<unknown>(endpoints.procurement.requisition(id)),
      })),
      ...issueIds.map((id) => ({
        queryKey: ["procurement", "site-issue", id],
        queryFn: () =>
          apiClient.get<unknown>(endpoints.procurement.siteIssue(id)),
      })),
    ],
  });

  const detailData = details.map((d) => d.data);
  const withDetail = (
    rows: Row[],
    idKey: string,
    offset: number,
    ids: string[],
  ) =>
    rows.map((row) => {
      const index = ids.indexOf(String(row[idKey]));
      if (index < 0) return row;
      const detail = extractRecord<Row>(detailData[offset + index]);
      return detail ? { ...row, ...detail } : row;
    });
  const lines = buildMaterialLines({
    projectId,
    boqItems,
    requisitions: withDetail(requisitionRows, "requisition_id", 0, reqIds),
    siteIssues: withDetail(issueRows, "issue_id", reqIds.length, issueIds),
    stock: stockQuery.isSuccess ? extractRecords<Row>(stockQuery.data) : null,
  });

  const loading =
    reqQuery.isLoading ||
    issueQuery.isLoading ||
    details.some((d) => d.isLoading);

  if (loading) {
    return <p className="cockpit-empty">Loading material movements…</p>;
  }
  if (lines.length === 0) {
    return (
      <div className="journey-empty">
        <p>
          No materials yet. Add material lines to the BOQ, then raise a
          requisition to start the journey.
        </p>
        <Link
          href="/procurement/requisitions"
          className="altrex-button altrex-button-secondary"
        >
          Requisitions
        </Link>
      </div>
    );
  }

  return (
    <div className="journey">
      <p className="journey-legend">
        Planned in BOQ <ArrowRight size={12} aria-hidden="true" /> Requested{" "}
        <ArrowRight size={12} aria-hidden="true" /> Issued to site{" "}
        <ArrowRight size={12} aria-hidden="true" /> Consumed
      </p>
      <ul className="journey-list">
        {lines.map((line) => {
          const max = Math.max(
            line.planned,
            line.requested + line.requestedDraft,
            line.issued,
            line.consumed,
            1,
          );
          const gap = nextGap(line);
          return (
            <li key={line.itemId} className="journey-item">
              <div className="journey-head">
                <b>{line.name}</b>
                {line.inStock != null && (
                  <small>{fmt(line.inStock)} in stock</small>
                )}
              </div>
              <div className="journey-stages">
                <Stage
                  label="Planned"
                  value={line.planned}
                  max={max}
                  tone="plan"
                />
                <Stage
                  label={
                    line.requestedDraft
                      ? "Requested (incl. drafts)"
                      : "Requested"
                  }
                  value={line.requested + line.requestedDraft}
                  max={max}
                  tone="request"
                />
                <Stage
                  label="Issued"
                  value={line.issued}
                  max={max}
                  tone="issue"
                />
                <Stage
                  label="Consumed"
                  value={line.consumed}
                  max={max}
                  tone="use"
                />
              </div>
              <div className={`journey-gap is-${gap.tone}`}>
                {gap.tone === "ok" ? (
                  <CheckCircle2 size={14} aria-hidden="true" />
                ) : (
                  <AlertTriangle size={14} aria-hidden="true" />
                )}
                <span>{gap.text}</span>
                {gap.href && (
                  <Link href={gap.href}>
                    {gap.cta}
                    <ArrowRight size={12} aria-hidden="true" />
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
