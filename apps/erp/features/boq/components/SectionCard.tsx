"use client";

import { Button } from "@altrex/ui";
import { ChevronDown, ChevronRight, Pilcrow, Plus } from "lucide-react";
import { type Dispatch, memo } from "react";

import type { ComboboxOption } from "@/components/shared/Combobox";
import type { EditorAction } from "../editor-state";
import { formatMoney } from "../format";
import { type Amounts, totalsOf } from "../tree";
import type { BoqRow } from "../types";
import { BoqRowFields } from "./BoqRowFields";

export function Totals({
  label,
  amounts,
}: { label: string; amounts: Amounts }) {
  return (
    <dl className="boq-totals">
      <div>
        <dt>Supply</dt>
        <dd>{formatMoney(amounts.supply)}</dd>
      </div>
      <div>
        <dt>ITC</dt>
        <dd>{formatMoney(amounts.itc)}</dd>
      </div>
      <div>
        <dt>{label}</dt>
        <dd>{formatMoney(amounts.total)}</dd>
      </div>
    </dl>
  );
}

/** A main section: one card holding its row and everything under it. */
export const SectionCard = memo(function SectionCard({
  section,
  number,
  collapsed,
  isFirst,
  isLast,
  units,
  errors,
  focusKey,
  dispatch,
}: {
  section: BoqRow;
  number: string;
  collapsed: boolean;
  isFirst: boolean;
  isLast: boolean;
  units: ComboboxOption[];
  errors: Record<string, string>;
  focusKey: string | null;
  dispatch: Dispatch<EditorAction>;
}) {
  const totals = totalsOf([section]);
  const title = section.description.trim().split("\n")[0];
  return (
    <section
      className="altrex-card boq-section"
      aria-label={`Section ${number}`}
    >
      <div className={`boq-section-head${collapsed ? " is-collapsed" : ""}`}>
        <button
          type="button"
          className="boq-section-toggle"
          aria-expanded={!collapsed}
          onClick={() => dispatch({ type: "toggle", key: section.key })}
        >
          {collapsed ? <ChevronRight size={17} /> : <ChevronDown size={17} />}
          <span className="boq-section-title">
            Section {number}
            {title ? ` · ${title}` : ""}
          </span>
        </button>
        {collapsed && (
          <span className="boq-section-total">{formatMoney(totals.total)}</span>
        )}
      </div>
      {!collapsed && (
        <>
          <div className="boq-scroll">
            <div className="boq-grid">
              <div className="boq-columns" aria-hidden>
                <span>Item No</span>
                <span>Item of Work</span>
                <span className="is-number">Quantity</span>
                <span title="Rate only">R.O.</span>
                <span>Unit</span>
                <span className="is-number">Supply Rate</span>
                <span className="is-number">ITC Rate</span>
                <span className="is-number">Total Amount</span>
                <span />
              </div>
              <BoqRowFields
                row={section}
                number={number}
                depth={0}
                isFirst={isFirst}
                isLast={isLast}
                units={units}
                errors={errors}
                focusKey={focusKey}
                dispatch={dispatch}
              />
            </div>
          </div>
          <div className="boq-section-foot">
            <div>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  dispatch({
                    type: "add",
                    parent: section.key,
                    rowType: "item",
                  })
                }
              >
                <Plus size={15} /> Add subsection
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  dispatch({
                    type: "add",
                    parent: section.key,
                    rowType: "note",
                  })
                }
              >
                <Pilcrow size={14} /> Add description line
              </Button>
            </div>
            <Totals label={`Sub Total ${number}`} amounts={totals} />
          </div>
        </>
      )}
    </section>
  );
});
