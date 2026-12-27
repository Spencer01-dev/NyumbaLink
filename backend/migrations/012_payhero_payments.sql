-- PayHero rent and commission payments.
ALTER TABLE public.landlord_profiles ADD COLUMN IF NOT EXISTS payhero_channel_id INTEGER;
ALTER TABLE public.payments ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS inquiry_id UUID REFERENCES public.inquiries(id);
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS commission_id UUID REFERENCES public.commissions(id);
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS payer_phone VARCHAR(20);
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS payhero_reference VARCHAR(150);
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS mpesa_receipt VARCHAR(60);
CREATE INDEX IF NOT EXISTS idx_payments_inquiry ON public.payments(inquiry_id);
CREATE INDEX IF NOT EXISTS idx_payments_commission ON public.payments(commission_id);
