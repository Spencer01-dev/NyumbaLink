-- When a house was marked rented (automatically after a rent payment, or by the landlord).
ALTER TABLE public.properties ADD COLUMN IF NOT EXISTS rented_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_properties_rented_at ON public.properties(rented_at);
