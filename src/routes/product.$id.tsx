import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, MapPin, MessageCircle, ImageOff } from "lucide-react";
import { publicProducts } from "@/lib/products.functions";
import { money, productContactUrl } from "@/lib/products";
import { ProductDiscountBadge, ProductPrice } from "@/components/ProductPrice";
import { ProductShareButton } from "@/components/ProductShareButton";
import { PhotoLightbox } from "@/components/PhotoLightbox";
import { Button } from "@/components/ui/button";

const options = queryOptions({ queryKey: ["public-products"], queryFn: () => publicProducts(), staleTime: 30_000 });
export const Route = createFileRoute("/product/$id")({
  loader: async ({ context, params }) => {
    const products = await context.queryClient.fetchQuery(options);
    return { product: products.find(p => p.id === params.id) ?? null };
  },
  head: ({ loaderData }) => { const name = loaderData?.product?.name ?? "Used product"; const title = `${name} — Safi Used Products`; const description = loaderData?.product ? `${money(loaderData.product.price_ugx)} · ${loaderData.product.condition} · ${loaderData.product.location}. Contact Safi for availability.` : "Browse available second-hand products in Soroti with Safi Used Products."; return { meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }; },
  component: ProductDetail,
});
function ProductDetail() {
  const { id } = Route.useParams(); const { data } = useSuspenseQuery(options);
  const p = data.find(p => p.id === id); const [photo, setPhoto] = useState(0); const [open, setOpen] = useState(false);
  if (!p) return <main className="mx-auto max-w-3xl p-6"><Button variant="outline" asChild><Link to="/"><ArrowLeft /> Back</Link></Button><h1 className="mt-8 text-xl font-bold">Product unavailable</h1><p className="mt-2 text-muted-foreground">This product is sold or no longer available.</p></main>;
  return <main className="mx-auto min-h-screen max-w-3xl bg-background pb-8">
    <header className="flex items-center justify-between border-b border-border p-3"><Button variant="ghost" asChild><Link to="/"><ArrowLeft /> Back</Link></Button><span className="font-bold text-brand-blue">Safi Used Products</span></header>
    <div className="relative">{p.photos[photo] ? <Button variant="ghost" className="block aspect-[4/3] h-auto w-full overflow-hidden rounded-none p-0" onClick={() => setOpen(true)} aria-label={`Open ${p.name} photos`}><img src={p.photos[photo]} alt={p.name} className="size-full object-cover" /></Button> : <div className="grid aspect-[4/3] place-items-center bg-muted text-muted-foreground"><div className="text-center"><ImageOff className="mx-auto" /><p>No photo</p></div></div>}<ProductDiscountBadge product={p} className="absolute right-3 top-3" /></div>
    {p.photos.length > 1 && <div className="flex gap-2 overflow-x-auto p-3">{p.photos.map((src, i) => <Button key={i} variant="ghost" className={`size-16 shrink-0 overflow-hidden rounded-md p-0 ${i === photo ? "ring-2 ring-brand-blue" : ""}`} aria-label={`Photo ${i + 1}`} onClick={() => setPhoto(i)}><img src={src} alt={`Photo ${i + 1}`} loading="lazy" className="size-full object-cover" /></Button>)}</div>}
    <section className="space-y-3 p-4"><span className="text-xs font-semibold text-brand-green">Used Product · {p.category}</span><h1 className="break-words text-2xl font-bold">{p.name}</h1><ProductPrice product={p} priceClassName="text-2xl font-bold" showBadge={false} /><p className="text-sm text-muted-foreground">Condition: {p.condition}</p><p className="flex items-center gap-1 text-sm font-bold text-brand-blue"><MapPin className="size-4" />{p.location}</p>{p.description && <p className="whitespace-pre-wrap break-words text-sm">{p.description}</p>}<div className="flex flex-wrap gap-2"><Button asChild className="min-h-11 bg-brand-green text-action-foreground"><a href={productContactUrl(p)} target="_blank" rel="noreferrer"><MessageCircle />Contact Safi</a></Button><ProductShareButton product={p} /></div></section>
    {open && <PhotoLightbox photos={p.photos.filter(Boolean)} index={photo} alt={p.name} onIndexChange={setPhoto} onClose={() => setOpen(false)} />}
  </main>;
}
