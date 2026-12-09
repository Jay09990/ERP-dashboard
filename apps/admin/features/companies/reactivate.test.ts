import { apiErrorText } from "@/lib/api/error-message";
import { endpoints } from "@/lib/api/endpoints";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { useReactivateCompany } from "./api";

const { putMock } = vi.hoisted(() => ({ putMock: vi.fn() }));

vi.mock("@/lib/api/client", () => ({
  apiClient: { put: putMock },
}));

describe("useReactivateCompany", () => {
  it("sends PUT /companies/:id with an empty body", async () => {
    putMock.mockResolvedValue({ message: "ok" });
    const client = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);

    const { result } = renderHook(() => useReactivateCompany(), { wrapper });
    act(() => result.current.mutate(7));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(putMock).toHaveBeenCalledWith(endpoints.company(7), {});
    expect(endpoints.company(7)).toBe("/api/admin/companies/7");
  });
});

describe("apiErrorText", () => {
  const fail = (data: unknown) =>
    Object.assign(new Error("Request failed with status code 400"), {
      response: { data },
    });

  it("prefers the backend's message", () => {
    expect(apiErrorText(fail({ message: "Company is already active" }))).toBe(
      "Company is already active",
    );
    expect(apiErrorText(fail({ error: "Not allowed" }))).toBe("Not allowed");
    expect(apiErrorText(fail({ errors: [{ msg: "Bad id" }] }))).toBe("Bad id");
  });

  it("falls back to the error itself", () => {
    expect(apiErrorText(fail("<html>Bad gateway</html>"))).toBe(
      "Request failed with status code 400",
    );
    expect(apiErrorText(null)).toBe("Something went wrong. Please try again.");
  });
});
