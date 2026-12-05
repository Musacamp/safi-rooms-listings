import { createFileRoute, Link, useRouter, useHydrated, type ErrorComponentProps } from "@tanstack/react-router";
import {
  useQuery,
  useSuspenseInfiniteQuery,
  infiniteQueryOptions,
} from "@tanstack/react-query";
import { queryOptions } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { ShieldCheck, Phone, MessageCircle, Lock, Loader2, RefreshCw } from "lucide-react";
import { getFeaturedListings, getPublicStats, listListings } from "@/lib/listings.functions";
import { logSiteVisitOnce } from "@/lib/track";
import { ListingCard } from "@/components/ListingCard";
import { FeaturedCard } from "@/components/FeaturedCard";
import { FilterBar, RoomTypeTabs } from "@/components/FilterBar";
import { ThemeToggle } from "@/components/ThemeToggle";
import { CONTACT_PHONE_DISPLAY, PRICE_BANDS, TEL_URL, WHATSAPP_URL } from "@/lib/constants";
import markAsset from "@/assets/safirooms-mark.png.asset.json";
import { EdgeSwipeNav } from "@/components/EdgeSwipeNav";
import { logSearch } from "@/lib/search-log";
import { publicProducts } from "@/lib/products.functions";
import { filterProducts, PRODUCT_CATEGORIES } from "@/lib/products";
import { mixedFeed } from "@/lib/mixed-feed";
import { ProductCard } from "@/components/ProductCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const searchSchema = z.object({
  content: z.enum(["all", "rooms", "products"]).optional(),
  productCategory: z.enum(PRODUCT_CATEGORIES).optional(),
  type: z.string().optional(),
  q: z.string().optional(),
  loc: z.string().optional(),
  band: z.string().optional(),
  am: z.string().optional(),
  avail: z.string().optional(),
  verified: z.boolean().optional(),
  recent: z.boolean().optional(),
  min: z.number().optional(),
  max: z.number().optional(),
});

type HomeSearch = z.infer<typeof searchSchema>;

const PAGE = 20;
const productsOpts = queryOptions({ queryKey: ["public-products"], queryFn: () => publicProducts(), staleTime: 30_000, refetchInterval: 30_000 });

function toFilters(s: HomeSearch) {
  const band = PRICE_BANDS.find((b) => b.key === s.band);
  return {
    type: s.type,
    q: s.q,
    locations: s.loc ? s.loc.split(",").filter(Boolean) : undefined,
    amenities: s.am ? s.am.split(",").filter(Boolean) : undefined,
    verified: s.verified,
    recent: s.recent,
    available: s.avail === "available" ? true : s.avail === "occupied" ? false : undefined,
    min: band?.min ?? s.min,
    max: band?.max ?? s.max,
  };
}

const featuredOpts = queryOptions({
  queryKey: ["featured"],
  queryFn: () => getFeaturedListings(),
});
const statsOpts = queryOptions({
  queryKey: ["stats"],
  queryFn: () => getPublicStats(),
});
const listingsOpts = (params: HomeSearch) => {
  const filters = toFilters(params);
  return infiniteQueryOptions({
    queryKey: ["listings", filters],
    queryFn: ({ pageParam }) =>
      listListings({ data: { ...filters, limit: PAGE, offset: pageParam as number } }),
    initialPageParam: 0,
    getNextPageParam: (last, all) =>
      last.length < PAGE ? undefined : all.reduce((n, p) => n + p.length, 0),
    staleTime: 30_000,
  });
};

