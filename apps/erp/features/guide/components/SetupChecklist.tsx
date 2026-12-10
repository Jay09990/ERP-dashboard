"use client";

import { apiClient } from "@/lib/api/client";
import { useQueries } from "@tanstack/react-query";
import { ArrowRight, Check, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useCanOpen } from "@/lib/auth/use-can-open";
import { SETUP_STEPS } from "../setup-steps";

const DISMISS_KEY = "altrex_setup_dismissed";

function readDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Progress ring plus the setup steps a new company needs before documents
 * work. `variant="dashboard"` hides itself once complete or dismissed.
 */
export function SetupChecklist({
  variant = "page",
}: {
  variant?: "dashboard" | "page";
}) {
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    if (variant === "dashboard") setDismissed(readDismissed());
  }, [variant]);

  // Only the steps whose page this user can open.
  const canOpen = useCanOpen();
  const allowed = SETUP_STEPS.filter((step) => canOpen(step.href));
  const enabled = !(variant === "dashboard" && dismissed) && allowed.length > 0;
  const results = useQueries({
    queries: allowed.map((step) => ({
      queryKey: ["setup-check", step.endpoint],
      queryFn: () => apiClient.get<unknown>(step.endpoint),
      enabled,
      staleTime: 60_000,
      retry: false,
    })),
  });

  if (!enabled) return null;

  const loading = results.some((r) => r.isLoading);
  const steps = allowed.map((step, index) => {
    const result = results[index];
    return {
      ...step,
      // A failed check is unknown, not done; it stays in the list.
      done: result.isSuccess ? step.isDone(result.data) : false,
      failed: Boolean(result.error),
    };
  });
  const doneCount = steps.filter((s) => s.done).length;
  const percent = Math.round((doneCount / steps.length) * 100);
  const complete = doneCount === steps.length;

  if (variant === "dashboard" && (loading || complete)) return null;

  const next = steps.find((s) => !s.done);

  return (
    <section
      className={`setup-checklist setup-checklist-${variant}`}
      aria-label="Company setup checklist"
    >
      <div className="setup-checklist-summary">
        <div
          className="setup-ring"
          role="img"
          aria-label={`${doneCount} of ${steps.length} setup steps done`}
          style={{ "--progress": `${percent}%` } as React.CSSProperties}
        >
          <b>{loading ? "…" : `${percent}%`}</b>
        </div>
        <div>
          <h2>
            {complete ? "Setup complete" : "Finish setting up your company"}
          </h2>
          <p>
            {complete
              ? "Every master that documents depend on is in place."
              : `${doneCount} of ${steps.length} done. Documents need these records first.`}
          </p>
          {next && (
            <Link href={next.href} className="setup-next">
              Next: {next.label}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          )}
        </div>
        {variant === "dashboard" && (
          <button
            type="button"
            className="altrex-icon-button setup-dismiss"
            aria-label="Hide setup checklist"
            onClick={() => {
              try {
                localStorage.setItem(DISMISS_KEY, "1");
              } catch {
                // Hidden for this visit only.
              }
              setDismissed(true);
            }}
          >
            <X size={15} />
          </button>
        )}
      </div>
      <ol className="setup-steps">
        {steps.map((step) => (
          <li key={step.id} className={step.done ? "is-done" : ""}>
            <Link href={step.href}>
              <span className="setup-check" aria-hidden="true">
                {step.done && <Check size={12} />}
              </span>
              <span className="setup-step-text">
                <b>{step.label}</b>
                <small>
                  {step.failed
                    ? "Couldn't check: open the page to confirm"
                    : `Needed for: ${step.unlocks}`}
                </small>
              </span>
              <span className="sr-only">
                {step.done ? "Done" : "Not done yet"}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
