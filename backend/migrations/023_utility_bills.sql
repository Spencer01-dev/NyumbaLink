-- Water and electricity bills. Run once in the Supabase SQL editor.
CREATE TABLE IF NOT EXISTS public.utility_bills (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
 landlord_id UUID NOT NULL, kind VARCHAR(20) NOT NULL CHECK (kind IN ('water','electricity')),
 period VARCHAR(7) NOT NULL, previous_reading NUMERIC(12,2), current_reading NUMERIC(12,2), rate NUMERIC(12,2),
 amount NUMERIC(12,2) NOT NULL CHECK (amount > 0), status VARCHAR(20) NOT NULL DEFAULT 'unpaid',
 reference VARCHAR(100), paid_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE (tenant_id, kind, period));
ALTER TABLE public.utility_bills ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.utility_bills TO service_role;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS bill_id UUID REFERENCES public.utility_bills(id) ON DELETE SET NULL;
