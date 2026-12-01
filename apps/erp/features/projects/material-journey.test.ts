import { describe, expect, it } from "vitest";
import { buildMaterialLines, nextGap } from "./material-journey";

const boq = [
  {
    boq_type: "material",
    item_id: 1,
    description: "Steel",
    quantity: 500,
    consumed_quantity: 100,
  },
  { boq_type: "labour", item_id: 9, description: "Welding", quantity: 40 },
];

describe("buildMaterialLines", () => {
  it("adds up BOQ, requisitions and approved site issues for one project", () => {
    const lines = buildMaterialLines({
      projectId: "7",
      boqItems: boq,
      requisitions: [
        {
          project_id: 7,
          status: "approved",
          itemsDetails: [{ item_id: 1, quantity: 300 }],
        },
        {
          project_id: 7,
          status: "draft",
          itemsDetails: [{ item_id: 1, quantity: 50 }],
        },
        {
          project_id: 7,
          status: "cancelled",
          itemsDetails: [{ item_id: 1, quantity: 999 }],
        },
        {
          project_id: 8,
          status: "approved",
          itemsDetails: [{ item_id: 1, quantity: 999 }],
        },
      ],
      siteIssues: [
        {
          project_id: 7,
          status: "approved",
          itemsDetails: [{ item_id: 1, quantity: 120 }],
        },
        {
          project_id: 7,
          status: "draft",
          itemsDetails: [{ item_id: 1, quantity: 999 }],
        },
      ],
      stock: [
        { item_id: 1, current_stock: 40 },
        { item_id: 1, current_stock: 20 },
      ],
    });

    expect(lines).toEqual([
      {
        itemId: "1",
        name: "Steel",
        planned: 500,
        requested: 300,
        requestedDraft: 50,
        issued: 120,
        consumed: 100,
        inStock: 60,
      },
    ]);
  });
});

describe("nextGap", () => {
  const base = {
    itemId: "1",
    name: "Steel",
    planned: 500,
    requested: 500,
    requestedDraft: 0,
    issued: 0,
    consumed: 0,
    inStock: 1000,
  };

  it("asks for a requisition when less than planned was requested", () => {
    expect(nextGap({ ...base, requested: 300 }).text).toBe(
      "200 not requested yet",
    );
  });

  it("points to approvals when requests are still drafts", () => {
    expect(nextGap({ ...base, requested: 450, requestedDraft: 50 }).text).toBe(
      "50 waiting for requisition approval",
    );
  });

  it("flags a stock shortfall before the next issue", () => {
    const gap = nextGap({ ...base, issued: 100, inStock: 150 });
    expect(gap).toMatchObject({ tone: "bad", href: "/purchase/orders" });
    expect(gap.text).toBe("250 short in stock for the next issue");
  });

  it("says material is ready to issue when stock covers it", () => {
    expect(nextGap({ ...base, issued: 100 }).text).toBe(
      "400 ready to issue to site",
    );
  });

  it("is done once everything is issued", () => {
    expect(nextGap({ ...base, issued: 500 })).toMatchObject({
      tone: "ok",
      text: "Fully issued",
    });
  });
});
