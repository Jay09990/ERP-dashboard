/**
 * Sanitizes cell values to prevent CSV / Formula Injection attacks
 * when CSV files are opened in spreadsheet applications like Excel or Google Sheets.
 * Prevents formula triggers (=, +, -, @, tab, CR, %, |) across multi-line text values.
 */
export function sanitizeCSVValue(val: unknown): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "number") return String(val);
  const str = String(val);
  // Strip null bytes before formula character checks
  const cleaned = str.replace(/\0/g, "");
  // Check if start of string or any line in multi-line text starts with formula triggers after optional whitespace
  if (/(^|[\r\n]+)\s*([=+@\-\t\r%|])/.test(cleaned)) {
    return cleaned.replace(/(^|[\r\n]+)(\s*)([=+@\-\t\r%|])/g, "$1$2'$3");
  }
  return str;
}
