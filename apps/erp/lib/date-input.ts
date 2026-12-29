const pad = (n: number) => String(n).padStart(2, "0");

/**
 * A saved date as `YYYY-MM-DD`, the only form a date box accepts; anything
 * else leaves the box blank. The API sends full timestamps: midnight UTC is
 * the plain date itself, any other time is that moment's local day.
 */
export function toDateInput(value: unknown): string {
  if (value == null) return "";
  const text = String(value).trim();
  const plain = text.match(
    /^(\d{4}-\d{2}-\d{2})(?:[T ]00:00(?::00(?:\.0+)?)?Z?)?$/,
  );
  if (plain) return plain[1];
  const date = new Date(text);
  if (!text || Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
