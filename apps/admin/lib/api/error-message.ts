/**
 * The backend's own reason for a failed request, e.g. `{ message }`,
 * `{ error }` or `{ errors: [...] }`, falling back to the error's message.
 */
export function apiErrorText(error: unknown): string {
  const data = (error as { response?: { data?: unknown } } | null)?.response
    ?.data;
  if (typeof data === "string" && data.trim() && !data.includes("<")) {
    return data.trim();
  }
  if (data && typeof data === "object") {
    const body = data as Record<string, unknown>;
    for (const key of ["message", "error", "msg"]) {
      const value = body[key];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
    const errors = Array.isArray(body.errors) ? body.errors : [];
    const first = errors
      .map((e) =>
        typeof e === "string"
          ? e
          : ((e as { msg?: unknown; message?: unknown })?.msg ??
            (e as { message?: unknown })?.message),
      )
      .find((t): t is string => typeof t === "string" && t.trim() !== "");
    if (first) return first.trim();
  }
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Please try again.";
}
