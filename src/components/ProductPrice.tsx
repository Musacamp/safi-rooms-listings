import { money, productSavings, ugxMoney, type ProductPricing } from "@/lib/products";

export function ProductDiscountBadge({ product, className = "" }: { product: ProductPricing; className?: string }) {
  const savings = productSavings(product);
  if (savings === null) return null;
  return <span className={`rounded-full bg-brand-green px-3 py-1 text-xs font-extrabold text-action-foreground shadow-sm ${className}`}>Save {savings}%</span>;
}

export function ProductPrice({ product, priceClassName = "text-lg font-bold", showBadge = true }: { product: ProductPricing; priceClassName?: string; showBadge?: boolean }) {
  const savings = productSavings(product);
  if (savings === null || product.expected_price === null) return <p className={`mt-1 ${priceClassName}`}>{money(product.price_ugx)}</p>;
  return <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
    <span className="text-sm text-muted-foreground line-through">{ugxMoney(product.expected_price)}</span>
    <span className={priceClassName}>{ugxMoney(product.price_ugx)}</span>
    {showBadge && <ProductDiscountBadge product={product} />}
  </div>;
}
