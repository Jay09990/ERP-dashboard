type Party = Record<string, any>;

const idOf = (party: Party): string => String(party.party_id ?? party.id ?? "");
const nameOf = (party: Party): string =>
  String(party.party_name ?? party.company_name ?? party.name ?? "")
    .trim()
    .toLowerCase();

/** The new party's id from a create response, whatever its envelope. */
export function createdPartyId(response: unknown, depth = 0): string {
  if (!response || typeof response !== "object" || depth > 3) return "";
  if (Array.isArray(response))
    return response.length === 1 ? createdPartyId(response[0], depth + 1) : "";
  const record = response as Party;
  if (record.party_id != null) return String(record.party_id);
  if (record.id != null && nameOf(record)) return String(record.id);
  for (const key of ["data", "party", "customer", "vendor", "result"]) {
    const id = createdPartyId(record[key], depth + 1);
    if (id) return id;
  }
  return "";
}

/**
 * The id to select after a party was created: the one in the response, or
 * else the record the refreshed list has gained (by name if it gained more
 * than one). "" when it cannot be told for certain.
 */
export function newPartyId(
  response: unknown,
  before: Party[],
  after: Party[],
  name: string,
): string {
  const id = createdPartyId(response);
  if (id && after.some((party) => idOf(party) === id)) return id;
  const known = new Set(before.map(idOf));
  const added = after.filter((party) => !known.has(idOf(party)));
  if (added.length === 1) return idOf(added[0]);
  const named = added.filter(
    (party) => nameOf(party) === name.trim().toLowerCase(),
  );
  return named.length === 1 ? idOf(named[0]) : "";
}
