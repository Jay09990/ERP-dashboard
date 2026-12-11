import { sortByName } from "@/lib/sort-options";
import { apiClient } from "@/lib/api/client";
import { createResourceHooks } from "@/lib/api/create-resource-hooks";
import { endpoints } from "@/lib/api/endpoints";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { MasterDropdown } from "@/lib/api/endpoints";

export function useMasterResource<T, TCreate, TUpdate>(
  key: string,
  endpoint: string,
) {
  const qc = useQueryClient();
  const hooks = createResourceHooks<T, TCreate, TUpdate>(
    key,
    endpoint,
    apiClient,
    qc,
  );

  return {
    useList: (params?: Record<string, string>) => hooks.useList(params),
    useCreate: () => hooks.useCreate(),
    useUpdate: () => hooks.useUpdate(),
    useDelete: () => hooks.useDelete(),
  };
}

/**
 * Options for a dropdown from GET /api/master/dropdown/:master, which needs
 * no master view permission. Cached under [cacheKey, "dropdown"], so the
 * master's own create/update/delete (which refresh [cacheKey]) refresh it.
 */
export function useMasterDropdown(
  master: MasterDropdown,
  cacheKey: string = master,
  enabled = true,
) {
  return useQuery({
    queryKey: [cacheKey, "dropdown"],
    queryFn: () => apiClient.get<any>(endpoints.masterDropdown(master)),
    enabled,
    staleTime: 60_000,
    // Options come back A→Z, whatever order the server sends.
    select: (data: any) =>
      Array.isArray(data)
        ? sortByName(data)
        : Array.isArray(data?.data)
          ? { ...data, data: sortByName(data.data) }
          : data,
  });
}

export const uomApi = {
  useDropdown: (enabled = true) => useMasterDropdown("units", "uom", enabled),
  useList: (p?: any) =>
    useMasterResource("uom", endpoints.masters.uom).useList(p),
  useCreate: () => useMasterResource("uom", endpoints.masters.uom).useCreate(),
  useUpdate: () => useMasterResource("uom", endpoints.masters.uom).useUpdate(),
  useDelete: () => useMasterResource("uom", endpoints.masters.uom).useDelete(),
};

export const taxTypesApi = {
  useDropdown: (enabled = true) =>
    useMasterDropdown("tax-types", "tax-types", enabled),
  useList: (p?: any) =>
    useMasterResource("tax-types", endpoints.masters.taxTypes).useList(p),
  useCreate: () =>
    useMasterResource("tax-types", endpoints.masters.taxTypes).useCreate(),
  useUpdate: () =>
    useMasterResource("tax-types", endpoints.masters.taxTypes).useUpdate(),
  useDelete: () =>
    useMasterResource("tax-types", endpoints.masters.taxTypes).useDelete(),
};

export const currencyApi = {
  useDropdown: (enabled = true) =>
    useMasterDropdown("currency", "currency", enabled),
  useList: (p?: any) =>
    useMasterResource("currency", endpoints.masters.currency).useList(p),
  useCreate: () =>
    useMasterResource("currency", endpoints.masters.currency).useCreate(),
  useUpdate: () =>
    useMasterResource("currency", endpoints.masters.currency).useUpdate(),
  useDelete: () =>
    useMasterResource("currency", endpoints.masters.currency).useDelete(),
};

export const paymentTermsApi = {
  useDropdown: (enabled = true) =>
    useMasterDropdown("payment-terms", "payment-terms", enabled),
  useList: (p?: any) =>
    useMasterResource("payment-terms", endpoints.masters.paymentTerms).useList(
      p,
    ),
  useCreate: () =>
    useMasterResource(
      "payment-terms",
      endpoints.masters.paymentTerms,
    ).useCreate(),
  useUpdate: () =>
    useMasterResource(
      "payment-terms",
      endpoints.masters.paymentTerms,
    ).useUpdate(),
  useDelete: () =>
    useMasterResource(
      "payment-terms",
      endpoints.masters.paymentTerms,
    ).useDelete(),
};

