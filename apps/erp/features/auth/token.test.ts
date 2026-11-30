import { markerMaxAgeSeconds, setToken } from "@/lib/auth/token";
import { afterEach, describe, expect, it } from "vitest";

function jwt(payload: Record<string, unknown>) {
  const enc = (v: unknown) =>
    Buffer.from(JSON.stringify(v)).toString("base64url");
  return `${enc({ alg: "none", typ: "JWT" })}.${enc(payload)}.sig`;
}

describe("auth marker cookie lifetime", () => {
  afterEach(() => {
    document.cookie = "altrex_auth=; path=/; max-age=0";
    localStorage.clear();
  });

  it("matches the token's exp instead of a fixed 15 minutes", () => {
    const now = 1_700_000_000_000;
    const token = jwt({ exp: now / 1000 + 12 * 3600 });
    expect(markerMaxAgeSeconds(token, now)).toBe(12 * 3600);
  });

  it("is zero for an already expired token", () => {
    const now = 1_700_000_000_000;
    expect(markerMaxAgeSeconds(jwt({ exp: now / 1000 - 60 }), now)).toBe(0);
  });

  it("falls back to 12 hours when the token has no exp", () => {
    expect(markerMaxAgeSeconds(jwt({ sub: 1 }))).toBe(12 * 3600);
    expect(markerMaxAgeSeconds("not-a-jwt")).toBe(12 * 3600);
  });

  it("stores the token and sets the marker cookie", () => {
    const token = jwt({ exp: Math.floor(Date.now() / 1000) + 3600 });
    setToken(token);
    expect(localStorage.getItem("altrex_token")).toBe(token);
    expect(document.cookie).toContain("altrex_auth=1");
  });
});
