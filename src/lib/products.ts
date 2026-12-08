import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export const PRODUCT_CATEGORIES = ["Woofer/Speaker", "TV", "Sofa set", "Deep freezer", "Fridge", "Bed/Mattress", "Other"] as const;
export const PRODUCT_CONDITIONS = ["Like new", "Good", "Fair"] as const;
export const PRODUCT_CONTACT = "256765597471";
export type Product = Database["public"]["Tables"]["products"]["Row"];
export type AdminProduct = Product & { seller_name: string; seller_phone: string; photo_urls: string[] };
const photoPath = z.string().regex(/^[a-f0-9-]+\/[a-f0-9-]+\.webp$/);
export const productInput = z.object({
  name: z.string().trim().min(2).max(200), category: z.enum(PRODUCT_CATEGORIES),
  price_ugx: z.number().int().min(0).max(2147483647), condition: z.enum(PRODUCT_CONDITIONS),
  expected_price: z.number().int().min(0).max(2147483647).nullable().default(null),
  cover_photo: photoPath.nullable().default(null),
  description: z.string().trim().max(2000).default(""), location: z.string().trim().min(1).max(200).default("Soroti"),
  photos: z.array(photoPath).max(5).default([]),
  is_available: z.boolean().default(true), seller_name: z.string().trim().max(200).default(""), seller_phone: z.string().trim().max(60).default(""),
}).superRefine((product, context) => {
  if (product.expected_price !== null && product.expected_price <= product.price_ugx) {
    context.addIssue({ code: "custom", path: ["expected_price"], message: "Original price must be greater than the selling price." });
  }
  if (product.cover_photo !== null && !product.photos.includes(product.cover_photo)) {
    context.addIssue({ code: "custom", path: ["cover_photo"], message: "Choose a cover from the uploaded product photos." });
  }
});
export type ProductInput = z.infer<typeof productInput>;
export type ProductPricing = Pick<Product, "price_ugx" | "expected_price">;
export const money = (price: number) => `${price.toLocaleString("en-US")} UGX`;
export const ugxMoney = (price: number) => `UGX ${price.toLocaleString("en-US")}`;
export function productSavings(p: ProductPricing) {
  if (p.expected_price === null || p.expected_price <= p.price_ugx || p.expected_price <= 0) return null;
  return Math.round((p.expected_price - p.price_ugx) / p.expected_price * 100);
}
export function productSharePrice(p: ProductPricing) {
  const savings = productSavings(p);
  if (savings === null || p.expected_price === null) return money(p.price_ugx);
  return `Was ${ugxMoney(p.expected_price)} → Now ${ugxMoney(p.price_ugx)} (Save ${savings}%)`;
}
export function productCoverFirst(photos: string[], coverPhoto?: string | null) {
  const cover = coverPhoto && photos.includes(coverPhoto) ? coverPhoto : photos[0];
  return cover ? [cover, ...photos.filter(photo => photo !== cover)] : [];
}
export function productCaption(p: Pick<Product, "name" | "price_ugx" | "expected_price" | "location">) {
  return `*Safi Used Products*\n${p.name} · ${productSharePrice(p)}\n*${p.location.toUpperCase()}*\nContact Safi: +${PRODUCT_CONTACT}`;
}
export function productContactUrl(p: Pick<Product, "name" | "price_ugx" | "expected_price">) {
  const price = productSavings(p) === null ? `at ${money(p.price_ugx)}` : `— ${productSharePrice(p)}`;
  return `https://wa.me/${PRODUCT_CONTACT}?text=${encodeURIComponent(`Hello Safi, I'm interested in ${p.name} ${price}. Is it available?`)}`;
}
export function productsAsText(products: Pick<Product, "name" | "price_ugx" | "expected_price" | "location">[]) {
  const clean = (s: string) => s.replace(/[\r\n*]/g, " ").replace(/\s+/g, " ").trim();
  return products.map((p, i) => {
    const price = productSavings(p) === null ? `, ${money(p.price_ugx)}` : ` - ${productSharePrice(p)}`;
    return `${i + 1}. ${clean(p.name)}${price}, *${clean(p.location).toUpperCase()}*`;
  }).join("\n");
}
export function filterProducts<T extends Product>(rows: T[], q = "", category = "", locations = "", min?: number, max?: number) {
  const areas = locations.toLowerCase().split(",").map(s => s.trim()).filter(Boolean);
  return rows.filter(p => p.is_available && (!category || p.category === category) &&
    (!q || `${p.name} ${p.description} ${p.category} ${p.location}`.toLowerCase().includes(q.toLowerCase())) &&
    (!areas.length || areas.some(a => p.location.toLowerCase().includes(a))) &&
    (min === undefined || p.price_ugx >= min) && (max === undefined || p.price_ugx <= max));
}
