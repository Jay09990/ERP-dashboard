type Permission = { permission_name: string; is_allowed: boolean };

/**
 * The rows to save as the user's own permissions: those that differ from
 * the role, plus any the user already has a setting for. The backend only
 * adds or updates a user's settings, never removes them, so an existing one
 * must be sent again to change it back to the role's value. Rows that just
 * repeat the role are left out, so later changes to the role still reach
 * the user.
 */
export function userOverrides<T extends Permission>(
  permissions: T[],
  rolePermissions: Permission[],
  existingOverrides: Permission[] = [],
): T[] {
  const role = new Map(
    rolePermissions.map((p) => [p.permission_name, Boolean(p.is_allowed)]),
  );
  const existing = new Set(existingOverrides.map((p) => p.permission_name));
  return permissions
    .filter(
      (p) =>
        existing.has(p.permission_name) ||
        Boolean(p.is_allowed) !== (role.get(p.permission_name) ?? false),
    )
    .map(({ inherited: _inherited, ...rest }: any) => rest as T);
}
