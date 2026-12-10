"use client";

import {
  ArrowRight,
  BookOpen,
  Boxes,
  BriefcaseBusiness,
  Building2,
  CircleHelp,
  ExternalLink,
  FileText,
  Info,
  type LucideIcon,
  Map as MapIcon,
  Package,
  Rocket,
  Search,
  ShoppingCart,
  Target,
  Truck,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";

import {
  type FlowStage,
  businessFlow,
  flowStages,
  guideFaq,
  guideSections,
  setupChecklist,
} from "../content";
import { useCanOpen } from "@/lib/auth/use-can-open";
import { SETUP_STEPS } from "../setup-steps";
import { visibleFlow, visibleSections } from "../visible";
import { SetupChecklist } from "./SetupChecklist";

const SECTION_ICONS: Record<string, LucideIcon> = {
  parties: Building2,
  items: Package,
  crm: Target,
  sales: FileText,
  purchase: ShoppingCart,
  inventory: Boxes,
  projects: BriefcaseBusiness,
  procurement: Truck,
  hrms: Users,
};

/** Main screen for each guide section, used for the "Open" button. */
const SECTION_HOME: Record<string, string> = {
  parties: "/parties/customers",
  items: "/items",
  crm: "/crm/leads",
  sales: "/sales/quotations",
  purchase: "/purchase/orders",
  inventory: "/inventory/stock",
  projects: "/projects",
  procurement: "/procurement/materials",
  hrms: "/hrms",
};

const STAGE_ORDER: FlowStage[] = ["setup", "sell", "deliver", "buy", "bill"];

const normalise = (text: string) => text.toLowerCase();

/** Wraps each case-insensitive match of `query` in <mark>. */
function highlight(text: string, query: string): ReactNode {
  if (!query) return text;
  const lower = text.toLowerCase();
  const parts: ReactNode[] = [];
  let from = 0;
  let at = lower.indexOf(query);
  while (at !== -1) {
    if (at > from) parts.push(text.slice(from, at));
    parts.push(<mark key={at}>{text.slice(at, at + query.length)}</mark>);
    from = at + query.length;
    at = lower.indexOf(query, from);
  }
  if (from < text.length) parts.push(text.slice(from));
  return parts;
}

/**
 * The section being read: the last one whose top has passed the reading
 * line. Listens in the capture phase so any scrolling container counts.
 */
function useActiveSection(ids: string[]) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerWidth <= 900 ? 140 : 100;
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    document.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
    });
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ids]);
  return active;
}

