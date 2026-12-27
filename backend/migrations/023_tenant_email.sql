-- Email of a tenant added by a landlord.
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS email VARCHAR(255);
