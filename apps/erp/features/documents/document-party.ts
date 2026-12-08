/**
 * The party (customer or vendor) a printed document is addressed to.
 */
import { apiClient } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";

type Rec = Record<string, unknown>;

const isRec = (v: unknown): v is Rec =>
  Boolean(v) && typeof v === "object" && !Array.isArray(v);

const looksLikeParty = (v: Rec) =>
  [
    "party_id",
    "vendor_id",
    "customer_id",
    "company_name",
    "party_name",
    "vendor_name",
    "customer_name",
  ].some((key) => v[key] != null && v[key] !== "");

const KEYS = [
  "vendors",
  "customers",
  "parties",
  "vendor",
  "customer",
  "party",
  "data",
  "result",
  "payload",
];

/** The party record in a party API response, or null when there is none. */
export function partyFromResponse(res: unknown, depth = 0): Rec | null {
  if (depth > 4 || res == null) return null;
  if (Array.isArray(res)) {
    const first = res.find(isRec);
    return first && looksLikeParty(first) ? first : null;
  }
  if (!isRec(res)) return null;
  for (const key of KEYS) {
    const found = partyFromResponse(res[key], depth + 1);
    if (found) return found;
  }
  return looksLikeParty(res) ? res : null;
}

/**
 * Fetch the document's party. Purchase documents ask the vendors API first,
 * sales documents the customers API; the other is the fallback. A response
 * with no party in it (not only an error) moves on to the next.
 */
export async function fetchDocumentParty(
  partyId: unknown,
  vendorFirst: boolean,
): Promise<Rec> {
  if (partyId == null || partyId === "") return {};
  const id = String(partyId);
  const urls = vendorFirst
    ? [endpoints.party.vendor(id), endpoints.party.customer(id)]
    : [endpoints.party.customer(id), endpoints.party.vendor(id)];
  for (const url of urls) {
    const res = await apiClient.get<unknown>(url).catch(() => null);
    const party = partyFromResponse(res);
    if (party) return party;
  }
  return {};
}
