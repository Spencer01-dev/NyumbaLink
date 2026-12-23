-- Baseline RLS. These policies are deliberately conservative.
-- Backend service-role operations bypass RLS; verify identity/ownership in API code.
-- Review and expand policies before production use.

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.landlord_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.amenities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.property_amenities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commission_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advertising_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advertisements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Authenticated users may read/update their own basic profile.
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own ON public.profiles
 FOR SELECT TO authenticated USING (id = auth.uid());
-- Profile changes are handled through trusted backend endpoints.
-- Do not grant users direct UPDATE access to profiles: otherwise a user could
-- attempt to change their own role/status to admin or landlord.

-- Public read-only reference data.
DROP POLICY IF EXISTS locations_public_read ON public.locations;
CREATE POLICY locations_public_read ON public.locations
 FOR SELECT TO anon, authenticated USING (is_active = TRUE);
DROP POLICY IF EXISTS categories_public_read ON public.property_categories;
CREATE POLICY categories_public_read ON public.property_categories
 FOR SELECT TO anon, authenticated USING (is_active = TRUE);
DROP POLICY IF EXISTS amenities_public_read ON public.amenities;
CREATE POLICY amenities_public_read ON public.amenities
 FOR SELECT TO anon, authenticated USING (TRUE);
DROP POLICY IF EXISTS packages_public_read ON public.advertising_packages;
CREATE POLICY packages_public_read ON public.advertising_packages
 FOR SELECT TO anon, authenticated USING (is_active = TRUE);

-- Public can read only published listings. Landlord/admin writes go through backend.
DROP POLICY IF EXISTS properties_public_published ON public.properties;
CREATE POLICY properties_public_published ON public.properties
 FOR SELECT TO anon, authenticated USING (status = 'published');
DROP POLICY IF EXISTS images_public_for_published ON public.property_images;
CREATE POLICY images_public_for_published ON public.property_images
 FOR SELECT TO anon, authenticated USING (
   EXISTS (SELECT 1 FROM public.properties p
           WHERE p.id = property_id AND p.status = 'published')
 );
DROP POLICY IF EXISTS property_amenities_public_read ON public.property_amenities;
CREATE POLICY property_amenities_public_read ON public.property_amenities
 FOR SELECT TO anon, authenticated USING (
   EXISTS (SELECT 1 FROM public.properties p
           WHERE p.id = property_id AND p.status = 'published')
 );

-- No direct client policies for inquiries, commissions, payments,
-- verification documents, reports, referral events or audit logs.
-- Access these through authenticated backend endpoints with ownership checks.
