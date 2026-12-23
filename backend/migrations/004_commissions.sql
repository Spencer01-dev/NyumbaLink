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
