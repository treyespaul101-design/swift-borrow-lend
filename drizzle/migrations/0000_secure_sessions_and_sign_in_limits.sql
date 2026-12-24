ALTER TABLE public.members ADD COLUMN IF NOT EXISTS access_code text NOT NULL DEFAULT replace(gen_random_uuid()::text, '-', '');
CREATE UNIQUE INDEX IF NOT EXISTS members_access_code_unique ON public.members(access_code);
CREATE TABLE public.sign_in_attempts (key text PRIMARY KEY, attempts integer NOT NULL, window_start timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.sign_in_attempts TO service_role;
ALTER TABLE public.sign_in_attempts ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.take_sign_in_attempt(_key text, _limit integer, _window_seconds integer) RETURNS boolean LANGUAGE sql SET search_path = '' AS $$
 INSERT INTO public.sign_in_attempts AS a (key, attempts) VALUES (_key, 1)
 ON CONFLICT (key) DO UPDATE SET attempts = CASE WHEN a.window_start < now() - make_interval(secs => _window_seconds) THEN 1 ELSE a.attempts + 1 END,
 window_start = CASE WHEN a.window_start < now() - make_interval(secs => _window_seconds) THEN now() ELSE a.window_start END
 RETURNING a.attempts <= _limit;
$$;
REVOKE EXECUTE ON FUNCTION public.take_sign_in_attempt(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.take_sign_in_attempt(text, integer, integer) TO service_role;