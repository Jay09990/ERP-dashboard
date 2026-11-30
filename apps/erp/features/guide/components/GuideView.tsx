"use client";

import { ArrowRight, CheckCircle2, ChevronRight, Info } from "lucide-react";
import Link from "next/link";

import { businessFlow, guideSections, setupChecklist } from "../content";

/** Read-only user guide: setup order, prerequisites and steps per module. */
export function GuideView() {
  return (
    <main className="dashboard-page guide-page">
      <header className="dashboard-header">
        <div>
          <span className="dashboard-eyebrow">USER GUIDE</span>
          <h1>How to use Altrex ERP</h1>
          <p>
            What to set up first, and how to create each main document in the
            right order.
          </p>
        </div>
      </header>

      <nav className="guide-toc dashboard-panel" aria-label="Guide sections">
        <a href="#setup">Start here</a>
        {guideSections.map((s) => (
          <a key={s.id} href={`#${s.id}`}>
            {s.title}
          </a>
        ))}
      </nav>

      <section
        className="dashboard-panel guide-flow"
        aria-labelledby="flow-title"
      >
        <h2 id="flow-title">The business flow</h2>
        <ol>
          {businessFlow.map((step, i) => (
            <li key={step.label}>
              <Link href={step.href}>{step.label}</Link>
              {i < businessFlow.length - 1 && (
                <ChevronRight size={14} aria-hidden="true" />
              )}
            </li>
          ))}
        </ol>
      </section>

      <section id="setup" className="dashboard-panel guide-section">
        <div className="guide-section-head">
          <h2>Start here: one-time setup</h2>
          <p>
            Most forms depend on these. Set them up in this order before
            creating any customer, item or document.
          </p>
        </div>
        <ol className="guide-checklist">
          {setupChecklist.map((item) => (
            <li key={item.href}>
              <CheckCircle2 size={16} aria-hidden="true" />
              <div>
                <Link href={item.href}>{item.label}</Link>
                {item.note && <span>{item.note}</span>}
              </div>
            </li>
          ))}
        </ol>
      </section>

      {guideSections.map((section) => (
        <section
          key={section.id}
          id={section.id}
          className="dashboard-panel guide-section"
        >
          <div className="guide-section-head">
            <h2>{section.title}</h2>
            <p>{section.summary}</p>
          </div>

          <div className="guide-section-body">
            <div className="guide-needs">
              <h3>Needs first</h3>
              <ul>
                {section.needs.map((need) => (
                  <li key={need.label}>
                    <Link href={need.href}>{need.label}</Link>
                    {need.note && <small>{need.note}</small>}
                  </li>
                ))}
              </ul>
            </div>

            <div className="guide-steps">
              <h3>Steps</h3>
              <ol>
                {section.steps.map((step) => (
                  <li key={step.text}>
                    <span>{step.text}</span>
                    {step.href && (
                      <Link href={step.href} className="guide-open">
                        Open <ArrowRight size={12} aria-hidden="true" />
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {section.notes && section.notes.length > 0 && (
            <ul className="guide-notes">
              {section.notes.map((note) => (
                <li key={note}>
                  <Info size={14} aria-hidden="true" />
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </main>
  );
}
