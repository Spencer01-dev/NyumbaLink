-- NyumbaLink database setup. Paste this whole file into the Supabase SQL Editor and Run.
BEGIN;

-- ===== 001_core.sql =====
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('tenant','landlord','admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE public.account_status AS ENUM ('active','suspended','pending');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(20) UNIQUE,
  email VARCHAR(255),
  role public.user_role NOT NULL DEFAULT 'tenant',
  status public.account_status NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.landlord_profiles (
  id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  business_name VARCHAR(180),
  verification_status VARCHAR(30) NOT NULL DEFAULT 'unverified',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.tenant_profiles (
  id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  preferred_location TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  county VARCHAR(100) NOT NULL,
  town VARCHAR(100) NOT NULL,
  estate VARCHAR(150),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.property_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) UNIQUE NOT NULL,
  slug VARCHAR(120) UNIQUE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);


-- ===== 002_properties.sql =====
DO $$ BEGIN
  CREATE TYPE public.property_status AS ENUM ('draft','pending','published','rejected','occupied','archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.properties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  landlord_id UUID NOT NULL REFERENCES public.landlord_profiles(id),
  location_id UUID NOT NULL REFERENCES public.locations(id),
  category_id UUID NOT NULL REFERENCES public.property_categories(id),
  property_code VARCHAR(40) UNIQUE NOT NULL,
  title VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  monthly_rent NUMERIC(12,2) NOT NULL CHECK (monthly_rent > 0),
  deposit_amount NUMERIC(12,2) CHECK (deposit_amount IS NULL OR deposit_amount >= 0),
  bedrooms SMALLINT NOT NULL DEFAULT 0 CHECK (bedrooms >= 0),
  bathrooms SMALLINT NOT NULL DEFAULT 1 CHECK (bathrooms >= 0),
  address_description TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  furnished BOOLEAN NOT NULL DEFAULT FALSE,
  parking_available BOOLEAN NOT NULL DEFAULT FALSE,
  status public.property_status NOT NULL DEFAULT 'draft',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.property_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  alt_text TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_cover BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.amenities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) UNIQUE NOT NULL
);
CREATE TABLE IF NOT EXISTS public.property_amenities (
  property_id UUID REFERENCES public.properties(id) ON DELETE CASCADE,
  amenity_id UUID REFERENCES public.amenities(id) ON DELETE CASCADE,
  PRIMARY KEY(property_id, amenity_id)
);
CREATE INDEX IF NOT EXISTS idx_properties_location ON public.properties(location_id);
CREATE INDEX IF NOT EXISTS idx_properties_category ON public.properties(category_id);
CREATE INDEX IF NOT EXISTS idx_properties_rent ON public.properties(monthly_rent);
CREATE INDEX IF NOT EXISTS idx_properties_status ON public.properties(status);
CREATE INDEX IF NOT EXISTS idx_properties_landlord ON public.properties(landlord_id);


