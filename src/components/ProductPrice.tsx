import { money, productSavings, ugxMoney, type ProductPricing } from "@/lib/products";

export function ProductPrice({ product, priceClassName = "text-lg font-bold" }: { product: ProductPricing; priceClassName?: string }) {
  const savings = productSavings(product);
  if (savings === null || product.expected_price === null) return <p className={`mt-1 ${priceClassName}`}>{money(product.price_ugx)}</p>;
  return <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
    <span className="text-sm text-muted-foreground line-through">{ugxMoney(product.expected_price)}</span>
    <span className={priceClassName}>{ugxMoney(product.price_ugx)}</span>
    <span className="rounded-md bg-brand-green px-2 py-0.5 text-xs font-bold text-action-foreground">Save {savings}%</span>
  </div>;
}
