CREATE OR REPLACE FUNCTION public.platform_validate_owned_links() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE j jsonb := to_jsonb(new); oldj jsonb; k text; target_table text; linked_id uuid; valid boolean;
BEGIN
 IF TG_OP='UPDATE' THEN oldj:=to_jsonb(old); IF new.user_id IS DISTINCT FROM old.user_id THEN RAISE EXCEPTION 'Record owner cannot change' USING ERRCODE='23514'; END IF; END IF;
 FOR k,target_table IN SELECT * FROM (VALUES ('gig_id','gigs'),('project_id','projects'),('gig_company_id','companies'),('payroll_company_id','companies'),('gig_day_id','gig_dates'),('payment_id','gig_payments')) AS links(key,tab) LOOP
 IF j ? k AND j->>k IS NOT NULL THEN
 linked_id:=(j->>k)::uuid;
 EXECUTE format('SELECT EXISTS (SELECT 1 FROM public.%I WHERE id=$1 AND user_id=$2)',target_table) INTO valid USING linked_id,new.user_id;
 IF NOT valid THEN RAISE EXCEPTION 'Invalid owned record relationship' USING ERRCODE='23514'; END IF;
 END IF;
 END LOOP;
 RETURN new;
END; $$;
REVOKE ALL ON FUNCTION public.platform_validate_owned_links() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER platform_owned_links BEFORE INSERT OR UPDATE ON public.gig_payments FOR EACH ROW EXECUTE FUNCTION public.platform_validate_owned_links();
CREATE TRIGGER platform_owned_links BEFORE INSERT OR UPDATE ON public.gigs FOR EACH ROW EXECUTE FUNCTION public.platform_validate_owned_links();
CREATE TRIGGER platform_owned_links BEFORE INSERT OR UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.platform_validate_owned_links();
CREATE TRIGGER platform_owned_links BEFORE INSERT OR UPDATE ON public.documents FOR EACH ROW EXECUTE FUNCTION public.platform_validate_owned_links();
CREATE TRIGGER platform_owned_links BEFORE INSERT OR UPDATE ON public.gig_dates FOR EACH ROW EXECUTE FUNCTION public.platform_validate_owned_links();
CREATE TRIGGER platform_owned_links BEFORE INSERT OR UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION public.platform_validate_owned_links();
ALTER POLICY "Service role write" ON storage.objects TO service_role;
