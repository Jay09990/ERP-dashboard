import { canAccessRoute } from "@/lib/auth/access";
import { describe, expect, it } from "vitest";

const user = (permissions: string[], isSuperAdmin = false) => ({
  permissions,
  isSuperAdmin,
});

describe("canAccessRoute", () => {
  it("opens everything for super admins", () => {
    expect(canAccessRoute("/users", user([], true))).toBe(true);
  });

  it("opens a page when the user holds any permission in its module", () => {
    const hr = user(["hr_employee:view", "hr_leave:view", "bank:view"]);
    expect(canAccessRoute("/hrms/employees", hr)).toBe(true);
    expect(canAccessRoute("/hrms/leaves", hr)).toBe(true);
    expect(canAccessRoute("/masters/banks", hr)).toBe(true);
    expect(canAccessRoute("/sales/quotations", hr)).toBe(false);
    expect(canAccessRoute("/users", hr)).toBe(false);
  });

  it("ignores case, separators and plurals in module names", () => {
    const sales = user(["Credit_Notes:create", "sales-order:view"]);
    expect(canAccessRoute("/sales/credit-notes", sales)).toBe(true);
    expect(canAccessRoute("/sales/orders", sales)).toBe(true);
  });

  it("does not let a short keyword unlock a longer module", () => {
    const u = user(["tax_invoice:view", "item_category:view"]);
    expect(canAccessRoute("/masters/taxes", u)).toBe(false);
    expect(canAccessRoute("/items", u)).toBe(false);
    expect(canAccessRoute("/items/categories", u)).toBe(true);
  });

  it("opens a section overview when any page in it is open", () => {
    const u = user(["debit_note:view"]);
    expect(canAccessRoute("/purchase", u)).toBe(true);
    expect(canAccessRoute("/sales", u)).toBe(false);
  });

  it("keeps the dashboard and guide open", () => {
    expect(canAccessRoute("/", user([]))).toBe(true);
    expect(canAccessRoute("/guide", user([]))).toBe(true);
  });
});
