import { describe, expect, it } from "vitest";
import { dayStatus } from "../hrms/components/AttendanceHeatmap";
import { SETUP_STEPS } from "./setup-steps";

const step = (id: string) => {
  const found = SETUP_STEPS.find((s) => s.id === id);
  if (!found) throw new Error(`missing step ${id}`);
  return found;
};

describe("setup steps", () => {
  it("needs a company name and address for the profile", () => {
    expect(step("profile").isDone({ company_name: "Acme" })).toBe(false);
    expect(
      step("profile").isDone({
        data: { company_name: "Acme", address_line1: "1 Main Rd" },
      }),
    ).toBe(true);
  });

  it("needs one financial year marked current or active", () => {
    expect(step("fy").isDone({ FinancialYears: [{ is_current: false }] })).toBe(
      false,
    );
    expect(step("fy").isDone([{ is_current: "true" }])).toBe(true);
    expect(step("fy").isDone([{ is_active: true }])).toBe(true);
  });

  it("treats any record as done for list masters", () => {
    expect(step("taxes").isDone({ TaxTypes: [] })).toBe(false);
    expect(step("taxes").isDone({ TaxTypes: [{ tax_id: 1 }] })).toBe(true);
  });
});

describe("dayStatus", () => {
  it("maps backend status words to heatmap colours", () => {
    const at = (status: string) => dayStatus({ date: "2026-12-01", status });
    expect(at("present")).toBe("present");
    expect(at("late")).toBe("late");
    expect(at("Half Day")).toBe("half_day");
    expect(at("on_leave")).toBe("leave");
    expect(at("absent")).toBe("absent");
    expect(dayStatus(undefined)).toBe("none");
  });
});
