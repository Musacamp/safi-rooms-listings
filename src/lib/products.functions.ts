import { createServerFn } from "@tanstack/react-start";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { productCoverFirst, productInput, type Product } from "./products";

async function assertAdmin(sb: SupabaseClient<Database>, userId: string) {
  const { data, error } = await sb.from("admins").select("user_id").eq("user_id", userId).maybeSingle();
  if (error || !data) throw new Error("Admin access required");
}
async function photoUrls(sb: SupabaseClient<Database>, photos: string[]) {
  if (!photos.length) return [];
  const { data, error } = await sb.storage.from("product-photos").createSignedUrls(photos, 3600);
  if (error) return [];
  const browserBase = import.meta.env.VITE_SUPABASE_URL;
  return (data ?? []).map(p => {
    if (!p.signedUrl) return "";
    if (!browserBase) return p.signedUrl;
    const parsed = new URL(p.signedUrl);
    return `${browserBase}${parsed.pathname}${parsed.search}`;
  });
}
export const publicProducts = createServerFn({ method: "GET" }).handler(async () => {
  const url = process.env['SUPABASE_URL'];
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) throw new Error("Products are temporarily unavailable");
  const sb = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => {
    const headers = new Headers(init?.headers);
    if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
    headers.set("apikey", key);
    return fetch(input, { ...init, headers });
  } } });
  const rows: Product[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await sb.from("products").select("*").eq("is_available", true).order("created_at", { ascending: false }).order("id").range(offset, offset + 499);
    if (error) throw new Error("Products could not be loaded");
    rows.push(...(data ?? []));
    if (!data || data.length < 500) break;
  }
  return Promise.all(rows.map(async p => ({ ...p, photos: await photoUrls(sb, productCoverFirst(p.photos, p.cover_photo)) })));
});
export const adminProducts = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await assertAdmin(context.supabase, context.userId);
  const { data, error } = await context.supabase.from("products").select("*, product_sellers(seller_name,seller_phone)").order("created_at", { ascending: false });
  if (error) throw new Error("Products could not be loaded");
  return Promise.all((data ?? []).map(async ({ product_sellers, ...p }) => ({ ...p, seller_name: product_sellers?.seller_name ?? "", seller_phone: product_sellers?.seller_phone ?? "", photo_urls: await photoUrls(context.supabase, p.photos) })));
});
export const saveProduct = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => z.object({ id: z.string().uuid(), product: productInput }).parse(input)).handler(async ({ context, data }) => {
  await assertAdmin(context.supabase, context.userId);
  const { seller_name, seller_phone, ...product } = data.product;
  const { error } = await context.supabase.from("products").upsert({ id: data.id, ...product });
  if (error) throw new Error("Product could not be saved");
  const { error: contactError } = await context.supabase.from("product_sellers").upsert({ product_id: data.id, seller_name, seller_phone });
  if (contactError) throw new Error("Product saved, but seller contact could not be saved. Please retry.");
  return { id: data.id };
});
export const productStatus = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => z.object({ id: z.string().uuid(), available: z.boolean() }).parse(input)).handler(async ({ context, data }) => {
  await assertAdmin(context.supabase, context.userId);
  const { error } = await context.supabase.from("products").update({ is_available: data.available }).eq("id", data.id);
  if (error) throw new Error("Status could not be updated");
  return { ok: true };
});
export const deleteProduct = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input)).handler(async ({ context, data }) => {
  await assertAdmin(context.supabase, context.userId);
  const { data: product, error: readError } = await context.supabase.from("products").select("photos").eq("id", data.id).single();
  if (readError) throw new Error("Product could not be found");
  const { error } = await context.supabase.from("products").delete().eq("id", data.id);
  if (error) throw new Error("Product could not be deleted");
  if (product.photos.length) await context.supabase.storage.from("product-photos").remove(product.photos);
  return { ok: true };
});
