import type { Company } from "@/features/companies/types";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HardDeleteDialog } from "./HardDeleteDialog";

const { mutateMock } = vi.hoisted(() => ({ mutateMock: vi.fn() }));

vi.mock("../api", () => ({
  useHardDeleteCompany: () => ({
    mutate: mutateMock,
    isPending: false,
    error: null,
  }),
}));

const company: Company = {
  company_id: 12,
  company_name: "Acme Group",
  company_code: "ACME01",
  company_email: "office@acme.test",
  gst_no: "",
  phone: "",
  address: "",
  subscription_plan_id: 1,
  db_name: "acme_db",
  status: "inactive",
};

function setup(target: Company = company) {
  render(<HardDeleteDialog company={target} onClose={() => {}} />);
  fireEvent.click(screen.getByRole("checkbox"));
  return {
    input: screen.getByLabelText(/company code/i),
    button: screen.getByRole("button", { name: "Delete permanently" }),
  };
}

describe("HardDeleteDialog", () => {
  afterEach(() => {
    cleanup();
    mutateMock.mockReset();
  });

  it("asks for the company code, not the name", () => {
    const { input, button } = setup();

    fireEvent.change(input, { target: { value: "Acme Group" } });
    expect((button as HTMLButtonElement).disabled).toBe(true);

    fireEvent.change(input, { target: { value: "ACME01" } });
    expect((button as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(button);
    expect(mutateMock).toHaveBeenCalledWith(12, expect.any(Object));
  });

  it("stays locked when the company has no code", () => {
    const { input, button } = setup({ ...company, company_code: "" });
    fireEvent.change(input, { target: { value: "" } });
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });
});
