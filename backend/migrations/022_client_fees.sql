-- Run once, after 021.
ALTER TABLE public.landlord_clients ADD COLUMN IF NOT EXISTS tenant_since TIMESTAMPTZ;
ALTER TABLE public.landlord_clients ADD COLUMN IF NOT EXISTS left_at TIMESTAMPTZ;
UPDATE public.landlord_clients SET tenant_since = created_at
 WHERE tenant_since IS NULL AND (COALESCE(house_number,'') <> '' OR paid_period IS NOT NULL);
ALTER TABLE public.management_fee_items ALTER COLUMN tenant_id DROP NOT NULL;
ALTER TABLE public.management_fee_items ADD COLUMN IF NOT EXISTS client_id UUID REFERENCES public.landlord_clients(id);
