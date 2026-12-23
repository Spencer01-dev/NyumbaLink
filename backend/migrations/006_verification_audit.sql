CREATE TABLE IF NOT EXISTS public.verification_records (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 landlord_id UUID NOT NULL REFERENCES public.landlord_profiles(id),
 verification_type VARCHAR(50) NOT NULL,
 document_storage_path TEXT,
 status VARCHAR(30) NOT NULL DEFAULT 'pending',
 reviewed_by UUID REFERENCES public.profiles(id),
 reviewed_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.reports (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 property_id UUID REFERENCES public.properties(id),
 reporter_id UUID REFERENCES public.profiles(id),
 reason VARCHAR(100) NOT NULL,
 description TEXT,
 status VARCHAR(30) NOT NULL DEFAULT 'open',
 created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.audit_logs (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 actor_id UUID REFERENCES public.profiles(id),
 action VARCHAR(100) NOT NULL,
 entity_type VARCHAR(80) NOT NULL,
 entity_id UUID,
 metadata JSONB DEFAULT '{}'::JSONB,
 created_at TIMESTAMPTZ DEFAULT NOW()
);
