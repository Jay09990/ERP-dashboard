"use client";

import { sortByName } from "@/lib/sort-options";
import { projectApi } from "@/features/projects/api";
import { LoadingState } from "@altrex/ui";
import { useEffect, useState } from "react";
import { MaterialJourney } from "./MaterialJourney";
import { extractRecord, extractRecords } from "./ProjectUi";

import { Select } from "@/components/shared/Select";

type Row = Record<string, unknown>;

const BOQ_KEYS = ["boqItems", "boq_items", "project_boq_items"];
const ACTIVE = new Set(["approved", "in_progress", "on_hold", "delayed"]);

/** Material journey across procurement, one project at a time. */
export function MaterialsOverview() {
  const projectsQuery = projectApi.useList();
  const projects = extractRecords<Row>(projectsQuery.data);
  const [projectId, setProjectId] = useState("");

  // Default to the first project that can still receive material.
  useEffect(() => {
    if (projectId || projects.length === 0) return;
    const first =
      projects.find((p) => ACTIVE.has(String(p.status))) ?? projects[0];
    setProjectId(String(first.project_id ?? first.id ?? ""));
  }, [projectId, projects]);

  const detailQuery = projectApi.useDetail(projectId || null);
  const project = extractRecord<Row>(detailQuery.data);
  const boqItems = BOQ_KEYS.map((k) => project?.[k]).find(Array.isArray) ?? [];

  return (
    <div>
      <div className="altrex-page-header">
        <div>
          <span className="altrex-eyebrow">Procurement</span>
          <h1>Material journey</h1>
          <p>
            Follow each project material from the BOQ through requisition and
            site issue, and see what is holding it up.
          </p>
        </div>
        <label className="materials-project-select">
          <span>Project</span>
          <Select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            disabled={projects.length === 0}
          >
            {projects.length === 0 && <option value="">No projects</option>}
            {sortByName(projects).map((p) => (
              <option
                key={String(p.project_id ?? p.id)}
                value={String(p.project_id ?? p.id)}
              >
                {String(p.project_name ?? `Project #${p.project_id}`)}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <section className="altrex-card">
        {projectsQuery.isLoading || detailQuery.isLoading ? (
          <LoadingState message="Loading project materials..." />
        ) : projectId ? (
          <MaterialJourney projectId={projectId} boqItems={boqItems as Row[]} />
        ) : (
          <p className="cockpit-empty">Create a project to track materials.</p>
        )}
      </section>
    </div>
  );
}
