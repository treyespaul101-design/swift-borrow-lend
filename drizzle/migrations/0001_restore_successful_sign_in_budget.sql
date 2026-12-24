CREATE FUNCTION public.return_sign_in_attempt(_key text) RETURNS void LANGUAGE sql SET search_path = '' AS $$ UPDATE public.sign_in_attempts SET attempts = greatest(attempts - 1, 0) WHERE key = _key; $$;
REVOKE EXECUTE ON FUNCTION public.return_sign_in_attempt(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.return_sign_in_attempt(text) TO service_role;