function HomeError({ error: rawError, reset }: ErrorComponentProps) {
  const error = rawError instanceof Error ? rawError : new Error(String(rawError));
  console.error(error);
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-6">
      <div className="max-w-sm text-center">
        <h1 className="text-base font-bold text-foreground">Listings didn’t load</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          We couldn’t reach the listings service just now. You can retry, or call us directly.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-blue px-4 py-2.5 text-sm font-semibold text-white"
          >
            <RefreshCw className="size-4" /> Retry
          </button>
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-green px-4 py-2.5 text-sm font-semibold text-white"
          >
            <MessageCircle className="size-4" /> WhatsApp {CONTACT_PHONE_DISPLAY}
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/")({
  validateSearch: (s) => searchSchema.parse(s),
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    // Prefetch only: a backend hiccup must not fail the route. The component
    // refetches and surfaces a retry state instead of a fatal error screen.
    try {
      // Awaited so SSR markup and the dehydrated cache agree (no hydration mismatch).
      await Promise.all([
        context.queryClient.ensureQueryData(featuredOpts).catch(() => undefined),
        context.queryClient.ensureQueryData(statsOpts).catch(() => undefined),
        context.queryClient.ensureQueryData(productsOpts).catch(() => undefined),
        context.queryClient.ensureInfiniteQueryData(listingsOpts(deps)),
      ]);
    } catch (error) {
      console.error(error);
    }
  },
  errorComponent: HomeError,
  head: () => ({
    meta: [
      { title: "SafiRooms — Rooms & Rentals in Uganda" },
      {
        name: "description",
        content:
          "Browse trusted rental listings across Uganda. Filter by property type, area, and rent. Call or WhatsApp to book instantly.",
      },
      { property: "og:title", content: "SafiRooms — Rooms & Rentals in Uganda" },
      {
        property: "og:description",
        content:
          "Browse trusted rental listings across Uganda. Filter by property type, area, and rent. Call or WhatsApp to book instantly.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  // Type-only assertion: recent @tanstack/router versions lose the inferred
  // search type through createFileRoute; runtime behavior is unchanged.
  const search = Route.useSearch() as HomeSearch;
  const navigate = Route.useNavigate();
  const content = search.content ?? "all";
  const [productLimit, setProductLimit] = useState(PAGE);
  const { data: products = [], isError: productError, refetch: retryProducts } = useQuery(productsOpts);
  // Non-essential sections: a failure here renders them empty instead of
  // taking the whole page down.
  const hydrated = useHydrated();
  const { data: featured = [] } = useQuery(featuredOpts);
  const { data: stats } = useQuery(statsOpts);
  const infinite = useSuspenseInfiniteQuery(listingsOpts(search));
  const sentinel = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    logSiteVisitOnce();
  }, []);

  useEffect(() => {
    logSearch({ term: search.q, location: search.loc, room_type: search.type });
  }, [search.q, search.loc, search.type]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) {
        setProductLimit(limit => limit + PAGE);
        if (content !== "products" && infinite.hasNextPage && !infinite.isFetchingNextPage) infinite.fetchNextPage();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [content, productLimit, infinite.hasNextPage, infinite.isFetchingNextPage, infinite.fetchNextPage]);

  const rows = useMemo(() => infinite.data?.pages.flat() ?? [], [infinite.data]);
  const band = PRICE_BANDS.find(b => b.key === search.band);
  const productRows = filterProducts(products, search.q, content === "products" ? search.productCategory : "", search.loc, band?.min ?? search.min, band?.max ?? search.max);
  const visibleProducts = productRows.slice(0, productLimit);
  const entries = mixedFeed(content === "products" ? [] : rows, content === "rooms" ? [] : visibleProducts);
  const hasMore = (content !== "products" && infinite.hasNextPage) || (content !== "rooms" && productRows.length > productLimit);

  return (
    <div className="min-h-screen bg-surface pb-24">
      <header className="sticky top-0 z-20 h-16 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto grid h-full max-w-3xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-3 sm:flex sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <img
                src={markAsset.url}
                alt="SafiRooms logo"
                className="size-9 shrink-0 object-contain"
              />
              <div className="relative min-w-0">
                <img
                  src={markAsset.url}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute -left-2 -top-2 h-12 w-auto opacity-15 dark:opacity-25"
                />
                <div className="relative truncate text-base font-bold text-foreground">
                  SafiRooms
                </div>
                <div className="relative flex items-center gap-1 text-[10px] font-medium text-brand-green">
                  <ShieldCheck className="size-3" /> Safi Verified rentals
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              to="/admin"
              aria-label="Admin sign in"
              className="inline-flex items-center gap-1 rounded-lg bg-secondary px-2.5 py-1.5 text-xs font-medium text-secondary-foreground ring-1 ring-border"
            >
              <Lock className="size-3.5" /> Admin
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-3xl">
        <section className="px-4 pt-4">
          <div className="rounded-2xl bg-gradient-to-br from-brand-blue to-brand-blue/80 p-4 text-white">
            <h1 className="text-lg font-bold leading-tight">Find your next home in Uganda</h1>
            <p className="mt-1 text-xs text-white/80" suppressHydrationWarning>
              {stats
                ? `${stats.total} listings · ${stats.available} available now`
                : "Verified rooms, apartments and property"}
            </p>

            <div className="mt-3 flex gap-2">
              <a
                href={TEL_URL}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/15 px-3 py-2 text-xs font-medium text-white backdrop-blur"
              >
                <Phone className="size-3.5" /> {CONTACT_PHONE_DISPLAY}
              </a>
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noreferrer"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-green px-3 py-2 text-xs font-semibold text-white"
              >
                <MessageCircle className="size-3.5" /> WhatsApp
              </a>
            </div>
          </div>
        </section>

        <div className="flex gap-2 overflow-x-auto px-3 pt-3 no-scrollbar">
          {([{ key: "all", label: "All" }, { key: "rooms", label: "Rooms" }, { key: "products", label: "Used Products" }] as const).map(tab => <Button key={tab.key} variant={content === tab.key ? "default" : "outline"} className="min-h-11 shrink-0" aria-pressed={content === tab.key} onClick={() => navigate({ search: prev => ({ ...prev, content: tab.key }) })}>{tab.label}</Button>)}
        </div>
        {content === "products" ? <div className="space-y-2 px-3 py-3"><Input type="search" aria-label="Search used products" placeholder="Search used products…" value={search.q ?? ""} onChange={e => navigate({ search: prev => ({ ...prev, q: e.target.value || undefined }) })} /><select aria-label="Product category" className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm" value={search.productCategory ?? ""} onChange={e => navigate({ search: prev => ({ ...prev, productCategory: e.target.value ? PRODUCT_CATEGORIES.find(c => c === e.target.value) : undefined }) })}><option value="">All categories</option>{PRODUCT_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></div> : <><FilterBar /><RoomTypeTabs /></>}

        {content !== "products" && hydrated && featured.length > 0 && !search.type && !search.q && !search.recent && (
          <section className="mb-3">
            <div className="mb-2 flex items-center justify-between px-4">
              <h2 className="text-sm font-semibold text-foreground">Featured</h2>
              <span className="text-[10px] text-muted-foreground">Handpicked by our team</span>
            </div>
            <div className="flex gap-3 overflow-x-auto px-4 pb-3 no-scrollbar">
              {featured.map((l) => (
                <FeaturedCard key={l.id} listing={l} />
              ))}
            </div>
          </section>
        )}

        <section id="public-listings" className="scroll-mt-32 px-3 pt-2">
          <div className="mb-1.5 flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-foreground">
              {search.recent ? "Newly added · " : ""}
              {entries.length}
              {hasMore ? "+" : ""} {entries.length === 1 ? "listing" : "listings"}
            </h2>
          </div>
          {productError && content !== "rooms" && <div role="alert" className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">Products could not load.<Button variant="outline" onClick={() => retryProducts()}>Retry products</Button></div>}
          {entries.length === 0 && !infinite.isFetching ? (
            <div className="rounded-xl bg-card p-8 text-center ring-1 ring-border">
              <p className="text-[13px] text-muted-foreground">
                No listings match your filters. Try clearing them.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {entries.map((entry) => (
                entry.kind === "room" ? <ListingCard key={`room-${entry.room.id}`} listing={entry.room} /> : <ProductCard key={`product-${entry.product.id}`} product={entry.product} />
              ))}
            </div>
          )}
          <div ref={sentinel} className="h-8" />
          {content !== "products" && infinite.isFetchingNextPage && (
            <div className="grid place-items-center py-2 text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
            </div>
          )}
        </section>
      </div>

      <EdgeSwipeNav direction="toAdmin" />

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 px-4 py-2 backdrop-blur sm:hidden">
        <div className="mx-auto flex max-w-3xl gap-2">
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-green px-3 py-2.5 text-sm font-semibold text-white"
          >
            <MessageCircle className="size-4" /> WhatsApp
          </a>
          <a
            href={TEL_URL}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-action px-3 py-2.5 text-sm font-semibold text-white"
          >
            <Phone className="size-4" /> Call agent
          </a>
        </div>
      </div>
    </div>
  );
}
