/**
 * Changing a document's status from the list: POST to the document's own
 * status address, e.g. POST /api/invoice/:invoiceId/:status. The backend
 * changes only the status and checks the move against its allowed moves
 * (status-flows.ts holds the same table for the UI).
 */

/** A record as the API returns it; its fields vary by document type. */
// biome-ignore lint/suspicious/noExplicitAny: untyped backend JSON
type ApiRow = Record<string, any>;

/** A status value; which ones a document can have is in status-flows.ts. */
export type DocumentStatus = string;

/** The status-change address: the document's detail address plus the status. */
export function statusChangeUrl(detailUrl: string, status: string): string {
  return `${detailUrl.replace(/\/+$/, "")}/${encodeURIComponent(status)}`;
}

/** True for an object that is a whole document (not a line or a list). */
function looksLikeDocument(value: unknown): value is ApiRow {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as ApiRow;
  return (
    Array.isArray(v.itemsDetails) ||
    v.party_id != null ||
    v.customer_id != null ||
    v.vendor_id != null
  );
}

/**
 * The document record in a detail response, whether it comes bare, wrapped
 * (`{ data: {...} }`, `{ invoice: {...} }`) or as a one-item list.
 */
export function documentRecord(
  value: unknown,
  keys: string[] = [],
  depth = 0,
): ApiRow | null {
  if (!value || typeof value !== "object" || depth > 4) return null;
  if (Array.isArray(value)) {
    return value.length === 1
      ? documentRecord(value[0], keys, depth + 1)
      : null;
  }
  if (looksLikeDocument(value)) return value;
  const v = value as Record<string, unknown>;
  for (const key of [...keys, "data", "result", "payload", "response"]) {
    const found = documentRecord(v[key], keys, depth + 1);
    if (found) return found;
  }
  return null;
}
