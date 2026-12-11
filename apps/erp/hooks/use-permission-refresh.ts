"use client";

import { useEffect } from "react";

import { endpoints } from "@/lib/api/endpoints";
import { effectivePermissions, samePermissions } from "@/lib/auth/permissions";
import { decodeTokenPayload, getToken } from "@/lib/auth/token";
import { useSessionStore } from "@/stores/session-store";

/** How often permissions are re-checked while the app is open. */
export const PERMISSION_REFRESH_MS = 5 * 60 * 1000;

/**
 * GET without the shared client: its 401 handling signs the user out, and a
 * refused read here must only mean "keep the current permissions".
 */
async function quietGet(url: string, token: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

/** The signed-in user's role: from the session, else from the token. */
function currentRoleId(): string | undefined {
  const session = useSessionStore.getState().session;
  if (session?.roleId) return session.roleId;
  const token = getToken();
  const payload = token ? decodeTokenPayload(token) : null;
  const roleId = payload?.roleId ?? payload?.role_id;
  return roleId == null || roleId === "" ? undefined : String(roleId);
}

/**
 * Re-loads the user's permissions from the role and the user's own settings,
 * so a change an admin makes shows up without signing out and in again.
 * Any failure (no access to read them, offline) keeps the list as it is.
 */
export async function refreshPermissions(): Promise<void> {
  const session = useSessionStore.getState().session;
  if (!session || session.isSuperAdmin || !session.user.id) return;
  const roleId = currentRoleId();
  const token = getToken();
  if (!roleId || !token) return;

  try {
    const [rolePermissions, userPermissions] = await Promise.all([
      quietGet(endpoints.auth.rolePermissions(roleId), token),
      quietGet(endpoints.auth.userPermissions(session.user.id), token),
    ]);
    const permissions = effectivePermissions(rolePermissions, userPermissions);
    // A role with nothing allowed at all is more likely a failed read than a
    // real setting; keep the current list rather than hide every page.
    if (permissions.length === 0) return;

    const latest = useSessionStore.getState().session;
    if (!latest || latest.user.id !== session.user.id) return;
    if (samePermissions(latest.permissions, permissions)) return;
    useSessionStore.getState().setSession({ ...latest, roleId, permissions });
  } catch {
    // Keep the permissions from sign-in.
  }
}

/** Re-checks permissions on load, when the tab is shown again, and every few minutes. */
export function usePermissionRefresh() {
  const userId = useSessionStore((state) => state.session?.user.id);

  useEffect(() => {
    if (!userId) return;
    void refreshPermissions();
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshPermissions();
    };
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshPermissions();
    }, PERMISSION_REFRESH_MS);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, [userId]);
}
