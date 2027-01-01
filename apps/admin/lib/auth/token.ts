import { jwtDecode } from "jwt-decode";

const TOKEN_KEY = "altrex_token";
// Non-sensitive marker cookie — NOT the token itself — purely so Edge Middleware
// can still do a fast "probably logged in" redirect without access to localStorage.
const MARKER_COOKIE = "altrex_auth";

export function getToken(): string | null {
  if (typeof window === "undefined") return null; // SSR-safe guard
  return localStorage.getItem(TOKEN_KEY);
}

// Used only when the token carries no `exp` claim.
const DEFAULT_MARKER_MAX_AGE_SECONDS = 12 * 60 * 60;

/** Marker lifetime follows the token's own expiry so middleware never
 *  redirects to /login while the stored token is still valid. */
export function markerMaxAgeSeconds(token: string, nowMs = Date.now()): number {
  const exp = decodeTokenPayload(token)?.exp;
  if (typeof exp !== "number") return DEFAULT_MARKER_MAX_AGE_SECONDS;
  return Math.max(0, Math.floor(exp - nowMs / 1000));
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
  // Marker only — non-httpOnly is fine since it carries no secret.
  document.cookie = `${MARKER_COOKIE}=1; path=/; max-age=${markerMaxAgeSeconds(token)}; SameSite=Lax`;
}

export function clearToken() {
  if (typeof window === "undefined") return; // SSR-safe guard
  localStorage.removeItem(TOKEN_KEY);
  // Match SameSite, Secure, and path attributes on deletion so strict browsers
  // correctly invalidate the session marker cookie on logout.
  const isSecure = window.location.protocol === "https:";
  document.cookie = `${MARKER_COOKIE}=; path=/; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Strict${isSecure ? "; Secure" : ""}`;
}

/** Decodes the JWT payload without verifying it — client-side use only,
 *  for UX checks like "is this token already expired" before even firing a request.
 *  Never trust this for actual authorization; that's the backend's job. */
export function decodeTokenPayload(
  token: string,
): { exp?: number; [k: string]: unknown } | null {
  try {
    return jwtDecode(token);
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string): boolean {
  const payload = decodeTokenPayload(token);
  if (!payload) return true;
  // The backend may issue tokens without `exp`; such a token is good until
  // the backend answers 401.
  if (typeof payload.exp !== "number") return false;
  return Date.now() >= payload.exp * 1000;
}
