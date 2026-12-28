-- Payment messages for the admin. Run once in the Supabase SQL editor, after 023.
CREATE TABLE IF NOT EXISTS public.payment_messages (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id UUID REFERENCES public.tenants(id) ON DELETE SET NULL,
 landlord_id UUID, claim_id UUID REFERENCES public.rent_claims(id) ON DELETE SET NULL,
 source VARCHAR(10) NOT NULL, purpose VARCHAR(40) NOT NULL, sender VARCHAR(150),
 code VARCHAR(60) UNIQUE, amount NUMERIC(12,2) NOT NULL, phone VARCHAR(20), message TEXT NOT NULL,
 status VARCHAR(20) NOT NULL DEFAULT 'new', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
ALTER TABLE public.payment_messages ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.payment_messages TO service_role;
