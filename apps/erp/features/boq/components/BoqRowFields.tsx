"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  confirmDialog,
} from "@altrex/ui";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  CornerDownRight,
  MoreVertical,
  Pilcrow,
  Plus,
  Trash2,
} from "lucide-react";
import {
  type CSSProperties,
  type Dispatch,
  memo,
  useLayoutEffect,
  useRef,
} from "react";

import { Combobox, type ComboboxOption } from "@/components/shared/Combobox";
import { countWords } from "@/features/items/schema";
import type { EditorAction } from "../editor-state";
import { formatMoney } from "../format";
import {
  MAX_WORDS,
  countUnder,
  nextNumber,
  numbersOf,
  rowAmounts,
} from "../tree";
import type { BoqRow } from "../types";

/** Deeper rows stop moving right here, so the inputs keep their width. */
const MAX_INDENT = 4;
/** The word counter appears from here on. */
const SHOW_COUNT_FROM = MAX_WORDS - 100;

const indent = (depth: number) =>
  ({ "--boq-indent": Math.min(depth, MAX_INDENT) }) as CSSProperties;

type RowProps = {
  row: BoqRow;
  number: string;
  depth: number;
  isFirst: boolean;
  isLast: boolean;
  units: ComboboxOption[];
  errors: Record<string, string>;
  /** The row just added, which takes the cursor. */
  focusKey: string | null;
  dispatch: Dispatch<EditorAction>;
};

function Description({
  row,
  label,
  placeholder,
  error,
  autoFocus,
  dispatch,
}: {
  row: BoqRow;
  label: string;
  placeholder: string;
  error?: string;
  autoFocus: boolean;
  dispatch: Dispatch<EditorAction>;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const words = countWords(row.description);

  // Grow with the text where the browser can't do it from CSS.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs on typing
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box || globalThis.CSS?.supports?.("field-sizing", "content")) return;
    box.style.height = "auto";
    box.style.height = `${box.scrollHeight + 2}px`;
  }, [row.description]);

  useLayoutEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);

  return (
    <div className="boq-description">
      <textarea
        ref={ref}
        rows={1}
        className="altrex-input"
        aria-label={label}
        aria-invalid={Boolean(error)}
        placeholder={placeholder}
        value={row.description}
        onChange={(event) =>
          dispatch({
            type: "update",
            key: row.key,
            patch: { description: event.target.value },
          })
        }
      />
      {error ? (
        <span className="boq-hint is-error" role="alert">
          {error}
        </span>
      ) : null}
      {words >= SHOW_COUNT_FROM ? (
        <span className={`boq-hint${words > MAX_WORDS ? " is-error" : ""}`}>
          {words} / {MAX_WORDS} words
        </span>
      ) : null}
    </div>
  );
}

