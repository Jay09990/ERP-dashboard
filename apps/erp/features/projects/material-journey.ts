export type Row = Record<string, unknown>;

export const num = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};
const status = (row: Row) => String(row.status ?? "draft").toLowerCase();
export const fmt = (n: number) =>
  n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

export const lineItems = (row: Row): Row[] => {
  for (const key of ["itemsDetails", "items", "items_details", "itemDetails"]) {
    if (Array.isArray(row[key])) return row[key] as Row[];
  }
  return [];
};

export type MaterialLine = {
  itemId: string;
  name: string;
  planned: number;
  requested: number;
  /** Requested on requisitions still waiting for approval. */
  requestedDraft: number;
  issued: number;
  consumed: number;
  inStock: number | null;
};

/**
 * Per item, how far material has travelled for one project:
 * planned in the BOQ → requested → issued to site → consumed.
 */
export function buildMaterialLines({
  projectId,
  boqItems,
  requisitions,
  siteIssues,
  stock,
}: {
  projectId: string;
  boqItems: Row[];
  requisitions: Row[];
  siteIssues: Row[];
  stock: Row[] | null;
}): MaterialLine[] {
  const lines = new Map<string, MaterialLine>();
  const line = (itemId: unknown, name?: unknown) => {
    const key = String(itemId);
    let entry = lines.get(key);
    if (!entry) {
      entry = {
        itemId: key,
        name: name ? String(name) : `Item #${key}`,
        planned: 0,
        requested: 0,
        requestedDraft: 0,
        issued: 0,
        consumed: 0,
        inStock: null,
      };
      lines.set(key, entry);
    } else if (name && entry.name.startsWith("Item #")) {
      entry.name = String(name);
    }
    return entry;
  };
  const forProject = (row: Row) => String(row.project_id) === projectId;

  for (const boq of boqItems) {
    const type = String(boq.boq_type ?? "material").toLowerCase();
    if (type !== "material" || boq.item_id == null) continue;
    const entry = line(boq.item_id, boq.item_name ?? boq.description);
    entry.planned += num(boq.quantity);
    entry.consumed += num(boq.consumed_quantity);
  }
  for (const req of requisitions.filter(forProject)) {
    const st = status(req);
    if (st === "cancelled") continue;
    for (const item of lineItems(req)) {
      if (item.item_id == null) continue;
      const entry = line(item.item_id, item.item_name ?? item.description);
      if (st === "approved") entry.requested += num(item.quantity);
      else entry.requestedDraft += num(item.quantity);
    }
  }
  for (const issue of siteIssues.filter(forProject)) {
    if (status(issue) !== "approved") continue;
    for (const item of lineItems(issue)) {
      if (item.item_id == null) continue;
      line(item.item_id, item.item_name ?? item.description).issued += num(
        item.quantity,
      );
    }
  }
  if (stock) {
    for (const entry of lines.values()) entry.inStock = 0;
    for (const row of stock) {
      const entry = lines.get(String(row.item_id));
      if (entry)
        entry.inStock =
          (entry.inStock ?? 0) + num(row.current_stock ?? row.quantity);
    }
  }
  return [...lines.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export type Gap = {
  tone: "ok" | "warn" | "bad";
  text: string;
  href?: string;
  cta?: string;
};

/** The single most useful next step for a material line. */
export function nextGap(line: MaterialLine): Gap {
  const target = Math.max(line.planned, line.requested + line.requestedDraft);
  if (line.planned > 0 && line.requested + line.requestedDraft < line.planned) {
    return {
      tone: "warn",
      text: `${fmt(line.planned - line.requested - line.requestedDraft)} not requested yet`,
      href: "/procurement/requisitions",
      cta: "Raise requisition",
    };
  }
  if (line.requestedDraft > 0) {
    return {
      tone: "warn",
      text: `${fmt(line.requestedDraft)} waiting for requisition approval`,
      href: "/procurement/requisitions",
      cta: "Review",
    };
  }
  const toIssue = line.requested - line.issued;
  if (toIssue > 0) {
    if (line.inStock != null && line.inStock < toIssue) {
      return {
        tone: "bad",
        text: `${fmt(toIssue - line.inStock)} short in stock for the next issue`,
        href: "/purchase/orders",
        cta: "Order",
      };
    }
    return {
      tone: "warn",
      text: `${fmt(toIssue)} ready to issue to site`,
      href: "/procurement/site-issues",
      cta: "Issue",
    };
  }
  if (target > 0 && line.issued >= target) {
    return { tone: "ok", text: "Fully issued" };
  }
  return { tone: "ok", text: "On track" };
}
