import { sessionCan } from "@/lib/auth/permissions";
import { useSessionStore } from "@/stores/session-store";

const verbs = {
  create: ["create", "add"],
  update: ["update", "edit"],
  delete: ["delete", "remove"],
};

/**
 * What the user may do with BOQs. Follows the `boq` permissions; while the
 * backend has none to give, the project permissions decide.
 */
export function useBoqAccess() {
  const session = useSessionStore((state) => state.session);
  const hasBoq = (session?.permissions ?? []).some((name) =>
    /^boqs?:/i.test(name),
  );
  const can = (action: keyof typeof verbs) =>
    sessionCan(
      session?.permissions,
      hasBoq ? "boq" : "project",
      verbs[action],
      session?.isSuperAdmin,
    );
  return {
    canCreate: can("create"),
    canUpdate: can("update"),
    canDelete: can("delete"),
  };
}
