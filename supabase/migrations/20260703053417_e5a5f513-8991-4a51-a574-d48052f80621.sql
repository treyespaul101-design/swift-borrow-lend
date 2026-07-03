
CREATE TABLE public.personal_loans (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  borrower_name TEXT NOT NULL,
  relationship TEXT,
  principal NUMERIC(12,2) NOT NULL DEFAULT 0,
  loan_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.personal_loans TO service_role;
ALTER TABLE public.personal_loans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "personal_loans admin only" ON public.personal_loans FOR ALL USING (false) WITH CHECK (false);
CREATE TRIGGER personal_loans_set_updated_at BEFORE UPDATE ON public.personal_loans FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.personal_loan_payments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  personal_loan_id UUID NOT NULL REFERENCES public.personal_loans(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  principal_paid NUMERIC(12,2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.personal_loan_payments TO service_role;
ALTER TABLE public.personal_loan_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "personal_loan_payments admin only" ON public.personal_loan_payments FOR ALL USING (false) WITH CHECK (false);
CREATE TRIGGER personal_loan_payments_set_updated_at BEFORE UPDATE ON public.personal_loan_payments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX personal_loan_payments_loan_id_idx ON public.personal_loan_payments(personal_loan_id);
