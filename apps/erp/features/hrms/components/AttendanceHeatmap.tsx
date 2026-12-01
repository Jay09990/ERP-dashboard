"use client";

import { hrmsApi } from "@/features/hrms/api";
import type { AttendanceRecord, Employee } from "@/features/hrms/schema";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";

const pad = (n: number) => String(n).padStart(2, "0");
const isoDay = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function toDay(value?: string | null) {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value.slice(0, 10) : isoDay(parsed);
}

function extractList<T>(value: unknown, depth = 0): T[] {
  if (Array.isArray(value)) return value as T[];
  if (!value || typeof value !== "object" || depth > 2) return [];
  for (const nested of Object.values(value)) {
    const list = extractList<T>(nested, depth + 1);
    if (list.length > 0) return list;
  }
  return [];
}

export type DayStatus =
  | "present"
  | "late"
  | "half_day"
  | "leave"
  | "absent"
  | "week_off"
  | "none";

/** Collapses the backend's status words into the heatmap's few colours. */
export function dayStatus(record?: AttendanceRecord): DayStatus {
  if (!record) return "none";
  const s = String(record.status ?? "")
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (s === "late" || s.includes("late")) return "late";
  if (s === "half_day" || s === "halfday") return "half_day";
  if (s.includes("leave")) return "leave";
  if (s === "absent") return "absent";
  if (s === "week_off" || s === "holiday") return "week_off";
  return "present";
}

const STATUS_TEXT: Record<DayStatus, string> = {
  present: "Present",
  late: "Late",
  half_day: "Half day",
  leave: "On leave",
  absent: "Absent",
  week_off: "Week off / holiday",
  none: "Not marked",
};

export const employeeId = (e: Employee) =>
  e.employee_id ?? e.employeeId ?? e.id ?? null;
export const employeeName = (e: Employee) =>
  [e.first_name ?? e.firstName, e.last_name ?? e.lastName]
    .filter(Boolean)
    .join(" ") || `Employee #${employeeId(e)}`;

type Person = { id: string; name: string };

