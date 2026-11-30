import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { findPageRequirement, pageRequirements } from "./page-requirements";

// Tests may run from the app folder or the repo root.
const appDir = [
  join(process.cwd(), "app", "(app)"),
  join(process.cwd(), "apps", "erp", "app", "(app)"),
].find((dir) => existsSync(dir)) as string;

/** Every route under app/(app) that has a page.tsx, as a URL pattern. */
function appRoutes(dir = appDir, prefix = ""): string[] {
  const routes: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      routes.push(...appRoutes(full, `${prefix}/${entry}`));
    } else if (entry === "page.tsx") {
      routes.push(prefix || "/");
    }
  }
  return routes;
}

// Overview/landing pages and the guide itself have nothing to create.
const overviewPages = new Set([
  "/",
  "/administration",
  "/crm",
  "/guide",
  "/inventory",
  "/masters",
  "/parties",
  "/projects/overview",
  "/purchase",
  "/sales",
  "/parties/customers/[id]",
  "/parties/vendors/[id]",
]);

describe("page requirements", () => {
  it("covers every page that is not an overview", () => {
    const missing = appRoutes().filter(
      (route) => !overviewPages.has(route) && !pageRequirements[route],
    );
    expect(missing).toEqual([]);
  });

  it("only links to pages that exist", () => {
    const routes = new Set(appRoutes());
    const broken = Object.values(pageRequirements)
      .flatMap((req) => req.needs.map((n) => n.href))
      .filter((href) => !routes.has(href));
    expect([...new Set(broken)]).toEqual([]);
  });

  it("matches dynamic segments", () => {
    expect(findPageRequirement("/projects/42")?.creates).toContain("sites");
    expect(findPageRequirement("/roles/7/permissions")?.creates).toBe(
      "role permissions",
    );
    expect(findPageRequirement("/sales/credit-notes")?.creates).toBe(
      "a credit note",
    );
    expect(findPageRequirement("/sales")).toBeUndefined();
  });
});
