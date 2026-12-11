import { create } from "zustand";

export type SessionSnapshot = {
  user: { id: string; name: string; email?: string; phone?: string };
  permissions: string[];
  /** True when the logged-in user is the company super-admin (roleId === 1).
   *  When set, all permission checks are bypassed. */
  isSuperAdmin?: boolean;
  /** The user's role, used to re-load permissions while signed in. */
  roleId?: string;
  company?: {
    id: string;
    name: string;
    gstNo?: string;
    phone?: string;
    email?: string;
    address?: string;
  };
};

type SessionState = {
  session: SessionSnapshot | null;
  setSession: (session: SessionSnapshot | null) => void;
};

/**
 * The session (name, role, permissions) only arrives in the login response,
 * so it is kept beside the token; otherwise a page reload would drop it.
 * It holds no secrets: the token stays in its own key.
 */
const STORAGE_KEY = "altrex_session";

export function readStoredSession(): SessionSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SessionSnapshot) : null;
  } catch {
    return null;
  }
}

function writeStoredSession(session: SessionSnapshot | null) {
  if (typeof window === "undefined") return;
  try {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage blocked: the session simply lasts until the next reload.
  }
}

export const useSessionStore = create<SessionState>((set) => ({
  // Starts empty on server and client alike; restored after mount
  // (see useSessionCheck) so the first render matches the server.
  session: null,
  setSession: (session) => {
    writeStoredSession(session);
    set({ session });
  },
}));
