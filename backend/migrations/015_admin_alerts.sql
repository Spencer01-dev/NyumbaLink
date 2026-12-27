-- Admin alerts (for example: a house marked rented by the landlord without an online payment).
CREATE TABLE IF NOT EXISTS public.admin_alerts (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 kind VARCHAR(60) NOT NULL,
 message TEXT NOT NULL,
 property_id UUID REFERENCES public.properties(id) ON DELETE CASCADE,
 landlord_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 resolved_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_admin_alerts_open ON public.admin_alerts(resolved_at);
ALTER TABLE public.admin_alerts ENABLE ROW LEVEL SECURITY;
