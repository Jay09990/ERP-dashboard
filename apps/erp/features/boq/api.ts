import { seedModeEnabled } from "@/config/seed-mode";
import { apiClient } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { browserBoqs } from "./browser-store";
import type {
  BoqBody,
  BoqDetail,
  BoqListParams,
  BoqListResult,
  BoqSummary,
} from "./types";

type Id = string | number;

/**
 * True on preview deployments and with demo data, where BOQs are kept in the
 * browser because the backend has no BOQ routes yet. Set by next.config.ts.
 */
export const boqsInBrowser =
  seedModeEnabled || process.env.NEXT_PUBLIC_BOQ_STORE === "browser";

/** The BOQ itself, whether or not the response wraps it in `boq`. */
const unwrap = (response: unknown): BoqDetail => {
  const body = response as { boq?: BoqDetail; data?: BoqDetail } & BoqDetail;
  return body?.boq ?? body?.data ?? body;
};

const serverBoqs: typeof browserBoqs = {
  async list(params) {
    const query = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
    );
    const response = await apiClient.get<
      BoqListResult & { data?: BoqSummary[] }
    >(endpoints.boq.list, query);
    const boqs = response?.boqs ?? response?.data ?? [];
    return { boqs, total: Number(response?.total ?? boqs.length) };
  },
  get: async (id) => unwrap(await apiClient.get(endpoints.boq.detail(id))),
  create: async (body) =>
    unwrap(await apiClient.post(endpoints.boq.list, body)),
  save: async (id, body) =>
    unwrap(await apiClient.put(endpoints.boq.detail(id), body)),
  revise: async (id) =>
    unwrap(await apiClient.post(endpoints.boq.revision(id))),
  remove: async (id) => {
    await apiClient.delete(endpoints.boq.detail(id));
  },
};

const store = boqsInBrowser ? browserBoqs : serverBoqs;

export const fetchBoq = (id: Id) => store.get(id);

export const useBoqs = (params: BoqListParams) =>
  useQuery({
    queryKey: ["boqs", params],
    queryFn: () => store.list(params),
    placeholderData: keepPreviousData,
    retry: false,
  });

export const useBoq = (id: Id) =>
  useQuery({
    queryKey: ["boq", String(id)],
    queryFn: () => store.get(id),
    retry: false,
    // The editor owns the data once open; a refetch must not disturb it.
    refetchOnWindowFocus: false,
    refetchOnMount: "always",
  });

function useBoqWrite<TInput, TResult>(
  mutationFn: (input: TInput) => Promise<TResult>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (result) => {
      const boq = result as BoqDetail | undefined;
      if (boq?.boq_id)
        queryClient.setQueryData(["boq", String(boq.boq_id)], boq);
      queryClient.invalidateQueries({ queryKey: ["boqs"] });
    },
  });
}

export const useSaveBoq = () =>
  useBoqWrite(({ id, body }: { id?: Id; body: BoqBody }) =>
    id === undefined ? store.create(body) : store.save(id, body),
  );

export function useReviseBoq() {
  const queryClient = useQueryClient();
  return useBoqWrite(async (id: Id) => {
    const boq = await store.revise(id);
    // Older revisions are now locked and list one more revision.
    queryClient.removeQueries({ queryKey: ["boq"] });
    return boq;
  });
}

export function useDeleteBoq() {
  const queryClient = useQueryClient();
  return useBoqWrite(async (id: Id) => {
    await store.remove(id);
    queryClient.removeQueries({ queryKey: ["boq"] });
  });
}
