ALTER TABLE public.products
  ADD COLUMN expected_price numeric;

COMMENT ON COLUMN public.products.expected_price IS 'Optional original or market price in UGX; when present, should be greater than price_ugx.';