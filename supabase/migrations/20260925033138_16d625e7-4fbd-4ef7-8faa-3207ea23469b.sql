ALTER TABLE public.outsider_borrowers ADD COLUMN IF NOT EXISTS access_code text;
UPDATE public.outsider_borrowers
  SET access_code = 'OB' || upper(substr(md5(random()::text || id::text), 1, 6))
  WHERE access_code IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS outsider_borrowers_access_code_key ON public.outsider_borrowers (access_code);