/** Read-only user guide: setup order, the business flow and how-tos. */
export function GuideView() {
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const q = normalise(query.trim());

  // "/" jumps to search, like most docs sites.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "")
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Only what the user's permissions open, like the sidebar.
  const canOpen = useCanOpen();
  const allowedSections = useMemo(
    () => visibleSections(guideSections, canOpen),
    [canOpen],
  );
  const flow = useMemo(
    () =>
      visibleFlow(
        businessFlow,
        new Set(allowedSections.map((s) => s.id)),
        canOpen,
      ),
    [allowedSections, canOpen],
  );
  // Setup items the live checklist doesn't track, shown as extra links.
  const extraSetup = useMemo(
    () =>
      setupChecklist.filter(
        (item) =>
          !SETUP_STEPS.some((step) => step.href === item.href) &&
          canOpen(item.href),
      ),
    [canOpen],
  );
  const showSetup =
    SETUP_STEPS.some((step) => canOpen(step.href)) || extraSetup.length > 0;
  const nav = useMemo(
    () => [
      ...(showSetup
        ? [{ id: "start", label: "Start here", icon: Rocket }]
        : []),
      ...(flow.length
        ? [{ id: "flow", label: "How it fits together", icon: MapIcon }]
        : []),
      ...allowedSections.map((s) => ({
        id: s.id,
        label: s.title,
        icon: SECTION_ICONS[s.id] ?? BookOpen,
      })),
      { id: "faq", label: "Common questions", icon: CircleHelp },
    ],
    [showSetup, flow, allowedSections],
  );

  const sections = useMemo(
    () =>
      q
        ? allowedSections.filter((s) =>
            normalise(
              [
                s.title,
                s.summary,
                ...s.needs.map((n) => n.label),
                ...s.steps.map((st) => st.text),
                ...(s.notes ?? []),
              ].join(" "),
            ).includes(q),
          )
        : allowedSections,
    [q, allowedSections],
  );
  const faqs = useMemo(
    () =>
      q
        ? guideFaq.filter((f) =>
            normalise(`${f.question} ${f.answer}`).includes(q),
          )
        : guideFaq,
    [q],
  );
  const searching = q.length > 0;

  // Results start at the top; bring them into view as the search changes.
  useEffect(() => {
    if (q) heroRef.current?.scrollIntoView({ block: "start" });
  }, [q]);
  const resultCount = sections.length + faqs.length;

  const ids = useMemo(
    () =>
      searching
        ? [...sections.map((s) => s.id), ...(faqs.length ? ["faq"] : [])]
        : nav.map((n) => n.id),
    [searching, sections, faqs, nav],
  );
  const active = useActiveSection(ids);
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const link = navRef.current?.querySelector<HTMLElement>(
      `a[href="#${active}"]`,
    );
    const nav = navRef.current;
    if (!link || !nav || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollTo({
      left: link.offsetLeft - nav.clientWidth / 2 + link.clientWidth / 2,
      behavior: "smooth",
    });
  }, [active]);

  return (
    <div className="guide-layout">
      <aside className="guide-sidebar" aria-label="Guide contents">
        <label className="guide-search">
          <Search size={15} aria-hidden="true" />
          <span className="sr-only">Search the guide</span>
          <input
            ref={searchRef}
            type="search"
            placeholder="Search the guide"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
            >
              <X size={14} />
            </button>
          ) : (
            <kbd title="Press / to search">/</kbd>
          )}
        </label>
        <nav className="guide-nav" ref={navRef}>
          {nav
            .filter((item) => ids.includes(item.id))
            .map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className={active === item.id ? "is-active" : undefined}
                  aria-current={active === item.id ? "location" : undefined}
                >
                  <Icon size={15} aria-hidden="true" />
                  {item.label}
                </a>
              );
            })}
        </nav>
      </aside>

      <div className="guide-main">
        <header className="guide-hero" ref={heroRef}>
          <span className="dashboard-eyebrow">USER GUIDE</span>
          <h1>How to use Altrex ERP</h1>
          <p>
            Set up the basics once, then follow the flow from lead to invoice.
            Every form page also has a <b>What you need</b> panel at the top.
          </p>
        </header>

        {searching && (
          <p className="guide-results" aria-live="polite">
            {resultCount === 0
              ? `No matches for "${query.trim()}". Try a screen name such as "invoice" or "GRN".`
              : `${resultCount} match${resultCount === 1 ? "" : "es"} for "${query.trim()}"`}
          </p>
        )}

        {!searching && (
          <>
            {showSetup && (
              <section id="start" className="guide-block">
                <div className="guide-block-head">
                  <span className="guide-block-icon">
                    <Rocket size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <h2>Start here: one-time setup</h2>
                    <p>
                      Documents depend on these records. Ticks update as you
                      create them.
                    </p>
                  </div>
                </div>
                <SetupChecklist />
                {extraSetup.length > 0 && (
                  <div className="guide-extra">
                    <span>Also set up:</span>
                    {extraSetup.map((item) => (
                      <Link key={item.href} href={item.href} title={item.note}>
                        {item.label}
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            )}

            {flow.length > 0 && (
              <section id="flow" className="guide-block">
                <div className="guide-block-head">
                  <span className="guide-block-icon">
                    <MapIcon size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <h2>How it fits together</h2>
                    <p>
                      The order work moves through the system. Click a step to
                      read how it works.
                    </p>
                  </div>
                </div>
                <div className="guide-flow-map">
                  {STAGE_ORDER.map((stage) => {
                    const steps = flow.filter((s) => s.stage === stage);
                    if (steps.length === 0) return null;
                    return (
                      <div key={stage} className={`guide-lane is-${stage}`}>
                        <h3>{flowStages[stage]}</h3>
                        <ol>
                          {steps.map((step) => (
                            <li key={step.label}>
                              <a href={`#${step.section}`}>
                                <span className="guide-lane-num">
                                  {flow.indexOf(step) + 1}
                                </span>
                                {step.label}
                              </a>
                            </li>
                          ))}
                        </ol>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}

        {sections.map((section) => {
          const Icon = SECTION_ICONS[section.id] ?? BookOpen;
          const preferred = SECTION_HOME[section.id];
          const home =
            preferred && canOpen(preferred)
              ? preferred
              : section.steps.find((st) => st.href)?.href;
          return (
            <section key={section.id} id={section.id} className="guide-block">
              <div className="guide-block-head">
                <span className="guide-block-icon">
                  <Icon size={18} aria-hidden="true" />
                </span>
                <div>
                  <h2>{section.title}</h2>
                  <p>{highlight(section.summary, q)}</p>
                </div>
                {home && (
                  <Link
                    href={home}
                    className="altrex-button altrex-button-secondary guide-open-module"
                  >
                    Open
                    <ExternalLink size={13} aria-hidden="true" />
                  </Link>
                )}
              </div>

              <div className="guide-needs">
                <h3>Before you start</h3>
                <ul>
                  {section.needs.map((need) => (
                    <li key={need.label}>
                      {need.locked ? (
                        <span title="Set up by someone with access to this page">
                          {need.label}
                          {need.note && <small>{need.note}</small>}
                        </span>
                      ) : (
                        <Link href={need.href}>
                          {need.label}
                          {need.note && <small>{need.note}</small>}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>

              <ol className="guide-steps">
                {section.steps.map((step, index) => (
                  <li key={step.text}>
                    <span className="guide-step-num" aria-hidden="true">
                      {index + 1}
                    </span>
                    <p>{highlight(step.text, q)}</p>
                    {step.href && (
                      <Link href={step.href} className="guide-go">
                        Go <ArrowRight size={12} aria-hidden="true" />
                        <span className="sr-only"> to step {index + 1}</span>
                      </Link>
                    )}
                  </li>
                ))}
              </ol>

              {section.notes && section.notes.length > 0 && (
                <aside className="guide-tip" aria-label="Good to know">
                  <Info size={15} aria-hidden="true" />
                  <div>
                    <b>Good to know</b>
                    <ul>
                      {section.notes.map((note) => (
                        <li key={note}>{highlight(note, q)}</li>
                      ))}
                    </ul>
                  </div>
                </aside>
              )}
            </section>
          );
        })}

        {faqs.length > 0 && (
          <section id="faq" className="guide-block">
            <div className="guide-block-head">
              <span className="guide-block-icon">
                <CircleHelp size={18} aria-hidden="true" />
              </span>
              <div>
                <h2>Common questions</h2>
                <p>Quick answers to the problems people hit most often.</p>
              </div>
            </div>
            <div className="guide-faq">
              {faqs.map((faq) => (
                <details key={faq.question} open={searching}>
                  <summary>{highlight(faq.question, q)}</summary>
                  <p>{highlight(faq.answer, q)}</p>
                  {faq.link && (
                    <Link href={faq.link.href} className="guide-go">
                      {faq.link.label}{" "}
                      <ArrowRight size={12} aria-hidden="true" />
                    </Link>
                  )}
                </details>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
