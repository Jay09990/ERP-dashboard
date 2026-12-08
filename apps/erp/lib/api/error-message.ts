/**
 * Turns whatever a failed API call threw into a sentence a user can act on.
 *
 * The backend reports problems in several shapes: `{ message }`,
 * `{ error }`, `{ errors: [...] }` (strings or `{ msg, path }` objects),
 * `{ errors: { field: "..." } }`, a plain-text body, or no body at all.
 * This reads all of them, keeps the backend's own wording when it has some,
 * and replaces raw database errors and HTML pages with plain sentences.
 */

type ErrorBody = Record<string, unknown>;

const MAX_LENGTH = 400;

function clean(text: string): string {
  const one = text.replace(/\s+/g, " ").trim();
  return one.length > MAX_LENGTH ? `${one.slice(0, MAX_LENGTH - 1)}…` : one;
}

/** "party_id" -> "Party id". */
function fieldLabel(field: string): string {
  const text = field
    .replace(/\[\d+\]/g, "")
    .split(".")
    .pop()
    ?.replace(/[_-]+/g, " ")
    .trim();
  if (!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function entryText(entry: unknown): string | null {
  if (typeof entry === "string") return entry.trim() || null;
  if (!entry || typeof entry !== "object") return null;
  const e = entry as ErrorBody;
  const text = [e.msg, e.message, e.error, e.reason].find(
    (v): v is string => typeof v === "string" && v.trim() !== "",
  );
  if (!text) return null;
  const field = [e.path, e.field, e.param, e.key].find(
    (v): v is string => typeof v === "string" && v.trim() !== "",
  );
  const label = field ? fieldLabel(field) : "";
  // Don't repeat the field when the message already names it.
  return label && !text.toLowerCase().includes(label.toLowerCase())
    ? `${label}: ${text}`
    : text;
}

/** Messages listed under `errors`, as an array or a field map. */
function listedErrors(errors: unknown): string[] {
  if (Array.isArray(errors)) {
    return errors.map(entryText).filter((t): t is string => Boolean(t));
  }
  if (errors && typeof errors === "object") {
    return Object.entries(errors as ErrorBody).flatMap(([field, value]) => {
      const texts = (Array.isArray(value) ? value : [value])
        .map(entryText)
        .filter((t): t is string => Boolean(t));
      const label = fieldLabel(field);
      return texts.map((t) =>
        label && !t.toLowerCase().includes(label.toLowerCase())
          ? `${label}: ${t}`
          : t,
      );
    });
  }
  return [];
}

const DB_PATTERNS: [RegExp, string][] = [
  [
    /ER_DUP_ENTRY|duplicate (entry|key)|unique constraint/i,
    "A record with the same number or details already exists.",
  ],
  [
    /ER_NO_REFERENCED_ROW|foreign key constraint fails.*(add|insert|update) a child/i,
    "Something this document refers to (party, item, tax or unit) no longer exists. Refresh and check your selections.",
  ],
  [
    /ER_ROW_IS_REFERENCED|cannot delete or update a parent row/i,
    "This record is used by other documents, so it can't be changed or deleted.",
  ],
  [
    /ER_BAD_NULL_ERROR|cannot be null|not-null constraint|ER_NO_DEFAULT_FOR_FIELD|doesn't have a default value/i,
    "A required field is missing. Check the form and try again.",
  ],
  [
    /ER_DATA_TOO_LONG|data too long|value too long/i,
    "One of the values is too long. Shorten it and try again.",
  ],
  [
    /ER_TRUNCATED_WRONG_VALUE|incorrect (date|datetime|integer|decimal) value|invalid input syntax/i,
    "One of the values isn't in the expected format (for example a date or number).",
  ],
];

/** Raw database errors read badly; say what they mean instead. */
function friendlyDbMessage(text: string): string | null {
  for (const [pattern, message] of DB_PATTERNS) {
    if (pattern.test(text)) return message;
  }
  return /\bER_[A-Z_]+\b|SQLSTATE|sqlMessage|\bsql\b.*syntax/i.test(text)
    ? "The server could not save this because of a database error."
    : null;
}

function statusText(status: number | undefined): string | null {
  if (status === 400 || status === 422)
    return "The server rejected this. Check the details and try again.";
  if (status === 401) return "Your session has expired. Please sign in again.";
  if (status === 403) return "You don't have permission to do this.";
  if (status === 404)
    return "This record was not found. It may have been deleted.";
  if (status === 409)
    return "This conflicts with an existing record. Refresh and try again.";
  if (status === 413) return "This is too large for the server to accept.";
  if (status === 429) return "Too many requests. Wait a moment and try again.";
  if (status === 502 || status === 503 || status === 504)
    return "The server is not reachable right now. Try again in a moment.";
  if (status !== undefined && status >= 500)
    return "The server ran into an error. Try again, and contact support if it keeps happening.";
  return null;
}

function bodyMessages(data: unknown): string[] {
  if (typeof data === "string") {
    const text = data.trim();
    // An HTML error page says nothing useful to a user.
    if (!text || /^<(!doctype|html|\?xml)/i.test(text)) return [];
    try {
      return bodyMessages(JSON.parse(text));
    } catch {
      return [text];
    }
  }
  if (!data || typeof data !== "object") return [];
  const body = data as ErrorBody;
  const listed = listedErrors(body.errors ?? body.validationErrors);
  const main = [
    body.message,
    body.error,
    body.msg,
    body.detail,
    body.sqlMessage,
  ]
    .map((v) =>
      typeof v === "string"
        ? v
        : v && typeof v === "object"
          ? (entryText(v) ?? "")
          : "",
    )
    .find((v) => v.trim() !== "");
  // `details` may hold the same kind of list.
  const details = listed.length ? [] : listedErrors(body.details);
  const out: string[] = [];
  // "Validation failed" adds nothing when the actual problems are listed.
  const generic =
    /^(validation (failed|error)s?|bad request|invalid (input|request|data)|error|failed)\.?$/i;
  if (main && !(generic.test(main.trim()) && (listed.length || details.length)))
    out.push(main);
  for (const t of [...listed, ...details]) if (!out.includes(t)) out.push(t);
  return out;
}

export type ApiErrorInfo = {
  /** One line, safe to show in a toast. */
  message: string;
  /** Each separate problem the backend listed (may be one). */
  problems: string[];
  status?: number;
};

export function describeApiError(
  error: unknown,
  fallback = "Something went wrong.",
): ApiErrorInfo {
  const err = error as {
    response?: { status?: number; data?: unknown };
    status?: number;
    details?: unknown;
    message?: unknown;
    request?: unknown;
    code?: unknown;
  } | null;
  const status = err?.response?.status ?? err?.status;
  const data = err?.response ? err.response.data : err?.details;

  if (status === 401) {
    const m = statusText(401) as string;
    return { message: m, problems: [m], status };
  }

  // A request that never got an answer.
  if (
    err &&
    !err.response &&
    (err.request ||
      err.code === "ERR_NETWORK" ||
      err.message === "Network Error")
  ) {
    const m =
      "Could not reach the server. Check your internet connection and try again.";
    return { message: m, problems: [m], status };
  }

  let problems = bodyMessages(data).map(
    (t) => friendlyDbMessage(t) ?? clean(t),
  );
  problems = problems.filter((t, i) => problems.indexOf(t) === i);

  if (problems.length === 0) {
    const own =
      typeof err?.message === "string" &&
      err.message &&
      !/^Request failed with status code/i.test(err.message) &&
      !err.response
        ? clean(err.message)
        : null;
    const m = statusText(status) ?? own ?? fallback;
    return { message: m, problems: [m], status };
  }

  const message =
    problems.length === 1
      ? problems[0]
      : `${problems[0]} (+${problems.length - 1} more)`;
  return { message, problems, status };
}

/** Just the one-line message. */
export function apiErrorText(error: unknown, fallback?: string): string {
  return describeApiError(error, fallback).message;
}
