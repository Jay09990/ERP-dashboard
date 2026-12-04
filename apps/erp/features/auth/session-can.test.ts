import { describe, expect, it } from "vitest";
import { sessionCan } from "@/lib/auth/permissions";

describe("sessionCan", () => {
  it("ignores singular/plural and case in the resource", () => {
    for (const name of ["items:view", "item:view", "Items:VIEW"]) {
      expect(sessionCan([name], "items", ["view"])).toBe(true);
    }
  });

  it("accepts any of the listed actions", () => {
    expect(sessionCan(["items:read"], "items", ["view", "read"])).toBe(true);
    expect(sessionCan(["items:update"], "items", ["view", "read"])).toBe(
      false,
    );
  });

  it("does not match other resources that share a prefix", () => {
    expect(sessionCan(["item_category:view"], "items", ["view"])).toBe(false);
  });

  it("lets super admins and wildcards through", () => {
    expect(sessionCan([], "items", ["create"], true)).toBe(true);
    expect(sessionCan(["*"], "items", ["create"])).toBe(true);
  });

  it("reads permission objects from the login response", () => {
    expect(
      sessionCan(
        [{ permission_name: "item:create", is_allowed: true }],
        "items",
        ["create"],
      ),
    ).toBe(true);
  });
});
