ALTER TABLE public.properties ADD COLUMN IF NOT EXISTS house_number VARCHAR(30);
ALTER TABLE public.properties ALTER COLUMN house_number TYPE VARCHAR(300);
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS house_number VARCHAR(30);
