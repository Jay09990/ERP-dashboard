"use client";

import { BentoGrid, BentoTile, statusLabel } from "@altrex/ui";

type Row = Record<string, unknown>;

const num = (value: unknown): number | null => {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

const inr = (value: number) =>
  `₹${Math.round(value).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

/** ₹1.2 Cr / ₹4.5 L / ₹12,000 — short enough for tile headlines. */
export const shortInr = (value: number) => {
  const abs = Math.abs(value);
  const sign = value < 0 ? "−" : "";
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(1)} L`;
  return `${sign}${inr(abs)}`;
};

function dayStart(value: unknown): Date | null {
  if (!value) return null;
  const text = String(value);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(text)
    ? new Date(`${text}T00:00:00`)
    : new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

const shortDate = (date: Date) =>
  date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** Half-circle gauge: share of the estimated cost already spent. */
function BudgetGauge({
  actual,
  estimate,
}: {
  actual: number | null;
  estimate: number | null;
}) {
  if (actual == null || !estimate) {
    return (
      <p className="cockpit-empty">
        Add an estimated cost to the project to track budget use.
      </p>
    );
  }
  const ratio = actual / estimate;
  const shown = Math.min(ratio, 1.2) / 1.2; // 120% fills the arc
  const tone = ratio > 1 ? "bad" : ratio > 0.85 ? "warn" : "good";
  // Arc from 180° to 0°: radius 52, centre (60,60).
  const angle = Math.PI * (1 - shown);
  const x = 60 + 52 * Math.cos(angle);
  const y = 60 - 52 * Math.sin(angle);
  const large = shown > 0.5 ? 1 : 0;
  // 100% mark sits at 1/1.2 of the arc.
  const mark = Math.PI * (1 - 1 / 1.2);
  return (
    <div className="cockpit-gauge">
      <svg
        viewBox="0 0 120 70"
        role="img"
        aria-label={`${Math.round(ratio * 100)}% of the estimated cost spent`}
      >
        <path d="M8 60 A52 52 0 0 1 112 60" className="cockpit-gauge-track" />
        {shown > 0 && (
          <path
            d={`M8 60 A52 52 0 ${large} 1 ${x.toFixed(2)} ${y.toFixed(2)}`}
            className={`cockpit-gauge-fill money-${tone}`}
          />
        )}
        <line
          x1={60 + 44 * Math.cos(mark)}
          y1={60 - 44 * Math.sin(mark)}
          x2={60 + 60 * Math.cos(mark)}
          y2={60 - 60 * Math.sin(mark)}
          className="cockpit-gauge-mark"
        />
      </svg>
      <strong className={`money-${tone}`}>{Math.round(ratio * 100)}%</strong>
      <small>
        {shortInr(actual)} of {shortInr(estimate)}
        {ratio > 1 ? ` · ${shortInr(actual - estimate)} over` : ""}
      </small>
    </div>
  );
}

/** Contract value, minus cost so far, equals current profit. */
function ProfitWaterfall({
  contract,
  actual,
  expected,
}: {
  contract: number | null;
  actual: number | null;
  expected: number | null;
}) {
  if (contract == null || actual == null) {
    return <p className="cockpit-empty">Contract value or costs missing.</p>;
  }
  const profit = contract - actual;
  const max = Math.max(contract, actual, 1);
  const pct = (v: number) => `${(Math.abs(v) / max) * 100}%`;
  const rows = [
    {
      label: "Contract value",
      value: contract,
      start: 0,
      width: pct(contract),
      tone: "base",
    },
    {
      label: "Cost so far",
      value: -actual,
      // Cost bar hangs down from the contract value.
      start: Math.max(0, contract - actual),
      width: pct(Math.min(actual, contract)),
      tone: "cost",
    },
    {
      label: profit >= 0 ? "Current profit" : "Current loss",
      value: profit,
      start: 0,
      width: pct(profit),
      tone: profit >= 0 ? "profit" : "loss",
    },
  ];
  return (
    <div className="cockpit-waterfall">
      {rows.map((row) => (
        <div className="cockpit-wf-row" key={row.label}>
          <span>{row.label}</span>
          <div className="cockpit-wf-track" aria-hidden="true">
            <i
              className={`is-${row.tone}`}
              style={{ left: pct(row.start), width: row.width }}
            />
          </div>
          <b className={row.tone === "loss" ? "money-bad" : undefined}>
            {row.value < 0 ? "−" : ""}
            {shortInr(Math.abs(row.value))}
          </b>
        </div>
      ))}
      {expected != null && (
        <small className="cockpit-note">
          Expected profit at completion: {shortInr(expected)}
        </small>
      )}
    </div>
  );
}

function Collections({
  billed,
  received,
  contract,
}: {
  billed: number | null;
  received: number | null;
  contract: number | null;
}) {
  if (billed == null && received == null) {
    return <p className="cockpit-empty">Nothing billed yet.</p>;
  }
  const total = Math.max(contract ?? 0, billed ?? 0, 1);
  const b = billed ?? 0;
  const r = Math.min(received ?? 0, b);
  return (
    <div className="cockpit-collect">
      <div className="cockpit-stack" aria-hidden="true">
        <i className="is-received" style={{ width: `${(r / total) * 100}%` }} />
        <i
          className="is-outstanding"
          style={{ width: `${((b - r) / total) * 100}%` }}
        />
      </div>
      <dl>
        <div>
          <dt>
            <span className="cockpit-dot is-received" />
            Received
          </dt>
          <dd>{shortInr(r)}</dd>
        </div>
        <div>
          <dt>
            <span className="cockpit-dot is-outstanding" />
            Outstanding
          </dt>
          <dd className={b - r > 0 ? "money-warn" : undefined}>
            {shortInr(b - r)}
          </dd>
        </div>
        {contract != null && (
          <div>
            <dt>
              <span className="cockpit-dot" />
              Not billed yet
            </dt>
            <dd>{shortInr(Math.max(0, contract - b))}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

function Schedule({
  progress,
  start,
  end,
}: {
  progress: number;
  start: Date | null;
  end: Date | null;
}) {
  const today = new Date();
  let timeShare: number | null = null;
  let daysLeft: number | null = null;
  if (start && end && end > start) {
    timeShare = Math.min(
      100,
      Math.max(
        0,
        ((today.getTime() - start.getTime()) /
          (end.getTime() - start.getTime())) *
          100,
      ),
    );
    daysLeft = Math.ceil((end.getTime() - today.getTime()) / 86_400_000);
  }
  const behind = timeShare != null && progress + 10 < timeShare;
  return (
    <div className="cockpit-schedule">
      <div
        className={`cockpit-ring ${behind ? "is-behind" : ""}`}
        style={{ "--progress": `${progress}%` } as React.CSSProperties}
        role="img"
        aria-label={`${progress}% complete`}
      >
        <b>{progress}%</b>
      </div>
      <div>
        <strong>
          {daysLeft == null
            ? "No finish date"
            : daysLeft >= 0
              ? `${daysLeft} days left`
              : `${-daysLeft} days late`}
        </strong>
        {timeShare != null && (
          <small className={behind ? "money-bad" : undefined}>
            {Math.round(timeShare)}% of time used
            {behind ? " · behind schedule" : ""}
          </small>
        )}
      </div>
    </div>
  );
}

function BoqUsage({ rows }: { rows: Row[] }) {
  if (rows.length === 0) {
    return <p className="cockpit-empty">No BOQ lines yet.</p>;
  }
  return (
    <ul className="cockpit-boq">
      {rows.slice(0, 6).map((row, index) => {
        const planned = num(row.quantity) ?? 0;
        const used = num(row.consumed_quantity) ?? 0;
        const share = planned ? used / planned : 0;
        const tone = share > 1 ? "bad" : share > 0.9 ? "warn" : "good";
        return (
          <li key={String(row.boq_item_id ?? row.id ?? index)}>
            <span>
              {String(row.description ?? row.item_name ?? "BOQ line")}
            </span>
            <div className="cockpit-bar" aria-hidden="true">
              <i
                className={`is-${tone}`}
                style={{ width: `${Math.min(100, share * 100)}%` }}
              />
            </div>
            <small className={share > 1 ? "money-bad" : undefined}>
              {used} / {planned}
              {share > 1 ? " · over plan" : ""}
            </small>
          </li>
        );
      })}
    </ul>
  );
}

function MilestoneTimeline({
  milestones,
  start,
  end,
}: {
  milestones: Row[];
  start: Date | null;
  end: Date | null;
}) {
  const dated = milestones
    .map((m) => ({ row: m, due: dayStart(m.due_date) }))
    .filter((m): m is { row: Row; due: Date } => m.due != null)
    .sort((a, b) => a.due.getTime() - b.due.getTime());
  if (dated.length === 0) {
    return <p className="cockpit-empty">No dated milestones yet.</p>;
  }
  const today = new Date();
  const from = new Date(
    Math.min(
      start?.getTime() ?? Number.POSITIVE_INFINITY,
      dated[0].due.getTime(),
    ),
  );
  const to = new Date(
    Math.max(end?.getTime() ?? 0, dated[dated.length - 1].due.getTime()),
  );
  const span = Math.max(1, to.getTime() - from.getTime());
  const at = (date: Date) =>
    `${Math.min(100, Math.max(0, ((date.getTime() - from.getTime()) / span) * 100))}%`;
  return (
    <div className="cockpit-timeline">
      <div className="cockpit-tl-axis">
        <span className="cockpit-tl-line" />
        {today >= from && today <= to && (
          <span className="cockpit-tl-today" style={{ left: at(today) }}>
            <small>Today</small>
          </span>
        )}
        {dated.map(({ row, due }, index) => {
          const status = String(row.status ?? "pending").toLowerCase();
          const done = status === "completed" || status === "invoiced";
          const late = !done && due < today;
          const name = String(row.milestone_name ?? `Milestone ${index + 1}`);
          return (
            <span
              key={String(row.milestone_id ?? row.id ?? index)}
              className={`cockpit-tl-dot ${done ? "is-done" : ""} ${late ? "is-late" : ""}`}
              style={{ left: at(due) }}
              title={`${name} · ${shortDate(due)} · ${statusLabel(status)}`}
            />
          );
        })}
      </div>
      <ol className="cockpit-tl-list">
        {dated.map(({ row, due }, index) => {
          const status = String(row.status ?? "pending").toLowerCase();
          const done = status === "completed" || status === "invoiced";
          const late = !done && due < today;
          const amount = num(row.payment_amount);
          return (
            <li
              key={String(row.milestone_id ?? row.id ?? index)}
              className={`${done ? "is-done" : ""} ${late ? "is-late" : ""}`}
            >
              <span className="cockpit-tl-mark" aria-hidden="true" />
              <b>{String(row.milestone_name ?? `Milestone ${index + 1}`)}</b>
              <small>
                {shortDate(due)} · {late ? "Overdue" : statusLabel(status)}
                {amount ? ` · ${shortInr(amount)}` : ""}
              </small>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Project overview as a bento of visuals that each answer one question. */
export function ProjectCockpit({
  project,
  financials,
  boqItems,
  milestones,
  onOpenSection,
}: {
  project: Row;
  financials: Row | null;
  boqItems: Row[];
  milestones: Row[];
  onOpenSection: (section: "boq" | "milestones" | "materials") => void;
}) {
  const pick = (key: string) => num(financials?.[key] ?? project[key]);
  const contract = pick("contract_value");
  const estimate = pick("estimated_cost");
  const actual = pick("actual_cost");
  const progress = Math.round(
    num(project.progress_percent ?? financials?.progress_percent) ?? 0,
  );
  const start = dayStart(project.start_date);
  const end = dayStart(project.planned_end_date);
  const link = (label: string, section: "boq" | "milestones" | "materials") => (
    <button
      type="button"
      className="cockpit-link"
      onClick={() => onOpenSection(section)}
    >
      {label}
    </button>
  );

  return (
    <BentoGrid label="Project cockpit" className="project-cockpit">
      <BentoTile title="Budget used" detail="Actual cost against the estimate">
        <BudgetGauge actual={actual} estimate={estimate} />
      </BentoTile>
      <BentoTile
        title="Profit so far"
        detail="Contract value minus cost to date"
        size="wide"
      >
        <ProfitWaterfall
          contract={contract}
          actual={actual}
          expected={num(financials?.expected_profit)}
        />
      </BentoTile>
      <BentoTile title="Schedule" detail="Work done against time used">
        <Schedule progress={progress} start={start} end={end} />
      </BentoTile>
      <BentoTile
        title="Billing and collection"
        detail="Of the contract value"
        size="wide"
      >
        <Collections
          billed={num(financials?.billed_amount)}
          received={num(financials?.received_amount)}
          contract={contract}
        />
      </BentoTile>
      <BentoTile
        title="BOQ consumption"
        detail="Used against planned quantity"
        size="wide"
        action={link("Material journey", "materials")}
      >
        <BoqUsage rows={boqItems} />
      </BentoTile>
      <BentoTile
        title="Milestones"
        detail="Payment milestones on the project timeline"
        size="full"
        action={link("Edit milestones", "milestones")}
      >
        <MilestoneTimeline milestones={milestones} start={start} end={end} />
      </BentoTile>
    </BentoGrid>
  );
}
