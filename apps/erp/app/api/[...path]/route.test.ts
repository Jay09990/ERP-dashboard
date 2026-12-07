// @vitest-environment node
import { testApiHandler } from "next-test-api-route-handler";
import { afterEach, describe, expect, it, vi } from "vitest";
import { endpoints } from "@/lib/api/endpoints";
import * as appHandler from "./route";

function declaredEndpointPaths(value: unknown): string[] {
  if (typeof value === "string") {
    return value.startsWith("/api/") ? [value] : [];
  }
  if (typeof value === "function") {
    const path = value(123, 456, "approved");
    return typeof path === "string" && path.startsWith("/api/") ? [path] : [];
  }
  if (!value || typeof value !== "object") return [];
  return Object.values(value).flatMap(declaredEndpointPaths);
}

describe("ERP API catch-all route", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("forwards every declared ERP API endpoint to the backend", async () => {
    vi.stubEnv("BACKEND_URL", "https://backend.example/");
    vi.stubEnv("NEXT_PUBLIC_ERP_SEED_MODE", "false");
    const backendFetch = vi.fn().mockImplementation(
      async () =>
        new Response("[]", {
        status: 200,
        headers: { "content-type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", backendFetch);
    const paths = [...new Set(declaredEndpointPaths(endpoints))];
    expect(paths.length).toBeGreaterThan(50);
    let activePath: string[] = [];

    await testApiHandler({
      appHandler,
      url: "/api/test",
      paramsPatcher: () => ({ path: activePath }),
      async test({ fetch }) {
        for (const path of paths) {
          activePath = path.slice("/api/".length).split("/");
          const response = await fetch({ method: "GET" });
          expect(response.status, path).toBe(200);
          await expect(response.json()).resolves.toEqual([]);
          expect(backendFetch).toHaveBeenLastCalledWith(
            `https://backend.example${path}`,
            expect.objectContaining({ method: "GET" }),
          );
        }
      },
    });
  });

  it.each(["GET", "POST", "PUT", "DELETE"] as const)(
    "handles %s requests through the proxy",
    async (method) => {
      vi.stubEnv("BACKEND_URL", "https://backend.example");
      vi.stubEnv("NEXT_PUBLIC_ERP_SEED_MODE", "false");
      const backendFetch = vi.fn().mockResolvedValue(
        new Response("accepted", {
          status: 202,
          headers: { "content-type": "text/plain" },
        }),
      );
      vi.stubGlobal("fetch", backendFetch);
      const body = method === "GET" ? undefined : JSON.stringify({ value: 7 });

      await testApiHandler({
        appHandler,
        url: "/api/items/7?active=true",
        params: { path: ["items", "7"] },
        async test({ fetch }) {
          const response = await fetch({
            method,
            ...(body ? { body, headers: { "content-type": "application/json" } } : {}),
          });
          expect(response.status).toBe(202);
          expect(response.headers.get("content-type")).toBe("text/plain");
          await expect(response.text()).resolves.toBe("accepted");
        },
      });

      expect(backendFetch).toHaveBeenCalledWith(
        "https://backend.example/api/items/7?active=true",
        expect.objectContaining({ method }),
      );
      // The body is passed on as bytes, so file uploads arrive intact.
      const sent = backendFetch.mock.calls[0][1].body;
      expect(sent === undefined ? undefined : new TextDecoder().decode(sent)).toBe(
        body,
      );
    },
  );

  it("passes a multipart file upload through byte for byte", async () => {
    vi.stubEnv("BACKEND_URL", "https://backend.example");
    vi.stubEnv("NEXT_PUBLIC_ERP_SEED_MODE", "false");
    const backendFetch = vi
      .fn()
      .mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", backendFetch);
    // An .xlsx starts "PK" and holds bytes that are not valid UTF-8.
    const bytes = new Uint8Array(4096).map((_, i) => (i * 37 + 11) % 256);
    bytes.set([0x50, 0x4b, 0x03, 0x04], 0);
    const form = new FormData();
    form.append("file", new Blob([bytes]), "items.xlsx");
    const sent = new Request("http://localhost/", { method: "POST", body: form });
    const contentType = sent.headers.get("content-type") ?? "";
    const raw = new Uint8Array(await sent.arrayBuffer());

    await testApiHandler({
      appHandler,
      url: "/api/items/items/import?dryRun=true",
      params: { path: ["items", "items", "import"] },
      async test({ fetch }) {
        await fetch({
          method: "POST",
          body: raw,
          headers: { "content-type": contentType },
        });
      },
    });

    const [, init] = backendFetch.mock.calls[0];
    const received = new Uint8Array(init.body);
    expect(received.length).toBe(raw.length);
    expect(Buffer.from(received).equals(Buffer.from(raw))).toBe(true);
    const headers = new Headers(init.headers);
    expect(headers.get("content-type")).toBe(contentType);
  });

  it("passes binary downloads through unchanged with their file name", async () => {
    vi.stubEnv("BACKEND_URL", "https://backend.example");
    vi.stubEnv("NEXT_PUBLIC_ERP_SEED_MODE", "false");
    const bytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0xff, 0x00, 0x9c]);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(bytes, {
          status: 200,
          headers: {
            "content-type":
              "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "content-disposition": 'attachment; filename="items_2026-12-04.xlsx"',
          },
        }),
      ),
    );

    await testApiHandler({
      appHandler,
      url: "/api/items/items/export",
      params: { path: ["items", "items", "export"] },
      async test({ fetch }) {
        const response = await fetch({ method: "GET" });
        expect(response.headers.get("content-disposition")).toBe(
          'attachment; filename="items_2026-12-04.xlsx"',
        );
        expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
      },
    });
  });

  it.each([
    ["parent traversal", ["..", "secret"]],
    ["encoded traversal", ["%252e%252e", "secret"]],
    ["encoded slash", ["%252f", "secret"]],
    ["malformed encoding", ["%E0%A4%A"]],
    ["empty path", []],
  ])("rejects unsafe %s paths", async (_description, path) => {
    vi.stubEnv("BACKEND_URL", "https://backend.example");
    const backendFetch = vi.fn();
    vi.stubGlobal("fetch", backendFetch);

    await testApiHandler({
      appHandler,
      url: "/api/test",
      params: { path },
      async test({ fetch }) {
        const response = await fetch({ method: "GET" });
        expect(response.status).toBe(400);
        await expect(response.json()).resolves.toEqual({
          message: "Invalid API path",
        });
      },
    });

    expect(backendFetch).not.toHaveBeenCalled();
  });

  it("reports missing backend configuration and unavailable backend errors", async () => {
    vi.stubEnv("BACKEND_URL", "");
    await testApiHandler({
      appHandler,
      url: "/api/items",
      params: { path: ["items"] },
      async test({ fetch }) {
        const response = await fetch({ method: "GET" });
        expect(response.status).toBe(500);
        await expect(response.json()).resolves.toEqual({
          message: "BACKEND_URL is not configured",
        });
      },
    });

    vi.stubEnv("BACKEND_URL", "https://backend.example");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));
    await testApiHandler({
      appHandler,
      url: "/api/items",
      params: { path: ["items"] },
      async test({ fetch }) {
        const response = await fetch({ method: "GET" });
        expect(response.status).toBe(502);
        await expect(response.json()).resolves.toEqual({
          message: "Backend API is unavailable",
        });
      },
    });
  });
});
