import { z } from "zod";

export const itemTypeSchema = z.object({
  item_type_name: z.string().min(1, "Item type name is required"),
});

export const itemCategorySchema = z.object({
  category_name: z.string().min(1, "Category name is required"),
  parent_category_id: z.union([z.number(), z.string(), z.null()]).optional(),
});

/** Longest item description, in words. */
export const ITEM_DESCRIPTION_MAX_WORDS = 500;

export const countWords = (text: string | undefined) =>
  (text ?? "").trim().split(/\s+/).filter(Boolean).length;

export const itemSchema = z.object({
  item_name: z.string().min(1, "Item name is required"),
  item_description: z
    .string()
    .optional()
    .refine((text) => countWords(text) <= ITEM_DESCRIPTION_MAX_WORDS, {
      message: `Keep the description to ${ITEM_DESCRIPTION_MAX_WORDS} words or fewer.`,
    }),
  item_specification: z.string().optional(),
  hsn_code: z.string().optional(),
  item_type: z.union([z.number(), z.string()]).optional(),
  item_parent_category: z.union([z.number(), z.string(), z.null()]).optional(),
  item_category: z.union([z.number(), z.string(), z.null()]).optional(),

  // Units & conversion
  unit_id: z.union([z.number(), z.string()]).optional(),
  conv_unit_id: z.union([z.number(), z.string(), z.null()]).optional(),
  // Sales Pricing
  sales_qty: z.union([z.number(), z.string()]).optional(),
  sales_convert_qty: z.union([z.number(), z.string()]).optional(),
  sales_currency_id: z.union([z.number(), z.string()]).optional(),
  sales_rate: z.union([z.number(), z.string()]).optional(),
  sales_conv_rate: z.union([z.number(), z.string()]).optional(),

  // Purchase Pricing
  purchase_qty: z.union([z.number(), z.string()]).optional(),
  purchase_convert_qty: z.union([z.number(), z.string()]).optional(),
  purchase_currency_id: z.union([z.number(), z.string()]).optional(),
  purchase_rate: z.union([z.number(), z.string()]).optional(),
  purchase_conv_rate: z.union([z.number(), z.string()]).optional(),

  tax_id: z.union([z.number(), z.string()]).optional(),
  status: z.enum(["active", "inactive"]).default("active"),
});

export type ItemTypeValues = z.infer<typeof itemTypeSchema>;
export type ItemCategoryValues = z.infer<typeof itemCategorySchema>;
export type ItemValues = z.infer<typeof itemSchema>;

export type ItemType = {
  item_type_id: number;
  item_type_name: string;
  created_at?: string;
};

export type ItemCategory = {
  category_id: number;
  category_name: string;
  parent_category_id: number | null;
  created_at?: string;
};

export type Item = {
  item_id: number;
  item_name: string;
  item_code?: string;
  item_description?: string;
  item_specification?: string;
  hsn_code?: string;
  item_type?: number;
  item_parent_category?: number;
  item_category?: number;
  item_perent_category?: number;
  unit_id?: number;
  conv_unit_id?: number;
  conv_rate?: number | string;
  sales_qty?: number | string;
  sales_convert_qty?: number | string;
  sales_currency_id?: number;
  sales_rate?: number | string;
  sales_conv_rate?: number | string;
  purchase_qty?: number | string;
  purchase_convert_qty?: number | string;
  purchase_currency_id?: number;
  purchase_rate?: number | string;
  purchase_conv_rate?: number | string;
  tax_id?: number;
  status: "active" | "inactive";
  created_at?: string;
};
