/**
 * Login returns permission objects `{ permission_name, is_allowed, ... }`.
 * Session storage and nav checks expect a flat list of allowed permission name strings.
 */
export function normalizePermissionNames(permissions: unknown): string[] {
  if (!Array.isArray(permissions)) return [];

  const names: string[] = [];
  for (const entry of permissions) {
    if (typeof entry === "string" && entry.trim()) {
      names.push(entry);
      continue;
    }
    if (!entry || typeof entry !== "object") continue;

    const record = entry as {
      permission_name?: string;
      permissionName?: string;
      is_allowed?: boolean | number | string;
    };
    const name = record.permission_name ?? record.permissionName;
    if (!name) continue;

    const allowed =
      record.is_allowed === undefined ||
      record.is_allowed === true ||
      record.is_allowed === 1 ||
      record.is_allowed === "1" ||
      record.is_allowed === "true";

    if (allowed) names.push(name);
  }

  return names;
}

// WeakMap cache mapping permissions array references to normalized Set<string> of allowed permission names.
// Avoids repeated O(N) array traversals and array allocations on every permission check in UI/navigation.
const permissionSetCache = new WeakMap<object, Set<string>>();

/**
 * Returns a normalized Set<string> of allowed permission names for O(1) membership lookups.
 * Caches results in a WeakMap keyed by the permissions array reference.
 */
export function getPermissionSet(permissions: unknown): Set<string> {
  if (permissions instanceof Set) {
    return permissions as Set<string>;
  }

  if (!Array.isArray(permissions)) {
    return new Set();
  }

  const cached = permissionSetCache.get(permissions);
  if (cached) {
    return cached;
  }

  const set = new Set<string>();
  for (const entry of permissions) {
    if (typeof entry === "string" && entry.trim()) {
      set.add(entry);
      continue;
    }
    if (!entry || typeof entry !== "object") continue;

    const record = entry as {
      permission_name?: string;
      permissionName?: string;
      is_allowed?: boolean | number | string;
    };
    const name = record.permission_name ?? record.permissionName;
    if (!name) continue;

    const allowed =
      record.is_allowed === undefined ||
      record.is_allowed === true ||
      record.is_allowed === 1 ||
      record.is_allowed === "1" ||
      record.is_allowed === "true";

    if (allowed) set.add(name);
  }

  permissionSetCache.set(permissions, set);
  return set;
}

export function sessionHasPermission(
  permissions: unknown,
  permKey?: string,
  isSuperAdmin?: boolean,
): boolean {
  if (!permKey) return true;
  // Super-admins bypass all permission checks
  if (isSuperAdmin) return true;
  const set = getPermissionSet(permissions);
  return set.has(permKey) || set.has("*") || set.has("all");
}

const resourceKey = (value: string) => {
  const s = value.toLowerCase().replace(/[^a-z]/g, "");
  if (s.endsWith("ies")) return `${s.slice(0, -3)}y`;
  if (s.endsWith("s") && !s.endsWith("ss")) return s.slice(0, -1);
  return s;
};

/**
 * Whether the session may do one of `actions` on `resource`. Permission
 * names are not spelled the same everywhere (items:view, item:read …), so
 * singular/plural and case are ignored and any listed action counts.
 */
export function sessionCan(
  permissions: unknown,
  resource: string,
  actions: string[],
  isSuperAdmin?: boolean,
): boolean {
  if (isSuperAdmin) return true;
  const set = getPermissionSet(permissions);
  if (set.has("*") || set.has("all")) return true;
  const want = resourceKey(resource);
  const verbs = new Set(actions.map((a) => a.toLowerCase()));
  for (const name of set) {
    const at = name.indexOf(":");
    if (at < 0) continue;
    if (
      resourceKey(name.slice(0, at)) === want &&
      verbs.has(name.slice(at + 1).toLowerCase())
    ) {
      return true;
    }
  }
  return false;
}

type PermissionRow = {
  permission_name?: string;
  permissionName?: string;
  is_allowed?: boolean | number | string;
};

const rowsOf = (response: unknown): PermissionRow[] => {
  if (Array.isArray(response)) return response as PermissionRow[];
  const nested = (response as { permissions?: unknown } | null)?.permissions;
  return Array.isArray(nested) ? (nested as PermissionRow[]) : [];
};

const isAllowed = (value: PermissionRow["is_allowed"]) =>
  value === undefined ||
  value === true ||
  value === 1 ||
  value === "1" ||
  value === "true";

/**
 * The permissions a user has now: everything their role allows, then the
 * user's own settings on top (a user-level "off" removes a role permission,
 * a user-level "on" adds one). Takes the role and user permission responses
 * as the API returns them.
 */
export function effectivePermissions(
  rolePermissions: unknown,
  userPermissions: unknown,
): string[] {
  const allowed = new Set<string>();
  for (const row of rowsOf(rolePermissions)) {
    const name = row.permission_name ?? row.permissionName;
    if (name && isAllowed(row.is_allowed)) allowed.add(name);
  }
  for (const row of rowsOf(userPermissions)) {
    const name = row.permission_name ?? row.permissionName;
    if (!name) continue;
    if (isAllowed(row.is_allowed)) allowed.add(name);
    else allowed.delete(name);
  }
  return [...allowed].sort();
}

/** Whether two permission lists hold the same names, in any order. */
export function samePermissions(a: readonly string[], b: readonly string[]) {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((name) => set.has(name));
}