-- ===== 003_inquiries_referrals.sql =====
DO $$ BEGIN
 CREATE TYPE public.inquiry_status AS ENUM
 ('new','contacted','viewing_scheduled','viewing_completed','rented','not_interested','cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.inquiries (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 property_id UUID NOT NULL REFERENCES public.properties(id),
 tenant_id UUID REFERENCES public.tenant_profiles(id),
 tenant_name VARCHAR(150) NOT NULL,
 tenant_phone VARCHAR(20) NOT NULL,
 message TEXT,
 referral_code VARCHAR(60) UNIQUE NOT NULL,
 source VARCHAR(30) NOT NULL DEFAULT 'website',
 status public.inquiry_status NOT NULL DEFAULT 'new',
 landlord_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
 rented_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.referral_events (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 property_id UUID NOT NULL REFERENCES public.properties(id),
 inquiry_id UUID REFERENCES public.inquiries(id),
 event_type VARCHAR(40) NOT NULL,
 session_id UUID,
 source VARCHAR(40),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_inquiries_property ON public.inquiries(property_id);
CREATE INDEX IF NOT EXISTS idx_inquiries_status ON public.inquiries(status);
CREATE INDEX IF NOT EXISTS idx_referral_inquiry ON public.referral_events(inquiry_id);


-- ===== 004_commissions.sql =====
CREATE TABLE IF NOT EXISTS public.commission_rules (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 landlord_id UUID NOT NULL REFERENCES public.landlord_profiles(id),
 rate_percent NUMERIC(5,2) NOT NULL CHECK(rate_percent > 0 AND rate_percent <= 100),
 effective_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 effective_until TIMESTAMPTZ,
 agreement_status VARCHAR(30) NOT NULL DEFAULT 'pending',
 created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.commissions (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 inquiry_id UUID UNIQUE NOT NULL REFERENCES public.inquiries(id),
 landlord_id UUID NOT NULL REFERENCES public.landlord_profiles(id),
 rental_amount NUMERIC(12,2) NOT NULL CHECK(rental_amount > 0),
 agreed_rate NUMERIC(5,2) NOT NULL CHECK(agreed_rate > 0 AND agreed_rate <= 100),
 commission_amount NUMERIC(12,2) NOT NULL CHECK(commission_amount >= 0),
 status VARCHAR(30) NOT NULL DEFAULT 'pending',
 due_date DATE,
 paid_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_commissions_landlord ON public.commissions(landlord_id);
CREATE INDEX IF NOT EXISTS idx_commissions_status ON public.commissions(status);


-- ===== 005_advertising_payments.sql =====
CREATE TABLE IF NOT EXISTS public.advertising_packages (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 name VARCHAR(100) NOT NULL,
 duration_days INTEGER NOT NULL CHECK(duration_days > 0),
 price NUMERIC(12,2) NOT NULL CHECK(price >= 0),
 is_active BOOLEAN DEFAULT TRUE
);
CREATE TABLE IF NOT EXISTS public.advertisements (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 property_id UUID NOT NULL REFERENCES public.properties(id),
 package_id UUID NOT NULL REFERENCES public.advertising_packages(id),
 landlord_id UUID NOT NULL REFERENCES public.landlord_profiles(id),
 status VARCHAR(30) NOT NULL DEFAULT 'pending',
 starts_at TIMESTAMPTZ,
 expires_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.payments (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id UUID NOT NULL REFERENCES public.profiles(id),
 purpose VARCHAR(40) NOT NULL,
 reference_id UUID,
 amount NUMERIC(12,2) NOT NULL CHECK(amount > 0),
 currency VARCHAR(3) NOT NULL DEFAULT 'KES',
 payment_method VARCHAR(30) NOT NULL,
 provider_reference VARCHAR(150) UNIQUE,
 checkout_request_id VARCHAR(150),
 status VARCHAR(30) NOT NULL DEFAULT 'pending',
 paid_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ DEFAULT NOW()
);


-- ===== 006_verification_audit.sql =====
CREATE TABLE IF NOT EXISTS public.verification_records (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 landlord_id UUID NOT NULL REFERENCES public.landlord_profiles(id),
 verification_type VARCHAR(50) NOT NULL,
 document_storage_path TEXT,
 status VARCHAR(30) NOT NULL DEFAULT 'pending',
 reviewed_by UUID REFERENCES public.profiles(id),
 reviewed_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.reports (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 property_id UUID REFERENCES public.properties(id),
 reporter_id UUID REFERENCES public.profiles(id),
 reason VARCHAR(100) NOT NULL,
 description TEXT,
 status VARCHAR(30) NOT NULL DEFAULT 'open',
 created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.audit_logs (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 actor_id UUID REFERENCES public.profiles(id),
 action VARCHAR(100) NOT NULL,
 entity_type VARCHAR(80) NOT NULL,
 entity_id UUID,
 metadata JSONB DEFAULT '{}'::JSONB,
 created_at TIMESTAMPTZ DEFAULT NOW()
);


-- ===== 007_security.sql =====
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


-- ===== 008_seed.sql =====
INSERT INTO public.locations(county,town,estate)
SELECT v.county,v.town,v.estate FROM (VALUES
 ('Meru','Meru','Kiirua'),
 ('Meru','Meru','Meru Town'),
 ('Meru','Nkubu','Nkubu'),
 ('Meru','Maua','Maua'),
 ('Meru','Timau','Timau')
) AS v(county,town,estate)
WHERE NOT EXISTS (SELECT 1 FROM public.locations l
  WHERE l.county=v.county AND l.town=v.town AND l.estate=v.estate);

INSERT INTO public.property_categories(name,slug) VALUES
 ('Bedsitter','bedsitter'),
 ('Single Room','single-room'),
 ('Studio','studio'),
 ('One Bedroom','one-bedroom'),
 ('Two Bedroom','two-bedroom'),
 ('Three Bedroom','three-bedroom'),
 ('Four Bedroom+','four-bedroom-plus'),
 ('Maisonette','maisonette'),
 ('Bungalow','bungalow'),
 ('Villa','villa'),
 ('Furnished Apartment','furnished-apartment'),
 ('Shared Accommodation','shared-accommodation')
ON CONFLICT DO NOTHING;

INSERT INTO public.advertising_packages(name,duration_days,price)
SELECT v.name,v.days,v.price FROM (VALUES
 ('Featured 7 Days',7,200),
 ('Featured 14 Days',14,350),
 ('Premium 30 Days',30,600)
) AS v(name,days,price)
WHERE NOT EXISTS (SELECT 1 FROM public.advertising_packages a WHERE a.name=v.name);

INSERT INTO public.amenities(name) VALUES
 ('Water Supply'),('Electricity'),('Wi-Fi'),('Parking'),('Security'),
 ('Hot Shower'),('Balcony'),('Kitchen'),('Borehole'),('CCTV')
ON CONFLICT DO NOTHING;


-- ===== 009_profiles.sql =====
-- Creates the profile rows for every Supabase Auth user.
-- Sign-up data is user-controlled: it can select 'landlord' or 'tenant', never 'admin'.
CREATE OR REPLACE FUNCTION public.provision_profile(p_id UUID, p_email TEXT, p_meta JSONB)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_role public.user_role := CASE WHEN p_meta->>'requested_role' = 'landlord'
    THEN 'landlord'::public.user_role ELSE 'tenant'::public.user_role END;
  v_phone TEXT := NULLIF(LEFT(TRIM(p_meta->>'phone'), 20), '');
BEGIN
  -- A phone number already in use must not block sign-up.
  IF EXISTS (SELECT 1 FROM public.profiles WHERE phone = v_phone) THEN v_phone := NULL; END IF;

  INSERT INTO public.profiles(id, full_name, phone, email, role)
  VALUES (p_id,
    LEFT(COALESCE(NULLIF(TRIM(p_meta->>'full_name'), ''), p_email, 'User'), 150),
    v_phone, p_email, v_role)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.landlord_profiles(id)
  SELECT id FROM public.profiles WHERE id = p_id AND role = 'landlord'
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.tenant_profiles(id)
  SELECT id FROM public.profiles WHERE id = p_id AND role = 'tenant'
  ON CONFLICT (id) DO NOTHING;
END $$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.provision_profile(NEW.id, NEW.email, NEW.raw_user_meta_data);
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.provision_profile(UUID, TEXT, JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Accounts registered before these tables existed.
SELECT public.provision_profile(id, email, raw_user_meta_data) FROM auth.users;


-- ===== 010_grants_storage.sql =====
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

-- ===== 011_business_name.sql =====
-- Saves the landlord's business name at sign-up.
CREATE OR REPLACE FUNCTION public.provision_profile(p_id UUID, p_email TEXT, p_meta JSONB)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_role public.user_role := CASE WHEN p_meta->>'requested_role' = 'landlord'
    THEN 'landlord'::public.user_role ELSE 'tenant'::public.user_role END;
  v_phone TEXT := NULLIF(LEFT(TRIM(p_meta->>'phone'), 20), '');
BEGIN
  -- A phone number already in use must not block sign-up.
  IF EXISTS (SELECT 1 FROM public.profiles WHERE phone = v_phone) THEN v_phone := NULL; END IF;

  INSERT INTO public.profiles(id, full_name, phone, email, role)
  VALUES (p_id,
    LEFT(COALESCE(NULLIF(TRIM(p_meta->>'full_name'), ''), p_email, 'User'), 150),
    v_phone, p_email, v_role)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.landlord_profiles(id, business_name)
  SELECT id, NULLIF(LEFT(TRIM(p_meta->>'business_name'), 180), '') FROM public.profiles WHERE id = p_id AND role = 'landlord'
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.tenant_profiles(id)
  SELECT id FROM public.profiles WHERE id = p_id AND role = 'tenant'
  ON CONFLICT (id) DO NOTHING;
END $$;
COMMIT;

SELECT email, role, status FROM public.profiles;
