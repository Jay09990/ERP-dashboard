import {
  type NavChildItem,
  type NavParentItem,
  navigationConfig,
} from "@/config/navigation";
import { modulesFor, normModule } from "@/lib/auth/access";
import { Layers, type LucideIcon } from "lucide-react";
import type { PermissionItem } from "./api";
import { humanize, splitPermission } from "./grid";

/**
 * Permissions arranged like the app's sidebar: sections (Sales, HRMS …)
 * with their pages (Quotations, Employees …). A permission goes to the page
 * whose module keywords match it best — the same keywords that decide page
 * access — so what is ticked here is what opens that page. Permissions no
 * page uses go under "Other", grouped by their backend module.
 */

export type PermLeaf = {
  id: string;
  label: string;
  icon?: LucideIcon;
  permissions: PermissionItem[];
};

export type PermSection = {
  id: string;
  label: string;
  icon: LucideIcon;
  children: PermLeaf[];
  permissions: PermissionItem[];
};

type Candidate = {
  section: NavParentItem;
  child: NavChildItem;
  keywords: string[];
  overview: boolean;
};

function candidates(): Candidate[] {
  const list: Candidate[] = [];
  for (const section of navigationConfig) {
    const children = [
      ...(section.children ?? []),
      ...(section.subGroups ?? []).flatMap((g) => g.items),
    ];
    for (const child of children) {
      const keywords = modulesFor(child.href);
      if (!keywords) continue;
      list.push({
        section,
        child,
        keywords,
        overview: Boolean(child.exact) || child.href === section.href,
      });
    }
  }
  return list;
}

/** How well a name matches a page's keywords (0 = not at all). */
function score(name: string, keywords: string[]): number {
  const n = normModule(name);
  if (!n) return 0;
  let best = 0;
  keywords.forEach((keyword, i) => {
    const k = normModule(keyword);
    if (n === k) best = Math.max(best, 1000 - i * 10);
    else if (k.length >= 5 && n.startsWith(k)) {
      best = Math.max(best, 500 - i * 10 + k.length);
    }
  });
  return best;
}

export function buildPermissionTree(
  permissions: PermissionItem[],
): PermSection[] {
  const pages = candidates();
  const byChild = new Map<string, PermissionItem[]>();
  const other = new Map<string, PermissionItem[]>();

  for (const permission of permissions) {
    const { resource } = splitPermission(permission.permission_name);
    let best: Candidate | null = null;
    let bestScore = 0;
    for (const page of pages) {
      const s = Math.max(
        score(resource, page.keywords),
        score(permission.module_name ?? "", page.keywords) - 1,
      );
      // Equal scores go to the real page rather than a section overview.
      if (
        s > bestScore ||
        (s === bestScore && s > 0 && best?.overview && !page.overview)
      ) {
        best = page;
        bestScore = s;
      }
    }
    if (best) {
      const list = byChild.get(best.child.id) ?? [];
      list.push(permission);
      byChild.set(best.child.id, list);
    } else {
      const key = permission.module_name?.trim() || humanize(resource);
      const list = other.get(key) ?? [];
      list.push(permission);
      other.set(key, list);
    }
  }

  const tree: PermSection[] = [];
  for (const section of navigationConfig) {
    const children = [
      ...(section.children ?? []),
      ...(section.subGroups ?? []).flatMap((g) => g.items),
    ]
      .filter((child) => byChild.has(child.id))
      .map((child) => ({
        id: child.id,
        label: child.label,
        icon: child.icon,
        permissions: byChild.get(child.id) ?? [],
      }));
    if (children.length === 0) continue;
    tree.push({
      id: section.id,
      label: section.label,
      icon: section.icon,
      children,
      permissions: children.flatMap((c) => c.permissions),
    });
  }

  if (other.size > 0) {
    const children = [...other.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, list]) => ({
        id: `other-${normModule(name)}`,
        label: humanize(name),
        permissions: list,
      }));
    tree.push({
      id: "other",
      label: "Other",
      icon: Layers,
      children,
      permissions: children.flatMap((c) => c.permissions),
    });
  }
  return tree;
}
