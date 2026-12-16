"use client";

import { Check, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";

export type PickerOption = {
  value: string;
  label: string;
  disabled?: boolean;
  /** Heading of the group this option sits under, if any. */
  group?: string;
};

/**
 * The themed option list both dropdowns show in their popover: an optional
 * search box, groups, keyboard moves (arrows, Home/End, Enter) and a tick on
 * the chosen option.
 */
export function OptionList({
  options,
  value,
  searchable,
  searchPlaceholder = "Search…",
  emptyText = "No matches",
  onPick,
  footer,
}: {
  options: PickerOption[];
  value: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyText?: string;
  onPick: (value: string) => void;
  footer?: React.ReactNode;
}) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? options.filter((o) => o.label.toLowerCase().includes(q))
      : options;
  }, [options, query]);

  const [active, setActive] = useState(() =>
    Math.max(
      0,
      options.findIndex((o) => o.value === value && !o.disabled),
    ),
  );

  // Focus the search box, or the list itself, and show the chosen option.
  useEffect(() => {
    (searchable ? searchRef.current : listRef.current)?.focus({
      preventScroll: true,
    });
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest" });
    // Only when the list opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const moveTo = (index: number, step: number) => {
    if (shown.length === 0) return;
    let next = Math.max(0, Math.min(shown.length - 1, index));
    while (shown[next]?.disabled) {
      const after = next + step;
      if (after < 0 || after >= shown.length) return;
      next = after;
    }
    setActive(next);
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${next}"]`)
      ?.scrollIntoView({ block: "nearest" });
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveTo(active + 1, 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveTo(active - 1, -1);
    } else if (event.key === "Home") {
      event.preventDefault();
      moveTo(0, 1);
    } else if (event.key === "End") {
      event.preventDefault();
      moveTo(shown.length - 1, -1);
    } else if (event.key === "Enter" || (!searchable && event.key === " ")) {
      event.preventDefault();
      const option = shown[active];
      if (option && !option.disabled) onPick(option.value);
    } else if (!searchable && event.key.length === 1) {
      // Type-ahead: jump to the next option starting with that letter.
      const key = event.key.toLowerCase();
      const from = shown.findIndex(
        (o, i) => i > active && o.label.toLowerCase().startsWith(key),
      );
      const at =
        from >= 0
          ? from
          : shown.findIndex((o) => o.label.toLowerCase().startsWith(key));
      if (at >= 0) moveTo(at, 1);
    }
  };

  let lastGroup: string | undefined;
  return (
    <>
      {searchable && (
        <div className="flex items-center gap-2 border-b border-border px-3">
          <Search size={14} aria-hidden className="opacity-60" />
          <input
            ref={searchRef}
            className="h-9 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            placeholder={searchPlaceholder}
            value={query}
            aria-controls={listId}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
          />
        </div>
      )}
      <div
        ref={listRef}
        id={listId}
        role="listbox"
        tabIndex={searchable ? -1 : 0}
        aria-activedescendant={`${listId}-${active}`}
        onKeyDown={searchable ? undefined : onKeyDown}
        className="max-h-64 overflow-y-auto p-1 outline-none"
      >
        {shown.length === 0 ? (
          <div className="px-2 py-3 text-center text-sm text-muted-foreground">
            {emptyText}
          </div>
        ) : (
          shown.map((option, index) => {
            const heading =
              option.group && option.group !== lastGroup ? option.group : null;
            lastGroup = option.group;
            return (
              <div key={`${option.group ?? ""}|${option.value}|${index}`}>
                {heading && (
                  <div className="px-2 pt-2 pb-1 text-xs font-semibold text-muted-foreground">
                    {heading}
                  </div>
                )}
                <div
                  id={`${listId}-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={option.value === value}
                  aria-disabled={option.disabled || undefined}
                  onMouseEnter={() => !option.disabled && setActive(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => !option.disabled && onPick(option.value)}
                  className={`flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm ${
                    option.disabled
                      ? "cursor-not-allowed opacity-50"
                      : "cursor-pointer"
                  } ${index === active ? "bg-accent text-accent-foreground" : ""}`}
                >
                  <span className="truncate">{option.label || " "}</span>
                  {option.value === value && (
                    <Check size={14} aria-hidden className="shrink-0" />
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
      {footer}
    </>
  );
}
