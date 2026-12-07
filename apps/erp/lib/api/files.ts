import { http } from "./client";

/** File name from a Content-Disposition header, if it carries one. */
export function fileNameFrom(disposition: string | null | undefined) {
  if (!disposition) return null;
  const encoded = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(disposition);
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1].trim().replace(/^"|"$/g, ""));
    } catch {
      // Fall through to the plain filename.
    }
  }
  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(disposition);
  return plain ? plain[1].trim() : null;
}

/** What a failed request's status means, when the body gives no message. */
function statusMessage(status: number | undefined): string | null {
  if (status === undefined) {
    return "The server could not be reached. Check your connection and try again.";
  }
  if (status === 401) {
    return "Your session has expired. Sign in again, then retry.";
  }
  if (status === 403) return "You don't have permission to do this.";
  if (status === 404) return "The server does not have this feature yet (404).";
  if (status === 413) return "The file is too large for the server.";
  if (status >= 500) return `The server ran into an error (${status}).`;
  return null;
}

/** The message in an API error, including one returned as a Blob. */
export async function apiErrorMessage(error: unknown, fallback: string) {
  const response = (error as { response?: { data?: unknown; status?: number } })
    ?.response;
  let data = response?.data;
  if (data instanceof Blob) {
    try {
      data = JSON.parse(await data.text());
    } catch {
      data = undefined;
    }
  }
  // An expired session is the useful thing to say, whatever the body.
  if (response?.status === 401) return statusMessage(401) as string;
  // The backend uses `message` or `error` for the reason.
  const body = data as { message?: unknown; error?: unknown } | undefined;
  const message =
    typeof body?.message === "string" && body.message
      ? body.message
      : body?.error;
  if (typeof message === "string" && message) return message;
  const byStatus = statusMessage(response?.status);
  if (byStatus) return byStatus;
  return `${fallback} (${response?.status})`;
}

/** Download a file the API sends back (an export or a template). */
export async function downloadFromApi(
  url: string,
  fallbackName: string,
  params?: Record<string, unknown>,
) {
  const response = await http.get<Blob>(url, {
    params,
    responseType: "blob",
  });
  const name =
    fileNameFrom(response.headers["content-disposition"]) ?? fallbackName;
  const href = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = href;
  link.download = name.replace(/[/\\?%*:|"<>\r\n\0]/g, "_");
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
