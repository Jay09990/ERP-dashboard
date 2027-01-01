/** Unsaved BOQ work, kept in the browser so a refresh does not lose it. */
import type { BoqHeader, BoqRow } from "./types";

export type BoqDraft = {
  header: BoqHeader;
  rows: BoqRow[];
  /** Version the work started from; undefined for a new BOQ. */
  version?: number;
  savedAt: string;
};

/** `scope` is the company and user, `id` the BOQ or "new". */
const keyOf = (scope: string, id: string) => `altrex_boq_draft:${scope}:${id}`;

export function readBoqDraft(scope: string, id: string): BoqDraft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(keyOf(scope, id)) ?? "null");
    return draft?.header && Array.isArray(draft.rows) ? draft : null;
  } catch {
    return null;
  }
}

export function writeBoqDraft(
  scope: string,
  id: string,
  draft: Omit<BoqDraft, "savedAt">,
) {
  try {
    localStorage.setItem(
      keyOf(scope, id),
      JSON.stringify({ ...draft, savedAt: new Date().toISOString() }),
    );
  } catch {
    // Storage full or blocked: the work is still on screen.
  }
}

export function clearBoqDraft(scope: string, id: string) {
  try {
    localStorage.removeItem(keyOf(scope, id));
  } catch {
    // Nothing to clear.
  }
}
