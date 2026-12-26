CREATE TABLE public.financial_corrections (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), entry_table text NOT NULL CHECK(entry_table IN ('contributions','loans','loan_payments','outsider_loans','outsider_loan_payments','personal_loans','personal_loan_payments')), original_id uuid NOT NULL, replacement_id uuid NOT NULL, reason text NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 1000), admin_username text NOT NULL, corrected_at timestamptz NOT NULL DEFAULT now(), UNIQUE(entry_table, original_id));
GRANT SELECT, INSERT ON public.financial_corrections TO service_role;
REVOKE ALL ON public.financial_corrections FROM anon, authenticated;
ALTER TABLE public.financial_corrections ENABLE ROW LEVEL SECURITY;
CREATE INDEX financial_corrections_replacement_idx ON public.financial_corrections(entry_table,replacement_id);
CREATE FUNCTION public.correct_financial_entry(_table text, _id uuid, _patch jsonb, _reason text, _admin text) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE original jsonb; replacement jsonb; new_id uuid := gen_random_uuid(); allowed text[]; child_table text; child_key text; child record; child_new uuid; child_json jsonb;
BEGIN
IF _table NOT IN ('contributions','loans','loan_payments','outsider_loans','outsider_loan_payments','personal_loans','personal_loan_payments') THEN RAISE EXCEPTION 'Invalid entry type'; END IF;
IF length(trim(_reason)) NOT BETWEEN 3 AND 1000 OR length(trim(_admin))=0 THEN RAISE EXCEPTION 'A correction reason and administrator are required'; END IF;
allowed := CASE WHEN _table='contributions' THEN ARRAY['date','amount','notes'] WHEN _table IN ('loans','outsider_loans') THEN ARRAY['principal','loan_date','fund_cycle_end','notes'] WHEN _table='personal_loans' THEN ARRAY['principal','loan_date','notes'] WHEN _table='personal_loan_payments' THEN ARRAY['date','principal_paid','notes'] ELSE ARRAY['date','principal_paid','interest_paid','notes'] END;
IF jsonb_typeof(_patch) <> 'object' OR _patch='{}'::jsonb OR EXISTS(SELECT 1 FROM jsonb_object_keys(_patch) k WHERE NOT(k=ANY(allowed))) THEN RAISE EXCEPTION 'Invalid correction fields'; END IF;
EXECUTE format('SELECT to_jsonb(t) FROM public.%I t WHERE id=$1 FOR UPDATE',_table) INTO original USING _id;
IF original IS NULL THEN RAISE EXCEPTION 'Entry not found'; END IF;
IF EXISTS(SELECT 1 FROM public.financial_corrections WHERE entry_table=_table AND original_id=_id) THEN RAISE EXCEPTION 'Entry already corrected; correct the replacement instead'; END IF;
replacement := original || _patch || jsonb_build_object('id',new_id,'created_at',now());
IF original ? 'updated_at' THEN replacement := replacement || jsonb_build_object('updated_at',now()); END IF;
IF _table='contributions' THEN IF (replacement->>'amount')::numeric<=0 THEN RAISE EXCEPTION 'Contribution must be positive'; END IF; PERFORM (replacement->>'date')::date;
ELSIF _table IN ('loans','outsider_loans','personal_loans') THEN IF (replacement->>'principal')::numeric<=0 THEN RAISE EXCEPTION 'Principal must be positive'; END IF; PERFORM (replacement->>'loan_date')::date;
ELSE IF (replacement->>'principal_paid')::numeric<0 OR COALESCE((replacement->>'interest_paid')::numeric,0)<0 OR (replacement->>'principal_paid')::numeric+COALESCE((replacement->>'interest_paid')::numeric,0)<=0 THEN RAISE EXCEPTION 'Enter a positive payment'; END IF; PERFORM (replacement->>'date')::date;
END IF;
IF EXISTS(SELECT 1 FROM jsonb_each(_patch) e WHERE e.key<>'notes' AND e.key<>'fund_cycle_end' AND e.value='null'::jsonb) THEN RAISE EXCEPTION 'Required fields cannot be empty'; END IF;
EXECUTE format('INSERT INTO public.%I SELECT (jsonb_populate_record(NULL::public.%I,$1)).*',_table,_table) USING replacement;
INSERT INTO public.financial_corrections(entry_table,original_id,replacement_id,reason,admin_username) VALUES(_table,_id,new_id,trim(_reason),_admin);
IF _table IN ('loans','outsider_loans','personal_loans') THEN
child_table := CASE _table WHEN 'loans' THEN 'loan_payments' WHEN 'outsider_loans' THEN 'outsider_loan_payments' ELSE 'personal_loan_payments' END;
child_key := CASE _table WHEN 'loans' THEN 'loan_id' WHEN 'outsider_loans' THEN 'outsider_loan_id' ELSE 'personal_loan_id' END;
FOR child IN EXECUTE format('SELECT t.id,to_jsonb(t) AS payload FROM public.%I t WHERE %I=$1 AND NOT EXISTS(SELECT 1 FROM public.financial_corrections c WHERE c.entry_table=$2 AND c.original_id=t.id) FOR UPDATE',child_table,child_key) USING _id,child_table LOOP
child_new:=gen_random_uuid(); child_json:=child.payload || jsonb_build_object('id',child_new,child_key,new_id,'created_at',now());
EXECUTE format('INSERT INTO public.%I SELECT (jsonb_populate_record(NULL::public.%I,$1)).*',child_table,child_table) USING child_json;
INSERT INTO public.financial_corrections(entry_table,original_id,replacement_id,reason,admin_username) VALUES(child_table,child.id,child_new,'Carried to corrected loan: '||trim(_reason),_admin);
END LOOP;
ELSE
child_table := CASE _table WHEN 'loan_payments' THEN 'loans' WHEN 'outsider_loan_payments' THEN 'outsider_loans' WHEN 'personal_loan_payments' THEN 'personal_loans' ELSE NULL END;
child_key := CASE _table WHEN 'loan_payments' THEN 'loan_id' WHEN 'outsider_loan_payments' THEN 'outsider_loan_id' WHEN 'personal_loan_payments' THEN 'personal_loan_id' ELSE NULL END;
IF child_table IS NOT NULL AND EXISTS(SELECT 1 FROM public.financial_corrections WHERE entry_table=child_table AND original_id=(original->>child_key)::uuid) THEN RAISE EXCEPTION 'This loan was corrected; use its replacement payment'; END IF;
END IF;
INSERT INTO public.activity_log(admin_username,action,notes) VALUES(_admin,'Corrected financial entry',_table||' '||_id||' -> '||new_id||': '||trim(_reason));
RETURN new_id;
END $$;
REVOKE ALL ON FUNCTION public.correct_financial_entry(text,uuid,jsonb,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.correct_financial_entry(text,uuid,jsonb,text,text) TO service_role;
DO $$ DECLARE t text; cols text; parent text; fk text; BEGIN
FOREACH t IN ARRAY ARRAY['contributions','loan_payments','outsider_loan_payments','personal_loan_payments'] LOOP
EXECUTE format('CREATE VIEW public.active_%I WITH(security_invoker=true) AS SELECT t.* FROM public.%I t WHERE NOT EXISTS(SELECT 1 FROM public.financial_corrections c WHERE c.entry_table=%L AND c.original_id=t.id)',t,t,t);
EXECUTE format('GRANT SELECT ON public.active_%I TO service_role',t);
EXECUTE format('REVOKE ALL ON public.active_%I FROM anon,authenticated',t);
END LOOP;
FOREACH t IN ARRAY ARRAY['loans','outsider_loans','personal_loans'] LOOP
parent:=CASE t WHEN 'loans' THEN 'loan_payments' WHEN 'outsider_loans' THEN 'outsider_loan_payments' ELSE 'personal_loan_payments' END;
fk:=CASE t WHEN 'loans' THEN 'loan_id' WHEN 'outsider_loans' THEN 'outsider_loan_id' ELSE 'personal_loan_id' END;
SELECT string_agg(format('t.%I',column_name),',' ORDER BY ordinal_position) INTO cols FROM information_schema.columns WHERE table_schema='public' AND table_name=t AND column_name<>'status';
EXECUTE format('CREATE VIEW public.active_%I WITH(security_invoker=true) AS SELECT %s, CASE WHEN COALESCE((SELECT SUM(p.principal_paid) FROM public.active_%I p WHERE p.%I=t.id),0)>=t.principal THEN ''paid'' WHEN t.status IN (''overdue'',''restructured'') THEN t.status WHEN COALESCE((SELECT SUM(p.principal_paid) FROM public.active_%I p WHERE p.%I=t.id),0)>0 THEN ''partially_paid'' ELSE ''active'' END AS status FROM public.%I t WHERE NOT EXISTS(SELECT 1 FROM public.financial_corrections c WHERE c.entry_table=%L AND c.original_id=t.id)',t,cols,parent,fk,parent,fk,t,t);
EXECUTE format('GRANT SELECT ON public.active_%I TO service_role',t);
EXECUTE format('REVOKE ALL ON public.active_%I FROM anon,authenticated',t);
END LOOP; END $$;