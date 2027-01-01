"use client";

import "../boq.css";
import { Button, confirmDialog, toast } from "@altrex/ui";
import { GitBranchPlus, Plus, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";

import { apiErrorText } from "@/lib/api/error-message";
import { useSessionStore } from "@/stores/session-store";
import { useReviseBoq, useSaveBoq } from "../api";
import { clearBoqDraft, readBoqDraft, writeBoqDraft } from "../boq-draft";
import { editorReducer, startState } from "../editor-state";
import { useProjects, useUnits, withUnitNames } from "../lookups";
import { numbersOf, toBody, totalsOf, validateBoq } from "../tree";
import type { BoqDetail } from "../types";
import { BoqHeaderFields } from "./BoqHeaderFields";
import { BoqPageHeader } from "./BoqPageHeader";
import { BrowserOnlyNotice, ExportButtons } from "./BoqTools";
import { SectionCard, Totals } from "./SectionCard";

const statusOf = (error: unknown) =>
  (error as { response?: { status?: number } } | null)?.response?.status;

export function BoqEditor({
  boq,
  projectId,
  onReload,
}: {
  /** Undefined for a new BOQ. */
  boq?: BoqDetail;
  /** Project a new BOQ starts from. */
  projectId?: string;
  /** Loads the saved BOQ again, dropping what is on screen. */
  onReload?: () => void;
}) {
  const router = useRouter();
  const units = useUnits();
  const projects = useProjects();
  const [state, dispatch] = useReducer(editorReducer, boq, startState);
  const { header, rows, errors, dirty } = state;
  const save = useSaveBoq();
  const revise = useReviseBoq();

  // The version this work is based on. Kept apart from `boq`, which a
  // background refresh may move on: saving must then fail, not overwrite.
  const version = useRef(boq?.version);

  const scope = useSessionStore(
    (s) => `${s.session?.company?.id ?? ""}:${s.session?.user?.id ?? ""}`,
  );
  const draftId = boq ? String(boq.boq_id) : "new";
  const [draft, setDraft] = useState<ReturnType<typeof readBoqDraft>>(null);
  useEffect(() => setDraft(readBoqDraft(scope, draftId)), [scope, draftId]);

  // Keep unsaved work in the browser: shortly after typing stops, and when
  // leaving the page. An older draft waits until the user has chosen.
  const unsaved = useRef<(() => void) | null>(null);
  unsaved.current =
    dirty && !draft
      ? () =>
          writeBoqDraft(scope, draftId, {
            header,
            rows,
            version: version.current,
          })
      : null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs on typing
  useEffect(() => {
    const timer = setTimeout(() => unsaved.current?.(), 700);
    return () => clearTimeout(timer);
  }, [header, rows, draft]);
  useEffect(() => {
    const flush = () => unsaved.current?.();
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  // A BOQ started from a project takes its name and customer.
  const filled = useRef(false);
  useEffect(() => {
    if (boq || !projectId || filled.current) return;
    const project = projects.find(
      (p) => String(p.project_id ?? p.id) === projectId,
    );
    if (!project) return;
    filled.current = true;
    dispatch({
      type: "header",
      patch: {
        project_id: projectId,
        project_name: project.project_name,
        party_id: project.party_id == null ? "" : String(project.party_id),
      },
    });
  }, [boq, projectId, projects]);

  const numbers = useMemo(() => numbersOf(rows, ""), [rows]);
  const totals = useMemo(() => totalsOf(rows), [rows]);

  const submit = () => {
    const found = validateBoq(header, rows);
    dispatch({ type: "errors", errors: found });
    if (found) {
      toast.error("Some fields need attention. They are marked in red.");
      requestAnimationFrame(() =>
        document
          .querySelector(".boq-hint.is-error")
          ?.scrollIntoView({ block: "center" }),
      );
      return;
    }
    save.mutate(
      { id: boq?.boq_id, body: toBody(header, rows, version.current) },
      {
        onSuccess: (saved) => {
          clearBoqDraft(scope, draftId);
          setDraft(null);
          version.current = saved.version;
          dispatch({ type: "saved", boq: saved });
          toast.success("BOQ saved.");
          if (!boq) {
            unsaved.current = null;
            router.replace(`/projects/boq/${saved.boq_id}`);
          }
        },
      },
    );
  };

  const newRevision = async () => {
    if (
      !boq ||
      !(await confirmDialog({
        title: `Create revision R${boq.revision_no + 1}?`,
        description: `R${boq.revision_no} will be locked. You can still open and export it.`,
        confirmLabel: "Create revision",
      }))
    )
      return;
    revise.mutate(boq.boq_id, {
      onSuccess: (next) => router.push(`/projects/boq/${next.boq_id}`),
      onError: (error) =>
        toast.error(apiErrorText(error, "Could not create the revision.")),
    });
  };

  const reload = () => {
    clearBoqDraft(scope, draftId);
    unsaved.current = null;
    onReload?.();
  };

  const isConflict = statusOf(save.error) === 409;

  return (
    <div>
      <BoqPageHeader boq={boq}>
        <ExportButtons
          load={async () => ({
            boq_no: boq?.boq_no,
            revision_no: boq?.revision_no,
            header,
            rows: withUnitNames(rows, units),
          })}
        />
        {boq && (
          <Button
            type="button"
            variant="outline"
            disabled={dirty || revise.isPending}
            title={dirty ? "Save your changes first" : undefined}
            onClick={newRevision}
          >
            <GitBranchPlus size={15} /> New revision
          </Button>
        )}
      </BoqPageHeader>

      <BrowserOnlyNotice />

      {draft && (
        <div className="boq-banner">
          <span>
            You have unsaved work on this BOQ from{" "}
            {new Date(draft.savedAt).toLocaleString("en-IN", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
            .
          </span>
          <div>
            <Button
              type="button"
              onClick={() => {
                version.current = draft.version;
                dispatch({
                  type: "restore",
                  header: draft.header,
                  rows: draft.rows,
                });
                setDraft(null);
              }}
            >
              Restore
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                clearBoqDraft(scope, draftId);
                setDraft(null);
              }}
            >
              Discard
            </Button>
          </div>
        </div>
      )}

      {save.error && (
        <div className="boq-banner is-error" role="alert">
          <span>
            {isConflict
              ? "This BOQ was changed or locked by someone else after you opened it, so your changes were not saved. Export your copy first if you need it, then load the latest."
              : apiErrorText(save.error, "Could not save the BOQ.")}
          </span>
          {isConflict && onReload && (
            <Button type="button" variant="outline" onClick={reload}>
              Load latest
            </Button>
          )}
        </div>
      )}

      <BoqHeaderFields
        header={header}
        errors={errors.header}
        dispatch={dispatch}
      />

      {rows.map((section, i) => (
        <SectionCard
          key={section.key}
          section={section}
          number={numbers[i]}
          collapsed={state.collapsed.has(section.key)}
          isFirst={i === 0}
          isLast={i === rows.length - 1}
          units={units}
          errors={errors.rows}
          focusKey={state.focusKey}
          dispatch={dispatch}
        />
      ))}

      <Button
        type="button"
        variant="outline"
        onClick={() => dispatch({ type: "add", parent: null, rowType: "item" })}
      >
        <Plus size={15} /> Add section {rows.length + 1}
      </Button>

      <div className="boq-bar">
        <Totals label="Grand Total" amounts={totals} />
        <div className="boq-bar-actions">
          {dirty && <span className="boq-hint">Unsaved changes</span>}
          <Button
            type="button"
            disabled={save.isPending || (Boolean(boq) && !dirty)}
            onClick={submit}
          >
            <Save size={15} /> {save.isPending ? "Saving…" : "Save BOQ"}
          </Button>
        </div>
      </div>
    </div>
  );
}
