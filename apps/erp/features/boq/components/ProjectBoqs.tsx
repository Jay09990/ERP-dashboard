"use client";

import "../boq.css";
import { Plus } from "lucide-react";
import Link from "next/link";

import { apiErrorText } from "@/lib/api/error-message";
import { useBoqAccess } from "../access";
import { useBoqs } from "../api";
import { BoqTable } from "./BoqList";

/** The BOQs linked to a project, on its BOQ tab. */
export function ProjectBoqs({ projectId }: { projectId: string }) {
  const { canCreate } = useBoqAccess();
  const { data, error, isLoading } = useBoqs({
    project_id: projectId,
    limit: 100,
  });
  const boqs = data?.boqs ?? [];
  return (
    <section className="altrex-card" style={{ marginBottom: "1rem" }}>
      <div className="altrex-page-header" style={{ marginBottom: "0.75rem" }}>
        <div>
          <h2>BOQ documents</h2>
          <p>Sectioned BOQs for this project, with revisions and exports.</p>
        </div>
        {canCreate && (
          <Link
            href={`/projects/boq/new?project=${encodeURIComponent(projectId)}`}
            className="altrex-button altrex-button-secondary"
          >
            <Plus size={15} /> New BOQ
          </Link>
        )}
      </div>
      {error ? (
        <div role="alert" className="altrex-table-state-error">
          {apiErrorText(error, "Could not load this project's BOQs.")}
        </div>
      ) : isLoading ? (
        <div className="altrex-table-state">Loading BOQs...</div>
      ) : boqs.length === 0 ? (
        <div className="altrex-table-state">No BOQ linked yet.</div>
      ) : (
        <BoqTable boqs={boqs} showProject={false} />
      )}
    </section>
  );
}
