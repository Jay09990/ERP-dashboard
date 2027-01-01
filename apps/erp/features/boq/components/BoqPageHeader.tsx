"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { Select } from "@/components/shared/Select";
import { formatBoqDate, revisionLabel } from "../format";
import type { BoqDetail } from "../types";

/** Title, revision picker and actions above a BOQ. */
export function BoqPageHeader({
  boq,
  children,
}: {
  boq?: BoqDetail;
  children?: ReactNode;
}) {
  const router = useRouter();
  const revisions = boq?.revisions ?? [];
  return (
    <div className="altrex-page-header" style={{ flexWrap: "wrap" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
        <Link
          href="/projects/boq"
          className="altrex-icon-button"
          aria-label="Back to BOQs"
        >
          <ArrowLeft size={17} />
        </Link>
        <div>
          <span className="altrex-eyebrow">
            {boq
              ? `${boq.boq_no} · ${revisionLabel(boq.revision_no)}`
              : "Bill of quantities"}
          </span>
          <h1>{boq?.document_title || "New BOQ"}</h1>
        </div>
      </div>
      <div className="boq-bar-actions">
        {boq && revisions.length > 1 && (
          <Select
            className="altrex-input"
            style={{ width: "auto", minWidth: 170 }}
            aria-label="Revision"
            value={String(boq.boq_id)}
            onChange={(event) =>
              router.push(`/projects/boq/${event.target.value}`)
            }
          >
            {revisions.map((revision) => (
              <option key={revision.boq_id} value={String(revision.boq_id)}>
                {[
                  revisionLabel(revision.revision_no),
                  formatBoqDate(revision.boq_date),
                  revision.is_latest ? "(latest)" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              </option>
            ))}
          </Select>
        )}
        {children}
      </div>
    </div>
  );
}
