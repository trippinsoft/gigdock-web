ALTER TABLE platform.freelance_engagements ALTER COLUMN fixed_fee DROP NOT NULL,
  ADD COLUMN hourly_rate numeric(12,2),
  ADD CONSTRAINT freelance_pricing_model CHECK (
    (fixed_fee IS NOT NULL AND hourly_rate IS NULL) OR
    (fixed_fee IS NULL AND hourly_rate IS NOT NULL AND hourly_rate > 0)
  );
CREATE TABLE platform.billing_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id uuid NOT NULL REFERENCES platform.freelance_engagements(work_id),
  number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  kind text NOT NULL CHECK (kind IN ('hourly','deposit','milestone')),
  invoice_date date NOT NULL,
  due_date date NOT NULL CHECK (due_date >= invoice_date),
  issuer text NOT NULL,
  recipient text NOT NULL,
  recipient_email text,
  recipient_address text,
  issued_at timestamptz,
  voided_at timestamptz,
  view_token_hash bytea UNIQUE
);
CREATE INDEX billing_invoices_work ON platform.billing_invoices(work_id);
CREATE TABLE platform.billing_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES platform.billing_invoices(id),
  description text NOT NULL,
  amount numeric(12,2) NOT NULL,
  time_id uuid REFERENCES platform.freelance_time(id),
  expense_id uuid REFERENCES public.work_expenses(id),
  minutes integer,
  hourly_rate numeric(12,2),
  released boolean NOT NULL DEFAULT false,
  CHECK (num_nonnulls(time_id,expense_id) <= 1),
  CHECK ((time_id IS NULL AND minutes IS NULL AND hourly_rate IS NULL) OR
    (time_id IS NOT NULL AND minutes IS NOT NULL AND hourly_rate IS NOT NULL))
);
CREATE UNIQUE INDEX billing_lines_time ON platform.billing_lines(time_id) WHERE time_id IS NOT NULL AND NOT released;
CREATE UNIQUE INDEX billing_lines_expense ON platform.billing_lines(expense_id) WHERE expense_id IS NOT NULL AND NOT released;
CREATE INDEX billing_lines_invoice ON platform.billing_lines(invoice_id);
CREATE TABLE platform.billing_allocations (
  invoice_id uuid NOT NULL REFERENCES platform.billing_invoices(id),
  payment_id uuid NOT NULL REFERENCES public.gig_payments(id),
  amount numeric(12,2) NOT NULL CHECK (amount <> 0),
  PRIMARY KEY(invoice_id,payment_id)
);
CREATE INDEX billing_allocations_payment ON platform.billing_allocations(payment_id);
CREATE TABLE platform.freelance_timers (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id),
  work_id uuid NOT NULL REFERENCES platform.freelance_engagements(work_id),
  started_at timestamptz NOT NULL,
  worked_on date NOT NULL,
  billable boolean NOT NULL,
  notes text NOT NULL
);
CREATE TABLE platform.freelance_client_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.companies(id),
  name text NOT NULL,
  email text,
  notes text
);
CREATE INDEX freelance_contacts_client ON platform.freelance_client_contacts(client_id);
ALTER TABLE platform.billing_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.billing_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.billing_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.freelance_timers ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.freelance_client_contacts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON platform.billing_invoices,platform.billing_lines,platform.billing_allocations,
 platform.freelance_timers,platform.freelance_client_contacts FROM PUBLIC,anon,authenticated;
