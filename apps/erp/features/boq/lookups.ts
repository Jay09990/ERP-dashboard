import { toOptions } from "@/features/masters/options";
import { uomApi } from "@/features/masters/api";
import { useCustomers } from "@/features/parties/customers/api";
import { projectApi } from "@/features/projects/api";
import { extractRecords } from "@/features/projects/components/ProjectUi";
import type { Project } from "@/features/projects/schema";
import { useMemo } from "react";
import type { BoqRow } from "./types";

/** Units for the row dropdowns and for printing. */
export function useUnits() {
  const { data } = uomApi.useDropdown();
  return useMemo(
    () => toOptions(data, ["unit_id", "uom_id"], ["unit_name", "name"]),
    [data],
  );
}

export function useCustomerOptions() {
  const { data } = useCustomers();
  return useMemo(
    () => toOptions(data, ["party_id"], ["party_name", "company_name", "name"]),
    [data],
  );
}

export function useProjects() {
  const { data } = projectApi.useList();
  return useMemo(() => extractRecords<Project>(data), [data]);
}

/** The rows with each unit's name filled in, ready to print. */
export function withUnitNames(
  rows: BoqRow[],
  units: { value: string; label: string }[],
): BoqRow[] {
  const names = new Map(units.map((unit) => [unit.value, unit.label]));
  const fill = (list: BoqRow[]): BoqRow[] =>
    list.map((row) => ({
      ...row,
      unit_name: row.unit_id
        ? (names.get(row.unit_id) ?? row.unit_name)
        : undefined,
      children: fill(row.children),
    }));
  return fill(rows);
}
