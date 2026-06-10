
-- Extend loans with fund_cycle_end
ALTER TABLE public.loans ADD COLUMN IF NOT EXISTS fund_cycle_end date;
UPDATE public.loans
  SET fund_cycle_end = make_date(EXTRACT(YEAR FROM loan_date)::int, 12, 31)
  WHERE fund_cycle_end IS NULL;

-- Outsider borrowers
CREATE TABLE IF NOT EXISTS public.outsider_borrowers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  contact text,
  address text,
  email text,
  referred_by_name text,
  referred_by_member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  relationship text,
  status text NOT NULL DEFAULT 'active',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.outsider_borrowers TO service_role;
ALTER TABLE public.outsider_borrowers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Deny all to anon and authenticated" ON public.outsider_borrowers
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE TRIGGER outsider_borrowers_set_updated_at
  BEFORE UPDATE ON public.outsider_borrowers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Outsider loans
CREATE TABLE IF NOT EXISTS public.outsider_loans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outsider_id uuid NOT NULL REFERENCES public.outsider_borrowers(id) ON DELETE CASCADE,
  principal numeric NOT NULL,
  loan_date date NOT NULL,
  fund_cycle_end date,
  monthly_interest_rate numeric NOT NULL DEFAULT 0.05,
  status text NOT NULL DEFAULT 'active',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.outsider_loans TO service_role;
ALTER TABLE public.outsider_loans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Deny all to anon and authenticated" ON public.outsider_loans
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE TRIGGER outsider_loans_set_updated_at
  BEFORE UPDATE ON public.outsider_loans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Outsider loan payments
CREATE TABLE IF NOT EXISTS public.outsider_loan_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outsider_loan_id uuid NOT NULL REFERENCES public.outsider_loans(id) ON DELETE CASCADE,
  date date NOT NULL,
  principal_paid numeric NOT NULL DEFAULT 0,
  interest_paid numeric NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.outsider_loan_payments TO service_role;
ALTER TABLE public.outsider_loan_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Deny all to anon and authenticated" ON public.outsider_loan_payments
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
