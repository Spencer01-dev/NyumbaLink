-- Run after 018.
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE SET NULL;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS period VARCHAR(7);
CREATE TABLE IF NOT EXISTS public.rent_claims (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
 landlord_id UUID NOT NULL, period VARCHAR(7) NOT NULL, amount NUMERIC(12,2) NOT NULL,
 method VARCHAR(20) NOT NULL, reference VARCHAR(100), status VARCHAR(20) NOT NULL DEFAULT 'pending',
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE TABLE IF NOT EXISTS public.tickets (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 subject VARCHAR(150) NOT NULL, message TEXT NOT NULL, reply TEXT,
 status VARCHAR(20) NOT NULL DEFAULT 'open', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
ALTER TABLE public.rent_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.rent_claims, public.tickets TO service_role;
