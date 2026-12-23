-- Creates the profile rows for every Supabase Auth user.
-- Sign-up data is user-controlled: it can select 'landlord' or 'tenant', never 'admin'.
CREATE OR REPLACE FUNCTION public.provision_profile(p_id UUID, p_email TEXT, p_meta JSONB)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_role public.user_role := CASE WHEN p_meta->>'requested_role' = 'landlord'
    THEN 'landlord'::public.user_role ELSE 'tenant'::public.user_role END;
  v_phone TEXT := NULLIF(LEFT(TRIM(p_meta->>'phone'), 20), '');
BEGIN
  -- A phone number already in use must not block sign-up.
  IF EXISTS (SELECT 1 FROM public.profiles WHERE phone = v_phone) THEN v_phone := NULL; END IF;

  INSERT INTO public.profiles(id, full_name, phone, email, role)
  VALUES (p_id,
    LEFT(COALESCE(NULLIF(TRIM(p_meta->>'full_name'), ''), p_email, 'User'), 150),
    v_phone, p_email, v_role)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.landlord_profiles(id)
  SELECT id FROM public.profiles WHERE id = p_id AND role = 'landlord'
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.tenant_profiles(id)
  SELECT id FROM public.profiles WHERE id = p_id AND role = 'tenant'
  ON CONFLICT (id) DO NOTHING;
END $$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM public.provision_profile(NEW.id, NEW.email, NEW.raw_user_meta_data);
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.provision_profile(UUID, TEXT, JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Accounts registered before these tables existed.
SELECT public.provision_profile(id, email, raw_user_meta_data) FROM auth.users;
