"use client";

import { Popover, PopoverContent, PopoverTrigger } from "@altrex/ui";
import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { OptionList } from "./OptionList";

export type ComboboxOption = { value: string; label: string };

/**
 * A searchable dropdown in the app's theme (shadcn-style popover list),
 * in place of the browser's own datalist popup.
 */
export function Combobox({
  id,
  value,
  options,
  placeholder = "Select…",
  searchPlaceholder = "Search…",
  emptyText = "No matches",
  required,
  disabled,
  onChange,
}: {
  id?: string;
  value: string;
  options: ComboboxOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  required?: boolean;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  const choose = (next: string) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div style={{ position: "relative" }}>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            className="altrex-input altrex-select-trigger"
            aria-haspopup="listbox"
            aria-expanded={open}
            disabled={disabled}
            style={{ width: "100%" }}
          >
            <span
              className="altrex-select-value"
              style={selected ? undefined : { color: "var(--altrex-muted)" }}
            >
              {selected?.label ??
                (value ? `Unknown reference (#${value})` : placeholder)}
            </span>
            <ChevronDown
              size={15}
              aria-hidden
              className="altrex-select-chevron"
            />
          </button>
        </PopoverTrigger>
        {/* Keeps the form's own "required" check. */}
        {required && (
          <input
            tabIndex={-1}
            aria-hidden
            required
            value={value}
            onChange={() => {}}
            onInvalid={() => setOpen(true)}
            className="altrex-select-native"
          />
        )}
      </div>
      <PopoverContent
        align="start"
        className="p-0"
        style={{ width: "var(--radix-popover-trigger-width)", minWidth: 220 }}
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <OptionList
          options={options}
          value={value}
          searchable
          searchPlaceholder={searchPlaceholder}
          emptyText={emptyText}
          onPick={choose}
          footer={
            !required &&
            value && (
              <button
                type="button"
                className="w-full border-t border-border px-3 py-2 text-left text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                onClick={() => choose("")}
              >
                Clear selection
              </button>
            )
          }
        />
      </PopoverContent>
    </Popover>
  );
}
