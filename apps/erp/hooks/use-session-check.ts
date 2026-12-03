import { useEffect } from "react";

import { clearToken, getToken, isTokenExpired } from "@/lib/auth/token";
import { readStoredSession, useSessionStore } from "@/stores/session-store";

/**
 * On load: drop an expired token, otherwise restore the session saved at
 * login so a page reload keeps the user's name, role and permissions.
 */
export function useSessionCheck() {
  const setSession = useSessionStore((state) => state.setSession);

  useEffect(() => {
    const token = getToken();
    if (!token || isTokenExpired(token)) {
      // Keep an expired token's key until the login page has read it, so
      // it can say the session expired; clearToken removes the marker cookie.
      if (!token) {
        clearToken();
      }
      setSession(null);
      return;
    }
    if (!useSessionStore.getState().session) {
      const stored = readStoredSession();
      if (stored) {
        setSession(stored);
      } else if (window.location.pathname !== "/login") {
        // Signed in before sessions were saved: without the role and
        // permissions we cannot tell which pages to show, so sign in again.
        clearToken();
        const next = encodeURIComponent(window.location.pathname);
        window.location.href = `/login?next=${next}`;
      }
    }
  }, [setSession]);
}