CREATE FUNCTION platform.start_hourly_freelance(actor uuid,
  p_request_key text,p_title text,p_hourly_rate numeric,p_accepted_on date,p_scope text,
  p_role text DEFAULT NULL,p_client_id uuid DEFAULT NULL,p_client_name text DEFAULT NULL,p_client_email text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  client uuid := p_client_id;
  project uuid;
  work uuid;
  response jsonb;
BEGIN
  IF p_hourly_rate IS NULL OR NOT (p_hourly_rate BETWEEN 0.01 AND 1000000) OR p_hourly_rate<>round(p_hourly_rate,2)
     OR p_accepted_on IS NULL OR NOT isfinite(p_accepted_on)
     OR coalesce(length(btrim(p_title)),0) NOT BETWEEN 1 AND 200
     OR coalesce(length(btrim(p_scope)),0) NOT BETWEEN 1 AND 4000
     OR (client IS NULL AND coalesce(length(btrim(p_client_name)),0) NOT BETWEEN 1 AND 200)
     OR length(p_client_email)>254
  THEN RAISE EXCEPTION 'Invalid engagement details' USING ERRCODE='22023'; END IF;
  response := platform.begin_work_request(actor,'start_hourly_freelance',p_request_key,
    jsonb_build_array(p_title,p_hourly_rate,p_accepted_on,p_scope,p_role,p_client_id,p_client_name,p_client_email));
  IF response IS NOT NULL THEN RETURN response; END IF;
  IF client IS NULL THEN
    INSERT INTO public.companies(user_id,kind,name,email)
    VALUES(actor,'gig',btrim(p_client_name),nullif(btrim(p_client_email),'')) RETURNING id INTO client;
  ELSE
    PERFORM 1 FROM public.companies c WHERE c.id=client AND c.user_id=actor;
    IF NOT FOUND THEN RAISE EXCEPTION 'Client unavailable' USING ERRCODE='42501'; END IF;
  END IF;
  INSERT INTO public.projects(user_id,title,notes,gig_company_id) VALUES(actor,btrim(p_title),p_scope,client) RETURNING id INTO project;
  work := (platform.create_work(actor,'create_work','freelance:'||project,p_title,p_accepted_on,p_role,p_hourly_rate)->>'work_id')::uuid;
  UPDATE public.gigs SET project_id=project,gig_company_id=client,pay_currency='USD',is_unpaid=false
    WHERE id=work AND user_id=actor;
  INSERT INTO platform.freelance_engagements(work_id,user_id,project_id,client_id,hourly_rate,scope,accepted_on)
  VALUES(work,actor,project,client,p_hourly_rate,btrim(p_scope),p_accepted_on);
  RETURN platform.finish_work_request(actor,'start_hourly_freelance',p_request_key,jsonb_build_object('work_id',work,'project_id',project,'client_id',client));
END
$$;
CREATE FUNCTION public.platform_start_hourly_freelance(
  p_request_key text,p_title text,p_hourly_rate numeric,p_accepted_on date,p_scope text,
  p_role text DEFAULT NULL,p_client_id uuid DEFAULT NULL,p_client_name text DEFAULT NULL,p_client_email text DEFAULT NULL
) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$ SELECT platform.start_hourly_freelance(auth.uid(),p_request_key,p_title,p_hourly_rate,p_accepted_on,p_scope,
 p_role,p_client_id,p_client_name,p_client_email) $$;

CREATE FUNCTION platform.freelance_action(actor uuid,
  p_request_key text,p_work_id uuid,p_action text,p_date date DEFAULT NULL,p_due_date date DEFAULT NULL,
  p_minutes integer DEFAULT NULL,p_billable boolean DEFAULT NULL,p_notes text DEFAULT NULL,p_issuer text DEFAULT NULL,
  p_time_id uuid DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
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
    IF engagement.hourly_rate IS NOT NULL OR p_date IS NULL OR NOT isfinite(p_date) OR p_date<engagement.accepted_on OR engagement.completed_on IS NOT NULL
      OR EXISTS (SELECT 1 FROM public.gig_dates d WHERE d.gig_id=p_work_id AND d.deleted_at IS NULL
        AND d.status_for_day IN ('worked','paid') AND d.base_pay_applies)
    THEN RAISE EXCEPTION 'Completion conflicts with existing work dates' USING ERRCODE='22023'; END IF;
    UPDATE platform.freelance_engagements SET completed_on=p_date WHERE work_id=p_work_id;
    PERFORM public.platform_set_work_date('freelance-completion:'||p_work_id,p_work_id,p_date,'worked',0);
  ELSIF p_action='draft_invoice' THEN
    IF engagement.hourly_rate IS NOT NULL OR EXISTS(SELECT 1 FROM platform.billing_invoices WHERE work_id=p_work_id)
      OR engagement.completed_on IS NULL OR p_date IS NULL OR p_due_date IS NULL OR NOT isfinite(p_date)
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
CREATE OR REPLACE FUNCTION public.platform_freelance_action(
  p_request_key text,p_work_id uuid,p_action text,p_date date DEFAULT NULL,p_due_date date DEFAULT NULL,
  p_minutes integer DEFAULT NULL,p_billable boolean DEFAULT NULL,p_notes text DEFAULT NULL,p_issuer text DEFAULT NULL,
  p_time_id uuid DEFAULT NULL
) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$ SELECT platform.freelance_action(auth.uid(),p_request_key,p_work_id,p_action,p_date,p_due_date,p_minutes,p_billable,p_notes,p_issuer,p_time_id) $$;

CREATE OR REPLACE FUNCTION platform.guard_freelance_terms()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM platform.freelance_engagements e WHERE e.work_id=old.id)
    AND (new.pay_type,new.pay_flat_rate,new.pay_hourly_rate,new.is_unpaid,new.project_id,new.gig_company_id)
      IS DISTINCT FROM (old.pay_type,old.pay_flat_rate,old.pay_hourly_rate,old.is_unpaid,old.project_id,old.gig_company_id)
  THEN RAISE EXCEPTION 'Accepted engagement terms are fixed' USING ERRCODE='22023'; END IF;
  RETURN new;
END
$$;


CREATE FUNCTION platform.freelance_day_minutes(p_work uuid,p_day date,p_billable_only boolean)
RETURNS integer LANGUAGE sql STABLE SET search_path TO ''
AS $$
 SELECT coalesce(sum(minutes),0)::integer FROM platform.freelance_time
 WHERE work_id=p_work AND worked_on=p_day AND (NOT p_billable_only OR billable)
$$;

CREATE FUNCTION platform.sync_freelance_day(p_work uuid,p_day date)
RETURNS void LANGUAGE plpgsql SET search_path TO ''
AS $$
DECLARE actor uuid;
DECLARE billable integer;
BEGIN
  SELECT user_id INTO actor FROM platform.freelance_engagements WHERE work_id=p_work AND hourly_rate IS NOT NULL;
  IF NOT FOUND THEN RETURN; END IF;
  IF platform.freelance_day_minutes(p_work,p_day,false)>1440 THEN
    RAISE EXCEPTION 'Combined time exceeds 24 hours for this project day' USING ERRCODE='22023';
  END IF;
  billable := platform.freelance_day_minutes(p_work,p_day,true);
  INSERT INTO public.gig_dates(user_id,gig_id,date,status_for_day,hours_total,base_pay_applies)
  VALUES(actor,p_work,p_day,'worked',billable::numeric/60,true)
  ON CONFLICT (gig_id,date) DO UPDATE SET status_for_day='worked',hours_total=excluded.hours_total,base_pay_applies=true,deleted_at=NULL;
  UPDATE public.gigs SET start_date=least(start_date,p_day),end_date=greatest(end_date,p_day) WHERE id=p_work;
END
$$;

CREATE FUNCTION platform.guard_billed_time()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM platform.billing_lines WHERE time_id=old.id AND NOT released) THEN
    RAISE EXCEPTION 'Time is on an invoice. Void its draft or use an invoice adjustment.' USING ERRCODE='22023';
  END IF;
  RETURN CASE WHEN TG_OP='DELETE' THEN old ELSE new END;
END
$$;
CREATE TRIGGER guard_billed_time BEFORE UPDATE OR DELETE ON platform.freelance_time FOR EACH ROW EXECUTE FUNCTION platform.guard_billed_time();

CREATE FUNCTION platform.sync_freelance_time()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
BEGIN
  IF TG_OP<>'DELETE' THEN PERFORM platform.sync_freelance_day(new.work_id,new.worked_on); END IF;
  IF TG_OP='DELETE' OR (TG_OP='UPDATE' AND (old.work_id,old.worked_on) IS DISTINCT FROM (new.work_id,new.worked_on)) THEN
    PERFORM platform.sync_freelance_day(old.work_id,old.worked_on);
  END IF;
  RETURN NULL;
END
$$;
CREATE TRIGGER sync_freelance_time AFTER INSERT OR UPDATE OR DELETE ON platform.freelance_time
FOR EACH ROW EXECUTE FUNCTION platform.sync_freelance_time();

CREATE FUNCTION platform.guard_hourly_gig_dates()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE target public.gig_dates;
BEGIN
  target := CASE WHEN TG_OP='DELETE' THEN old ELSE new END;
  IF NOT EXISTS (SELECT 1 FROM platform.freelance_engagements e WHERE e.work_id=target.gig_id AND e.hourly_rate IS NOT NULL) THEN RETURN target; END IF;
  -- Whole gig deletion can still soft-delete derived dates and later restore them.
  IF TG_OP='UPDATE' AND new.deleted_at IS NOT NULL AND EXISTS(
      SELECT 1 FROM public.gigs g WHERE g.id=target.gig_id AND g.deleted_at IS NOT NULL)
    AND (new.gig_id,new.date,new.hours_total,new.status_for_day,new.base_pay_applies)
      IS NOT DISTINCT FROM (old.gig_id,old.date,old.hours_total,old.status_for_day,old.base_pay_applies)
  THEN RETURN new; END IF;
  IF TG_OP='DELETE' OR target.deleted_at IS NOT NULL OR NOT target.base_pay_applies
    OR target.status_for_day IS DISTINCT FROM 'worked'
    OR target.hours_total IS DISTINCT FROM platform.freelance_day_minutes(target.gig_id,target.date,true)::numeric/60
    OR (TG_OP='UPDATE' AND (new.gig_id,new.date) IS DISTINCT FROM (old.gig_id,old.date))
  THEN RAISE EXCEPTION 'Edit hourly time in the freelance project' USING ERRCODE='22023'; END IF;
  RETURN target;
