import { useEffect, useRef, useState } from "react";
import { Plus, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/browser";
import { PRODUCT_CATEGORIES, PRODUCT_CONDITIONS, productCoverFirst, type AdminProduct, type ProductInput } from "@/lib/products";
import { saveProduct } from "@/lib/products.functions";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";

const empty: ProductInput = { name: "", category: "Other", price_ugx: 0, expected_price: null, cover_photo: null, condition: "Good", description: "", location: "Soroti", photos: [], is_available: true, seller_name: "", seller_phone: "" };
export function ProductForm({ product, onSaved, onCancel }: { product?: AdminProduct; onSaved: () => void; onCancel: () => void }) {
  const [id] = useState(() => product?.id ?? crypto.randomUUID());
  const [values, setValues] = useState<ProductInput>(() => product ? { ...product, category: product.category as ProductInput['category'], condition: product.condition as ProductInput['condition'] } : { ...empty });
  const [urls, setUrls] = useState<Record<string, string>>(() => Object.fromEntries((product?.photos ?? []).map((p, i) => [p, product?.photo_urls[i] ?? ""])));
  const [uploading, setUploading] = useState(false); const [saving, setSaving] = useState(false);
  const uploaded = useRef<string[]>([]); const removed = useRef<string[]>([]); const saved = useRef(false); const previewUrls = useRef<string[]>([]);
  const save = useServerFn(saveProduct);
  const expectedPriceError = values.expected_price !== null && values.expected_price <= values.price_ugx ? "Original price must be greater than the selling price." : "";
  useEffect(() => () => {
    previewUrls.current.forEach(url => URL.revokeObjectURL(url));
    if (!saved.current && uploaded.current.length) void supabase.storage.from("product-photos").remove(uploaded.current);
  }, []);
  const set = <K extends keyof ProductInput>(key: K, value: ProductInput[K]) => setValues(v => ({ ...v, [key]: value }));
  const upload = async (files: FileList | null) => {
    if (!files || uploading) return;
    const list = Array.from(files);
    if (list.length + values.photos.length > 5) { toast.error("Choose up to 5 photos per product"); return; }
    if (list.some(f => !["image/jpeg", "image/png", "image/webp"].includes(f.type))) { toast.error("Use JPG, PNG or WebP photos"); return; }
    setUploading(true);
    const results = await Promise.allSettled(list.map(async file => {
      const bitmap = await createImageBitmap(file); const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d"); if (!ctx) { bitmap.close(); throw new Error("Photo could not be processed"); }
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error("Photo could not be processed")), "image/webp", .82));
      const path = `${id}/${crypto.randomUUID()}.webp`;
      const { error } = await supabase.storage.from("product-photos").upload(path, blob, { contentType: "image/webp" });
      if (error) throw new Error("Photo upload failed");
      uploaded.current.push(path);
      const url = URL.createObjectURL(blob); previewUrls.current.push(url);
      return { path, url };
    }));
    const successful = results.flatMap(r => r.status === "fulfilled" ? [r.value] : []);
    setValues(v => ({ ...v, photos: [...v.photos, ...successful.map(r => r.path)] }));
    setUrls(v => ({ ...v, ...Object.fromEntries(successful.map(r => [r.path, r.url])) }));
    if (successful.length !== list.length) toast.error("Some photos did not upload. Please retry those photos.");
    setUploading(false);
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (uploading || saving) return;
    if (expectedPriceError) { toast.error(expectedPriceError); return; }
    setSaving(true);
    try {
      await save({ data: { id, product: values } }); saved.current = true;
      if (removed.current.length) await supabase.storage.from("product-photos").remove(removed.current);
      toast.success("Product saved"); onSaved();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Product could not be saved"); } finally { setSaving(false); }
  };
  const selectClass = "h-11 w-full rounded-md border border-input bg-background px-3 text-sm";
  return <form onSubmit={submit} className="space-y-4">
    <div><Label htmlFor="product-name">Name</Label><Input id="product-name" required minLength={2} maxLength={200} value={values.name} onChange={e => set("name", e.target.value)} /></div>
    <div className="grid grid-cols-2 gap-3"><div><Label htmlFor="product-category">Category</Label><select id="product-category" className={selectClass} value={values.category} onChange={e => set("category", e.target.value as ProductInput['category'])}>{PRODUCT_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></div><div><Label htmlFor="product-condition">Condition</Label><select id="product-condition" className={selectClass} value={values.condition} onChange={e => set("condition", e.target.value as ProductInput['condition'])}>{PRODUCT_CONDITIONS.map(c => <option key={c}>{c}</option>)}</select></div></div>
    <div className="grid grid-cols-2 gap-3"><div><Label htmlFor="product-expected-price">Original price (UGX) <span className="font-normal text-muted-foreground">(optional)</span></Label><Input id="product-expected-price" type="number" inputMode="numeric" min={0} max={2147483647} step={1} value={values.expected_price ?? ""} aria-invalid={Boolean(expectedPriceError)} aria-describedby="expected-price-help" onChange={e => set("expected_price", e.target.value === "" ? null : Number(e.target.value))} />{expectedPriceError ? <p id="expected-price-help" role="alert" className="mt-1 text-sm text-destructive">{expectedPriceError}</p> : <p id="expected-price-help" className="mt-1 text-xs text-muted-foreground">Original or market price.</p>}</div><div><Label htmlFor="product-price">Selling price (UGX)</Label><Input id="product-price" type="number" inputMode="numeric" required min={0} max={2147483647} step={1} value={values.price_ugx || ""} onChange={e => set("price_ugx", Number(e.target.value))} /></div></div>
    <div><Label htmlFor="product-location">Location</Label><Input id="product-location" required maxLength={200} value={values.location} onChange={e => set("location", e.target.value)} /></div>
    <div><Label htmlFor="product-description">Short description</Label><Textarea id="product-description" maxLength={2000} value={values.description} onChange={e => set("description", e.target.value)} /></div>
    <div className="grid grid-cols-2 gap-3"><div><Label htmlFor="seller-name">Seller name (admin-only)</Label><Input id="seller-name" maxLength={200} value={values.seller_name} onChange={e => set("seller_name", e.target.value)} /></div><div><Label htmlFor="seller-phone">Seller phone (admin-only)</Label><Input id="seller-phone" type="tel" maxLength={60} value={values.seller_phone} onChange={e => set("seller_phone", e.target.value)} /></div></div>
    <div><Label htmlFor="product-status">Status</Label><select id="product-status" className={selectClass} value={values.is_available ? "available" : "sold"} onChange={e => set("is_available", e.target.value === "available")}><option value="available">Available</option><option value="sold">Sold</option></select></div>
    <div><div className="mb-2 flex items-center justify-between"><Label htmlFor="product-photos">Photos ({values.photos.length}/5)</Label><Label htmlFor="product-photos" className={uploading || values.photos.length >= 5 ? "pointer-events-none opacity-50" : "cursor-pointer"}><span className="flex min-h-11 items-center gap-1 rounded-md border border-input px-3 text-sm">{uploading ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Add photos</span></Label><input id="product-photos" className="sr-only" type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={uploading || values.photos.length >= 5} onChange={e => { void upload(e.target.files); e.target.value = ""; }} /></div>
      {values.photos.length > 1 && <p className="mb-2 text-xs text-muted-foreground">Tap a photo to use it as the cover. The first photo is used by default.</p>}
      <div className="grid grid-cols-3 gap-2">{values.photos.map((p, i) => { const isCover = productCoverFirst(values.photos, values.cover_photo)[0] === p; return <div key={p} className={`relative aspect-square overflow-hidden rounded-md bg-muted ${isCover ? "ring-2 ring-inset ring-brand-blue" : ""}`}><button type="button" className="block size-full" aria-label={`Set photo ${i + 1} as cover`} aria-pressed={isCover} onClick={() => set("cover_photo", p)}><img src={urls[p]} alt={`Product photo ${i + 1}`} className="size-full object-cover" />{isCover && <span className="absolute bottom-1 left-1 rounded-md bg-brand-blue px-2 py-0.5 text-xs font-bold text-primary-foreground">★ Cover</span>}</button><Button type="button" variant="destructive" size="icon" className="absolute right-1 top-1 z-10 size-9" disabled={uploading || saving} aria-label={`Remove photo ${i + 1}`} onClick={() => { removed.current.push(p); setValues(v => ({ ...v, photos: v.photos.filter(x => x !== p), cover_photo: v.cover_photo === p ? null : v.cover_photo })); }}><Trash2 /></Button></div>; })}</div>
    </div>
    <div className="flex gap-2"><Button type="submit" className="min-h-11" disabled={uploading || saving}>{saving && <Loader2 className="animate-spin" />} Save product</Button><Button type="button" variant="outline" className="min-h-11" disabled={uploading || saving} onClick={onCancel}>Cancel</Button></div>
  </form>;
}
