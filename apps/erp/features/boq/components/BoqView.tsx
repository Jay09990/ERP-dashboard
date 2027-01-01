"use client";

import "../boq.css";
import { useMemo } from "react";

import { COLUMN_TITLES, headingLines } from "../export/boq-document";
import { formatMoney, formatQuantity } from "../format";
import { useUnits, withUnitNames } from "../lookups";
import { headerFromApi, printRows, rowsFromApi, totalsOf } from "../tree";
import type { BoqDetail } from "../types";
import { BoqPageHeader } from "./BoqPageHeader";
import { BrowserOnlyNotice, ExportButtons } from "./BoqTools";

/** A BOQ that can't be edited: an older revision, or no update permission. */
export function BoqView({ boq }: { boq: BoqDetail }) {
  const units = useUnits();
  const document = useMemo(
    () => ({
      boq_no: boq.boq_no,
      revision_no: boq.revision_no,
      header: headerFromApi(boq),
      rows: withUnitNames(rowsFromApi(boq.rows), units),
    }),
    [boq, units],
  );
  const grand = totalsOf(document.rows);
  const money = (value?: number | string, key?: string) => (
    <td key={key} className="is-number">
      {formatMoney(value)}
    </td>
  );
  return (
    <div>
      <BoqPageHeader boq={boq}>
        <ExportButtons load={async () => document} />
      </BoqPageHeader>
      <BrowserOnlyNotice />
      {!boq.is_latest && (
        <div className="boq-banner" role="note">
          This is an older revision, so it can't be edited. Pick the latest
          revision above to make changes.
        </div>
      )}
      <section className="altrex-card" style={{ marginBottom: "1rem" }}>
        <dl className="project-summary-grid" style={{ marginTop: 0 }}>
          {headingLines(document).map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <div className="altrex-table-wrap">
        <table className="altrex-table boq-view">
          <thead>
            <tr>
              {COLUMN_TITLES.map((title, i) => (
                <th key={title} className={i > 3 || i === 2 ? "is-number" : ""}>
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {printRows(document.rows).map((line) =>
              line.kind === "subtotal" ? (
                <tr key={line.key} className="is-total">
                  <td />
                  <td colSpan={5} className="is-number">
                    Sub Total {line.number}
                  </td>
                  {money(line.amounts.supply)}
                  {money(line.amounts.itc)}
                  {money(line.amounts.total)}
                </tr>
              ) : (
                <tr
                  key={line.key}
                  className={line.depth === 0 ? "is-main" : ""}
                >
                  <td>{line.number}</td>
                  <td className="is-text">{line.row.description}</td>
                  <td className="is-number">
                    {line.kind === "item" ? formatQuantity(line.row) : ""}
                  </td>
                  <td>{line.row.unit_name}</td>
                  {money(line.row.supply_rate)}
                  {money(line.row.itc_rate)}
                  {money(line.row.supply_rate && line.amounts?.supply)}
                  {money(line.row.itc_rate && line.amounts?.itc)}
                  {money(line.amounts?.total)}
                </tr>
              ),
            )}
            <tr className="is-total">
              <td />
              <td colSpan={5} className="is-number">
                Grand Total
              </td>
              {money(grand.supply)}
              {money(grand.itc)}
              {money(grand.total)}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
