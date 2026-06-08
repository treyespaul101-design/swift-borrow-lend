
-- All app access goes through TanStack server functions using the service role.
-- Add explicit restrictive deny-all policies so intent is clear and linter is satisfied.

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['members','admins','contributions','loans','loan_payments','activity_log']
  LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);

    EXECUTE format($p$DROP POLICY IF EXISTS "Deny all to anon and authenticated" ON public.%I$p$, t);
    EXECUTE format($p$
      CREATE POLICY "Deny all to anon and authenticated"
        ON public.%I
        AS RESTRICTIVE
        FOR ALL
        TO anon, authenticated
        USING (false)
        WITH CHECK (false)
    $p$, t);
  END LOOP;
END $$;
