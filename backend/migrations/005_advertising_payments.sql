CREATE TABLE IF NOT EXISTS public.advertising_packages (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 name VARCHAR(100) NOT NULL,
 duration_days INTEGER NOT NULL CHECK(duration_days > 0),
 price NUMERIC(12,2) NOT NULL CHECK(price >= 0),
 is_active BOOLEAN DEFAULT TRUE
);
CREATE TABLE IF NOT EXISTS public.advertisements (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 property_id UUID NOT NULL REFERENCES public.properties(id),
 package_id UUID NOT NULL REFERENCES public.advertising_packages(id),
 landlord_id UUID NOT NULL REFERENCES public.landlord_profiles(id),
 status VARCHAR(30) NOT NULL DEFAULT 'pending',
 starts_at TIMESTAMPTZ,
 expires_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.payments (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id UUID NOT NULL REFERENCES public.profiles(id),
 purpose VARCHAR(40) NOT NULL,
 reference_id UUID,
 amount NUMERIC(12,2) NOT NULL CHECK(amount > 0),
 currency VARCHAR(3) NOT NULL DEFAULT 'KES',
 payment_method VARCHAR(30) NOT NULL,
 provider_reference VARCHAR(150) UNIQUE,
 checkout_request_id VARCHAR(150),
 status VARCHAR(30) NOT NULL DEFAULT 'pending',
 paid_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ DEFAULT NOW()
);
