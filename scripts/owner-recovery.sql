CREATE TABLE public.used_admin_recovery_keys (key_hash text PRIMARY KEY, admin_id uuid NOT NULL, used_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE public.used_admin_recovery_keys ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.used_admin_recovery_keys FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.used_admin_recovery_keys TO service_role;
CREATE FUNCTION public.recover_owner_password(_username text, _expected_hash text, _salt text, _hash text, _key_hash text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE owner_id uuid; consumed text;
BEGIN
  SELECT id INTO owner_id FROM public.admins WHERE username = _username AND password_hash = _expected_hash FOR UPDATE;
  IF owner_id IS NULL THEN RETURN false; END IF;
  INSERT INTO public.used_admin_recovery_keys(key_hash, admin_id) VALUES (_key_hash, owner_id)
    ON CONFLICT DO NOTHING RETURNING key_hash INTO consumed;
  IF consumed IS NULL THEN RETURN false; END IF;
  UPDATE public.admins SET password_salt = _salt, password_hash = _hash WHERE id = owner_id;
  INSERT INTO public.activity_log(admin_username, action, notes) VALUES (_username, 'ADMIN_RECOVERY', _key_hash);
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.recover_owner_password(text,text,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.recover_owner_password(text,text,text,text,text) TO service_role;
