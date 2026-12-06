DROP POLICY IF EXISTS "Anyone can read listing photos" ON storage.objects;
CREATE POLICY "Read photos of public listings" ON storage.objects FOR SELECT TO anon, authenticated
USING (bucket_id = 'listing-photos' AND (
  EXISTS (SELECT 1 FROM public.listings l WHERE l.is_archived = false AND storage.objects.name = ANY (l.photos))
  OR private.is_admin(auth.uid())
));
DROP POLICY IF EXISTS "Read available product photos" ON storage.objects;
CREATE POLICY "Read available product photos" ON storage.objects FOR SELECT TO anon, authenticated
USING (bucket_id = 'product-photos' AND EXISTS (SELECT 1 FROM public.products p WHERE p.is_available AND storage.objects.name = ANY (p.photos)));