"use client";

import { BookOpen, ChevronDown, ListChecks } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";

import { findPageRequirement } from "../page-requirements";

const SEEN_KEY = "altrex_requirements_seen";

/** Same key for /projects/12 and /projects/34. */
function pageKey(pathname: string) {
  return pathname.replace(/\/\d+(?=\/|$)/g, "/[id]");
}

/** Returns whether this page was seen before, and marks it as seen. */
function markSeen(key: string): boolean {
  try {
    const seen = new Set<string>(
      JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]"),
    );
    const before = seen.has(key);
    if (!before) {
      seen.add(key);
      localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
    }
    return before;
  } catch {
    // Storage unavailable: show the panel collapsed rather than every time.
    return true;
  }
}

/** Collapsible "what you need first" tab shown above pages that create records.
 *  Open on a person's first visit to each page, collapsed after that. */
export function PageRequirements() {
  const pathname = usePathname();
  const requirement = findPageRequirement(pathname);
  const [open, setOpen] = useState(false);
  const panelId = useId();

  useEffect(() => {
    if (!findPageRequirement(pathname)) return;
    setOpen(!markSeen(pageKey(pathname)));
  }, [pathname]);

  if (!requirement) return null;

  const toggle = () => setOpen((prev) => !prev);

  const { creates, heading, needs, steps, notes, guide } = requirement;

  return (
    <section
      className={`page-req ${open ? "is-open" : ""}`}
      aria-label="What you need on this page"
    >
      <button
        type="button"
        className="page-req-toggle"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
      >
        <ListChecks size={16} aria-hidden="true" />
        <span className="page-req-title">
          {heading ?? `What you need to create ${creates}`}
        </span>
        <span className="page-req-summary">
          {needs.length === 0
            ? "Nothing — you can start right away"
            : `${needs.length} prerequisite${needs.length > 1 ? "s" : ""}`}
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="page-req-chevron"
        />
      </button>

      {open && (
        <div id={panelId} className="page-req-body">
          {needs.length > 0 && (
            <div>
              <h3>Set up first</h3>
              <ul className="page-req-needs">
                {needs.map((need) => (
                  <li key={`${need.label}-${need.href}`}>
                    <Link href={need.href}>{need.label}</Link>
                    {need.note && <small>{need.note}</small>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {steps && steps.length > 0 && (
            <div>
              <h3>Steps</h3>
              <ol className="page-req-steps">
                {steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
          )}

          {notes && notes.length > 0 && (
            <ul className="page-req-notes">
              {notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}

          {guide && (
            <Link href={`/guide#${guide}`} className="page-req-guide">
              <BookOpen size={14} aria-hidden="true" />
              Full walkthrough in the user guide
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
