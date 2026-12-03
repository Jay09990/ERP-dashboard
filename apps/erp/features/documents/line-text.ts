import { queryClient } from "@/lib/query-client";

type Line = Record<string, unknown>;

/** Item names from any items list already loaded in this session. */
function cachedItemName(itemId: unknown): string | undefined {
  if (itemId == null || itemId === "") return undefined;
  const id = String(itemId);
  for (const [, data] of queryClient.getQueriesData({ queryKey: ["items"] })) {
    const rows = Array.isArray(data)
      ? data
      : Array.isArray((data as { data?: unknown })?.data)
        ? (data as { data: Line[] }).data
        : [];
    for (const row of rows as Line[]) {
      if (String(row.item_id ?? row.id) === id && row.item_name) {
        return String(row.item_name);
      }
    }
  }
  return undefined;
}

/**
 * What a document line prints as: the item's name, with the line's own
 * description underneath when the user wrote one (it is no longer just a
 * copy of the name).
 */
export function lineText(
  line: Line,
  itemName?: string | null,
): { title: string; note: string | null } {
  const nested = (line.item ?? line.tbl_item) as Line | undefined;
  const name =
    itemName ??
    (line.item_name as string | undefined) ??
    (nested?.item_name as string | undefined) ??
    cachedItemName(line.item_id);
  const description = String(line.description ?? "").trim();
  const title = name || description || "Line item";
  const note =
    description && description !== title && description !== "Line item"
      ? description
      : null;
  return { title, note };
}
