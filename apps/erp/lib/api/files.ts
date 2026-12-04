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

/** The message in an API error, including one returned as a Blob. */
export async function apiErrorMessage(error: unknown, fallback: string) {
  const response = (error as { response?: { data?: unknown } })?.response;
  let data = response?.data;
  if (data instanceof Blob) {
    try {
      data = JSON.parse(await data.text());
    } catch {
      data = undefined;
    }
  }
  const message = (data as { message?: unknown } | undefined)?.message;
  if (typeof message === "string" && message) return message;
  return fallback;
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
