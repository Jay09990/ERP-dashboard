import { NextRequest, NextResponse } from "next/server";
import { seedModeEnabled } from "@/config/seed-mode";
import { handleSeedRequest } from "@/lib/api/seed-handler";

type RouteContext = { params: Promise<{ path: string[] }> };

function isUnsafeSegment(seg: string): boolean {
  if (!seg || seg.includes("..") || seg.includes("/") || seg.includes("\\") || seg === ".") return true;
  let decoded = seg;
  try {
    for (let i = 0; i < 3; i++) {
      const prev = decoded;
      decoded = decodeURIComponent(decoded);
      if (
        decoded.includes("..") ||
        decoded.includes("/") ||
        decoded.includes("\\") ||
        decoded === "." ||
        decoded.includes("\0")
      ) {
        return true;
      }
      if (decoded === prev) break;
    }
  } catch {
    return true;
  }
  return false;
}

async function proxy(request: NextRequest, path: string[]) {
  // Prevent Path Traversal / SSRF by rejecting unsafe path segments (including URL-encoded sequences)
  if (!path || path.length === 0 || path.some(isUnsafeSegment)) {
    return NextResponse.json({ message: "Invalid API path" }, { status: 400 });
  }

  // Seed mode responds locally, so no API method in this branch can reach the backend.
  if (seedModeEnabled) return handleSeedRequest(request, path);

  const backendUrl = process.env.BACKEND_URL;
  if (!backendUrl) return NextResponse.json({ message: "BACKEND_URL is not configured" }, { status: 500 });

  const pathStr = path.join("/");
  // Strip trailing slashes and redundant /api suffix to prevent double /api/api/ routing
  const baseUrl = backendUrl.replace(/\/+$/, "").replace(/\/api\/?$/, "");
  const rawSearch = request.nextUrl.search ?? "";
  // Strip control characters (CRLF/null bytes) from search parameters to prevent query injection
  const cleanSearch = rawSearch.replace(/[\r\n\0]/g, "");
  const targetUrl = new URL(`${baseUrl}/api/${pathStr}${cleanSearch}`);

  if (!targetUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ message: "Invalid API path" }, { status: 400 });
  }

  let response: Response;
  try {
    const headers = new Headers();
    request.headers.forEach((value, key) => {
      if (key.toLowerCase() !== "host" && key.toLowerCase() !== "connection") {
        headers.set(key, value);
      }
    });
    headers.set("connection", "keep-alive");

    response = await fetch(targetUrl.toString(), {
      method: request.method,
      headers: headers,
      body: request.method === "GET" || request.method === "HEAD" ? undefined : await request.arrayBuffer(),
    });
  } catch {
    return NextResponse.json({ message: "Backend API is unavailable" }, { status: 502 });
  }

  // Bytes, not text: spreadsheet downloads are binary.
  const result = new NextResponse(await response.arrayBuffer(), { status: response.status });
  const rawContentType = response.headers.get("content-type") ?? "";
  // Sanitize content-type header to strip control characters (CRLF/null bytes) and ensure safe MIME type header forwarding
  const cleanedContentType = rawContentType.replace(/[\r\n\0]/g, "").trim();
  const safeContentType = cleanedContentType.length > 0 ? cleanedContentType : "application/json";
  result.headers.set("content-type", safeContentType);

  // Forward performance-critical headers if provided by upstream backend
  // File downloads carry their name here (e.g. items_2026-12-04.xlsx).
  const disposition = response.headers.get("content-disposition");
  if (disposition) result.headers.set("content-disposition", disposition.replace(/[\r\n\0]/g, ""));
  const etag = response.headers.get("etag");
  if (etag) result.headers.set("etag", etag);
  const cacheControl = response.headers.get("cache-control");
  if (cacheControl) {
    result.headers.set("cache-control", cacheControl);
  } else if (request.method === "GET") {
    // Avoid stale caching issues while preventing proxy re-compression stalls
    result.headers.set("cache-control", "private, no-cache, no-transform");
  }
  return result;
}

export async function GET(request: NextRequest, context: RouteContext) { return proxy(request, (await context.params).path); }
export async function POST(request: NextRequest, context: RouteContext) { return proxy(request, (await context.params).path); }
export async function PUT(request: NextRequest, context: RouteContext) { return proxy(request, (await context.params).path); }
export async function DELETE(request: NextRequest, context: RouteContext) { return proxy(request, (await context.params).path); }
