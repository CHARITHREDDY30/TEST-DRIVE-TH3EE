-- =============================================================================
-- TH3EE — AUTO-SYNC NEW SUPABASE AUTH USERS TO public.customers
-- Ensures every newly registered customer (email/password or OAuth) has a
-- linked public.customers record without breaking existing ensure_customer RPC.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text;
  v_phone text;
  v_email text;
BEGIN
  v_email := NULLIF(lower(trim(COALESCE(NEW.email, ''))), '');
  v_name := NULLIF(trim(COALESCE(
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'name',
    split_part(COALESCE(v_email, 'Customer'), '@', 1)
  )), '');
  v_phone := NULLIF(trim(COALESCE(NEW.phone, NEW.raw_user_meta_data->>'phone', '')), '');

  -- Link existing guest customer row by email if present, else insert new customer
  IF v_email IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.customers WHERE lower(trim(email)) = v_email AND auth_user_id IS NULL
  ) THEN
    UPDATE public.customers
    SET auth_user_id = NEW.id,
        full_name = COALESCE(NULLIF(full_name, ''), v_name, 'Customer'),
        phone = COALESCE(NULLIF(phone, ''), v_phone),
        updated_at = now()
    WHERE lower(trim(email)) = v_email AND auth_user_id IS NULL;
  ELSE
    INSERT INTO public.customers (auth_user_id, full_name, email, phone, created_at, updated_at)
    VALUES (NEW.id, COALESCE(v_name, 'Customer'), v_email, v_phone, now(), now())
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();
