import { describe, expect, it } from "vitest";
import { addDays, daysBetween } from "./due-date";

describe("due date presets", () => {
  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-03", 7)).toBe("2026-12-10");
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
    expect(addDays("2026-02-20", 15)).toBe("2026-03-07");
  });

  it("measures the days between two dates", () => {
    expect(daysBetween("2026-12-03", "2026-12-18")).toBe(15);
    expect(daysBetween("2026-12-03T10:00:00", "2026-12-10")).toBe(7);
    expect(daysBetween("", "2026-12-10")).toBeNull();
  });
});
