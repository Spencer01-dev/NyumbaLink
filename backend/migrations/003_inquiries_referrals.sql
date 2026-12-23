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
