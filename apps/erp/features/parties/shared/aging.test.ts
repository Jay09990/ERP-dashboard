import { describe, expect, it } from "vitest";
import { agingBuckets } from "./aging";

describe("agingBuckets", () => {
  const now = new Date("2026-12-01T12:00:00");

  it("buckets unpaid amounts by days past the due date", () => {
    const totals = agingBuckets(
      [
        { grand_total: 1000, due_date: "2026-12-10", status: "approved" },
        { grand_total: 500, paid_amount: 200, due_date: "2026-11-20" },
        { grand_total: 700, due_date: "2026-10-15" },
        { grand_total: 400, due_date: "2026-09-20" },
        { grand_total: 900, due_date: "2026-06-01" },
      ],
      now,
    );
    expect(totals).toEqual({
      current: 1000,
      d30: 300,
      d60: 700,
      d90: 400,
      d90plus: 900,
    });
  });

  it("ignores paid and cancelled bills", () => {
    const totals = agingBuckets(
      [
        { grand_total: 1000, due_date: "2026-06-01", status: "paid" },
        { grand_total: 1000, due_date: "2026-06-01", status: "cancelled" },
      ],
      now,
    );
    expect(Object.values(totals).every((v) => v === 0)).toBe(true);
  });
});