export const bankApi = {
  useDropdown: (enabled = true) => useMasterDropdown("bank", "banks", enabled),
  useList: (p?: any) =>
    useMasterResource("banks", endpoints.masters.bank).useList(p),
  useCreate: () =>
    useMasterResource("banks", endpoints.masters.bank).useCreate(),
  useUpdate: () =>
    useMasterResource("banks", endpoints.masters.bank).useUpdate(),
  useDelete: () =>
    useMasterResource("banks", endpoints.masters.bank).useDelete(),
};

// Location masters share the standard CRUD contract; their relationships are
// supplied through the country_id and state_id fields in the page forms.
export const countryApi = {
  useDropdown: (enabled = true) =>
    useMasterDropdown("country", "countries", enabled),
  useList: (p?: any) =>
    useMasterResource("countries", endpoints.masters.country).useList(p),
  useCreate: () =>
    useMasterResource("countries", endpoints.masters.country).useCreate(),
  useUpdate: () =>
    useMasterResource("countries", endpoints.masters.country).useUpdate(),
  useDelete: () =>
    useMasterResource("countries", endpoints.masters.country).useDelete(),
};

export const stateApi = {
  useDropdown: (enabled = true) =>
    useMasterDropdown("state", "states", enabled),
  useList: (p?: any) =>
    useMasterResource("states", endpoints.masters.state).useList(p),
  useCreate: () =>
    useMasterResource("states", endpoints.masters.state).useCreate(),
  useUpdate: () =>
    useMasterResource("states", endpoints.masters.state).useUpdate(),
  useDelete: () =>
    useMasterResource("states", endpoints.masters.state).useDelete(),
};

export const cityApi = {
  useDropdown: (enabled = true) => useMasterDropdown("city", "cities", enabled),
  useList: (p?: any) =>
    useMasterResource("cities", endpoints.masters.city).useList(p),
  useCreate: () =>
    useMasterResource("cities", endpoints.masters.city).useCreate(),
  useUpdate: () =>
    useMasterResource("cities", endpoints.masters.city).useUpdate(),
  useDelete: () =>
    useMasterResource("cities", endpoints.masters.city).useDelete(),
};

export const branchApi = {
  useDropdown: (enabled = true) =>
    useMasterDropdown("branch", "branches", enabled),
  useList: (p?: any) =>
    useMasterResource("branches", endpoints.masters.branch).useList(p),
  useCreate: () =>
    useMasterResource("branches", endpoints.masters.branch).useCreate(),
  useUpdate: () =>
    useMasterResource("branches", endpoints.masters.branch).useUpdate(),
  useDelete: () =>
    useMasterResource("branches", endpoints.masters.branch).useDelete(),
};

export const departmentApi = {
  useDropdown: (enabled = true) =>
    useMasterDropdown("departments", "departments", enabled),
  useList: (p?: any) =>
    useMasterResource("departments", endpoints.masters.departments).useList(p),
  useCreate: () =>
    useMasterResource("departments", endpoints.masters.departments).useCreate(),
  useUpdate: () =>
    useMasterResource("departments", endpoints.masters.departments).useUpdate(),
  useDelete: () =>
    useMasterResource("departments", endpoints.masters.departments).useDelete(),
};

export const designationApi = {
  useDropdown: (enabled = true) =>
    useMasterDropdown("designations", "designations", enabled),
  useList: (p?: any) =>
    useMasterResource("designations", endpoints.masters.designations).useList(
      p,
    ),
  useCreate: () =>
    useMasterResource(
      "designations",
      endpoints.masters.designations,
    ).useCreate(),
  useUpdate: () =>
    useMasterResource(
      "designations",
      endpoints.masters.designations,
    ).useUpdate(),
  useDelete: () =>
    useMasterResource(
      "designations",
      endpoints.masters.designations,
    ).useDelete(),
};

