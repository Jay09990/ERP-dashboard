import { apiErrorMessage } from "@/lib/api/files";
import { describe, expect, it } from "vitest";

const failed = (status: number | undefined, data?: unknown) => ({
  response: status === undefined ? undefined : { status, data },
});

describe("apiErrorMessage", () => {
  it("says the session expired on 401, whatever the body", async () => {
    await expect(
      apiErrorMessage(failed(401, { message: "jwt expired" }), "x"),
    ).resolves.toMatch(/session has expired/);
  });

  it("prefers the server's message, including from a Blob body", async () => {
    await expect(
      apiErrorMessage(failed(400, { message: "Only .xlsx files" }), "x"),
    ).resolves.toBe("Only .xlsx files");
    const blob = new Blob([JSON.stringify({ message: "No rows" })]);
    await expect(apiErrorMessage(failed(422, blob), "x")).resolves.toBe(
      "No rows",
    );
  });

  it("explains common statuses without a message", async () => {
    await expect(apiErrorMessage(failed(403), "x")).resolves.toMatch(
      /permission/,
    );
    await expect(apiErrorMessage(failed(404), "x")).resolves.toMatch(/404/);
    await expect(apiErrorMessage(failed(502), "x")).resolves.toMatch(/502/);
    await expect(apiErrorMessage(failed(undefined), "x")).resolves.toMatch(
      /could not be reached/,
    );
    await expect(apiErrorMessage(failed(418), "Failed.")).resolves.toBe(
      "Failed. (418)",
    );
  });
});
