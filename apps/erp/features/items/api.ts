import { apiClient } from "@/lib/api/client";
import { createResourceHooks } from "@/lib/api/create-resource-hooks";
import { endpoints } from "@/lib/api/endpoints";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  Item,
  ItemCategory,
  ItemCategoryValues,
  ItemType,
  ItemTypeValues,
  ItemValues,
} from "./schema";

export function useItems(params?: Record<string, string>) {
  const qc = useQueryClient();
  return createResourceHooks<Item, ItemValues, ItemValues>(
    "items",
    endpoints.items.items,
    apiClient,
    qc,
  ).useList(params);
}

export function useCreateItem() {
  const qc = useQueryClient();
  return createResourceHooks<Item, ItemValues, ItemValues>(
    "items",
    endpoints.items.items,
    apiClient,
    qc,
  ).useCreate();
}

export function useUpdateItem() {
  const qc = useQueryClient();
  return createResourceHooks<Item, ItemValues, ItemValues>(
    "items",
    endpoints.items.items,
    apiClient,
    qc,
  ).useUpdate();
}

export function useDeleteItem() {
  const qc = useQueryClient();
  return createResourceHooks<Item, ItemValues, ItemValues>(
    "items",
    endpoints.items.items,
    apiClient,
    qc,
  ).useDelete();
}

/** Item type options for dropdowns (no item-type view permission needed). */
export function useItemTypeDropdown(enabled = true) {
  return useQuery({
    queryKey: ["item-types", "dropdown"],
    queryFn: () => apiClient.get<any>(endpoints.masterDropdown("item-types")),
    enabled,
    staleTime: 60_000,
  });
}

/** Item category options for dropdowns (no category view permission needed). */
export function useItemCategoryDropdown(enabled = true) {
  return useQuery({
    queryKey: ["item-categories", "dropdown"],
    queryFn: () =>
      apiClient.get<any>(endpoints.masterDropdown("item-categories")),
    enabled,
    staleTime: 60_000,
  });
}

// Item Types
export function useItemTypes(params?: Record<string, string>) {
  const qc = useQueryClient();
  return createResourceHooks<ItemType, ItemTypeValues, ItemTypeValues>(
    "item-types",
    endpoints.items.itemTypes,
    apiClient,
    qc,
  ).useList(params);
}

export function useCreateItemType() {
  const qc = useQueryClient();
  return createResourceHooks<ItemType, ItemTypeValues, ItemTypeValues>(
    "item-types",
    endpoints.items.itemTypes,
    apiClient,
    qc,
  ).useCreate();
}

export function useUpdateItemType() {
  const qc = useQueryClient();
  return createResourceHooks<ItemType, ItemTypeValues, ItemTypeValues>(
    "item-types",
    endpoints.items.itemTypes,
    apiClient,
    qc,
  ).useUpdate();
}

export function useDeleteItemType() {
  const qc = useQueryClient();
  return createResourceHooks<ItemType, ItemTypeValues, ItemTypeValues>(
    "item-types",
    endpoints.items.itemTypes,
    apiClient,
    qc,
  ).useDelete();
}

// Item Categories
export function useItemCategories(params?: Record<string, string>) {
  const qc = useQueryClient();
  return createResourceHooks<
    ItemCategory,
    ItemCategoryValues,
    ItemCategoryValues
  >("item-categories", endpoints.items.itemCategories, apiClient, qc).useList(
    params,
  );
}

export function useCreateItemCategory() {
  const qc = useQueryClient();
  return createResourceHooks<
    ItemCategory,
    ItemCategoryValues,
    ItemCategoryValues
  >(
    "item-categories",
    endpoints.items.itemCategories,
    apiClient,
    qc,
  ).useCreate();
}

export function useUpdateItemCategory() {
  const qc = useQueryClient();
  return createResourceHooks<
    ItemCategory,
    ItemCategoryValues,
    ItemCategoryValues
  >(
    "item-categories",
    endpoints.items.itemCategories,
    apiClient,
    qc,
  ).useUpdate();
}

export function useDeleteItemCategory() {
  const qc = useQueryClient();
  return createResourceHooks<
    ItemCategory,
    ItemCategoryValues,
    ItemCategoryValues
  >(
    "item-categories",
    endpoints.items.itemCategories,
    apiClient,
    qc,
  ).useDelete();
}