export const shiftApi = {
  useDropdown: (enabled = true) =>
    useMasterDropdown("shifts", "shifts", enabled),
  useList: (p?: any) =>
    useMasterResource("shifts", endpoints.masters.shift).useList(p),
  useCreate: () =>
    useMasterResource("shifts", endpoints.masters.shift).useCreate(),
  useUpdate: () =>
    useMasterResource("shifts", endpoints.masters.shift).useUpdate(),
  useDelete: () =>
    useMasterResource("shifts", endpoints.masters.shift).useDelete(),
};

export const holidayApi = {
  useDropdown: (enabled = true) =>
    useMasterDropdown("holidays", "holidays", enabled),
  useList: (p?: any) =>
    useMasterResource("holidays", endpoints.masters.holiday).useList(p),
  useCreate: () =>
    useMasterResource("holidays", endpoints.masters.holiday).useCreate(),
  useUpdate: () =>
    useMasterResource("holidays", endpoints.masters.holiday).useUpdate(),
  useDelete: () =>
    useMasterResource("holidays", endpoints.masters.holiday).useDelete(),
};

/** Backend columns are fy_name / is_current (boolean); the select yields strings. */
function toFinancialYearPayload(body: any) {
  const { year_name, is_active, ...rest } = body ?? {};
  const current = rest.is_current ?? is_active;
  return {
    ...rest,
    fy_name: rest.fy_name ?? year_name,
    is_current: current === true || current === "true" || current === 1,
  };
}

export const financialYearApi = {
  useDropdown: (enabled = true) =>
    useMasterDropdown("financial-years", "financial-years", enabled),
  useList: (p?: any) =>
    useMasterResource(
      "financial-years",
      endpoints.masters.financialYears,
    ).useList(p),
  useCreate: () => {
    const resource = useMasterResource(
      "financial-years",
      endpoints.masters.financialYears,
    ).useCreate();
    return {
      ...resource,
      mutate: (body: any, opts?: any) =>
        resource.mutate(toFinancialYearPayload(body), opts),
      mutateAsync: (body: any, opts?: any) =>
        resource.mutateAsync(toFinancialYearPayload(body), opts),
    };
  },
  useUpdate: () => {
    const resource = useMasterResource(
      "financial-years",
      endpoints.masters.financialYears,
    ).useUpdate();
    return {
      ...resource,
      mutate: (args: { id: string; body: any }, opts?: any) =>
        resource.mutate(
          { id: args.id, body: toFinancialYearPayload(args.body) },
          opts,
        ),
      mutateAsync: (args: { id: string; body: any }, opts?: any) =>
        resource.mutateAsync(
          { id: args.id, body: toFinancialYearPayload(args.body) },
          opts,
        ),
    };
  },
  useDelete: () =>
    useMasterResource(
      "financial-years",
      endpoints.masters.financialYears,
    ).useDelete(),
};

export const costCenterApi = {
  useDropdown: (enabled = true) =>
    useMasterDropdown("cost-centers", "cost-centers", enabled),
  useList: (p?: any) =>
    useMasterResource("cost-centers", endpoints.masters.costCenters).useList(p),
  useCreate: () =>
    useMasterResource(
      "cost-centers",
      endpoints.masters.costCenters,
    ).useCreate(),
  useUpdate: () =>
    useMasterResource(
      "cost-centers",
      endpoints.masters.costCenters,
    ).useUpdate(),
  useDelete: () =>
    useMasterResource(
      "cost-centers",
      endpoints.masters.costCenters,
    ).useDelete(),
};

export const chartOfAccountsApi = {
  useDropdown: (enabled = true) =>
    useMasterDropdown("chart-of-accounts", "chart-of-accounts", enabled),
  useList: (p?: any) =>
    useMasterResource(
      "chart-of-accounts",
      endpoints.masters.chartOfAccounts,
    ).useList(p),
  useCreate: () =>
    useMasterResource(
      "chart-of-accounts",
      endpoints.masters.chartOfAccounts,
    ).useCreate(),
  useUpdate: () =>
    useMasterResource(
      "chart-of-accounts",
      endpoints.masters.chartOfAccounts,
    ).useUpdate(),
  useDelete: () =>
    useMasterResource(
      "chart-of-accounts",
      endpoints.masters.chartOfAccounts,
    ).useDelete(),
};

