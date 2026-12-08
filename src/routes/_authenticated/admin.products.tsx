import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Check, Copy, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adminProducts, deleteProduct, productStatus } from "@/lib/products.functions";
import { productCoverFirst, productsAsText, type AdminProduct } from "@/lib/products";
import { ProductForm } from "@/components/ProductForm";
import { ProductPrice } from "@/components/ProductPrice";
import { ProductShareButton } from "@/components/ProductShareButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

const options = queryOptions({ queryKey: ["admin-products"], queryFn: () => adminProducts() });
const coverFirstUrls = (p: AdminProduct) => productCoverFirst(p.photos, p.cover_photo).map(path => p.photo_urls[p.photos.indexOf(path)] ?? "");
export const Route = createFileRoute("/_authenticated/admin/products")({
  loader: ({ context }) => context.queryClient.ensureQueryData(options),
  head: () => ({ meta: [{ title: "Products — SafiRooms Admin" }, { name: "description", content: "Manage Safi Used Products, photos, availability and private seller contacts." }, { property: "og:title", content: "Products — SafiRooms Admin" }, { property: "og:description", content: "Secure product management for Safi Used Products." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Products,
});
function Products() {
  const { data } = useSuspenseQuery(options); const qc = useQueryClient();
  const [q, setQ] = useState(""); const [status, setStatus] = useState("available");
  const [editing, setEditing] = useState<AdminProduct | "new" | null>(null); const [selected, setSelected] = useState<string[]>([]); const [pending, setPending] = useState(false);
  const remove = useServerFn(deleteProduct); const changeStatus = useServerFn(productStatus);
  const rows = data.filter(p => (status === "available" ? p.is_available : !p.is_available) && `${p.name} ${p.location} ${p.category}`.toLowerCase().includes(q.toLowerCase()));
  const selectedRows = rows.filter(p => selected.includes(p.id));
  const refresh = async () => { await Promise.all([qc.invalidateQueries({ queryKey: ["admin-products"] }), qc.invalidateQueries({ queryKey: ["public-products"] })]); };
  const action = async (run: () => Promise<unknown>) => { setPending(true); try { await run(); await refresh(); } catch (e) { toast.error(e instanceof Error ? e.message : "Action failed"); } finally { setPending(false); } };
  return <section className="pb-6">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h1 className="text-xl font-bold">Safi Used Products</h1><Button className="min-h-11" onClick={() => setEditing("new")}><Plus /> New product</Button></div>
    <div className="mb-3 flex flex-wrap gap-2"><div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input className="h-11 pl-9" type="search" placeholder="Search products…" aria-label="Search products" value={q} onChange={e => setQ(e.target.value)} /></div><div className="flex gap-1">{["available", "sold"].map(s => <Button key={s} className="min-h-11" variant={s === status ? "default" : "outline"} onClick={() => { setStatus(s); setSelected([]); }}>{s === "available" ? "Available" : "Sold"}</Button>)}</div></div>
    <div className="mb-3 flex flex-wrap items-center gap-3"><label className="flex min-h-11 items-center gap-2 text-sm"><Checkbox aria-label="Select all products" checked={rows.length > 0 && selectedRows.length === rows.length} onCheckedChange={checked => setSelected(checked ? rows.map(p => p.id) : [])} />Select all</label><Button variant="outline" className="min-h-11" disabled={!selectedRows.length} onClick={async () => { try { await navigator.clipboard.writeText(productsAsText(selectedRows)); toast.success(`${selectedRows.length} products copied`); } catch { toast.error("Copy failed. Please allow clipboard access."); } }}><Copy /> Share all as text ({selectedRows.length})</Button></div>
    {!rows.length && <p className="py-12 text-center text-sm text-muted-foreground">No {status} products{q ? " match your search" : " yet"}.</p>}
    <div className="space-y-2">{rows.map(p => <article key={p.id} data-product-id={p.id} className="flex gap-3 rounded-lg bg-card p-3 ring-1 ring-border">
      <Checkbox className="mt-1 shrink-0" aria-label={`Select ${p.name}`} checked={selected.includes(p.id)} onCheckedChange={c => setSelected(ids => c ? [...ids, p.id] : ids.filter(id => id !== p.id))} />
      <div className="min-w-0 flex-1"><div className="flex gap-3">{coverFirstUrls(p)[0] ? <img src={coverFirstUrls(p)[0]} alt={p.name} className="size-20 shrink-0 rounded-md object-cover" loading="lazy" /> : <div className="grid size-20 shrink-0 place-items-center rounded-md bg-muted text-xs text-muted-foreground">No photo</div>}<div className="min-w-0"><h2 className="break-words font-semibold">{p.name}</h2><ProductPrice product={p} priceClassName="text-sm font-bold" /><p className="text-xs text-muted-foreground">{p.category} · {p.condition}</p><p className="text-sm font-bold text-brand-blue">{p.location}</p></div></div>
      <div className="mt-3 flex flex-wrap gap-2"><Button variant="outline" className="min-h-11" onClick={() => setEditing(p)}><Pencil /> Edit</Button>{p.is_available && <Button variant="outline" className="min-h-11" asChild><Link to="/product/$id" params={{ id: p.id }}>View</Link></Button>}<ProductShareButton product={{ ...p, photos: coverFirstUrls(p) }} /><Button variant="outline" className="min-h-11" disabled={pending} onClick={() => action(() => changeStatus({ data: { id: p.id, available: !p.is_available } }))}><Check />{p.is_available ? "Mark sold" : "Make available"}</Button><Button variant="destructive" size="icon" className="size-11" aria-label={`Delete ${p.name}`} disabled={pending} onClick={() => { if (window.confirm(`Delete ${p.name}?`)) void action(() => remove({ data: { id: p.id } })); }}><Trash2 /></Button></div></div>
    </article>)}</div>
    <Dialog open={editing !== null} onOpenChange={open => { if (!open) setEditing(null); }}><DialogContent className="max-h-[90dvh] w-[calc(100%_-_2rem)] overflow-y-auto rounded-lg p-4"><DialogTitle>{editing === "new" ? "New product" : "Edit product"}</DialogTitle><DialogDescription>Product details</DialogDescription>{editing && <ProductForm key={editing === "new" ? "new" : editing.id} {...(editing !== "new" ? { product: editing } : {})} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); void refresh(); }} />}</DialogContent></Dialog>
  </section>;
}
