import { useSessionCheck } from "@/hooks/use-session-check";
import {
  type SessionSnapshot,
  readStoredSession,
  useSessionStore,
} from "@/stores/session-store";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

function jwt(payload: Record<string, unknown>) {
  const enc = (v: unknown) =>
    Buffer.from(JSON.stringify(v)).toString("base64url");
  return `${enc({ alg: "none", typ: "JWT" })}.${enc(payload)}.sig`;
}

const session: SessionSnapshot = {
  user: { id: "1", name: "Jay", email: "jay@example.com" },
  permissions: ["users:view"],
  isSuperAdmin: true,
  company: { id: "3", name: "Test Corp" },
};

function Probe() {
  useSessionCheck();
  return null;
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  useSessionStore.setState({ session: null });
});

describe("session persistence", () => {
  it("saves the session on login and clears it on logout", () => {
    useSessionStore.getState().setSession(session);
    expect(readStoredSession()).toEqual(session);

    useSessionStore.getState().setSession(null);
    expect(readStoredSession()).toBeNull();
  });

  it("restores the saved session after a reload while the token is valid", () => {
    localStorage.setItem(
      "altrex_token",
      jwt({ exp: Math.floor(Date.now() / 1000) + 600 }),
    );
    localStorage.setItem("altrex_session", JSON.stringify(session));

    render(<Probe />);

    expect(useSessionStore.getState().session?.user.name).toBe("Jay");
    expect(useSessionStore.getState().session?.isSuperAdmin).toBe(true);
  });

  it("drops the saved session once the token has expired", () => {
    localStorage.setItem(
      "altrex_token",
      jwt({ exp: Math.floor(Date.now() / 1000) - 5 }),
    );
    localStorage.setItem("altrex_session", JSON.stringify(session));

    render(<Probe />);

    expect(useSessionStore.getState().session).toBeNull();
    expect(readStoredSession()).toBeNull();
    // The expired token stays until the login page reads it to explain why.
    expect(localStorage.getItem("altrex_token")).not.toBeNull();
  });
});
