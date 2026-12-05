CREATE TABLE public.products (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK (length(name) BETWEEN 2 AND 200),
 category text NOT NULL CHECK (category IN ('Woofer/Speaker','TV','Sofa set','Deep freezer','Fridge','Bed/Mattress','Other')),
 price_ugx integer NOT NULL CHECK (price_ugx >= 0),
 condition text NOT NULL CHECK (condition IN ('Like new','Good','Fair')),
 description text NOT NULL DEFAULT '' CHECK (length(description) <= 2000),
 location text NOT NULL DEFAULT 'Soroti',
 photos text[] NOT NULL DEFAULT '{}' CHECK (cardinality(photos) <= 5),
 is_available boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.products TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT ALL ON public.products TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public available products" ON public.products FOR SELECT TO anon, authenticated USING (is_available);
CREATE POLICY "Admins manage products" ON public.products FOR ALL TO authenticated USING (private.is_admin(auth.uid())) WITH CHECK (private.is_admin(auth.uid()));
CREATE TABLE public.product_sellers (
 product_id uuid PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
 seller_name text CHECK (length(seller_name) <= 200),
 seller_phone text CHECK (length(seller_phone) <= 60)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_sellers TO authenticated;
GRANT ALL ON public.product_sellers TO service_role;
ALTER TABLE public.product_sellers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage seller contacts" ON public.product_sellers FOR ALL TO authenticated USING (private.is_admin(auth.uid())) WITH CHECK (private.is_admin(auth.uid()));
CREATE INDEX products_available_created ON public.products(is_available, created_at DESC);
CREATE TRIGGER products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
CREATE POLICY "Read available product photos" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'product-photos' AND EXISTS (SELECT 1 FROM public.products p WHERE p.is_available AND name = ANY(p.photos)));
CREATE POLICY "Admins manage product photos" ON storage.objects FOR ALL TO authenticated USING (bucket_id = 'product-photos' AND private.is_admin(auth.uid())) WITH CHECK (bucket_id = 'product-photos' AND private.is_admin(auth.uid()));