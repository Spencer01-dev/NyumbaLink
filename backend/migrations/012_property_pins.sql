-- Exact locations live apart from "properties", which anyone can read.
CREATE TABLE IF NOT EXISTS public.property_pins (
  property_id UUID PRIMARY KEY REFERENCES public.properties(id) ON DELETE CASCADE,
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  directions TEXT
);
ALTER TABLE public.property_pins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.property_pins FROM anon, authenticated;
GRANT ALL ON public.property_pins TO service_role;

-- Move anything already saved in the public columns.
INSERT INTO public.property_pins (property_id, latitude, longitude, directions)
SELECT id, latitude, longitude, address_description FROM public.properties
WHERE latitude IS NOT NULL AND longitude IS NOT NULL
ON CONFLICT (property_id) DO NOTHING;
UPDATE public.properties SET latitude = NULL, longitude = NULL, address_description = NULL
WHERE id IN (SELECT property_id FROM public.property_pins);
