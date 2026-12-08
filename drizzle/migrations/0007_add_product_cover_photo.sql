ALTER TABLE public.products
  ADD COLUMN cover_photo text;

COMMENT ON COLUMN public.products.cover_photo IS 'Optional storage path of the selected product cover; must reference a path in photos. Empty uses the first photo.';