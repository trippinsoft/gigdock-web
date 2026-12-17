-- A company can be a client without requiring an engagement or a tool grant.
CREATE FUNCTION public.platform_create_client(p_request_key text,p_name text,p_email text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE actor uuid := auth.uid(); prior jsonb; client uuid;
BEGIN
 IF actor IS NULL OR public.platform_can_access_workspace() IS NOT TRUE THEN
   RAISE EXCEPTION 'Pilot access required' USING ERRCODE='42501';
 END IF;
 IF coalesce(length(btrim(p_name)),0) NOT BETWEEN 1 AND 200 OR length(p_email)>254 THEN
   RAISE EXCEPTION 'Invalid client details' USING ERRCODE='22023';
 END IF;
 prior := platform.begin_work_request(actor,'create_client',p_request_key,jsonb_build_array(p_name,p_email));
 IF prior IS NOT NULL THEN RETURN prior; END IF;
 INSERT INTO public.companies(user_id,kind,name,email)
 VALUES(actor,'gig',btrim(p_name),nullif(btrim(p_email),'')) RETURNING id INTO client;
 RETURN platform.finish_work_request(actor,'create_client',p_request_key,jsonb_build_object('client_id',client));
END $$;

CREATE FUNCTION public.platform_client_history(p_client_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
 SELECT jsonb_build_object('name',c.name,'email',c.email,'address',c.address_line1,'notes',c.notes,
   'contacts',coalesce((SELECT jsonb_agg(jsonb_build_object('id',cc.id,'name',cc.name,'email',cc.email,'notes',cc.notes)
     ORDER BY cc.name,cc.id) FROM platform.freelance_client_contacts cc WHERE cc.client_id=c.id),'[]'::jsonb),
   'work',coalesce((SELECT jsonb_agg(jsonb_build_object(
     'id',g.id,'title',g.title,'date',g.start_date,'freelance',e.work_id IS NOT NULL,
     'earned',f.gross_earned,'received',f.total_paid,'remaining',f.remaining)
     ORDER BY g.start_date DESC NULLS LAST,g.id)
     FROM public.gigs g
     LEFT JOIN platform.freelance_engagements e ON e.work_id=g.id AND e.user_id=c.user_id
     CROSS JOIN LATERAL platform.work_financials(c.user_id,g.id) f
     WHERE g.user_id=c.user_id AND g.deleted_at IS NULL AND coalesce(e.client_id,g.gig_company_id)=c.id),'[]'::jsonb))
 FROM public.companies c
 WHERE c.id=p_client_id AND c.user_id=auth.uid() AND c.kind='gig'
 AND public.platform_can_access_workspace()
$$;
REVOKE EXECUTE ON FUNCTION public.platform_create_client(text,text,text), public.platform_client_history(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_create_client(text,text,text), public.platform_client_history(uuid) TO authenticated;
