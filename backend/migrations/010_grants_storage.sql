-- Supabase no longer grants API access to new tables automatically.
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
GRANT SELECT ON public.locations, public.property_categories, public.amenities,
  public.advertising_packages, public.properties, public.property_images,
  public.property_amenities TO anon, authenticated;
GRANT SELECT ON public.profiles TO authenticated;

-- Private buckets. No browser policies yet, so only the backend can access them.
INSERT INTO storage.buckets (id, name, public) VALUES
  ('property-media', 'property-media', FALSE),
  ('verification-documents', 'verification-documents', FALSE)
ON CONFLICT (id) DO NOTHING;
