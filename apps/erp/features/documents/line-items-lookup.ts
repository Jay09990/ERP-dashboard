import { apiClient } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";

type Row = Record<string, any>;

/** The item a document line refers to, as an id string ("" if none). */
export function lineItemId(line: Row): string {
  const id =
    line.item_id ?? line.itemId ?? line.item?.item_id ?? line.tbl_item?.item_id;
  return id == null || id === "" ? "" : String(id);
}

/** An item's display name, whichever key the backend used. */
export function itemDisplayName(item: Row | undefined): string | null {
  const name = item?.item_name ?? item?.name ?? item?.product_name;
  const text = name == null ? "" : String(name).trim();
  return text || null;
}

/** The single item in a GET /items/:id response, however it is wrapped. */
function itemFromDetail(res: unknown): Row | null {
  let value: any = res;
  for (
    let depth = 0;
    depth < 4 && value && typeof value === "object";
    depth++
  ) {
    if (Array.isArray(value)) {
      value = value[0];
      continue;
    }
    if ("item_name" in value || "item_id" in value) return value;
    value = value.item ?? value.data ?? value.result ?? null;
  }
  return null;
}

/**
 * Items the document's lines use that are missing from the loaded items
 * list (it can be one page of a longer list), fetched one by one so every
 * line can print the item's name over its description.
 */
export async function fetchMissingLineItems(
  lines: Row[],
  known: Map<string, Row>,
): Promise<Map<string, Row>> {
  const missing = [
    ...new Set(lines.map(lineItemId).filter((id) => id && !known.has(id))),
  ];
  const found = new Map<string, Row>();
  await Promise.all(
    missing.map(async (id) => {
      try {
        const item = itemFromDetail(
          await apiClient.get<unknown>(endpoints.items.item(id)),
        );
        if (item) found.set(id, item);
      } catch {
        // Leave the line as it is: description only.
      }
    }),
  );
  return found;
}
