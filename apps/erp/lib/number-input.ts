/** "0454" → "454", "-07" → "-7"; "0", "0.5" and "" stay as they are. */
export function dropLeadingZeros(value: string) {
  return value.replace(/^(-?)0+(?=\d)/, "$1");
}

/** A number box still showing its default zero. */
function isZeroDefault(input: HTMLInputElement) {
  return (
    input.type === "number" && Number(input.value) === 0 && input.value !== ""
  );
}

/**
 * Number boxes across the app start at 0. Clicking in selects that 0, so
 * typing replaces it; and a digit typed after it drops the zero ("04" → "4")
 * before React reads the value. Returns a function that removes the listeners.
 */
export function installNumberInputFix(root: Document = document) {
  let justFocused: HTMLInputElement | null = null;

  const onFocus = (event: Event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !isZeroDefault(input)) return;
    input.select();
    justFocused = input;
  };
  // A click's mouseup would undo the selection made on focus.
  const onMouseUp = (event: Event) => {
    if (justFocused && event.target === justFocused) event.preventDefault();
    justFocused = null;
  };
  // Capture phase: runs before React's own listener reads the value.
  const onInput = (event: Event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || input.type !== "number") return;
    const cleaned = dropLeadingZeros(input.value);
    if (cleaned !== input.value) input.value = cleaned;
  };

  root.addEventListener("focusin", onFocus);
  root.addEventListener("mouseup", onMouseUp, true);
  root.addEventListener("input", onInput, true);
  return () => {
    root.removeEventListener("focusin", onFocus);
    root.removeEventListener("mouseup", onMouseUp, true);
    root.removeEventListener("input", onInput, true);
  };
}
