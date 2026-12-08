import { Link } from "@tanstack/react-router";
import { ImageOff, MapPin } from "lucide-react";
import { type Product } from "@/lib/products";
import { ProductDiscountBadge, ProductPrice } from "./ProductPrice";
import { ProductShareButton } from "./ProductShareButton";

export function ProductCard({ product }: { product: Product }) {
  return <article className="overflow-hidden rounded-lg bg-card ring-1 ring-border" data-product-id={product.id}>
    <Link to="/product/$id" params={{ id: product.id }} className="block">
      <div className="relative aspect-[4/3] bg-muted">
        {product.photos[0] ? <img src={product.photos[0]} alt={product.name} loading="lazy" className="size-full object-cover" /> : <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground"><ImageOff /><span className="text-sm">No photo</span></div>}
        <span className="absolute left-2 top-2 rounded-md bg-brand-blue px-2 py-1 text-xs font-semibold text-primary-foreground">Used Product</span>
        <ProductDiscountBadge product={product} className="absolute right-2 top-2" />
      </div>
      <div className="p-3"><h3 className="break-words font-semibold">{product.name}</h3><ProductPrice product={product} showBadge={false} /><p className="mt-1 text-sm text-muted-foreground">{product.condition} · {product.category}</p><p className="mt-1 flex items-center gap-1 text-sm font-bold text-brand-blue"><MapPin className="size-4 shrink-0" />{product.location}</p></div>
    </Link>
    <div className="px-3 pb-3"><ProductShareButton product={product} /></div>
  </article>;
}