/** Everyone on the roster, plus anyone who appears only in attendance. */
function people(employees: Employee[], records: AttendanceRecord[]): Person[] {
  const map = new Map<string, Person>();
  for (const e of employees) {
    const id = employeeId(e);
    if (id != null)
      map.set(String(id), { id: String(id), name: employeeName(e) });
  }
  for (const r of records) {
    const id = r.employee_id ?? r.employeeId;
    if (id == null || map.has(String(id))) continue;
    map.set(String(id), {
      id: String(id),
      name: r.employee_name ?? r.employeeName ?? `Employee #${id}`,
    });
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** One square per employee per day, coloured by attendance status. */
export function AttendanceHeatmap({ employees }: { employees: Employee[] }) {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const fromDate = isoDay(month);
  const toDate = isoDay(new Date(year, monthIndex, daysInMonth));
  const query = hrmsApi.useAttendance({ fromDate, toDate });
  const records = useMemo(
    () =>
      extractList<AttendanceRecord>(query.data).filter((r) => {
        const day = toDay(r.date);
        return day >= fromDate && day <= toDate;
      }),
    [query.data, fromDate, toDate],
  );
  const byKey = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of records) {
      map.set(`${r.employee_id ?? r.employeeId}|${toDay(r.date)}`, r);
    }
    return map;
  }, [records]);
  const roster = people(employees, records);
  const today = isoDay(new Date());
  const days = Array.from({ length: daysInMonth }, (_, i) => {
    const date = new Date(year, monthIndex, i + 1);
    return { day: i + 1, iso: isoDay(date), weekday: date.getDay() };
  });
  const title = month.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
  const shift = (delta: number) =>
    setMonth(new Date(year, monthIndex + delta, 1));

  return (
    <section className="heatmap" aria-label={`Attendance for ${title}`}>
      <header className="heatmap-head">
        <h3>Attendance · {title}</h3>
        <div className="heatmap-nav">
          <button
            type="button"
            className="altrex-icon-button"
            aria-label="Previous month"
            onClick={() => shift(-1)}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className="altrex-icon-button"
            aria-label="Next month"
            onClick={() => shift(1)}
            disabled={fromDate > today}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </header>

      {query.isLoading ? (
        <p className="cockpit-empty">Loading attendance…</p>
      ) : roster.length === 0 ? (
        <p className="cockpit-empty">Add employees to see attendance here.</p>
      ) : (
        <div className="heatmap-scroll">
          <table className="heatmap-grid">
            <thead>
              <tr>
                <th scope="col">Employee</th>
                {days.map((d) => (
                  <th
                    key={d.iso}
                    scope="col"
                    className={`${d.weekday === 0 ? "is-sunday" : ""} ${d.iso === today ? "is-today" : ""}`}
                  >
                    {d.day}
                  </th>
                ))}
                <th scope="col" title="Days present, late or half day">
                  Days
                </th>
              </tr>
            </thead>
            <tbody>
              {roster.map((person) => {
                let worked = 0;
                return (
                  <tr key={person.id}>
                    <th scope="row">{person.name}</th>
                    {days.map((d) => {
                      const record = byKey.get(`${person.id}|${d.iso}`);
                      let status = dayStatus(record);
                      if (status === "none" && d.weekday === 0)
                        status = "week_off";
                      const future = d.iso > today;
                      if (["present", "late", "half_day"].includes(status))
                        worked++;
                      const label = `${person.name}, ${d.iso}: ${future ? "Upcoming" : STATUS_TEXT[status]}`;
                      return (
                        <td key={d.iso}>
                          <span
                            className={`heat-cell is-${future && status === "none" ? "future" : status}`}
                            title={label}
                            role="img"
                            aria-label={label}
                          />
                        </td>
                      );
                    })}
                    <td className="heatmap-total">{worked}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ul className="heatmap-legend" aria-label="Legend">
        {(
          [
            "present",
            "late",
            "half_day",
            "leave",
            "absent",
            "week_off",
            "none",
          ] as DayStatus[]
        ).map((s) => (
          <li key={s}>
            <span className={`heat-cell is-${s}`} aria-hidden="true" />
            {STATUS_TEXT[s]}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Today's team grouped by status, as initials. */
export function WhoIsInToday({ employees }: { employees: Employee[] }) {
  const today = isoDay(new Date());
  const query = hrmsApi.useAttendance({ fromDate: today, toDate: today });
  const records = extractList<AttendanceRecord>(query.data).filter(
    (r) => toDay(r.date) === today,
  );
  const roster = people(employees, records);
  const byEmployee = new Map(
    records.map((r) => [String(r.employee_id ?? r.employeeId), r]),
  );
  const groups: { key: DayStatus; label: string; people: Person[] }[] = [
    { key: "present", label: "In", people: [] },
    { key: "late", label: "Late", people: [] },
    { key: "leave", label: "On leave", people: [] },
    { key: "absent", label: "Absent", people: [] },
    { key: "none", label: "Not marked", people: [] },
  ];
  for (const person of roster) {
    let status = dayStatus(byEmployee.get(person.id));
    if (status === "half_day") status = "present";
    if (status === "week_off") status = "leave";
    groups.find((g) => g.key === status)?.people.push(person);
  }
  const initials = (name: string) =>
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("");

  if (query.isLoading) {
    return <p className="cockpit-empty">Loading today's attendance…</p>;
  }
  if (roster.length === 0) {
    return <p className="cockpit-empty">No employees yet.</p>;
  }
  return (
    <div className="whos-in">
      {groups.map((group) => (
        <div key={group.key} className={`whos-in-group is-${group.key}`}>
          <span className="whos-in-label">
            {group.label} <b>{group.people.length}</b>
          </span>
          <div className="whos-in-faces">
            {group.people.slice(0, 8).map((p) => (
              <span key={p.id} className="whos-in-face" title={p.name}>
                {initials(p.name)}
                <span className="sr-only">{p.name}</span>
              </span>
            ))}
            {group.people.length > 8 && (
              <span className="whos-in-more">+{group.people.length - 8}</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
