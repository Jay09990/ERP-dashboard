"use client";

import { Popover, PopoverContent, PopoverTrigger } from "@altrex/ui";
import { ChevronDown } from "lucide-react";
import {
  Children,
  type ComponentPropsWithoutRef,
  forwardRef,
  isValidElement,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { OptionList, type PickerOption } from "./OptionList";

const nativeValue = Object.getOwnPropertyDescriptor(
  typeof HTMLSelectElement === "undefined" ? {} : HTMLSelectElement.prototype,
  "value",
);

function textOf(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node))
    return textOf(node.props.children);
  return "";
}

/** The <option>s (and <optgroup>s) written as children, in order. */
export function optionsOf(children: ReactNode, group?: string): PickerOption[] {
  const out: PickerOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement<Record<string, any>>(child)) return;
    if (child.type === "option") {
      const label = textOf(child.props.children);
      out.push({
        value: String(child.props.value ?? label),
        label,
        disabled: Boolean(child.props.disabled),
        group,
      });
    } else if (child.type === "optgroup") {
      out.push(
        ...optionsOf(child.props.children, String(child.props.label ?? "")),
      );
    } else if (child.props?.children != null) {
      // A fragment or wrapper around options.
      out.push(...optionsOf(child.props.children, group));
    }
  });
  return out;
}

export type SelectProps = ComponentPropsWithoutRef<"select"> & {
  /** For pills that draw their own arrow. */
  hideChevron?: boolean;
  /** A row fixed under the list that does something else, e.g. "Add new". */
  action?: { label: string; icon?: ReactNode; onSelect: () => void };
};

/**
 * Drop-in for `<select>` in the app's theme. A real select stays in the page,
 * hidden, so form libraries, `name`, `required` and `onChange` work as
 * before; the visible part is a button that opens a themed option list.
 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  function Select(
    {
      id,
      className,
      style,
      disabled,
      hideChevron,
      action,
      children,
      title,
      "aria-label": ariaLabel,
      "aria-labelledby": ariaLabelledBy,
      ...selectProps
    },
    forwardedRef,
  ) {
    const selectRef = useRef<HTMLSelectElement | null>(null);
    // A value set from code before its option had loaded (a form filled in
    // while the list is still loading); applied once the option is there.
    const wanted = useRef<string | null>(null);
    const [open, setOpen] = useState(false);
    const [domValue, setDomValue] = useState("");
    const options = useMemo(() => optionsOf(children), [children]);

    // Hand the hidden select to the caller's ref (react-hook-form etc.), and
    // notice when its value is set from code (a form reset).
    const setRef = useCallback(
      (node: HTMLSelectElement | null) => {
        selectRef.current = node;
        if (
          node &&
          nativeValue?.get &&
          nativeValue.set &&
          !Object.hasOwn(node, "value")
        ) {
          Object.defineProperty(node, "value", {
            configurable: true,
            get: () => nativeValue.get?.call(node),
            set: (next: string) => {
              wanted.current = String(next ?? "");
              nativeValue.set?.call(node, next);
              setDomValue(nativeValue.get?.call(node) ?? "");
            },
          });
        }
        // After the hook above, so the caller's first write is seen too.
        if (typeof forwardedRef === "function") forwardedRef(node);
        else if (forwardedRef) forwardedRef.current = node;
      },
      [forwardedRef],
    );

    const controlled = selectProps.value !== undefined;

    // Keep up with the hidden select after every render.
    useLayoutEffect(() => {
      const node = selectRef.current;
      const want = wanted.current;
      if (
        node &&
        !controlled &&
        want !== null &&
        node.value !== want &&
        Array.from(node.options).some((o) => o.value === want)
      ) {
        nativeValue?.set?.call(node, want);
      }
      const now = node?.value ?? "";
      if (now !== domValue) setDomValue(now);
    });

    const current = controlled ? String(selectProps.value ?? "") : domValue;
    const selected =
      options.find((o) => o.value === current) ??
      (controlled ? undefined : options[0]);

    const pick = (next: string) => {
      setOpen(false);
      const node = selectRef.current;
      if (!node || next === current) return;
      wanted.current = next;
      nativeValue?.set?.call(node, next);
      // The same events a real pick fires, so every onChange runs.
      node.dispatchEvent(new Event("input", { bubbles: true }));
      node.dispatchEvent(new Event("change", { bubbles: true }));
      setDomValue(nativeValue?.get?.call(node) ?? next);
    };

    // A required select the form flags as empty opens the list.
    useEffect(() => {
      const node = selectRef.current;
      if (!node) return;
      const onInvalid = () => setOpen(true);
      node.addEventListener("invalid", onInvalid);
      return () => node.removeEventListener("invalid", onInvalid);
    }, []);

    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            title={title}
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-haspopup="listbox"
            aria-expanded={open}
            disabled={disabled}
            className={`${className ?? ""} altrex-select-trigger`.trim()}
            style={style}
            onKeyDown={(event) => {
              if (
                !open &&
                (event.key === "ArrowDown" || event.key === "ArrowUp")
              ) {
                event.preventDefault();
                setOpen(true);
              }
            }}
          >
            <span className="altrex-select-value">
              {selected?.label ?? " "}
            </span>
            {!hideChevron && (
              <ChevronDown
                size={15}
                aria-hidden
                className="altrex-select-chevron"
              />
            )}
          </button>
        </PopoverTrigger>
        <select
          {...selectProps}
          ref={setRef}
          disabled={disabled}
          tabIndex={-1}
          aria-hidden
          className="altrex-select-native"
        >
          {children}
        </select>
        <PopoverContent
          align="start"
          className="p-0"
          style={{
            minWidth: "max(var(--radix-popover-trigger-width), 10rem)",
            width: "auto",
            maxWidth: "min(28rem, 90vw)",
          }}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onClick={(event) => event.stopPropagation()}
        >
          <OptionList
            options={options}
            value={current}
            searchable={options.length > 8}
            onPick={pick}
            footer={
              action && (
                <button
                  type="button"
                  className="flex w-full items-center gap-2 border-t border-border px-3 py-2.5 text-left text-sm font-semibold text-primary outline-none hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground"
                  onClick={() => {
                    setOpen(false);
                    action.onSelect();
                  }}
                >
                  {action.icon}
                  {action.label}
                </button>
              )
            }
          />
        </PopoverContent>
      </Popover>
    );
  },
);
