CREATE TABLE platform.freelance_engagements (
  work_id uuid PRIMARY KEY REFERENCES public.gigs(id),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  project_id uuid UNIQUE NOT NULL REFERENCES public.projects(id),
  client_id uuid NOT NULL REFERENCES public.companies(id),
  fixed_fee numeric(12,2) NOT NULL CHECK (fixed_fee > 0),
  scope text NOT NULL,
  accepted_on date NOT NULL,
  completed_on date
);

CREATE TABLE platform.freelance_time (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id uuid NOT NULL REFERENCES platform.freelance_engagements(work_id),
  worked_on date NOT NULL,
  minutes integer NOT NULL CHECK (minutes BETWEEN 1 AND 1440),
  billable boolean NOT NULL,
  notes text NOT NULL
);
CREATE INDEX freelance_time_work_idx ON platform.freelance_time(work_id,worked_on);

CREATE TABLE platform.freelance_invoices (
  work_id uuid PRIMARY KEY REFERENCES platform.freelance_engagements(work_id),
  invoice_number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  invoice_date date NOT NULL,
  due_date date NOT NULL CHECK (due_date >= invoice_date),
  issuer text NOT NULL,
  recipient text NOT NULL,
  recipient_email text,
  description text NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  issued_at timestamptz
);
ALTER TABLE platform.freelance_engagements ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.freelance_time ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.freelance_invoices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON platform.freelance_engagements,platform.freelance_time,platform.freelance_invoices FROM PUBLIC,anon,authenticated;
CREATE INDEX freelance_engagement_owner_idx ON platform.freelance_engagements(user_id);

INSERT INTO public.work_roles_catalog(role_key,label,category,is_performer,sort_order) VALUES
 ('software_developer','Software developer','other',false,141),
 ('independent_consultant','Independent consultant','other',false,142)
ON CONFLICT (role_key) DO NOTHING;

