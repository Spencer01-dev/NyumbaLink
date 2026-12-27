-- Run once in the Supabase SQL editor. Safe if the tenant tables already exist.
CREATE TABLE IF NOT EXISTS public.tenants (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 landlord_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 property_id UUID REFERENCES public.properties(id) ON DELETE SET NULL,
 name VARCHAR(150) NOT NULL, phone VARCHAR(20) NOT NULL,
 monthly_rent NUMERIC(12,2) NOT NULL, rent_due_day INTEGER NOT NULL DEFAULT 1,
 move_in_date DATE, status VARCHAR(30) NOT NULL DEFAULT 'active',
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS join_code VARCHAR(12) NOT NULL DEFAULT upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS house_number VARCHAR(30);
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS left_at TIMESTAMPTZ;
UPDATE public.tenants SET status='active' WHERE status='awaiting_fee';
CREATE TABLE IF NOT EXISTS public.tenant_payments (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
 landlord_id UUID NOT NULL, period VARCHAR(7) NOT NULL, amount NUMERIC(12,2) NOT NULL,
 method VARCHAR(20) NOT NULL, reference VARCHAR(100), paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
CREATE TABLE IF NOT EXISTS public.management_fee_items (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 payment_id UUID NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
 landlord_id UUID NOT NULL, tenant_id UUID NOT NULL REFERENCES public.tenants(id),
 period VARCHAR(7) NOT NULL, amount NUMERIC(12,2) NOT NULL);
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.management_fee_items ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.tenants, public.tenant_payments, public.management_fee_items TO service_role;