export const crDrReasonApi = {
  useDropdown: (enabled = true) =>
    useMasterDropdown("cr-dr-reason", "cr-dr-reasons", enabled),
  useList: (p?: any) =>
    useMasterResource("cr-dr-reasons", endpoints.masters.crDrReason).useList(p),
  useCreate: () => {
    const resource = useMasterResource(
      "cr-dr-reasons",
      endpoints.masters.crDrReason,
    ).useCreate();
    return {
      ...resource,
      mutate: (body: any, opts?: any) => {
        const formTypeVal =
          body.form_type || body.type || body.reason_type || "both";
        const statusVal = body.status || "active";
        const payload = {
          ...body,
          form_type: formTypeVal,
          type: formTypeVal,
          reason_type: formTypeVal,
          status: statusVal,
        };
        resource.mutate(payload, opts);
      },
      mutateAsync: (body: any, opts?: any) => {
        const formTypeVal =
          body.form_type || body.type || body.reason_type || "both";
        const statusVal = body.status || "active";
        const payload = {
          ...body,
          form_type: formTypeVal,
          type: formTypeVal,
          reason_type: formTypeVal,
          status: statusVal,
        };
        return resource.mutateAsync(payload, opts);
      },
    };
  },
  useUpdate: () => {
    const resource = useMasterResource(
      "cr-dr-reasons",
      endpoints.masters.crDrReason,
    ).useUpdate();
    return {
      ...resource,
      mutate: (args: { id: string; body: any }, opts?: any) => {
        const formTypeVal =
          args.body?.form_type ||
          args.body?.type ||
          args.body?.reason_type ||
          "both";
        const statusVal = args.body?.status || "active";
        const payload = {
          ...args.body,
          form_type: formTypeVal,
          type: formTypeVal,
          reason_type: formTypeVal,
          status: statusVal,
        };
        resource.mutate({ id: args.id, body: payload }, opts);
      },
      mutateAsync: (args: { id: string; body: any }, opts?: any) => {
        const formTypeVal =
          args.body?.form_type ||
          args.body?.type ||
          args.body?.reason_type ||
          "both";
        const statusVal = args.body?.status || "active";
        const payload = {
          ...args.body,
          form_type: formTypeVal,
          type: formTypeVal,
          reason_type: formTypeVal,
          status: statusVal,
        };
        return resource.mutateAsync({ id: args.id, body: payload }, opts);
      },
    };
  },
  useDelete: () =>
    useMasterResource(
      "cr-dr-reasons",
      endpoints.masters.crDrReason,
    ).useDelete(),
};

export const documentTypeApi = {
  useDropdown: (enabled = true) =>
    useMasterDropdown("document-types", "document-types", enabled),
  useList: (p?: any) =>
    useMasterResource("document-types", endpoints.masters.documentType).useList(
      p,
    ),
  useCreate: () =>
    useMasterResource(
      "document-types",
      endpoints.masters.documentType,
    ).useCreate(),
  useUpdate: () =>
    useMasterResource(
      "document-types",
      endpoints.masters.documentType,
    ).useUpdate(),
  useDelete: () =>
    useMasterResource(
      "document-types",
      endpoints.masters.documentType,
    ).useDelete(),
};

export const documentSeriesApi = {
  useDropdown: (enabled = true) =>
    useMasterDropdown("document-series", "document-series", enabled),
  useList: (p?: any) =>
    useMasterResource(
      "document-series",
      endpoints.masters.documentSeries,
    ).useList(p),
  useCreate: () =>
    useMasterResource(
      "document-series",
      endpoints.masters.documentSeries,
    ).useCreate(),
  useUpdate: () =>
    useMasterResource(
      "document-series",
      endpoints.masters.documentSeries,
    ).useUpdate(),
  useDelete: () =>
    useMasterResource(
      "document-series",
      endpoints.masters.documentSeries,
    ).useDelete(),
};