CREATE FUNCTION public.platform_start_freelance(
  p_request_key text,p_title text,p_fee numeric,p_accepted_on date,p_scope text,
  p_role text DEFAULT NULL,p_client_id uuid DEFAULT NULL,p_client_name text DEFAULT NULL,p_client_email text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  actor uuid := auth.uid();
  client uuid := p_client_id;
  project uuid;
  work uuid;
  response jsonb;
BEGIN
  IF p_fee IS NULL OR NOT (p_fee BETWEEN 0.01 AND 1000000) OR p_fee<>round(p_fee,2)
     OR p_accepted_on IS NULL OR NOT isfinite(p_accepted_on)
     OR coalesce(length(btrim(p_title)),0) NOT BETWEEN 1 AND 200
     OR coalesce(length(btrim(p_scope)),0) NOT BETWEEN 1 AND 4000
     OR (client IS NULL AND coalesce(length(btrim(p_client_name)),0) NOT BETWEEN 1 AND 200)
     OR length(p_client_email)>254
  THEN RAISE EXCEPTION 'Invalid engagement details' USING ERRCODE='22023'; END IF;
  response := platform.begin_work_request(actor,'start_freelance',p_request_key,
    jsonb_build_array(p_title,p_fee,p_accepted_on,p_scope,p_role,p_client_id,p_client_name,p_client_email));
  IF response IS NOT NULL THEN RETURN response; END IF;
  IF client IS NULL THEN
    INSERT INTO public.companies(user_id,kind,name,email)
    VALUES(actor,'gig',btrim(p_client_name),nullif(btrim(p_client_email),'')) RETURNING id INTO client;
  ELSE
    PERFORM 1 FROM public.companies c WHERE c.id=client AND c.user_id=actor;
    IF NOT FOUND THEN RAISE EXCEPTION 'Client unavailable' USING ERRCODE='42501'; END IF;
  END IF;
  INSERT INTO public.projects(user_id,title,notes,gig_company_id) VALUES(actor,btrim(p_title),p_scope,client) RETURNING id INTO project;
  work := (public.platform_create_work('freelance:'||project,p_title,p_accepted_on,p_role)->>'work_id')::uuid;
  PERFORM public.platform_update_work('freelance:'||project,work,jsonb_build_object(
    'title',p_title,'project_id',project,'gig_company_id',client,'pay_type','flatRate','pay_flat_rate',p_fee,'is_unpaid',false));
  INSERT INTO platform.freelance_engagements VALUES(work,actor,project,client,p_fee,btrim(p_scope),p_accepted_on,NULL);
  RETURN platform.finish_work_request(actor,'start_freelance',p_request_key,jsonb_build_object('work_id',work,'project_id',project,'client_id',client));
END
$$;

CREATE FUNCTION public.platform_freelance_action(
  p_request_key text,p_work_id uuid,p_action text,p_date date DEFAULT NULL,p_due_date date DEFAULT NULL,
  p_minutes integer DEFAULT NULL,p_billable boolean DEFAULT NULL,p_notes text DEFAULT NULL,p_issuer text DEFAULT NULL,
  p_time_id uuid DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  actor uuid := auth.uid();
  engagement platform.freelance_engagements;
  response jsonb;
  time_id uuid;
BEGIN
  IF p_action IS NULL OR p_action NOT IN ('log_time','complete','draft_invoice','issue_invoice')
  THEN RAISE EXCEPTION 'Invalid engagement action' USING ERRCODE='22023'; END IF;
  response := platform.begin_work_request(actor,'freelance_action',p_request_key,
    jsonb_build_array(p_work_id,p_action,p_date,p_due_date,p_minutes,p_billable,p_notes,p_issuer,p_time_id));
  IF response IS NOT NULL THEN RETURN response; END IF;
  SELECT e.* INTO engagement FROM platform.freelance_engagements e JOIN public.gigs g ON g.id=e.work_id
    WHERE e.work_id=p_work_id AND e.user_id=actor AND g.user_id=actor AND g.deleted_at IS NULL FOR UPDATE OF e,g;
  IF NOT FOUND THEN RAISE EXCEPTION 'Engagement unavailable' USING ERRCODE='42501'; END IF;
  IF p_action='log_time' THEN
    IF p_date IS NULL OR NOT isfinite(p_date) OR p_date<engagement.accepted_on
      OR p_minutes IS NULL OR p_minutes NOT BETWEEN 1 AND 1440 OR p_billable IS NULL OR length(p_notes)>2000
    THEN RAISE EXCEPTION 'Invalid time entry' USING ERRCODE='22023'; END IF;
    IF p_time_id IS NULL THEN
      INSERT INTO platform.freelance_time(work_id,worked_on,minutes,billable,notes)
      VALUES(p_work_id,p_date,p_minutes,p_billable,coalesce(p_notes,'')) RETURNING id INTO time_id;
    ELSE
      UPDATE platform.freelance_time SET worked_on=p_date,minutes=p_minutes,billable=p_billable,notes=coalesce(p_notes,'')
      WHERE id=p_time_id AND work_id=p_work_id RETURNING id INTO time_id;
      IF NOT FOUND THEN RAISE EXCEPTION 'Time entry unavailable' USING ERRCODE='42501'; END IF;
    END IF;
  ELSIF p_action='complete' THEN
    IF p_date IS NULL OR NOT isfinite(p_date) OR p_date<engagement.accepted_on OR engagement.completed_on IS NOT NULL
      OR EXISTS (SELECT 1 FROM public.gig_dates d WHERE d.gig_id=p_work_id AND d.deleted_at IS NULL
        AND d.status_for_day IN ('worked','paid') AND d.base_pay_applies)
    THEN RAISE EXCEPTION 'Completion conflicts with existing work dates' USING ERRCODE='22023'; END IF;
    UPDATE platform.freelance_engagements SET completed_on=p_date WHERE work_id=p_work_id;
    PERFORM public.platform_set_work_date('freelance-completion:'||p_work_id,p_work_id,p_date,'worked',0);
  ELSIF p_action='draft_invoice' THEN
    IF engagement.completed_on IS NULL OR p_date IS NULL OR p_due_date IS NULL OR NOT isfinite(p_date)
      OR NOT isfinite(p_due_date) OR p_date<engagement.completed_on OR p_due_date<p_date
      OR coalesce(length(btrim(p_issuer)),0) NOT BETWEEN 1 AND 200
    THEN RAISE EXCEPTION 'Invalid invoice dates or issuer' USING ERRCODE='22023'; END IF;
    INSERT INTO platform.freelance_invoices(work_id,invoice_date,due_date,issuer,recipient,recipient_email,description,amount)
      SELECT p_work_id,p_date,p_due_date,btrim(p_issuer),c.name,c.email,engagement.scope,engagement.fixed_fee
      FROM public.companies c WHERE c.id=engagement.client_id AND c.user_id=actor
    ON CONFLICT ON CONSTRAINT freelance_invoices_pkey DO UPDATE
      SET invoice_date=excluded.invoice_date,due_date=excluded.due_date,issuer=excluded.issuer,
          recipient=excluded.recipient,recipient_email=excluded.recipient_email
      WHERE freelance_invoices.issued_at IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Invoice already issued' USING ERRCODE='22023'; END IF;
  ELSE
    UPDATE platform.freelance_invoices SET issued_at=clock_timestamp() WHERE work_id=p_work_id AND issued_at IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Invoice draft unavailable' USING ERRCODE='22023'; END IF;
  END IF;
  RETURN platform.finish_work_request(actor,'freelance_action',p_request_key,jsonb_build_object('work_id',p_work_id,'time_id',time_id));
END
$$;

CREATE FUNCTION public.platform_list_freelance(p_work_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT coalesce(jsonb_agg(to_jsonb(rows) ORDER BY rows.accepted_on DESC,rows.work_id),'[]'::jsonb) FROM (
    SELECT e.work_id,e.project_id,g.title,c.name AS client,e.fixed_fee,e.scope,e.accepted_on,e.completed_on,
      f.gross_earned,f.total_paid,greatest(f.remaining,0) AS earned_outstanding,
      expenses.amount AS expenses,
      CASE WHEN expenses.amount IS NOT NULL THEN f.gross_earned-expenses.amount END AS estimated_profit,
      CASE WHEN i.work_id IS NOT NULL THEN to_jsonb(i) || jsonb_build_object(
        'balance',greatest(i.amount-f.total_paid,0),'credit',greatest(f.total_paid-i.amount,0),
        'status',CASE WHEN i.issued_at IS NULL THEN 'draft' WHEN f.total_paid>=i.amount THEN 'paid'
                     WHEN f.total_paid>0 THEN 'partially_paid' ELSE 'issued' END,
        'overdue',i.issued_at IS NOT NULL AND i.due_date<current_date AND i.amount>f.total_paid
      ) END AS invoice,
      CASE WHEN p_work_id IS NOT NULL THEN coalesce((
        SELECT jsonb_agg(to_jsonb(t) ORDER BY t.worked_on DESC,t.id)
        FROM platform.freelance_time t WHERE t.work_id=e.work_id
      ),'[]'::jsonb) END AS time_entries
    FROM platform.freelance_engagements e
    JOIN public.gigs g ON g.id=e.work_id AND g.user_id=e.user_id
    JOIN public.companies c ON c.id=e.client_id AND c.user_id=e.user_id
    CROSS JOIN LATERAL platform.work_financials(e.user_id,e.work_id) f
    LEFT JOIN platform.freelance_invoices i ON i.work_id=e.work_id
    LEFT JOIN LATERAL (
      SELECT CASE WHEN public.can_use_expenses_mileage() THEN coalesce(sum(x.amount),0) END AS amount
      FROM public.work_expenses x WHERE x.gig_id=e.work_id AND x.user_id=e.user_id AND x.deleted_at IS NULL
    ) expenses ON true
    WHERE e.user_id=auth.uid() AND g.deleted_at IS NULL AND (p_work_id IS NULL OR e.work_id=p_work_id)
  ) rows
$$;

REVOKE ALL ON FUNCTION public.platform_start_freelance(text,text,numeric,date,text,text,uuid,text,text),
  public.platform_freelance_action(text,uuid,text,date,date,integer,boolean,text,text,uuid),public.platform_list_freelance(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.platform_start_freelance(text,text,numeric,date,text,text,uuid,text,text),
  public.platform_freelance_action(text,uuid,text,date,date,integer,boolean,text,text,uuid),public.platform_list_freelance(uuid) TO authenticated;

CREATE FUNCTION platform.guard_freelance_terms()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM platform.freelance_engagements e WHERE e.work_id=old.id)
    AND (new.pay_type,new.pay_flat_rate,new.is_unpaid,new.project_id,new.gig_company_id)
      IS DISTINCT FROM (old.pay_type,old.pay_flat_rate,old.is_unpaid,old.project_id,old.gig_company_id)
  THEN RAISE EXCEPTION 'Accepted engagement terms are fixed' USING ERRCODE='22023'; END IF;
  RETURN new;
END
$$;

CREATE FUNCTION platform.guard_freelance_work_dates()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  completed date;
  old_completed date;
BEGIN
  IF TG_OP='UPDATE' THEN
    SELECT completed_on INTO old_completed FROM platform.freelance_engagements WHERE work_id=old.gig_id;
    IF old_completed=old.date AND (new.date,new.gig_id,new.status_for_day,new.base_pay_applies)
      IS DISTINCT FROM (old.date,old.gig_id,old.status_for_day,old.base_pay_applies)
    THEN RAISE EXCEPTION 'Completion date is fixed' USING ERRCODE='22023'; END IF;
  END IF;
  SELECT completed_on INTO completed FROM platform.freelance_engagements WHERE work_id=new.gig_id;
  IF FOUND AND new.status_for_day IN ('worked','paid') AND new.base_pay_applies
    AND new.date IS DISTINCT FROM completed
  THEN RAISE EXCEPTION 'Use engagement completion to recognize the fixed fee' USING ERRCODE='22023'; END IF;
  RETURN new;
END
$$;
REVOKE ALL ON FUNCTION platform.guard_freelance_terms(),platform.guard_freelance_work_dates() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER platform_guard_freelance_terms BEFORE UPDATE ON public.gigs
FOR EACH ROW EXECUTE FUNCTION platform.guard_freelance_terms();
CREATE TRIGGER platform_guard_freelance_work_dates BEFORE INSERT OR UPDATE OF date,gig_id,status_for_day,base_pay_applies ON public.gig_dates
FOR EACH ROW EXECUTE FUNCTION platform.guard_freelance_work_dates();

CREATE TABLE platform.assistant_project_time_drafts (
  thread_id uuid PRIMARY KEY REFERENCES platform.ai_conversations(id) ON DELETE CASCADE,
  revision uuid NOT NULL DEFAULT gen_random_uuid(),
  fields jsonb NOT NULL,
  saved boolean NOT NULL DEFAULT false
);
ALTER TABLE platform.assistant_project_time_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON platform.assistant_project_time_drafts FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.platform_assistant_thread(p_id uuid, p_before bigint DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE v_title text;
BEGIN
  SELECT c.title INTO v_title FROM platform.ai_conversations c
   WHERE c.id=p_id AND c.user_id=auth.uid() AND c.kind='assistant' AND platform.has_pilot_access(auth.uid());
  IF NOT FOUND THEN RAISE EXCEPTION 'Conversation unavailable' USING ERRCODE='42501'; END IF;
  RETURN jsonb_build_object('id',p_id,'title',v_title,'gigDraft',(
    SELECT jsonb_build_object('revision',d.revision,'fields',d.fields,'workId',d.work_id,'projectTitle',p.title)
    FROM platform.assistant_gig_drafts d
    LEFT JOIN public.projects p ON p.id=(d.fields->>'projectId')::uuid AND p.user_id=auth.uid()
    WHERE d.thread_id=p_id
  ),'projectTimeDraft',(
    SELECT jsonb_build_object('revision',d.revision,'fields',d.fields,'saved',d.saved)
    FROM platform.assistant_project_time_drafts d WHERE d.thread_id=p_id
  ),'turns',coalesce((
    SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM (
      SELECT id,prompt,answer FROM platform.ai_conversation_turns
      WHERE conversation_id=p_id AND (p_before IS NULL OR id<p_before)
      ORDER BY id DESC LIMIT 25
    ) t
  ), '[]'::jsonb));
END
$$;

CREATE FUNCTION public.platform_assistant_append_project_time(p_id uuid,p_expected bigint,p_prompt text,p_answer text,p_patch jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  thread uuid;
  fields jsonb;
  project uuid;
BEGIN
  thread := (public.platform_assistant_append_turn(p_id,p_expected,p_prompt,p_answer)->>'id')::uuid;
  IF jsonb_typeof(p_patch) IS DISTINCT FROM 'object' OR p_patch='{}'::jsonb
    OR p_patch - ARRAY['work_id','date','minutes','billable','notes'] <> '{}'::jsonb
    OR EXISTS (SELECT 1 FROM jsonb_each(p_patch) item WHERE jsonb_typeof(item.value) <>
       CASE item.key WHEN 'minutes' THEN 'number' WHEN 'billable' THEN 'boolean' ELSE 'string' END)
  THEN RAISE EXCEPTION 'Invalid project time draft' USING ERRCODE='22023'; END IF;
  SELECT d.fields INTO fields FROM platform.assistant_project_time_drafts d WHERE d.thread_id=thread AND NOT d.saved;
  fields := coalesce(fields,'{}'::jsonb)||p_patch;
  project := (fields->>'work_id')::uuid;
  IF project IS NOT NULL AND NOT EXISTS (SELECT 1 FROM platform.freelance_engagements e JOIN public.gigs g ON g.id=e.work_id
      WHERE e.work_id=project AND e.user_id=auth.uid() AND g.deleted_at IS NULL)
  THEN RAISE EXCEPTION 'Project unavailable' USING ERRCODE='42501'; END IF;
  IF length(fields->>'notes')>2000 OR (fields->>'minutes')::numeric NOT BETWEEN 1 AND 1440
    OR mod((fields->>'minutes')::numeric,1)<>0
    OR (fields ? 'date' AND (NOT isfinite((fields->>'date')::date) OR to_char((fields->>'date')::date,'YYYY-MM-DD')<>fields->>'date'))
  THEN RAISE EXCEPTION 'Invalid project time' USING ERRCODE='22023'; END IF;
  IF project IS NOT NULL THEN
    fields := fields || jsonb_build_object('title',(SELECT title FROM public.gigs WHERE id=project));
  END IF;
  INSERT INTO platform.assistant_project_time_drafts(thread_id,fields) VALUES(thread,fields)
  ON CONFLICT ON CONSTRAINT assistant_project_time_drafts_pkey DO UPDATE
  SET fields=excluded.fields,saved=false,revision=excluded.revision;
  RETURN public.platform_assistant_thread(thread);
END
$$;

CREATE FUNCTION public.platform_assistant_confirm_project_time(p_id uuid,p_revision uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  draft platform.assistant_project_time_drafts;
BEGIN
  PERFORM 1 FROM platform.ai_conversations WHERE id=p_id AND user_id=auth.uid()
    AND kind='assistant' AND platform.has_pilot_access(auth.uid()) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Conversation unavailable' USING ERRCODE='42501'; END IF;
  SELECT * INTO draft FROM platform.assistant_project_time_drafts WHERE thread_id=p_id;
  IF NOT FOUND OR draft.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Draft changed' USING ERRCODE='40001'; END IF;
  IF draft.saved THEN RETURN public.platform_assistant_thread(p_id); END IF;
  PERFORM public.platform_freelance_action('assistant-time:'||p_revision,(draft.fields->>'work_id')::uuid,'log_time',
    (draft.fields->>'date')::date,NULL,(draft.fields->>'minutes')::integer,(draft.fields->>'billable')::boolean,draft.fields->>'notes');
  UPDATE platform.assistant_project_time_drafts SET saved=true WHERE thread_id=p_id;
  PERFORM public.platform_assistant_append_turn(p_id,(
    SELECT max(id) FROM platform.ai_conversation_turns WHERE conversation_id=p_id
  ),'Confirm project time','Saved the project time entry.');
  RETURN public.platform_assistant_thread(p_id);
END
$$;

REVOKE ALL ON FUNCTION public.platform_assistant_append_project_time(uuid,bigint,text,text,jsonb),
  public.platform_assistant_confirm_project_time(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.platform_assistant_append_project_time(uuid,bigint,text,text,jsonb),
  public.platform_assistant_confirm_project_time(uuid,uuid) TO authenticated;
