import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export const PRODUCT_CATEGORIES = ["Woofer/Speaker", "TV", "Sofa set", "Deep freezer", "Fridge", "Bed/Mattress", "Other"] as const;
export const PRODUCT_CONDITIONS = ["Like new", "Good", "Fair"] as const;
export const PRODUCT_CONTACT = "256765597471";
export type Product = Database["public"]["Tables"]["products"]["Row"];
export type AdminProduct = Product & { seller_name: string; seller_phone: string; photo_urls: string[] };
export const productInput = z.object({
  name: z.string().trim().min(2).max(200), category: z.enum(PRODUCT_CATEGORIES),
  price_ugx: z.number().int().min(0).max(2147483647), condition: z.enum(PRODUCT_CONDITIONS),
  description: z.string().trim().max(2000).default(""), location: z.string().trim().min(1).max(200).default("Soroti"),
  photos: z.array(z.string().regex(/^[a-f0-9-]+\/[a-f0-9-]+\.webp$/)).max(5).default([]),
  is_available: z.boolean().default(true), seller_name: z.string().trim().max(200).default(""), seller_phone: z.string().trim().max(60).default(""),
});
export type ProductInput = z.infer<typeof productInput>;
export const money = (price: number) => `${price.toLocaleString("en-US")} UGX`;
export function productCaption(p: Pick<Product, "name" | "price_ugx" | "location">) {
  return `*Safi Used Products*\n${p.name} · ${money(p.price_ugx)}\n*${p.location.toUpperCase()}*\nContact Safi: +${PRODUCT_CONTACT}`;
}
export function productContactUrl(p: Pick<Product, "name" | "price_ugx">) {
  return `https://wa.me/${PRODUCT_CONTACT}?text=${encodeURIComponent(`Hello Safi, I'm interested in ${p.name} at ${money(p.price_ugx)}. Is it available?`)}`;
}
export function productsAsText(products: Pick<Product, "name" | "price_ugx" | "location">[]) {
  const clean = (s: string) => s.replace(/[\r\n*]/g, " ").replace(/\s+/g, " ").trim();
  return products.map((p, i) => `${i + 1}. ${clean(p.name)}, ${money(p.price_ugx)}, *${clean(p.location).toUpperCase()}*`).join("\n");
}
export function filterProducts<T extends Product>(rows: T[], q = "", category = "", locations = "", min?: number, max?: number) {
  const areas = locations.toLowerCase().split(",").map(s => s.trim()).filter(Boolean);
  return rows.filter(p => p.is_available && (!category || p.category === category) &&
    (!q || `${p.name} ${p.description} ${p.category} ${p.location}`.toLowerCase().includes(q.toLowerCase())) &&
    (!areas.length || areas.some(a => p.location.toLowerCase().includes(a))) &&
    (min === undefined || p.price_ugx >= min) && (max === undefined || p.price_ugx <= max));
}
