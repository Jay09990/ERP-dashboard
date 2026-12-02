import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AddressRepeater } from "./components/AddressRepeater";
import type { PartyFormValues } from "./schema";

vi.mock("@/features/masters/api", () => {
  const list = (data: unknown) => ({
    useList: () => ({ data, isLoading: false }),
  });
  return {
    countryApi: list([{ country_id: 1, country_name: "India" }]),
    stateApi: list([{ state_id: 10, country_id: 1, state_name: "Gujarat" }]),
    cityApi: list([{ city_id: 100, state_id: 10, city_name: "Ahmedabad" }]),
  };
});

function Harness() {
  const form = useForm<PartyFormValues>({
    defaultValues: {
      addresses: [
        {
          address_type: "billing",
          address_label: "Head Office",
          address_line1: "",
          country_id: null,
          state_id: null,
          city_id: null,
        },
      ],
    } as Partial<PartyFormValues>,
  });
  return (
    <AddressRepeater
      control={form.control}
      register={form.register}
      setValue={form.setValue}
      watch={form.watch}
    />
  );
}

afterEach(cleanup);

describe("AddressRepeater location selects", () => {
  it("keeps the chosen country, state and city", () => {
    render(<Harness />);
    const byLabel = (text: string) =>
      (screen.getAllByRole("combobox") as HTMLSelectElement[]).find((s) =>
        s.closest("label")?.textContent?.startsWith(text),
      );

    fireEvent.change(byLabel("Country") as HTMLSelectElement, {
      target: { value: "1" },
    });
    expect(byLabel("Country")?.value).toBe("1");

    fireEvent.change(byLabel("State") as HTMLSelectElement, {
      target: { value: "10" },
    });
    expect(byLabel("State")?.value).toBe("10");

    fireEvent.change(byLabel("City") as HTMLSelectElement, {
      target: { value: "100" },
    });
    expect(byLabel("City")?.value).toBe("100");
  });
});
