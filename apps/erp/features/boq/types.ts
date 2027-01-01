/** `item` = a numbered section or subsection; `note` = a description line. */
export type BoqRowType = "item" | "note";

/** A row as the editor holds it. Numbers stay as typed text. */
export type BoqRow = {
  /** Identifies the row in the browser, before and after it is saved. */
  key: string;
  row_id?: number;
  row_type: BoqRowType;
  description: string;
  quantity: string;
  /** "R.O.": priced, but without a quantity and not in the totals. */
  is_rate_only: boolean;
  unit_id: string;
  unit_name?: string;
  supply_rate: string;
  itc_rate: string;
  children: BoqRow[];
};

/** The printed heading, filled in once per BOQ. */
export type BoqHeader = {
  party_id: string;
  project_id: string;
  project_name: string;
  architect_name: string;
  document_title: string;
  boq_date: string;
};

export type ApiId = string | number;

/** A row as the API sends and takes it. */
export type ApiBoqRow = {
  row_id?: number;
  row_type: BoqRowType;
  description: string;
  quantity?: number | string | null;
  is_rate_only?: boolean | number;
  unit_id?: ApiId | null;
  unit_name?: string | null;
  supply_rate?: number | string | null;
  itc_rate?: number | string | null;
  children?: ApiBoqRow[];
};

export type BoqRevision = {
  boq_id: number;
  revision_no: number;
  is_latest: boolean;
  boq_date?: string;
};

export type BoqSummary = {
  boq_id: number;
  boq_no: string;
  revision_no: number;
  party_id?: ApiId | null;
  party_name?: string | null;
  project_id?: ApiId | null;
  project_name: string;
  document_title: string;
  boq_date: string;
  grand_total: number | string;
  updated_at?: string;
};

export type BoqDetail = BoqSummary & {
  is_latest: boolean;
  version: number;
  architect_name?: string | null;
  supply_total: number | string;
  itc_total: number | string;
  revisions: BoqRevision[];
  rows: ApiBoqRow[];
};

export type BoqBody = {
  party_id: number | null;
  project_id: number | null;
  project_name: string;
  architect_name: string | null;
  document_title: string;
  boq_date: string;
  version?: number;
  rows: ApiBoqRow[];
};

export type BoqListParams = {
  search?: string;
  project_id?: string;
  page?: number;
  limit?: number;
};

export type BoqListResult = { boqs: BoqSummary[]; total: number };
