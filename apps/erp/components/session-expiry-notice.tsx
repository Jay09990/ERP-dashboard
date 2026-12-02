"use client";

import { decodeTokenPayload, getToken } from "@/lib/auth/token";
import { Clock, LogIn } from "lucide-react";
import { useEffect, useState } from "react";

/** Show the warning this long before the token runs out. */
const WARN_SECONDS = 120;

function secondsLeft(): number | null {
  const token = getToken();
  const exp = token ? decodeTokenPayload(token)?.exp : undefined;
  return typeof exp === "number" ? Math.floor(exp - Date.now() / 1000) : null;
}

const mmss = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.max(0, s % 60)).padStart(2, "0")}`;

/**
 * Sign-in tokens last 15 minutes and cannot be renewed, so warn before the
 * session ends and say plainly when it has, instead of a surprise redirect on
 * the next click. The page stays put so unsaved form input can be copied.
 */
export function SessionExpiryNotice() {
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setLeft(secondsLeft());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  if (left == null || left > WARN_SECONDS) return null;

  const signIn = () => {
    const next = encodeURIComponent(window.location.pathname);
    window.location.href = `/login?next=${next}&expired=1`;
  };

  const expired = left <= 0;
  return (
    <div
      className={`session-notice ${expired ? "is-expired" : ""}`}
      role={expired ? "alert" : "status"}
      aria-live="polite"
    >
      <Clock size={16} aria-hidden="true" />
      <span>
        {expired ? (
          <>
            <b>Your session has expired.</b> Save anything you were typing
            elsewhere, then sign in again to continue.
          </>
        ) : (
          <>
            <b>Your session ends in {mmss(left)}.</b> Save your work; you will
            need to sign in again.
          </>
        )}
      </span>
      <button type="button" className="session-notice-action" onClick={signIn}>
        <LogIn size={14} aria-hidden="true" />
        Sign in again
      </button>
    </div>
  );
}