END
$$;
CREATE TRIGGER guard_hourly_gig_dates BEFORE INSERT OR DELETE OR UPDATE OF gig_id,date,hours_total,status_for_day,base_pay_applies,deleted_at
ON public.gig_dates FOR EACH ROW EXECUTE FUNCTION platform.guard_hourly_gig_dates();

CREATE FUNCTION public.platform_freelance_timer(
 p_request_key text,p_work_id uuid,p_action text,p_date date DEFAULT NULL,p_billable boolean DEFAULT true,p_notes text DEFAULT ''
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE actor uuid := auth.uid();
DECLARE entry platform.freelance_timers;
DECLARE response jsonb;
DECLARE spent integer;
BEGIN
 IF p_action IS NULL OR p_action NOT IN ('start','stop','cancel') THEN RAISE EXCEPTION 'Invalid timer action' USING ERRCODE='22023'; END IF;
 response := platform.begin_work_request(actor,'freelance_timer',p_request_key,jsonb_build_array(p_work_id,p_action,p_date,p_billable,p_notes));
 IF response IS NOT NULL THEN RETURN response; END IF;
 IF p_action='start' THEN
   IF p_date IS NULL OR NOT isfinite(p_date) OR p_billable IS NULL OR length(coalesce(p_notes,''))>2000
   THEN RAISE EXCEPTION 'Invalid timer details' USING ERRCODE='22023'; END IF;
   PERFORM 1 FROM platform.freelance_engagements e JOIN public.gigs g ON g.id=e.work_id
   WHERE e.work_id=p_work_id AND e.user_id=actor AND g.deleted_at IS NULL AND p_date>=e.accepted_on;
   IF NOT FOUND THEN RAISE EXCEPTION 'Project unavailable' USING ERRCODE='42501'; END IF;
   INSERT INTO platform.freelance_timers VALUES(actor,p_work_id,clock_timestamp(),p_date,p_billable,coalesce(p_notes,''));
   response := jsonb_build_object('running',true);
 ELSE
   SELECT * INTO entry FROM platform.freelance_timers WHERE user_id=actor AND work_id=p_work_id FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'No timer for this project' USING ERRCODE='22023'; END IF;
   response := jsonb_build_object('running',false);
   IF p_action='stop' THEN
     spent := greatest(1,floor(extract(epoch FROM (clock_timestamp()-entry.started_at))/60)::integer);
     response := response || public.platform_freelance_action('timer:'||extract(epoch FROM entry.started_at),p_work_id,
       'log_time',entry.worked_on,NULL,spent,entry.billable,entry.notes);
   END IF;
   DELETE FROM platform.freelance_timers WHERE user_id=actor;
 END IF;
 RETURN platform.finish_work_request(actor,'freelance_timer',p_request_key,response);
END
$$;

CREATE OR REPLACE FUNCTION platform.guard_freelance_work_dates()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  completed date;
  old_completed date;
BEGIN
  IF EXISTS (SELECT 1 FROM platform.freelance_engagements WHERE work_id=new.gig_id AND hourly_rate IS NOT NULL) THEN
    RETURN new;
  END IF;
  IF TG_OP='UPDATE' THEN
    SELECT completed_on INTO old_completed FROM platform.freelance_engagements WHERE work_id=old.gig_id;
    IF old_completed=old.date AND old.status_for_day IN ('worked','paid') AND old.base_pay_applies
      AND (new.date,new.gig_id,new.status_for_day,new.base_pay_applies)
      IS DISTINCT FROM (old.date,old.gig_id,old.status_for_day,old.base_pay_applies)
    THEN RAISE EXCEPTION 'Completion date is fixed' USING ERRCODE='22023'; END IF;
    IF old_completed=old.date AND old.deleted_at IS NULL AND new.deleted_at IS NOT NULL
      AND EXISTS (SELECT 1 FROM public.gigs g WHERE g.id=old.gig_id AND g.deleted_at IS NULL)
    THEN RAISE EXCEPTION 'Completion date belongs to the engagement' USING ERRCODE='22023'; END IF;
  END IF;
  SELECT completed_on INTO completed FROM platform.freelance_engagements WHERE work_id=new.gig_id;
  IF FOUND AND new.status_for_day IN ('worked','paid') AND new.base_pay_applies
    AND new.date IS DISTINCT FROM completed
  THEN RAISE EXCEPTION 'Use engagement completion to recognize the fixed fee' USING ERRCODE='22023'; END IF;
  RETURN new;
END
$$;

CREATE FUNCTION platform.billing_invoice_json(p_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO ''
AS $$
  SELECT jsonb_build_object('id',i.id,'number','GB-'||i.number,'kind',i.kind,'invoice_date',i.invoice_date,'due_date',i.due_date,
    'issuer',i.issuer,'recipient',i.recipient,'recipient_email',i.recipient_email,'recipient_address',i.recipient_address,
    'amount',l.amount,'paid',p.paid,'balance',greatest(l.amount-p.paid,0),'credit_balance',greatest(p.paid-l.amount,0),
    'status',CASE WHEN i.voided_at IS NOT NULL THEN 'void' WHEN i.issued_at IS NULL THEN 'draft'
      WHEN p.paid>=l.amount THEN 'paid' WHEN p.paid>0 THEN 'partially_paid' ELSE 'issued' END,
    'overdue',i.issued_at IS NOT NULL AND i.voided_at IS NULL AND i.due_date<current_date AND l.amount>p.paid,
    'lines',l.items,'allocations',p.items)
  FROM platform.billing_invoices i
  CROSS JOIN LATERAL (
    SELECT coalesce(sum(x.amount),0) amount,coalesce(jsonb_agg(
      jsonb_build_object('description',x.description,'amount',x.amount,'minutes',x.minutes,'hourly_rate',x.hourly_rate)
      ORDER BY x.id),'[]'::jsonb) items FROM platform.billing_lines x WHERE x.invoice_id=i.id
  ) l
  CROSS JOIN LATERAL (
    SELECT coalesce(sum(a.amount),0) paid,coalesce(jsonb_agg(jsonb_build_object('payment_id',a.payment_id,'amount',a.amount,'date',g.pay_date)
      ORDER BY g.pay_date,g.id),'[]'::jsonb) items
    FROM platform.billing_allocations a JOIN public.gig_payments g ON g.id=a.payment_id
    WHERE a.invoice_id=i.id AND g.deleted_at IS NULL
  ) p WHERE i.id=p_id
$$;

CREATE FUNCTION platform.apply_billing_receipt(p_work uuid,p_invoice uuid,p_payment uuid,p_amount numeric)
RETURNS void LANGUAGE plpgsql SET search_path TO ''
AS $$
DECLARE receipt public.gig_payments;
DECLARE used numeric;
BEGIN
  SELECT * INTO receipt FROM public.gig_payments WHERE id=p_payment AND gig_id=p_work AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Receipt unavailable' USING ERRCODE='42501'; END IF;
  SELECT coalesce(sum(amount),0) INTO used FROM platform.billing_allocations WHERE payment_id=p_payment;
  IF p_amount IS NULL OR receipt.gross_pay IS NULL OR p_amount=0 OR p_amount<>round(p_amount,2)
    OR sign(p_amount)<>sign(receipt.gross_pay) OR abs(used+p_amount)>abs(receipt.gross_pay)
  THEN RAISE EXCEPTION 'Allocation exceeds available recorded cash' USING ERRCODE='22023'; END IF;
  INSERT INTO platform.billing_allocations AS a(invoice_id,payment_id,amount) VALUES(p_invoice,p_payment,p_amount)
  ON CONFLICT (invoice_id,payment_id) DO UPDATE SET amount=a.amount+excluded.amount;
END
$$;

CREATE FUNCTION platform.manage_billing(actor uuid,
 p_request_key text,p_work_id uuid,p_action text,p_invoice_id uuid DEFAULT NULL,p_kind text DEFAULT NULL,
 p_date date DEFAULT NULL,p_due_date date DEFAULT NULL,p_issuer text DEFAULT NULL,p_description text DEFAULT NULL,
 p_amount numeric DEFAULT NULL,p_time_ids uuid[] DEFAULT NULL,p_expense_ids uuid[] DEFAULT NULL,p_payment_id uuid DEFAULT NULL,
 p_contact_id uuid DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE e platform.freelance_engagements;
DECLARE inv platform.billing_invoices;
DECLARE invoice uuid := p_invoice_id;
DECLARE pay uuid;
DECLARE response jsonb;
DECLARE assigned numeric;
DECLARE row_count integer;
BEGIN
  IF p_action IS NULL OR p_action NOT IN ('draft','issue','void_draft','allocate','receipt','credit')
    OR length(p_description)>2000
  THEN RAISE EXCEPTION 'Invalid billing action' USING ERRCODE='22023'; END IF;
  response := platform.begin_work_request(actor,'manage_billing',p_request_key,
    jsonb_build_array(p_work_id,p_action,p_invoice_id,p_kind,p_date,p_due_date,p_issuer,p_description,p_amount,p_time_ids,p_expense_ids,p_payment_id,p_contact_id));
  IF response IS NOT NULL THEN RETURN response; END IF;
  SELECT f.* INTO e FROM platform.freelance_engagements f JOIN public.gigs g ON g.id=f.work_id
  WHERE f.work_id=p_work_id AND f.user_id=actor AND g.user_id=actor AND g.deleted_at IS NULL FOR UPDATE OF f,g;
  IF NOT FOUND THEN RAISE EXCEPTION 'Project unavailable' USING ERRCODE='42501'; END IF;
  IF p_action='draft' THEN
    IF EXISTS(SELECT 1 FROM platform.freelance_invoices WHERE work_id=p_work_id)
      OR p_kind IS NULL OR p_kind NOT IN ('hourly','deposit','milestone')
      OR p_date IS NULL OR p_due_date IS NULL OR NOT isfinite(p_date) OR NOT isfinite(p_due_date) OR p_date<e.accepted_on OR p_due_date<p_date
      OR coalesce(length(btrim(p_issuer)),0) NOT BETWEEN 1 AND 200
      OR coalesce(cardinality(p_time_ids),0)>200 OR coalesce(cardinality(p_expense_ids),0)>200
    THEN RAISE EXCEPTION 'Invalid invoice details or existing legacy invoice' USING ERRCODE='22023'; END IF;
    IF p_contact_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM platform.freelance_client_contacts WHERE id=p_contact_id AND client_id=e.client_id)
    THEN RAISE EXCEPTION 'Contact unavailable' USING ERRCODE='42501'; END IF;
    IF p_kind='hourly' THEN
      IF e.hourly_rate IS NULL OR coalesce(cardinality(p_time_ids),0)=0 OR p_amount IS NOT NULL
      THEN RAISE EXCEPTION 'Select billable hourly time' USING ERRCODE='22023'; END IF;
    ELSE
      IF e.fixed_fee IS NULL OR p_amount IS NULL OR p_amount<>round(p_amount,2) OR p_amount<=0
        OR coalesce(cardinality(p_time_ids),0)<>0 OR coalesce(length(btrim(p_description)),0)=0
      THEN RAISE EXCEPTION 'Invalid fixed-fee installment' USING ERRCODE='22023'; END IF;
      SELECT coalesce(sum(l.amount),0) INTO assigned FROM platform.billing_invoices i JOIN platform.billing_lines l ON l.invoice_id=i.id
      WHERE i.work_id=p_work_id AND i.voided_at IS NULL AND l.expense_id IS NULL AND l.time_id IS NULL;
      IF assigned+p_amount>e.fixed_fee THEN RAISE EXCEPTION 'Invoice exceeds agreed fixed fee' USING ERRCODE='22023'; END IF;
    END IF;
    INSERT INTO platform.billing_invoices(work_id,kind,invoice_date,due_date,issuer,recipient,recipient_email,recipient_address)
    SELECT p_work_id,p_kind,p_date,p_due_date,btrim(p_issuer),coalesce(ct.name,c.name),coalesce(ct.email,c.email),concat_ws(', ',c.address_line1,c.address_line2,c.city,c.state,c.postal_code,c.country)
    FROM public.companies c LEFT JOIN platform.freelance_client_contacts ct ON ct.id=p_contact_id AND ct.client_id=c.id
    WHERE c.id=e.client_id AND c.user_id=actor RETURNING id INTO invoice;
    IF p_kind='hourly' THEN
      INSERT INTO platform.billing_lines(invoice_id,description,amount,time_id,minutes,hourly_rate)
      SELECT invoice,t.worked_on::text||' · '||coalesce(nullif(t.notes,''),'Professional services'),
        round(t.minutes*e.hourly_rate/60,2),t.id,t.minutes,e.hourly_rate
      FROM platform.freelance_time t WHERE t.id=ANY(p_time_ids) AND t.work_id=p_work_id AND t.billable AND t.worked_on<=p_date;
      GET DIAGNOSTICS row_count=ROW_COUNT;
      IF row_count<>cardinality(p_time_ids) THEN RAISE EXCEPTION 'Selection includes unavailable time' USING ERRCODE='22023'; END IF;
    ELSE
      INSERT INTO platform.billing_lines(invoice_id,description,amount) VALUES(invoice,btrim(p_description),p_amount);
    END IF;
    IF coalesce(cardinality(p_expense_ids),0)>0 THEN
      IF NOT public.can_use_expenses_mileage() THEN RAISE EXCEPTION 'Expense access required' USING ERRCODE='42501'; END IF;
      INSERT INTO platform.billing_lines(invoice_id,description,amount,expense_id)
      SELECT invoice,'Reimbursable expense · '||coalesce(nullif(x.merchant,''),x.category_key),x.amount,x.id
      FROM public.work_expenses x WHERE x.id=ANY(p_expense_ids) AND x.user_id=actor AND x.gig_id=p_work_id
        AND x.deleted_at IS NULL AND x.expense_date<=p_date;
      GET DIAGNOSTICS row_count=ROW_COUNT;
      IF row_count<>cardinality(p_expense_ids) THEN RAISE EXCEPTION 'Selection includes unavailable expenses' USING ERRCODE='22023'; END IF;
    END IF;
    IF (SELECT sum(amount) FROM platform.billing_lines WHERE invoice_id=invoice)<=0 THEN
      RAISE EXCEPTION 'Invoice amount must be positive' USING ERRCODE='22023';
    END IF;
  ELSE
    SELECT * INTO inv FROM platform.billing_invoices WHERE id=invoice AND work_id=p_work_id AND voided_at IS NULL FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Invoice unavailable' USING ERRCODE='42501'; END IF;
    IF p_action IN ('issue','void_draft') THEN
      IF inv.issued_at IS NOT NULL THEN RAISE EXCEPTION 'Invoice already issued' USING ERRCODE='22023'; END IF;
      IF p_action='issue' THEN UPDATE platform.billing_invoices SET issued_at=clock_timestamp() WHERE id=invoice;
      ELSE
        UPDATE platform.billing_invoices SET voided_at=clock_timestamp() WHERE id=invoice;
        UPDATE platform.billing_lines SET released=true WHERE invoice_id=invoice;
      END IF;
    ELSE
      IF inv.issued_at IS NULL THEN RAISE EXCEPTION 'Issue the invoice first' USING ERRCODE='22023'; END IF;
      IF p_action='credit' THEN
        IF p_amount IS NULL OR p_amount<=0 OR p_amount<>round(p_amount,2)
          OR p_amount>(SELECT sum(amount) FROM platform.billing_lines WHERE invoice_id=invoice)
          OR coalesce(length(btrim(p_description)),0)=0
        THEN RAISE EXCEPTION 'Invalid credit adjustment' USING ERRCODE='22023'; END IF;
        INSERT INTO platform.billing_lines(invoice_id,description,amount) VALUES(invoice,'Credit · '||btrim(p_description),-p_amount);
      ELSIF p_action='receipt' THEN
        IF p_amount IS NULL OR p_amount=0 OR abs(p_amount)>1000000 OR p_amount<>round(p_amount,2) OR p_date IS NULL OR NOT isfinite(p_date)
        THEN RAISE EXCEPTION 'Invalid receipt' USING ERRCODE='22023'; END IF;
        pay := (platform.record_payment(actor,'billing_receipt',p_request_key,p_work_id,p_date,p_amount,NULL,p_description)->>'payment_id')::uuid;
        PERFORM platform.apply_billing_receipt(p_work_id,invoice,pay,p_amount);
      ELSE
        PERFORM platform.apply_billing_receipt(p_work_id,invoice,p_payment_id,p_amount);
      END IF;
    END IF;
  END IF;
  RETURN platform.finish_work_request(actor,'manage_billing',p_request_key,jsonb_build_object('invoice_id',invoice,'payment_id',pay));
END
$$;
CREATE FUNCTION public.platform_manage_billing(
 p_request_key text,p_work_id uuid,p_action text,p_invoice_id uuid DEFAULT NULL,p_kind text DEFAULT NULL,
 p_date date DEFAULT NULL,p_due_date date DEFAULT NULL,p_issuer text DEFAULT NULL,p_description text DEFAULT NULL,
 p_amount numeric DEFAULT NULL,p_time_ids uuid[] DEFAULT NULL,p_expense_ids uuid[] DEFAULT NULL,p_payment_id uuid DEFAULT NULL,
 p_contact_id uuid DEFAULT NULL
) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$ SELECT platform.manage_billing(auth.uid(),p_request_key,p_work_id,p_action,p_invoice_id,p_kind,p_date,p_due_date,p_issuer,p_description,p_amount,p_time_ids,p_expense_ids,p_payment_id,p_contact_id) $$;

CREATE FUNCTION platform.guard_allocated_payment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE allocated numeric;
BEGIN
  SELECT sum(amount) INTO allocated FROM platform.billing_allocations WHERE payment_id=old.id;
  IF allocated IS NOT NULL AND (new.gig_id IS DISTINCT FROM old.gig_id OR
    (new.gross_pay IS DISTINCT FROM old.gross_pay AND
     (new.gross_pay IS NULL OR sign(new.gross_pay)<>sign(allocated) OR abs(new.gross_pay)<abs(allocated))))
  THEN RAISE EXCEPTION 'Payment change would invalidate invoice allocations' USING ERRCODE='22023'; END IF;
  RETURN new;
END
$$;
CREATE TRIGGER guard_allocated_payment BEFORE UPDATE OF gig_id,gross_pay ON public.gig_payments
FOR EACH ROW EXECUTE FUNCTION platform.guard_allocated_payment();

CREATE FUNCTION platform.project_billing(actor uuid,p_work_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
 SELECT jsonb_build_object('hourly_rate',e.hourly_rate,
   'timer',(SELECT jsonb_build_object('work_id',r.work_id,'started_at',r.started_at) FROM platform.freelance_timers r WHERE r.user_id=e.user_id),
   'unbilled_minutes',coalesce((SELECT sum(t.minutes) FROM platform.freelance_time t
     WHERE t.work_id=e.work_id AND t.billable AND NOT EXISTS(SELECT 1 FROM platform.billing_lines l WHERE l.time_id=t.id AND NOT l.released)),0),
   'time_status',coalesce((SELECT jsonb_object_agg(t.id,CASE WHEN b.issued_at IS NOT NULL THEN 'billed'
     WHEN b.id IS NOT NULL THEN 'in draft' WHEN t.billable THEN 'unbilled' ELSE 'nonbillable' END)
     FROM platform.freelance_time t LEFT JOIN platform.billing_lines l ON l.time_id=t.id AND NOT l.released
     LEFT JOIN platform.billing_invoices b ON b.id=l.invoice_id WHERE t.work_id=e.work_id),'{}'::jsonb),
   'invoices',coalesce((SELECT jsonb_agg(platform.billing_invoice_json(i.id) ORDER BY i.number DESC)
     FROM platform.billing_invoices i WHERE i.work_id=e.work_id),'[]'::jsonb),
   'has_legacy_invoice',EXISTS(SELECT 1 FROM platform.freelance_invoices WHERE work_id=e.work_id),
   'receipts',coalesce((SELECT jsonb_agg(jsonb_build_object('id',p.id,'date',p.pay_date,'gross',p.gross_pay,
      'available',p.gross_pay-coalesce((SELECT sum(a.amount) FROM platform.billing_allocations a WHERE a.payment_id=p.id),0))
      ORDER BY p.pay_date,p.id) FROM public.gig_payments p WHERE p.gig_id=e.work_id AND p.user_id=e.user_id AND p.deleted_at IS NULL),'[]'::jsonb),
   'expenses',CASE WHEN public.can_use_expenses_mileage() THEN coalesce((SELECT jsonb_agg(jsonb_build_object(
      'id',x.id,'label',coalesce(nullif(x.merchant,''),x.category_key),'amount',x.amount,'date',x.expense_date) ORDER BY x.expense_date,x.id)
      FROM public.work_expenses x WHERE x.user_id=e.user_id AND x.gig_id=e.work_id AND x.deleted_at IS NULL AND
      NOT EXISTS(SELECT 1 FROM platform.billing_lines l WHERE l.expense_id=x.id AND NOT l.released)),'[]'::jsonb) ELSE '[]'::jsonb END,
   'contacts',coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.name) FROM platform.freelance_client_contacts c WHERE c.client_id=e.client_id),'[]'::jsonb),
   'client_projects',coalesce((SELECT jsonb_agg(jsonb_build_object('id',other.work_id,'title',w.title) ORDER BY w.title)
      FROM platform.freelance_engagements other JOIN public.gigs w ON w.id=other.work_id
      WHERE other.client_id=e.client_id AND other.user_id=e.user_id AND w.deleted_at IS NULL),'[]'::jsonb),
   'client_id',e.client_id,'billing_details',(SELECT jsonb_build_object('name',c.name,'email',c.email,'address',c.address_line1,'notes',c.notes)
      FROM public.companies c WHERE c.id=e.client_id AND c.user_id=e.user_id))
 FROM platform.freelance_engagements e JOIN public.gigs g ON g.id=e.work_id
 WHERE e.work_id=p_work_id AND e.user_id=actor AND g.user_id=e.user_id AND g.deleted_at IS NULL
