CREATE TABLE public.fund_year_snapshots (
  year integer PRIMARY KEY CHECK (year >= 2026), closed_on date NOT NULL,
  admin_username text NOT NULL, snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.fund_year_snapshots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fund_year_snapshots FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.fund_year_snapshots TO service_role;
CREATE FUNCTION public.prevent_year_snapshot_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Year snapshots are permanent and read-only'; END $$;
CREATE TRIGGER immutable_year_snapshot BEFORE UPDATE OR DELETE ON public.fund_year_snapshots
FOR EACH ROW EXECUTE FUNCTION public.prevent_year_snapshot_change();

CREATE FUNCTION public.preview_fund_year() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE payload jsonb; totals jsonb; closes jsonb; last_close date; current_year integer;
  today date := (now() AT TIME ZONE 'Asia/Manila')::date;
  collected numeric; interest numeric; cash numeric;
BEGIN
  SELECT coalesce(jsonb_agg(notes::jsonb ORDER BY (notes::jsonb->>'year')::integer), '[]'::jsonb),
    max((notes::jsonb->>'date')::date), coalesce(max((notes::jsonb->>'year')::integer)+1, 2026)
    INTO closes,last_close,current_year FROM public.activity_log WHERE action='YEAR_CLOSE';
  SELECT jsonb_build_object(
    'members',coalesce((SELECT jsonb_agg(to_jsonb(m)-'access_code'-'pin_hash'-'pin_salt' ORDER BY m.id) FROM public.members m),'[]'::jsonb),
    'outsiders',coalesce((SELECT jsonb_agg(to_jsonb(o)-'access_code' ORDER BY o.id) FROM public.outsider_borrowers o),'[]'::jsonb),
    'contributions',coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id) FROM public.active_contributions c),'[]'::jsonb),
    'loans',coalesce((SELECT jsonb_agg(to_jsonb(l) ORDER BY l.id) FROM public.active_loans l),'[]'::jsonb),
    'payments',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.id) FROM public.active_loan_payments p),'[]'::jsonb),
    'outsiderLoans',coalesce((SELECT jsonb_agg(to_jsonb(l) ORDER BY l.id) FROM public.active_outsider_loans l),'[]'::jsonb),
    'outsiderPayments',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.id) FROM public.active_outsider_loan_payments p),'[]'::jsonb),
    'personalLoans',coalesce((SELECT jsonb_agg(to_jsonb(l) ORDER BY l.id) FROM public.active_personal_loans l),'[]'::jsonb),
    'personalPayments',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.id) FROM public.active_personal_loan_payments p),'[]'::jsonb),
    'corrections',coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id) FROM public.financial_corrections c),'[]'::jsonb),
    'history',jsonb_build_object(
      'contributions',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.id) FROM public.contributions t),'[]'::jsonb),
      'loans',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.id) FROM public.loans t),'[]'::jsonb),
      'payments',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.id) FROM public.loan_payments t),'[]'::jsonb),
      'outsiderLoans',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.id) FROM public.outsider_loans t),'[]'::jsonb),
      'outsiderPayments',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.id) FROM public.outsider_loan_payments t),'[]'::jsonb),
      'personalLoans',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.id) FROM public.personal_loans t),'[]'::jsonb),
      'personalPayments',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.id) FROM public.personal_loan_payments t),'[]'::jsonb)),
    'closes',closes
  ) INTO payload;
  SELECT coalesce(sum(amount),0) INTO collected FROM public.active_contributions WHERE last_close IS NULL OR date > last_close;
  SELECT coalesce(sum(value),0) INTO interest FROM (
    SELECT interest_paid AS value FROM public.active_loan_payments WHERE last_close IS NULL OR date > last_close
    UNION ALL SELECT interest_paid FROM public.active_outsider_loan_payments WHERE last_close IS NULL OR date > last_close
  ) i;
  -- Matches the uploaded dashboard cash calculation; stored rates and Pending rules are untouched.
  SELECT coalesce((SELECT sum(amount) FROM public.active_contributions),0)
    + coalesce((SELECT sum(principal_paid+interest_paid) FROM public.active_loan_payments),0)
    + coalesce((SELECT sum(principal_paid+interest_paid) FROM public.active_outsider_loan_payments),0)
    - coalesce((SELECT sum(principal) FROM public.active_loans),0)
    - coalesce((SELECT sum(principal) FROM public.active_outsider_loans),0)
    - coalesce((SELECT sum(greatest(0,l.principal-coalesce(p.paid,0))) FROM public.active_personal_loans l LEFT JOIN
        (SELECT personal_loan_id,sum(principal_paid) AS paid FROM public.active_personal_loan_payments GROUP BY personal_loan_id) p ON p.personal_loan_id=l.id),0)
    - coalesce((SELECT sum((v->>'payout')::numeric) FROM jsonb_array_elements(closes) v),0) INTO cash;
  totals := jsonb_build_object('collected',collected,'interest',interest,'cash',cash);
  payload := payload || jsonb_build_object('totals',totals,'year',current_year,'date',today);
  RETURN jsonb_build_object('year',current_year,'date',today,'totals',totals,'snapshot',payload,
    'fingerprint',md5(payload::text), 'canClose',current_year <= extract(year FROM today) AND (last_close IS NULL OR last_close < today));
END $$;
REVOKE ALL ON FUNCTION public.preview_fund_year() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.preview_fund_year() TO service_role;

CREATE FUNCTION public.close_fund_year(_year integer, _fingerprint text, _carry numeric, _admin text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE preview jsonb; totals jsonb; result jsonb;
BEGIN
  -- Serialize closes and all financial mutations, including corrections, until the snapshot commits.
  PERFORM pg_advisory_xact_lock(2026, 1);
  LOCK TABLE public.contributions, public.loans, public.loan_payments, public.outsider_loans,
    public.outsider_loan_payments, public.personal_loans, public.personal_loan_payments,
    public.financial_corrections, public.members, public.outsider_borrowers, public.activity_log IN SHARE ROW EXCLUSIVE MODE;
  IF EXISTS(SELECT 1 FROM public.fund_year_snapshots WHERE year=_year) THEN RAISE EXCEPTION 'This fund year is already closed'; END IF;
  preview := public.preview_fund_year();
  IF (preview->>'year')::integer <> _year OR NOT (preview->>'canClose')::boolean THEN RAISE EXCEPTION 'This fund year cannot be closed'; END IF;
  IF preview->>'fingerprint' <> _fingerprint THEN RAISE EXCEPTION 'Records changed. Download a fresh preview and backup'; END IF;
  IF _carry IS NULL OR _carry < 0 OR _carry > (preview->'totals'->>'cash')::numeric OR _carry::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Invalid carry-over amount'; END IF;
  totals := preview->'totals';
  result := jsonb_build_object('year',_year,'date',preview->>'date','collected',totals->'collected',
    'interest',totals->'interest','payout',(totals->>'cash')::numeric-_carry,'carryOver',_carry);
  INSERT INTO public.fund_year_snapshots(year,closed_on,admin_username,snapshot)
    VALUES (_year,(preview->>'date')::date,_admin,preview->'snapshot'||jsonb_build_object('close',result));
  INSERT INTO public.activity_log(admin_username,action,notes) VALUES (_admin,'YEAR_CLOSE',result::text);
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.close_fund_year(integer,text,numeric,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.close_fund_year(integer,text,numeric,text) TO service_role;
