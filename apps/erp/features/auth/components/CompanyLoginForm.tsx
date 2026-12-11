"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Clock, Eye, EyeOff, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";

import { BrandLogo } from "@/components/brand-logo";
import { apiClient } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import { normalizePermissionNames } from "@/lib/auth/permissions";
import {
  clearToken,
  getToken,
  isTokenExpired,
  setToken,
} from "@/lib/auth/token";
import { type SessionSnapshot, useSessionStore } from "@/stores/session-store";
import { AuthCard, Button, Input } from "@altrex/ui";
import { type CompanyLoginValues, companyLoginSchema } from "../schema";

/**
 * Validates post-login redirect path to prevent Open Redirect vulnerabilities.
 * Ensures the target starts with a single slash `/`, does not contain `\\` or control characters,
 * decodes URL-encoded payloads to prevent encoded bypasses (e.g. `%2f%2f` or `%5c`),
 * and stays on the same origin when resolved against a relative base.
 */
function isSafeRedirect(path: string): boolean {
  if (
    !path ||
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path.includes("\\")
  ) {
    return false;
  }
  let decoded = path;
  try {
    for (let i = 0; i < 3; i++) {
      const prev = decoded;
      decoded = decodeURIComponent(decoded);
      if (decoded === prev) break;
    }
  } catch {
    return false;
  }
  if (
    !decoded.startsWith("/") ||
    decoded.startsWith("//") ||
    decoded.includes("\\") ||
    /\p{Control}/u.test(decoded)
  ) {
    return false;
  }
  const collapsed = decoded.replace(/^\/\s+/, "/");
  if (collapsed.startsWith("//") || collapsed.includes("\\")) {
    return false;
  }
  try {
    const dummyOrigin = "http://localhost";
    const parsed = new URL(collapsed, dummyOrigin);
    return parsed.origin === dummyOrigin && parsed.pathname.startsWith("/");
  } catch {
    return false;
  }
}

export function CompanyLoginForm() {
  const router = useRouter();
  const setSession = useSessionStore((state) => state.setSession);
  const [serverError, setServerError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  // Set when the user lands here because their session ran out, rather than
  // having signed out, so the redirect does not look like a random logout.
  const [sessionExpired, setSessionExpired] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = getToken();
    const expiredToken = token != null && isTokenExpired(token);
    if (params.has("expired") || expiredToken) setSessionExpired(true);
    if (expiredToken) clearToken();
  }, []);
  const form = useForm<CompanyLoginValues>({
    resolver: zodResolver(companyLoginSchema),
  });
  const submit = async (values: CompanyLoginValues) => {
    setServerError("");
    try {
      const response = await apiClient.post<{
        token?: string;
        access_token?: string;
        user?: Record<string, unknown>;
        data?: Record<string, unknown>;
      }>(endpoints.auth.login, values);
      const token = response.token ?? response.access_token;
      const user =
        response.user ?? response.data?.user ?? response.data ?? response;
      if (!token) throw new Error("Login response did not include a token");
      // biome-ignore lint/suspicious/noExplicitAny: Backend user object shape varies
      const u = user as Record<string, any>;
      setToken(token);
      const roleId = Number(u.roleId ?? u.role_id ?? 0);
      const session: SessionSnapshot = {
        user: {
          id: String(u.userId ?? u.user_id ?? u.id ?? ""),
          name: u.fullName ?? u.full_name ?? u.name ?? u.email ?? "",
          email: u.email ?? "",
          phone: u.phone ?? "",
        },
        permissions: normalizePermissionNames(u.permissions),
        // roleId 1 = super-admin: bypass all permission guards
        isSuperAdmin: roleId === 1,
        roleId: roleId ? String(roleId) : undefined,
        company:
          u.companyId || u.company_id || u.company
            ? {
                id: String(u.companyId ?? u.company_id ?? u.company?.id ?? ""),
                name: u.companyName ?? u.company_name ?? u.company?.name ?? "",
                gstNo: u.gstNo ?? u.gst_no ?? "",
                phone: u.companyPhone ?? u.company_phone ?? "",
                email: u.companyEmail ?? u.company_email ?? "",
                address: u.address ?? "",
              }
            : undefined,
      };
      setSession(session);
      const next = new URLSearchParams(window.location.search).get("next");
      router.push(next && isSafeRedirect(next) ? next : "/");
    } catch (error) {
      setServerError(
        String((error as { message?: string }).message ?? "Sign in failed"),
      );
    }
  };
  return (
    <AuthCard
      eyebrow="Company workspace"
      logo={<BrandLogo />}
      title="Sign in to Altrex"
      description="Use your email address or phone number to continue."
    >
      <form className="altrex-auth-form" onSubmit={form.handleSubmit(submit)}>
        <label className="altrex-field">
          <span>Email or phone</span>
          <Input
            aria-invalid={Boolean(form.formState.errors.login)}
            {...form.register("login")}
          />
          {form.formState.errors.login?.message && (
            <small className="altrex-form-error">
              {form.formState.errors.login.message}
            </small>
          )}
        </label>
        <label className="altrex-field">
          <span>Password</span>
          <div className="altrex-password-row">
            <Input
              type={showPassword ? "text" : "password"}
              aria-invalid={Boolean(form.formState.errors.password)}
              {...form.register("password")}
            />
            <button
              type="button"
              className="altrex-password-toggle"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
          {form.formState.errors.password?.message && (
            <small className="altrex-form-error">
              {form.formState.errors.password.message}
            </small>
          )}
        </label>
        {sessionExpired && !serverError ? (
          <output className="altrex-auth-banner altrex-auth-banner-info">
            <Clock size={16} aria-hidden="true" />
            <span>
              Your session expired (sessions last 15 minutes). Sign in again to
              continue where you left off.
            </span>
          </output>
        ) : null}
        {serverError ? (
          <div className="altrex-auth-banner" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        ) : null}
        <Button
          type="submit"
          size="lg"
          disabled={form.formState.isSubmitting}
          aria-busy={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? (
            <>
              <Loader2 className="animate-spin" size={16} />
              Signing in…
            </>
          ) : (
            "Sign in"
          )}
        </Button>
      </form>
    </AuthCard>
  );
}
