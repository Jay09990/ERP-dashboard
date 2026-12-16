"use client";

import { sortByName } from "@/lib/sort-options";
import { currencyApi, taxTypesApi, uomApi } from "@/features/masters/api";
import { useDefaultInr } from "@/features/masters/currency";
import { FormSheet } from "@/components/shared/FormSheet";
import { FORM_GAP, fluidColumns } from "@/lib/ui/fluid-grid";
import { Button } from "@altrex/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRightLeft,
  DollarSign,
  Package,
  Percent,
  ShoppingCart,
  Tag,
  X,
} from "lucide-react";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import {
  useCreateItem,
  useItemCategoryDropdown,
  useItemTypeDropdown,
  useUpdateItem,
} from "../api";
import {
  ITEM_DESCRIPTION_MAX_WORDS,
  type Item,
  type ItemValues,
  countWords,
  itemSchema,
} from "../schema";
import { toItemPayload } from "../payload";

import { Select } from "@/components/shared/Select";

function extractList<T>(value: unknown, visited = new Set<unknown>()): T[] {
  if (Array.isArray(value)) return value as T[];
  if (!value || typeof value !== "object" || visited.has(value)) return [];

  visited.add(value);
  for (const nestedValue of Object.values(value)) {
    const nested = extractList<T>(nestedValue, visited);
    if (nested.length > 0) return nested;
  }

  return [];
}

/** The created item from a create response, whatever its envelope. */
function unwrapItem(response: unknown): Item | null {
  let value: unknown = response;
  for (
    let depth = 0;
    depth < 3 && value && typeof value === "object";
    depth++
  ) {
    const record = value as Record<string, unknown>;
    if (record.item_id != null || record.item_name != null)
      return record as Item;
    value = record.data ?? record.item ?? record.result;
  }
  return null;
}

interface Props {
  item: Item | null;
  onClose: () => void;
  /** Called with the saved item after a create, e.g. to put it on a line. */
  onCreated?: (item: Item) => void;
  /** Opened on top of another form (keeps that form and its data). */
  stacked?: boolean;
}