function RowMenu({
  row,
  name,
  isFirst,
  isLast,
  dispatch,
}: Pick<RowProps, "row" | "isFirst" | "isLast" | "dispatch"> & {
  name: string;
}) {
  const remove = async () => {
    const under = countUnder(row);
    if (
      under > 0 &&
      !(await confirmDialog({
        title: `Delete ${name}?`,
        description: `This also deletes the ${under} ${under === 1 ? "row" : "rows"} under it.`,
        destructive: true,
      }))
    )
      return;
    dispatch({ type: "remove", key: row.key });
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={`More actions for ${name}`}>
          <MoreVertical size={16} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        // Let a newly added row keep the cursor.
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        {row.row_type === "item" && (
          <DropdownMenuItem
            onSelect={() =>
              dispatch({ type: "add", parent: row.key, rowType: "note" })
            }
          >
            <Pilcrow size={15} /> Add description line
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          disabled={isFirst}
          onSelect={() => dispatch({ type: "move", key: row.key, by: -1 })}
        >
          <ArrowUp size={15} /> Move up
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={isLast}
          onSelect={() => dispatch({ type: "move", key: row.key, by: 1 })}
        >
          <ArrowDown size={15} /> Move down
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => dispatch({ type: "duplicate", key: row.key })}
        >
          <Copy size={15} /> Duplicate
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={remove}>
          <Trash2 size={15} /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** One row of inputs, followed by everything under it. */
export const BoqRowFields = memo(function BoqRowFields(props: RowProps) {
  const { row, number, depth, units, errors, focusKey, dispatch } = props;
  const error = errors[row.key];

  if (row.row_type === "note") {
    return (
      <div
        className={`boq-row is-note${error ? " has-error" : ""}`}
        style={indent(depth)}
      >
        <span className="boq-note-mark" title="Description line">
          <Pilcrow size={15} aria-hidden />
        </span>
        <Description
          row={row}
          label="Description line"
          placeholder="Description line (no number, no price)"
          error={error}
          autoFocus={focusKey === row.key}
          dispatch={dispatch}
        />
        <div className="boq-actions">
          <RowMenu {...props} name="this description line" />
        </div>
      </div>
    );
  }

  const set = (patch: Partial<BoqRow>) =>
    dispatch({ type: "update", key: row.key, patch });
  const amounts = rowAmounts(row);
  const numbers = numbersOf(row.children, number);
  const numberInput = (
    field: "quantity" | "supply_rate" | "itc_rate",
    label: string,
  ) => (
    <div>
      <span className="boq-cell-label" aria-hidden>
        {label}
      </span>
      <input
        type="number"
        min={0}
        step="any"
        className="altrex-input"
        aria-label={`${label}, ${number}`}
        disabled={field === "quantity" && row.is_rate_only}
        placeholder={field === "quantity" && row.is_rate_only ? "R.O." : ""}
        value={row[field]}
        onChange={(event) => set({ [field]: event.target.value })}
        // Scrolling the page over a focused box must not change its number.
        onWheel={(event) => event.currentTarget.blur()}
      />
    </div>
  );

  return (
    <>
      <div
        className={`boq-row${depth === 0 ? " is-main" : ""}${error ? " has-error" : ""}`}
        style={indent(depth)}
      >
        <span className="boq-number">{number}</span>
        <Description
          row={row}
          label={`Item of work, ${number}`}
          placeholder={depth === 0 ? "Section title" : "Item of work"}
          error={error}
          autoFocus={focusKey === row.key}
          dispatch={dispatch}
        />
        {numberInput("quantity", "Quantity")}
        <label
          className="boq-rate-only"
          title="Rate only (R.O.): priced, but not in the totals"
        >
          <span className="boq-cell-label" aria-hidden>
            Rate only
          </span>
          <input
            type="checkbox"
            aria-label={`Rate only, ${number}`}
            checked={row.is_rate_only}
            onChange={(event) =>
              set({
                is_rate_only: event.target.checked,
                ...(event.target.checked ? { quantity: "" } : {}),
              })
            }
          />
        </label>
        <div>
          <span className="boq-cell-label" aria-hidden>
            Unit
          </span>
          <Combobox
            value={row.unit_id}
            options={units}
            placeholder="Unit"
            searchPlaceholder="Search units…"
            onChange={(unit_id) => set({ unit_id })}
          />
        </div>
        {numberInput("supply_rate", "Supply rate")}
        {numberInput("itc_rate", "ITC rate")}
        <div className="boq-amount">
          {amounts ? (
            <>
              {formatMoney(amounts.total)}
              <small>Supply {formatMoney(amounts.supply)}</small>
              <small>ITC {formatMoney(amounts.itc)}</small>
            </>
          ) : null}
        </div>
        <div className="boq-actions">
          <button
            type="button"
            title={`Add subsection ${nextNumber(row.children, number)}`}
            aria-label={`Add subsection ${nextNumber(row.children, number)}`}
            onClick={() =>
              dispatch({ type: "add", parent: row.key, rowType: "item" })
            }
          >
            <CornerDownRight size={16} />
          </button>
          <RowMenu {...props} name={number} />
        </div>
      </div>

      {row.children.map((child, i) => (
        <BoqRowFields
          key={child.key}
          row={child}
          number={numbers[i]}
          depth={depth + 1}
          isFirst={i === 0}
          isLast={i === row.children.length - 1}
          units={units}
          errors={errors}
          focusKey={focusKey}
          dispatch={dispatch}
        />
      ))}

      {/* A main section has these buttons at the foot of its card. */}
      {depth > 0 && row.children.length > 0 && (
        <div className="boq-adders" style={indent(depth + 1)}>
          <button
            type="button"
            onClick={() =>
              dispatch({ type: "add", parent: row.key, rowType: "item" })
            }
          >
            <Plus size={14} /> {nextNumber(row.children, number)}
          </button>
          <button
            type="button"
            onClick={() =>
              dispatch({ type: "add", parent: row.key, rowType: "note" })
            }
          >
            <Pilcrow size={13} /> Description line in {number}
          </button>
        </div>
      )}
    </>
  );
});