$$;
CREATE FUNCTION public.platform_project_billing(p_work_id uuid)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$ SELECT platform.project_billing(auth.uid(),p_work_id) $$;

CREATE FUNCTION public.platform_save_client_billing(
 p_request_key text,p_client_id uuid,p_name text,p_email text DEFAULT NULL,p_notes text DEFAULT NULL,p_contact_id uuid DEFAULT NULL,
 p_address text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE actor uuid := auth.uid();
DECLARE response jsonb;
DECLARE contact uuid;
BEGIN
 IF coalesce(length(btrim(p_name)),0) NOT BETWEEN 1 AND 200 OR length(p_email)>254 OR length(p_notes)>2000 OR length(p_address)>250
 THEN RAISE EXCEPTION 'Invalid client details' USING ERRCODE='22023'; END IF;
 response := platform.begin_work_request(actor,'save_client_billing',p_request_key,jsonb_build_array(p_client_id,p_name,p_email,p_notes,p_contact_id,p_address));
 IF response IS NOT NULL THEN RETURN response; END IF;
 PERFORM 1 FROM public.companies WHERE id=p_client_id AND user_id=actor FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Client unavailable' USING ERRCODE='42501'; END IF;
 IF p_address IS NOT NULL THEN
   UPDATE public.companies SET name=btrim(p_name),email=nullif(btrim(p_email),''),address_line1=nullif(btrim(p_address),''),
     notes=nullif(btrim(p_notes),'') WHERE id=p_client_id AND user_id=actor;
 ELSIF p_contact_id IS NULL THEN
   INSERT INTO platform.freelance_client_contacts(client_id,name,email,notes)
   VALUES(p_client_id,btrim(p_name),nullif(btrim(p_email),''),nullif(btrim(p_notes),'')) RETURNING id INTO contact;
 ELSE
   UPDATE platform.freelance_client_contacts SET name=btrim(p_name),email=nullif(btrim(p_email),''),notes=nullif(btrim(p_notes),'')
   WHERE id=p_contact_id AND client_id=p_client_id RETURNING id INTO contact;
   IF NOT FOUND THEN RAISE EXCEPTION 'Contact unavailable' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN platform.finish_work_request(actor,'save_client_billing',p_request_key,jsonb_build_object('client_id',p_client_id,'contact_id',contact));
END
$$;

CREATE FUNCTION public.platform_share_billing_invoice(p_work_id uuid,p_invoice_id uuid,p_token text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
BEGIN
 IF p_token IS NOT NULL AND p_token !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid view token' USING ERRCODE='22023'; END IF;
 UPDATE platform.billing_invoices i SET view_token_hash=CASE WHEN p_token IS NOT NULL THEN extensions.digest(p_token,'sha256') END
 FROM platform.freelance_engagements e JOIN public.gigs g ON g.id=e.work_id
 WHERE i.id=p_invoice_id AND i.work_id=p_work_id AND i.work_id=e.work_id AND e.user_id=auth.uid() AND g.deleted_at IS NULL
   AND i.issued_at IS NOT NULL AND i.voided_at IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'Invoice unavailable' USING ERRCODE='42501'; END IF;
 RETURN true;
END
$$;

CREATE FUNCTION public.platform_client_billing_invoice(p_token text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
 SELECT platform.billing_invoice_json(i.id)-'allocations'
 FROM platform.billing_invoices i JOIN public.gigs g ON g.id=i.work_id
 WHERE p_token ~ '^[a-f0-9]{64}$' AND i.view_token_hash=extensions.digest(p_token,'sha256')
 AND i.issued_at IS NOT NULL AND i.voided_at IS NULL AND g.deleted_at IS NULL
$$;

REVOKE ALL ON FUNCTION platform.freelance_day_minutes(uuid,date,boolean),platform.sync_freelance_day(uuid,date),
 platform.guard_billed_time(),platform.sync_freelance_time(),platform.guard_hourly_gig_dates(),
 platform.billing_invoice_json(uuid),platform.apply_billing_receipt(uuid,uuid,uuid,numeric),platform.guard_allocated_payment()
 FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.platform_start_hourly_freelance(text,text,numeric,date,text,text,uuid,text,text),
 public.platform_freelance_timer(text,uuid,text,date,boolean,text),
 public.platform_manage_billing(text,uuid,text,uuid,text,date,date,text,text,numeric,uuid[],uuid[],uuid,uuid),
 public.platform_project_billing(uuid),public.platform_save_client_billing(text,uuid,text,text,text,uuid,text),
 public.platform_share_billing_invoice(uuid,uuid,text),public.platform_client_billing_invoice(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.platform_start_hourly_freelance(text,text,numeric,date,text,text,uuid,text,text),
 public.platform_freelance_timer(text,uuid,text,date,boolean,text),
 public.platform_manage_billing(text,uuid,text,uuid,text,date,date,text,text,numeric,uuid[],uuid[],uuid,uuid),
 public.platform_project_billing(uuid),public.platform_save_client_billing(text,uuid,text,text,text,uuid,text),
 public.platform_share_billing_invoice(uuid,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.platform_client_billing_invoice(text) TO anon,authenticated;

CREATE OR REPLACE FUNCTION public.platform_grant_solution(p_name text, p_scopes text[])
RETURNS TABLE (grant_id uuid, access_token text, expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  actor uuid := auth.uid();
  token text := 'gdp_' || encode(extensions.gen_random_bytes(32), 'hex');
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  IF p_name IS NULL OR length(btrim(p_name)) NOT BETWEEN 1 AND 100
     OR coalesce(array_ndims(p_scopes),0) <> 1 OR cardinality(p_scopes) NOT BETWEEN 1 AND 12
     OR array_position(p_scopes,NULL) IS NOT NULL
     OR NOT p_scopes <@ ARRAY['work:read','financials:read','payments:write','work:write','work_dates:write','payments:read','work_dates:read','payments:edit','solutions:write','billing:read','billing:draft','billing:projects'] THEN
    RAISE EXCEPTION 'Invalid solution grant' USING ERRCODE='22023';
  END IF;
  RETURN QUERY
    INSERT INTO platform.solution_grants AS grants(user_id,name,scopes,token_hash)
      VALUES(actor,btrim(p_name),p_scopes,extensions.digest(token,'sha256'))
      RETURNING grants.id,token,grants.expires_at;
END
$$;

CREATE FUNCTION public.platform_solution_project_billing(p_token text,p_work_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE solution platform.solution_grants := platform.authorize_solution(p_token,'billing:read');
BEGIN
 RETURN platform.project_billing(solution.user_id,p_work_id);
END
$$;

CREATE FUNCTION public.platform_draft_project_invoice(
 p_request_key text,p_work_id uuid,p_kind text,p_date date,p_due_date date,p_issuer text,
 p_description text DEFAULT NULL,p_amount numeric DEFAULT NULL,p_time_ids uuid[] DEFAULT NULL
) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$ SELECT platform.manage_billing(auth.uid(),p_request_key,p_work_id,'draft',NULL,p_kind,p_date,p_due_date,p_issuer,
 p_description,p_amount,p_time_ids) $$;

CREATE FUNCTION public.platform_solution_draft_project_invoice(p_token text,
 p_request_key text,p_work_id uuid,p_kind text,p_date date,p_due_date date,p_issuer text,
 p_description text DEFAULT NULL,p_amount numeric DEFAULT NULL,p_time_ids uuid[] DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE solution platform.solution_grants := platform.authorize_solution(p_token,'billing:draft');
DECLARE result jsonb;
BEGIN
 IF length(p_request_key)>140 THEN RAISE EXCEPTION 'Request key too long' USING ERRCODE='22023'; END IF;
 result := platform.manage_billing(solution.user_id,solution.id::text||':'||p_request_key,p_work_id,'draft',
   NULL,p_kind,p_date,p_due_date,p_issuer,p_description,p_amount,p_time_ids);
 INSERT INTO platform.solution_audit_events(grant_id,user_id,operation,request_key,target_id)
 VALUES(solution.id,solution.user_id,'draft_project_invoice',p_request_key,(result->>'invoice_id')::uuid)
 ON CONFLICT DO NOTHING;
 RETURN result;
END
$$;

CREATE FUNCTION public.platform_log_project_time(p_request_key text,p_work_id uuid,p_date date,p_minutes integer,p_billable boolean,p_notes text DEFAULT NULL,p_time_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$ SELECT platform.freelance_action(auth.uid(),p_request_key,p_work_id,'log_time',p_date,NULL,p_minutes,p_billable,p_notes,NULL,p_time_id) $$;

CREATE FUNCTION public.platform_solution_log_project_time(p_token text,p_request_key text,p_work_id uuid,p_date date,
 p_minutes integer,p_billable boolean,p_notes text DEFAULT NULL,p_time_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE solution platform.solution_grants := platform.authorize_solution(p_token,'billing:draft');
DECLARE result jsonb;
BEGIN
 IF length(p_request_key)>140 THEN RAISE EXCEPTION 'Request key too long' USING ERRCODE='22023'; END IF;
 result := platform.freelance_action(solution.user_id,solution.id::text||':'||p_request_key,p_work_id,'log_time',
  p_date,NULL,p_minutes,p_billable,p_notes,NULL,p_time_id);
 INSERT INTO platform.solution_audit_events(grant_id,user_id,operation,request_key,target_id)
 VALUES(solution.id,solution.user_id,'log_project_time',p_request_key,(result->>'time_id')::uuid) ON CONFLICT DO NOTHING;
 RETURN result;
END
$$;
REVOKE ALL ON FUNCTION platform.project_billing(uuid,uuid),
 platform.manage_billing(uuid,text,uuid,text,uuid,text,date,date,text,text,numeric,uuid[],uuid[],uuid,uuid),
 platform.freelance_action(uuid,text,uuid,text,date,date,integer,boolean,text,text,uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.platform_solution_project_billing(text,uuid),
 public.platform_draft_project_invoice(text,uuid,text,date,date,text,text,numeric,uuid[]),
 public.platform_solution_draft_project_invoice(text,text,uuid,text,date,date,text,text,numeric,uuid[]),
 public.platform_log_project_time(text,uuid,date,integer,boolean,text,uuid),
 public.platform_solution_log_project_time(text,text,uuid,date,integer,boolean,text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.platform_draft_project_invoice(text,uuid,text,date,date,text,text,numeric,uuid[]),
 public.platform_log_project_time(text,uuid,date,integer,boolean,text,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.platform_solution_project_billing(text,uuid),
 public.platform_solution_draft_project_invoice(text,text,uuid,text,date,date,text,text,numeric,uuid[]),
 public.platform_solution_log_project_time(text,text,uuid,date,integer,boolean,text,uuid) TO anon,authenticated;

CREATE TABLE platform.assistant_invoice_drafts (
  thread_id uuid PRIMARY KEY REFERENCES platform.ai_conversations(id) ON DELETE CASCADE,
  revision uuid NOT NULL DEFAULT gen_random_uuid(),
  fields jsonb NOT NULL,
  invoice_id uuid REFERENCES platform.billing_invoices(id)
);
ALTER TABLE platform.assistant_invoice_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON platform.assistant_invoice_drafts FROM PUBLIC,anon,authenticated;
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
  ),'invoiceDraft',(
    SELECT jsonb_build_object('revision',d.revision,'fields',d.fields,'invoiceId',d.invoice_id)
    FROM platform.assistant_invoice_drafts d WHERE d.thread_id=p_id
  ),'turns',coalesce((
    SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM (
      SELECT id,prompt,answer FROM platform.ai_conversation_turns
      WHERE conversation_id=p_id AND (p_before IS NULL OR id<p_before)
      ORDER BY id DESC LIMIT 25
    ) t
  ), '[]'::jsonb));
END
$$;

CREATE FUNCTION public.platform_assistant_append_invoice(p_id uuid,p_expected bigint,p_prompt text,p_answer text,p_patch jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE thread uuid;
DECLARE proposal jsonb;
DECLARE work uuid;
BEGIN
 thread := (public.platform_assistant_append_turn(p_id,p_expected,p_prompt,p_answer)->>'id')::uuid;
 IF jsonb_typeof(p_patch) IS DISTINCT FROM 'object' OR p_patch='{}'::jsonb OR octet_length(p_patch::text)>3000
 OR p_patch - ARRAY['work_id','kind','date','due_date','issuer','description','amount','time_ids'] <> '{}'::jsonb
 OR EXISTS (SELECT 1 FROM jsonb_each(p_patch) item WHERE jsonb_typeof(item.value) <>
    CASE item.key WHEN 'amount' THEN 'number' WHEN 'time_ids' THEN 'array' ELSE 'string' END)
 THEN RAISE EXCEPTION 'Invalid invoice proposal' USING ERRCODE='22023'; END IF;
 SELECT fields INTO proposal FROM platform.assistant_invoice_drafts WHERE thread_id=thread AND invoice_id IS NULL;
 proposal := coalesce(proposal,'{}'::jsonb)||p_patch;
 work := (proposal->>'work_id')::uuid;
 IF work IS NOT NULL THEN
   IF platform.project_billing(auth.uid(),work) IS NULL THEN RAISE EXCEPTION 'Project unavailable' USING ERRCODE='42501'; END IF;
   proposal := proposal || jsonb_build_object('title',(SELECT title FROM public.gigs WHERE id=work));
 END IF;
 INSERT INTO platform.assistant_invoice_drafts(thread_id,fields) VALUES(thread,proposal)
 ON CONFLICT ON CONSTRAINT assistant_invoice_drafts_pkey DO UPDATE
 SET fields=excluded.fields,revision=excluded.revision,invoice_id=NULL;
 RETURN public.platform_assistant_thread(thread);
END
$$;
CREATE FUNCTION public.platform_assistant_confirm_invoice(p_id uuid,p_revision uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE draft platform.assistant_invoice_drafts;
DECLARE invoice uuid;
BEGIN
 PERFORM 1 FROM platform.ai_conversations WHERE id=p_id AND user_id=auth.uid()
   AND kind='assistant' AND platform.has_pilot_access(auth.uid()) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Conversation unavailable' USING ERRCODE='42501'; END IF;
 SELECT * INTO draft FROM platform.assistant_invoice_drafts WHERE thread_id=p_id;
 IF NOT FOUND OR draft.revision IS DISTINCT FROM p_revision THEN RAISE EXCEPTION 'Draft changed' USING ERRCODE='40001'; END IF;
 IF draft.invoice_id IS NOT NULL THEN RETURN public.platform_assistant_thread(p_id); END IF;
 invoice := (public.platform_draft_project_invoice('assistant-invoice:'||p_revision,(draft.fields->>'work_id')::uuid,
   draft.fields->>'kind',(draft.fields->>'date')::date,(draft.fields->>'due_date')::date,draft.fields->>'issuer',
   draft.fields->>'description',(draft.fields->>'amount')::numeric,
   ARRAY(SELECT value::uuid FROM jsonb_array_elements_text(coalesce(draft.fields->'time_ids','[]'::jsonb)))
 )->>'invoice_id')::uuid;
 UPDATE platform.assistant_invoice_drafts SET invoice_id=invoice WHERE thread_id=p_id;
 PERFORM public.platform_assistant_append_turn(p_id,(SELECT max(id) FROM platform.ai_conversation_turns WHERE conversation_id=p_id),
 'Confirm invoice draft','Saved the invoice draft for review in Freelance Projects.');
 RETURN public.platform_assistant_thread(p_id);
END
$$;
REVOKE ALL ON FUNCTION public.platform_assistant_append_invoice(uuid,bigint,text,text,jsonb),
 public.platform_assistant_confirm_invoice(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.platform_assistant_append_invoice(uuid,bigint,text,text,jsonb),
 public.platform_assistant_confirm_invoice(uuid,uuid) TO authenticated;

CREATE FUNCTION platform.list_freelance(actor uuid,p_work_id uuid DEFAULT NULL)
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
    WHERE e.user_id=actor AND g.deleted_at IS NULL AND (p_work_id IS NULL OR e.work_id=p_work_id)
  ) rows
$$;
CREATE OR REPLACE FUNCTION public.platform_list_freelance(p_work_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$ SELECT platform.list_freelance(auth.uid(),p_work_id) $$;

CREATE FUNCTION public.platform_solution_list_freelance(p_token text,p_work_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE solution platform.solution_grants := platform.authorize_solution(p_token,'billing:read');
BEGIN
 RETURN platform.list_freelance(solution.user_id,p_work_id);
END
$$;

CREATE FUNCTION public.platform_solution_start_hourly_freelance(p_token text,
 p_request_key text,p_title text,p_hourly_rate numeric,p_accepted_on date,p_scope text,p_role text DEFAULT NULL,
 p_client_id uuid DEFAULT NULL,p_client_name text DEFAULT NULL,p_client_email text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE solution platform.solution_grants := platform.authorize_solution(p_token,'billing:projects');
DECLARE result jsonb;
BEGIN
 IF length(p_request_key)>140 THEN RAISE EXCEPTION 'Request key too long' USING ERRCODE='22023'; END IF;
 result := platform.start_hourly_freelance(solution.user_id,solution.id::text||':'||p_request_key,p_title,p_hourly_rate,
  p_accepted_on,p_scope,p_role,p_client_id,p_client_name,p_client_email);
 INSERT INTO platform.solution_audit_events(grant_id,user_id,operation,request_key,target_id)
 VALUES(solution.id,solution.user_id,'start_hourly_freelance',p_request_key,(result->>'work_id')::uuid) ON CONFLICT DO NOTHING;
 RETURN result;
END
$$;
REVOKE ALL ON FUNCTION platform.list_freelance(uuid,uuid),
 platform.start_hourly_freelance(uuid,text,text,numeric,date,text,text,uuid,text,text) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.platform_solution_list_freelance(text,uuid),
 public.platform_solution_start_hourly_freelance(text,text,text,numeric,date,text,text,uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.platform_solution_list_freelance(text,uuid),
 public.platform_solution_start_hourly_freelance(text,text,text,numeric,date,text,text,uuid,text,text) TO anon,authenticated;
