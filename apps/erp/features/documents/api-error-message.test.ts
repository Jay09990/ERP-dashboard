import { describe, expect, it } from "vitest";
import { apiErrorText, describeApiError } from "@/lib/api/error-message";

const axiosError = (status: number, data: unknown) => ({
  message: `Request failed with status code ${status}`,
  response: { status, data },
});

describe("describeApiError", () => {
  it("uses the backend's message", () => {
    expect(
      apiErrorText(
        axiosError(400, {
          success: false,
          message: "Quotation date is required",
        }),
      ),
    ).toBe("Quotation date is required");
    expect(apiErrorText(axiosError(400, { error: "Party not found" }))).toBe(
      "Party not found",
    );
  });

  it("lists validation errors and drops a generic heading", () => {
    const info = describeApiError(
      axiosError(422, {
        message: "Validation failed",
        errors: [
          { path: "party_id", msg: "is required" },
          {
            field: "itemsDetails[0].quantity",
            message: "must be greater than 0",
          },
        ],
      }),
    );
    expect(info.problems).toEqual([
      "Party id: is required",
      "Quantity: must be greater than 0",
    ]);
    expect(info.message).toBe("Party id: is required (+1 more)");
  });

  it("reads a field map of errors", () => {
    expect(
      describeApiError(
        axiosError(400, {
          errors: { valid_until: ["must be after the date"] },
        }),
      ).problems,
    ).toEqual(["Valid until: must be after the date"]);
  });

  it("keeps the main message alongside listed details", () => {
    expect(
      describeApiError(
        axiosError(400, {
          message: "Stock is not enough for this challan",
          errors: ["MS Pipe: 5 available, 10 requested"],
        }),
      ).problems,
    ).toEqual([
      "Stock is not enough for this challan",
      "MS Pipe: 5 available, 10 requested",
    ]);
  });

  it("explains raw database errors in plain words", () => {
    expect(
      apiErrorText(
        axiosError(500, {
          message:
            "ER_DUP_ENTRY: Duplicate entry 'INV/0004' for key 'invoice_no'",
        }),
      ),
    ).toBe("A record with the same number or details already exists.");
    expect(
      apiErrorText(
        axiosError(500, { sqlMessage: "Column 'party_id' cannot be null" }),
      ),
    ).toBe("A required field is missing. Check the form and try again.");
  });

  it("reads a plain-text body but not an HTML page", () => {
    expect(apiErrorText(axiosError(400, "Invoice already paid"))).toBe(
      "Invoice already paid",
    );
    expect(
      apiErrorText(axiosError(502, "<!DOCTYPE html><html>Bad gateway</html>")),
    ).toBe("The server is not reachable right now. Try again in a moment.");
  });

  it("falls back on the status when there is no body", () => {
    expect(apiErrorText(axiosError(403, undefined))).toBe(
      "You don't have permission to do this.",
    );
    expect(apiErrorText(axiosError(500, {}))).toMatch(
      /server ran into an error/,
    );
    expect(apiErrorText(axiosError(418, {}), "Could not save.")).toBe(
      "Could not save.",
    );
  });

  it("says when the server could not be reached", () => {
    expect(
      apiErrorText({
        message: "Network Error",
        code: "ERR_NETWORK",
        request: {},
      }),
    ).toMatch(/Could not reach the server/);
  });

  it("reads the shared API client's error shape", () => {
    expect(
      apiErrorText({
        status: 400,
        message: "Request failed",
        details: { message: "Due date is before the invoice date" },
      }),
    ).toBe("Due date is before the invoice date");
  });

  it("uses a thrown Error's own text", () => {
    expect(apiErrorText(new Error("Could not prepare the PDF."))).toBe(
      "Could not prepare the PDF.",
    );
  });
});
