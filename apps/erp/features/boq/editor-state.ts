import {
  addRow,
  duplicateRow,
  emptyHeader,
  headerFromApi,
  moveRow,
  newRow,
  removeRow,
  rowsFromApi,
  updateRow,
} from "./tree";
import type { BoqDetail, BoqHeader, BoqRow, BoqRowType } from "./types";
import type { BoqErrors } from "./tree";

export type EditorState = {
  header: BoqHeader;
  rows: BoqRow[];
  errors: BoqErrors;
  /** Main sections that are folded away. */
  collapsed: ReadonlySet<string>;
  focusKey: string | null;
  dirty: boolean;
};

export type EditorAction =
  | { type: "header"; patch: Partial<BoqHeader> }
  | { type: "update"; key: string; patch: Partial<BoqRow> }
  | { type: "add"; parent: string | null; rowType: BoqRowType }
  | { type: "move"; key: string; by: -1 | 1 }
  | { type: "duplicate"; key: string }
  | { type: "remove"; key: string }
  | { type: "toggle"; key: string }
  | { type: "errors"; errors: BoqErrors | null }
  | { type: "restore"; header: BoqHeader; rows: BoqRow[] }
  | { type: "saved"; boq: BoqDetail };

const noErrors: BoqErrors = { header: {}, rows: {}, sections: [] };

/** A BOQ longer than this opens with its sections folded, so it opens fast. */
const FOLD_FROM_ROWS = 60;

const countAll = (rows: BoqRow[]): number =>
  rows.reduce((n, row) => n + 1 + countAll(row.children), 0);

const foldIfLong = (rows: BoqRow[]) =>
  new Set(
    countAll(rows) > FOLD_FROM_ROWS ? rows.slice(1).map((r) => r.key) : [],
  );

export function startState(boq?: BoqDetail): EditorState {
  const rows = boq ? rowsFromApi(boq.rows) : [newRow()];
  return {
    header: boq ? headerFromApi(boq) : emptyHeader(),
    rows,
    errors: noErrors,
    collapsed: foldIfLong(rows),
    focusKey: null,
    dirty: false,
  };
}

/** The same list without one key; the same object when it had none. */
function without<T>(record: Record<string, T>, keys: string[]) {
  if (!keys.some((key) => key in record)) return record;
  const next = { ...record };
  for (const key of keys) delete next[key];
  return next;
}

const edited = (state: EditorState, rows: BoqRow[]): EditorState =>
  rows === state.rows ? state : { ...state, rows, dirty: true };

export function editorReducer(
  state: EditorState,
  action: EditorAction,
): EditorState {
  switch (action.type) {
    case "header":
      return {
        ...state,
        header: { ...state.header, ...action.patch },
        errors: {
          ...state.errors,
          header: without(state.errors.header, Object.keys(action.patch)),
        },
        dirty: true,
      };
    case "update": {
      const rows = without(state.errors.rows, [action.key]);
      return {
        ...edited(state, updateRow(state.rows, action.key, action.patch)),
        errors:
          rows === state.errors.rows ? state.errors : { ...state.errors, rows },
      };
    }
    case "add": {
      const row = newRow(action.rowType);
      return {
        ...edited(state, addRow(state.rows, action.parent, row)),
        focusKey: row.key,
      };
    }
    case "move":
      return edited(state, moveRow(state.rows, action.key, action.by));
    case "duplicate":
      return edited(state, duplicateRow(state.rows, action.key));
    case "remove":
      return edited(state, removeRow(state.rows, action.key));
    case "toggle": {
      const collapsed = new Set(state.collapsed);
      if (!collapsed.delete(action.key)) collapsed.add(action.key);
      return { ...state, collapsed };
    }
    case "errors": {
      const errors = action.errors ?? noErrors;
      const collapsed = new Set(state.collapsed);
      for (const key of errors.sections) collapsed.delete(key);
      return { ...state, errors, collapsed };
    }
    case "restore":
      return {
        ...state,
        header: action.header,
        rows: action.rows,
        collapsed: foldIfLong(action.rows),
        dirty: true,
      };
    case "saved": {
      // Rows come back with their ids; keep open what was open.
      const rows = rowsFromApi(action.boq.rows);
      const collapsed = new Set(
        rows
          .filter((_, i) => state.collapsed.has(state.rows[i]?.key))
          .map((row) => row.key),
      );
      return { ...startState(action.boq), rows, collapsed };
    }
  }
}
