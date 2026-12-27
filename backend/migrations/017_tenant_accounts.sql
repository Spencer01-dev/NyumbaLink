-- Lets a tenant link their own account to the record their landlord created.
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS join_code VARCHAR(12) NOT NULL
  DEFAULT upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
CREATE UNIQUE INDEX IF NOT EXISTS idx_tenants_join_code ON public.tenants(join_code);
CREATE INDEX IF NOT EXISTS idx_tenants_user ON public.tenants(user_id);
