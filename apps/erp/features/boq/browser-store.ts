/**
 * BOQs kept in this browser, standing in for the backend until its BOQ
 * routes exist. Follows the same contract (HELPER/BOQ_backend_plan.md):
 * revisions, locked old revisions and the version check on save.
 */
import { rowsFromApi, totalsOf } from "./tree";
import type {
  ApiBoqRow,
  BoqBody,
  BoqDetail,
  BoqListParams,
  BoqListResult,
} from "./types";

const KEY = "altrex_boq_preview";

type Saved = { nextId: number; boqs: Omit<BoqDetail, "revisions">[] };

/** Shaped like a failed request, so the screens treat both the same. */
function fail(status: number, message: string): never {
  throw Object.assign(new Error(message), {
    response: { status, data: { message } },
  });
}

function read(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (saved && Array.isArray(saved.boqs)) return saved;
  } catch {
    // Unreadable: start again below.
  }
  return { nextId: 1, boqs: [] };
}

function write(saved: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    fail(507, "This browser's storage is full. Delete a BOQ and try again.");
  }
}

function find(saved: Saved, id: string | number) {
  return (
    saved.boqs.find((boq) => String(boq.boq_id) === String(id)) ??
    fail(404, "This BOQ was not found in this browser.")
  );
}

const withRevisions = (
  saved: Saved,
  boq: Omit<BoqDetail, "revisions">,
): BoqDetail => ({
  ...structuredClone(boq),
  revisions: saved.boqs
    .filter((other) => other.boq_no === boq.boq_no)
    .sort((a, b) => b.revision_no - a.revision_no)
    .map(({ boq_id, revision_no, is_latest, boq_date }) => ({
      boq_id,
      revision_no,
      is_latest,
      boq_date,
    })),
});

const withIds = (saved: Saved, rows: ApiBoqRow[], fresh = false): ApiBoqRow[] =>
  rows.map((row) => ({
    ...row,
    row_id: fresh || row.row_id === undefined ? saved.nextId++ : row.row_id,
    children: withIds(saved, row.children ?? [], fresh),
  }));

const totals = (rows: ApiBoqRow[]) => {
  const { supply, itc, total } = totalsOf(rowsFromApi(rows));
  return { supply_total: supply, itc_total: itc, grand_total: total };
};

export const browserBoqs = {
  async list(params: BoqListParams): Promise<BoqListResult> {
    const q = params.search?.trim().toLowerCase();
    const limit = params.limit ?? 20;
    const start = ((params.page ?? 1) - 1) * limit;
    const boqs = read()
      .boqs.filter(
        (boq) =>
          boq.is_latest &&
          (!params.project_id ||
            String(boq.project_id) === String(params.project_id)) &&
          (!q ||
            `${boq.boq_no} ${boq.document_title} ${boq.project_name}`
              .toLowerCase()
              .includes(q)),
      )
      .sort((a, b) => b.boq_id - a.boq_id);
    return { boqs: boqs.slice(start, start + limit), total: boqs.length };
  },

  async get(id: string | number): Promise<BoqDetail> {
    const saved = read();
    return withRevisions(saved, find(saved, id));
  },

  async create(body: BoqBody): Promise<BoqDetail> {
    const saved = read();
    const year = new Date().getFullYear();
    const last = Math.max(
      0,
      ...saved.boqs
        .filter((boq) => boq.boq_no.startsWith(`BOQ-${year}-`))
        .map((boq) => Number(boq.boq_no.split("-")[2])),
    );
    const boq = {
      ...body,
      boq_id: saved.nextId++,
      boq_no: `BOQ-${year}-${String(last + 1).padStart(3, "0")}`,
      revision_no: 0,
      is_latest: true,
      version: 1,
      rows: withIds(saved, body.rows, true),
      updated_at: new Date().toISOString(),
      ...totals(body.rows),
    };
    saved.boqs.push(boq);
    write(saved);
    return withRevisions(saved, boq);
  },

  async save(id: string | number, body: BoqBody): Promise<BoqDetail> {
    const saved = read();
    const boq = find(saved, id);
    if (!boq.is_latest) fail(409, "This revision is locked.");
    if (boq.version !== body.version)
      fail(409, "This BOQ was changed since you opened it.");
    Object.assign(boq, body, {
      version: boq.version + 1,
      rows: withIds(saved, body.rows),
      updated_at: new Date().toISOString(),
      ...totals(body.rows),
    });
    write(saved);
    return withRevisions(saved, boq);
  },

  async revise(id: string | number): Promise<BoqDetail> {
    const saved = read();
    const old = find(saved, id);
    if (!old.is_latest) fail(409, "Only the latest revision can be revised.");
    const boq = {
      ...structuredClone(old),
      boq_id: saved.nextId++,
      revision_no: old.revision_no + 1,
      version: 1,
      rows: withIds(saved, old.rows, true),
      updated_at: new Date().toISOString(),
    };
    old.is_latest = false;
    saved.boqs.push(boq);
    write(saved);
    return withRevisions(saved, boq);
  },

  async remove(id: string | number): Promise<void> {
    const saved = read();
    const { boq_no } = find(saved, id);
    saved.boqs = saved.boqs.filter((boq) => boq.boq_no !== boq_no);
    write(saved);
  },
};
