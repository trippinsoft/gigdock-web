-- A time entry belongs to its project or to its owner while unassigned.
ALTER TABLE platform.freelance_time ALTER COLUMN work_id DROP NOT NULL,
 ADD COLUMN standalone_owner uuid REFERENCES auth.users(id) ON DELETE CASCADE,
 ADD CONSTRAINT time_one_owner CHECK (num_nonnulls(work_id,standalone_owner)=1);
CREATE INDEX freelance_unassigned ON platform.freelance_time(standalone_owner,worked_on DESC) WHERE standalone_owner IS NOT NULL;
ALTER TABLE platform.freelance_timers ALTER COLUMN work_id DROP NOT NULL;

CREATE FUNCTION public.platform_personal_time() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('timer',(SELECT jsonb_build_object('work_id',work_id,'started_at',started_at,'notes',notes)
 FROM platform.freelance_timers WHERE user_id=auth.uid()),
 'entries',coalesce((SELECT jsonb_agg(to_jsonb(t)-'standalone_owner' ORDER BY worked_on DESC,id)
 FROM platform.freelance_time t WHERE standalone_owner=auth.uid()),'[]'::jsonb))
 WHERE auth.uid() IS NOT NULL AND public.platform_can_access_workspace()
$$;

CREATE FUNCTION public.platform_personal_time_action(p_key text,p_action text,p_day date DEFAULT NULL,
 p_minutes integer DEFAULT NULL,p_billable boolean DEFAULT false,p_notes text DEFAULT '',
 p_entry uuid DEFAULT NULL,p_project uuid DEFAULT NULL,p_started timestamptz DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); prior jsonb; timer platform.freelance_timers; done uuid;
BEGIN
 IF public.platform_can_access_workspace() IS NOT TRUE OR actor IS NULL THEN RAISE insufficient_privilege; END IF;
 prior:=platform.begin_work_request(actor,'personal_time',p_key,jsonb_build_array(p_action,p_day,p_minutes,p_billable,p_notes,p_entry,p_project,p_started));
 IF prior IS NOT NULL THEN RETURN prior; END IF;
 IF p_action IN ('stop','cancel') THEN
   SELECT * INTO STRICT timer FROM platform.freelance_timers WHERE user_id=actor AND work_id IS NULL AND started_at=p_started FOR UPDATE;
   DELETE FROM platform.freelance_timers WHERE user_id=actor;
   IF p_action='stop' THEN
     IF clock_timestamp()-timer.started_at > interval '24 hours' THEN RAISE EXCEPTION 'Timer exceeds one day. Discard and log manually.'; END IF;
     INSERT INTO platform.freelance_time(standalone_owner,worked_on,minutes,billable,notes)
     VALUES(actor,timer.worked_on,least(1440,greatest(1,floor(extract(epoch FROM (clock_timestamp()-timer.started_at))/60)::integer)),timer.billable,timer.notes)
     RETURNING id INTO done;
   END IF;
 ELSIF p_action IN ('save','start') AND isfinite(p_day) AND length(p_notes)<=2000 AND p_billable IS NOT NULL THEN
   IF p_action='start' THEN
     INSERT INTO platform.freelance_timers(user_id,work_id,started_at,worked_on,billable,notes)
     VALUES(actor,NULL,clock_timestamp(),p_day,p_billable,p_notes);
   ELSIF p_entry IS NULL THEN
     INSERT INTO platform.freelance_time(standalone_owner,worked_on,minutes,billable,notes)
     VALUES(actor,p_day,p_minutes,p_billable,p_notes) RETURNING id INTO done;
   ELSE
     UPDATE platform.freelance_time SET worked_on=p_day,minutes=p_minutes,billable=p_billable,notes=p_notes
     WHERE id=p_entry AND standalone_owner=actor RETURNING id INTO STRICT done;
   END IF;
 ELSIF p_action='assign' THEN
   PERFORM 1 FROM platform.freelance_engagements e JOIN public.gigs g ON g.id=e.work_id
     JOIN platform.freelance_time t ON t.id=p_entry AND t.standalone_owner=actor
     WHERE e.work_id=p_project AND e.user_id=actor AND g.user_id=actor AND g.deleted_at IS NULL
     AND t.worked_on>=e.accepted_on FOR UPDATE OF e,t;
   IF NOT FOUND THEN RAISE insufficient_privilege; END IF;
   UPDATE platform.freelance_time SET standalone_owner=NULL,work_id=p_project WHERE id=p_entry AND standalone_owner=actor RETURNING id INTO STRICT done;
 ELSE RAISE invalid_parameter_value; END IF;
 RETURN platform.finish_work_request(actor,'personal_time',p_key,jsonb_build_object('entry',done));
END $$;

CREATE FUNCTION public.platform_direct_invoice(p_key text,p_issuer text,p_date date,p_due date,p_lines jsonb,
 p_client uuid DEFAULT NULL,p_name text DEFAULT NULL,p_email text DEFAULT NULL,p_role text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); prior jsonb; total numeric; work uuid; invoice uuid; label text;
BEGIN
 IF actor IS NULL OR public.platform_can_access_workspace() IS NOT TRUE THEN RAISE insufficient_privilege; END IF;
 IF jsonb_array_length(p_lines) NOT BETWEEN 1 AND 100 OR p_lines IS NULL OR EXISTS(
   SELECT FROM jsonb_array_elements(p_lines) l WHERE coalesce(length(btrim(l->>'description')),0) NOT BETWEEN 1 AND 200
    OR coalesce(l->>'amount','') !~ '^[0-9]{1,7}([.][0-9]{1,2})?$' OR (l->>'amount')::numeric<=0)
 THEN RAISE invalid_parameter_value; END IF;
 prior:=platform.begin_work_request(actor,'direct_invoice',p_key,jsonb_build_array(p_issuer,p_date,p_due,p_lines,p_client,p_name,p_email,p_role));
 IF prior IS NOT NULL THEN RETURN prior; END IF;
 SELECT sum((l->>'amount')::numeric) INTO total FROM jsonb_array_elements(p_lines) l;
 label:=btrim(p_lines->0->>'description');
 work:=(public.platform_start_freelance(gen_random_uuid()::text,label,total,p_date,label,p_role,p_client,p_name,p_email)->>'work_id')::uuid;
 invoice:=(public.platform_manage_billing(gen_random_uuid()::text,work,'draft',NULL,'milestone',p_date,p_due,p_issuer,label,total)->>'invoice_id')::uuid;
 UPDATE platform.billing_lines SET amount=(p_lines->0->>'amount')::numeric WHERE invoice_id=invoice;
 INSERT INTO platform.billing_lines(invoice_id,description,amount)
 SELECT invoice,btrim(l->>'description'),(l->>'amount')::numeric FROM jsonb_array_elements(p_lines-0) l;
 RETURN platform.finish_work_request(actor,'direct_invoice',p_key,jsonb_build_object('work_id',work,'invoice_id',invoice));
END $$;
REVOKE ALL ON FUNCTION public.platform_personal_time(),public.platform_personal_time_action(text,text,date,integer,boolean,text,uuid,uuid,timestamptz),public.platform_direct_invoice(text,text,date,date,jsonb,uuid,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.platform_personal_time(),public.platform_personal_time_action(text,text,date,integer,boolean,text,uuid,uuid,timestamptz),public.platform_direct_invoice(text,text,date,date,jsonb,uuid,text,text,text) TO authenticated;
