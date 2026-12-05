import type { Product } from "./products";
export type FeedEntry<R> = { kind: "room"; room: R } | { kind: "product"; product: Product };
/** Insert products among available rooms without changing the order of any room. */
export function mixedFeed<R extends { is_available: boolean }>(rooms: R[], products: Product[]): FeedEntry<R>[] {
  const result: FeedEntry<R>[] = [];
  const availableProducts = products.filter(p => p.is_available);
  let index = 0;
  for (const room of rooms) {
    if (!room.is_available) while (index < availableProducts.length) { const product = availableProducts[index++]; if (product) result.push({ kind: "product", product }); }
    result.push({ kind: "room", room });
    if (room.is_available && index < availableProducts.length) { const product = availableProducts[index++]; if (product) result.push({ kind: "product", product }); }
  }
  while (index < availableProducts.length) { const product = availableProducts[index++]; if (product) result.push({ kind: "product", product }); }
  return result;
}