export function ItemFormDrawer({ item, onClose, onCreated, stacked }: Props) {
  const isEdit = !!item;
  const { mutate: createItem, isPending: isCreating } = useCreateItem();
  const { mutate: updateItem, isPending: isUpdating } = useUpdateItem();

  // Fetch dropdown data
  const { data: itemTypesData = [] } = useItemTypeDropdown();
  const itemTypes = extractList<any>(itemTypesData);

  const { data: categoriesData = [] } = useItemCategoryDropdown();
  const categories = extractList<any>(categoriesData);

  const { data: uomsData = [] } = uomApi.useDropdown();
  const uoms = extractList<any>(uomsData);
  const { data: taxesData = [] } = taxTypesApi.useDropdown();
  const taxes = extractList<any>(taxesData);
  const { data: currenciesData = [] } = currencyApi.useDropdown();
  const currencies = extractList<any>(currenciesData);

  const getRecordId = (record: any, ...keys: string[]) => {
    for (const key of keys) {
      if (record?.[key] !== undefined && record?.[key] !== null)
        return record[key];
    }
    return undefined;
  };

  const form = useForm<ItemValues>({
    resolver: zodResolver(itemSchema),
    defaultValues: {
      item_name: "",
      item_description: "",
      item_specification: "",
      hsn_code: "",
      item_type: "",
      item_parent_category: "",
      item_category: "",
      unit_id: "",
      conv_unit_id: "",
      sales_rate: 0,
      sales_qty: 1,
      sales_convert_qty: 1,
      sales_conv_rate: 1,
      sales_currency_id: "",
      purchase_rate: 0,
      purchase_qty: 1,
      purchase_convert_qty: 1,
      purchase_conv_rate: 1,
      purchase_currency_id: "",
      tax_id: "",
      status: "active",
    },
  });
  const descriptionWords = countWords(form.watch("item_description"));

  // New items price in INR unless another currency is picked.
  useDefaultInr(
    currencies,
    form.watch("sales_currency_id"),
    (id) => form.setValue("sales_currency_id", id),
    !item,
  );
  useDefaultInr(
    currencies,
    form.watch("purchase_currency_id"),
    (id) => form.setValue("purchase_currency_id", id),
    !item,
  );

  useEffect(() => {
    if (item) {
      form.reset({
        item_name: item.item_name,
        item_description: item.item_description ?? "",
        item_specification: item.item_specification ?? "",
        hsn_code: item.hsn_code ?? "",
        item_type: item.item_type ? item.item_type.toString() : "",
        item_parent_category: item.item_perent_category
          ? item.item_perent_category.toString()
          : "",
        item_category: item.item_category ? item.item_category.toString() : "",
        unit_id: item.unit_id ? item.unit_id.toString() : "",
        conv_unit_id: item.conv_unit_id ? item.conv_unit_id.toString() : "",
        sales_rate: item.sales_rate ?? 0,
        sales_qty: item.sales_qty ?? 1,
        sales_convert_qty: item.sales_convert_qty ?? 1,
        sales_conv_rate: item.sales_conv_rate ?? 1,
        sales_currency_id: item.sales_currency_id
          ? item.sales_currency_id.toString()
          : "",
        purchase_rate: item.purchase_rate ?? 0,
        purchase_qty: item.purchase_qty ?? 1,
        purchase_convert_qty: item.purchase_convert_qty ?? 1,
        purchase_conv_rate: item.purchase_conv_rate ?? 1,
        purchase_currency_id: item.purchase_currency_id
          ? item.purchase_currency_id.toString()
          : "",
        tax_id: item.tax_id ? item.tax_id.toString() : "",
        status: item.status || "active",
      });
    }
  }, [item, form]);

  const onSubmit = (values: ItemValues) => {
    const payload = toItemPayload(values);

    if (isEdit && item) {
      updateItem(
        {
          id: (item.item_id ?? (item as any).id).toString(),
          body: payload as any,
        },
        { onSuccess: () => onClose() },
      );
    } else {
      createItem(payload as any, {
        onSuccess: (created) => {
          const saved = unwrapItem(created);
          if (saved) onCreated?.(saved);
          onClose();
        },
      });
    }
  };

  const isPending = isCreating || isUpdating;

  return (
    <FormSheet
      open
      onClose={onClose}
      stacked={stacked}
      size="lg"
      icon={<Package size={20} />}
      title={isEdit ? "Edit Product Item" : "Create New Item"}
      description={
        isEdit
          ? "Update product specifications, UOM conversions, and pricing setups."
          : "Add a new inventory item with dual sales/purchase pricing and tax rates."
      }
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" form="item-form" disabled={isPending}>
            {isPending ? "Saving..." : isEdit ? "Update Item" : "Create Item"}
          </Button>
        </>
      }
    >
      <form
        id="item-form"
        onSubmit={form.handleSubmit(onSubmit)}
        style={{ display: "grid", gap: "1.5rem" }}
      >
        {/* Section 1: Basic Identity */}
        <div
          style={{
            background: "var(--altrex-raised)",
            padding: "1rem",
            borderRadius: "0.625rem",
            border: "1px solid var(--altrex-line)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              marginBottom: "0.875rem",
              fontWeight: 700,
              fontSize: "0.9375rem",
              color: "var(--altrex-text)",
            }}
          >
            <Tag size={16} style={{ color: "var(--altrex-primary)" }} />
            Item Specifications & Identity
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: fluidColumns(2),
              gap: FORM_GAP,
            }}
          >
            <label className="altrex-field" style={{ gridColumn: "1 / -1" }}>
              <span>Item Name *</span>
              <input
                className="altrex-input"
                placeholder="e.g. Industrial Steel Pipe 50mm"
                {...form.register("item_name")}
              />
              {form.formState.errors.item_name && (
                <span className="altrex-form-error">
                  {form.formState.errors.item_name.message}
                </span>
              )}
            </label>

            <label className="altrex-field" style={{ gridColumn: "1 / -1" }}>
              <span>Item Description</span>
              <textarea
                className="altrex-input"
                placeholder="Describe the item"
                rows={5}
                {...form.register("item_description")}
              />
              <span
                className={
                  descriptionWords > ITEM_DESCRIPTION_MAX_WORDS
                    ? "altrex-form-error"
                    : "master-hint"
                }
              >
                {form.formState.errors.item_description?.message ??
                  `${descriptionWords} / ${ITEM_DESCRIPTION_MAX_WORDS} words`}
              </span>
            </label>

            <label className="altrex-field" style={{ gridColumn: "1 / -1" }}>
              <span>Item Specification</span>
              <textarea
                className="altrex-input"
                placeholder="Add technical specifications"
                rows={2}
                {...form.register("item_specification")}
              />
            </label>

            <label className="altrex-field">
              <span>HSN / SAC Code</span>
              <input
                className="altrex-input"
                placeholder="e.g. 730411"
                {...form.register("hsn_code")}
              />
            </label>

            <label className="altrex-field">
              <span>Item Type</span>
              <Select
                className="altrex-input altrex-select"
                {...form.register("item_type")}
              >
                <option value="">Select Item Type...</option>
                {sortByName(itemTypes).map((t: any) => {
                  const id = getRecordId(
                    t,
                    "item_type_id",
                    "itemTypesId",
                    "itemTypeId",
                    "id",
                  );
                  return (
                    <option key={id} value={String(id)}>
                      {t.item_type_name ?? t.itemTypeName ?? t.name}
                    </option>
                  );
                })}
              </Select>
            </label>

            <label className="altrex-field">
              <span>Parent Category</span>
              <Select
                className="altrex-input altrex-select"
                {...form.register("item_parent_category")}
              >
                <option value="">Select Parent Category...</option>
                {sortByName(categories).map((c: any) => {
                  const id = getRecordId(
                    c,
                    "category_id",
                    "itemCategoryId",
                    "item_category_id",
                    "id",
                  );
                  return (
                    <option key={`parent-${id}`} value={String(id)}>
                      {c.category_name ??
                        c.item_category_name ??
                        c.itemCategoryName ??
                        c.name}
                    </option>
                  );
                })}
              </Select>
            </label>

            <label className="altrex-field">
              <span>Category</span>
              <Select
                className="altrex-input altrex-select"
                {...form.register("item_category")}
              >
                <option value="">Select Category...</option>
                {sortByName(categories).map((c: any) => {
                  const id = getRecordId(
                    c,
                    "category_id",
                    "itemCategoryId",
                    "item_category_id",
                    "id",
                  );
                  return (
                    <option key={id} value={String(id)}>
                      {c.category_name ??
                        c.item_category_name ??
                        c.itemCategoryName ??
                        c.name}
                    </option>
                  );
                })}
              </Select>
            </label>
          </div>
        </div>

        {/* Section 2: Units of Measure & Conversion */}
        <div
          style={{
            background: "var(--altrex-raised)",
            padding: "1rem",
            borderRadius: "0.625rem",
            border: "1px solid var(--altrex-line)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              marginBottom: "0.875rem",
              fontWeight: 700,
              fontSize: "0.9375rem",
              color: "var(--altrex-text)",
            }}
          >
            <ArrowRightLeft size={16} style={{ color: "#8b5cf6" }} />
            Units of Measure & Conversion Rate
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: fluidColumns(3),
              gap: FORM_GAP,
            }}
          >
            <label className="altrex-field">
              <span>Primary Base Unit (UOM)</span>
              <Select
                className="altrex-input altrex-select"
                {...form.register("unit_id")}
              >
                <option value="">Select Base UOM...</option>
                {sortByName(uoms).map((u: any) => {
                  const id = getRecordId(
                    u,
                    "unit_id",
                    "uom_id",
                    "unitId",
                    "uomId",
                    "id",
                  );
                  return (
                    <option key={id} value={String(id)}>
                      {u.unit_name ??
                        u.uom_name ??
                        u.unitName ??
                        u.unit_code ??
                        u.name}
                    </option>
                  );
                })}
              </Select>
            </label>

            <label className="altrex-field">
              <span>Conversion Secondary Unit</span>
              <Select
                className="altrex-input altrex-select"
                {...form.register("conv_unit_id")}
              >
                <option value="">Select Conversion UOM...</option>
                {sortByName(uoms).map((u: any) => {
                  const id = getRecordId(
                    u,
                    "unit_id",
                    "uom_id",
                    "unitId",
                    "uomId",
                    "id",
                  );
                  return (
                    <option key={id} value={String(id)}>
                      {u.unit_name ??
                        u.uom_name ??
                        u.unitName ??
                        u.unit_code ??
                        u.name}
                    </option>
                  );
                })}
              </Select>
            </label>
          </div>
        </div>

        {/* Section 3: Dual Sales & Purchase Pricing */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: fluidColumns(2),
            gap: FORM_GAP,
          }}
        >
          {/* Sales Pricing Block */}
          <div
            style={{
              background: "rgba(16,185,129,0.04)",
              padding: "1rem",
              borderRadius: "0.625rem",
              border: "1px solid rgba(16,185,129,0.2)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                marginBottom: "0.875rem",
                fontWeight: 700,
                fontSize: "0.9375rem",
                color: "#10b981",
              }}
            >
              <ShoppingCart size={16} />
              Sales Pricing & Setup
            </div>
            <div style={{ display: "grid", gap: "0.75rem" }}>
              <label className="altrex-field">
                <span>Sales Quantity</span>
                <input
                  type="number"
                  step="0.01"
                  className="altrex-input"
                  placeholder="1"
                  {...form.register("sales_qty")}
                />
              </label>
              <label className="altrex-field">
                <span>Sales Converted Quantity</span>
                <input
                  type="number"
                  step="0.01"
                  className="altrex-input"
                  placeholder="10"
                  {...form.register("sales_convert_qty")}
                />
              </label>
              <label className="altrex-field">
                <span>Selling Rate</span>
                <input
                  type="number"
                  step="0.01"
                  className="altrex-input"
                  placeholder="0.00"
                  {...form.register("sales_rate")}
                />
              </label>
              <label className="altrex-field">
                <span>Sales Converted Rate</span>
                <input
                  type="number"
                  step="0.01"
                  className="altrex-input"
                  placeholder="0.00"
                  {...form.register("sales_conv_rate")}
                />
              </label>
              <label className="altrex-field">
                <span>Sales Currency</span>
                <Select
                  className="altrex-input altrex-select"
                  {...form.register("sales_currency_id")}
                >
                  <option value="">Select Currency...</option>
                  {sortByName(currencies).map((c: any) => {
                    const id = getRecordId(
                      c,
                      "currency_id",
                      "currencyId",
                      "id",
                    );
                    return (
                      <option key={id} value={String(id)}>
                        {c.currency_code ?? c.currencyCode ?? c.name} (
                        {c.symbol ?? "₹"})
                      </option>
                    );
                  })}
                </Select>
              </label>
            </div>
          </div>

          {/* Purchase Pricing Block */}
          <div
            style={{
              background: "rgba(59,130,246,0.04)",
              padding: "1rem",
              borderRadius: "0.625rem",
              border: "1px solid rgba(59,130,246,0.2)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
                marginBottom: "0.875rem",
                fontWeight: 700,
                fontSize: "0.9375rem",
                color: "#3b82f6",
              }}
            >
              <DollarSign size={16} />
              Purchase Pricing & Setup
            </div>
            <div style={{ display: "grid", gap: "0.75rem" }}>
              <label className="altrex-field">
                <span>Purchase Quantity</span>
                <input
                  type="number"
                  step="0.01"
                  className="altrex-input"
                  placeholder="1"
                  {...form.register("purchase_qty")}
                />
              </label>
              <label className="altrex-field">
                <span>Purchase Converted Quantity</span>
                <input
                  type="number"
                  step="0.01"
                  className="altrex-input"
                  placeholder="10"
                  {...form.register("purchase_convert_qty")}
                />
              </label>
              <label className="altrex-field">
                <span>Purchase Rate</span>
                <input
                  type="number"
                  step="0.01"
                  className="altrex-input"
                  placeholder="0.00"
                  {...form.register("purchase_rate")}
                />
              </label>
              <label className="altrex-field">
                <span>Purchase Converted Rate</span>
                <input
                  type="number"
                  step="0.01"
                  className="altrex-input"
                  placeholder="0.00"
                  {...form.register("purchase_conv_rate")}
                />
              </label>
              <label className="altrex-field">
                <span>Purchase Currency</span>
                <Select
                  className="altrex-input altrex-select"
                  {...form.register("purchase_currency_id")}
                >
                  <option value="">Select Currency...</option>
                  {sortByName(currencies).map((c: any) => {
                    const id = getRecordId(
                      c,
                      "currency_id",
                      "currencyId",
                      "id",
                    );
                    return (
                      <option key={id} value={String(id)}>
                        {c.currency_code ?? c.currencyCode ?? c.name} (
                        {c.symbol ?? "₹"})
                      </option>
                    );
                  })}
                </Select>
              </label>
            </div>
          </div>
        </div>

        {/* Section 4: Tax & Status */}
        <div
          style={{
            background: "var(--altrex-raised)",
            padding: "1rem",
            borderRadius: "0.625rem",
            border: "1px solid var(--altrex-line)",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: fluidColumns(2),
              gap: FORM_GAP,
            }}
          >
            <label className="altrex-field">
              <span>Applicable Tax Type</span>
              <Select
                className="altrex-input altrex-select"
                {...form.register("tax_id")}
              >
                <option value="">Select Tax Rate...</option>
                {sortByName(taxes).map((t: any) => {
                  const id = getRecordId(t, "tax_id", "taxTypeId", "id");
                  const suffix = t.tax_type === "fixed" ? "" : "%";
                  return (
                    <option key={id} value={String(id)}>
                      {t.tax_name ?? t.taxName ?? t.name} (
                      {t.tax_percentage ?? t.percentage}
                      {suffix})
                    </option>
                  );
                })}
              </Select>
            </label>

            <label className="altrex-field">
              <span>Item Status</span>
              <Select
                className="altrex-input altrex-select"
                {...form.register("status")}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </label>
          </div>
        </div>
      </form>
    </FormSheet>
  );
}
