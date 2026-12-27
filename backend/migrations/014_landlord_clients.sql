-- Private notes a landlord keeps about each client (tenant), keyed by normalised phone number.
CREATE TABLE IF NOT EXISTS public.landlord_clients (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 landlord_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 tenant_key VARCHAR(20) NOT NULL,
 notes TEXT NOT NULL DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE (landlord_id, tenant_key)
);
ALTER TABLE public.landlord_clients ENABLE ROW LEVEL SECURITY;
-- No client-side policies: the API reads and writes this table with the service role.
