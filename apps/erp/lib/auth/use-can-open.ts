"use client";

import { useCallback, useMemo } from "react";
import { canAccessRoute } from "@/lib/auth/access";
import { getPermissionSet } from "@/lib/auth/permissions";
import { useSessionStore } from "@/stores/session-store";

/**
 * Whether the signed-in user may open a page, by the same rule as the
 * sidebar (see lib/auth/access.ts). Until the session is known, everything
 * counts as open.
 */
export function useCanOpen(): (href?: string) => boolean {
  const session = useSessionStore((state) => state.session);
  const permissions = useMemo(
    () => (session ? getPermissionSet(session.permissions) : null),
    [session],
  );
  return useCallback(
    (href?: string) => {
      if (!href || !permissions) return true;
      return canAccessRoute(href.split("#")[0].split("?")[0], {
        permissions,
        isSuperAdmin: Boolean(session?.isSuperAdmin),
      });
    },
    [permissions, session?.isSuperAdmin],
  );
}
