CREATE OR REPLACE FUNCTION platform.sync_freelance_day(p_work uuid,p_day date)
RETURNS void LANGUAGE plpgsql SET search_path TO ''
AS $$
DECLARE actor uuid;
DECLARE billable integer;
DECLARE total integer;
BEGIN
  SELECT user_id INTO actor FROM platform.freelance_engagements WHERE work_id=p_work AND hourly_rate IS NOT NULL;
  IF NOT FOUND THEN RETURN; END IF;
  total := platform.freelance_day_minutes(p_work,p_day,false);
  IF total>1440 THEN
    RAISE EXCEPTION 'Combined time exceeds 24 hours for this project day' USING ERRCODE='22023';
  END IF;
  IF total=0 THEN
    UPDATE public.gig_dates SET status_for_day='booked',hours_total=0,base_pay_applies=true
    WHERE gig_id=p_work AND date=p_day AND deleted_at IS NULL;
    RETURN;
  END IF;
  billable := platform.freelance_day_minutes(p_work,p_day,true);
  INSERT INTO public.gig_dates(user_id,gig_id,date,status_for_day,hours_total,base_pay_applies)
  VALUES(actor,p_work,p_day,'worked',billable::numeric/60,true)
  ON CONFLICT (gig_id,date) DO UPDATE SET status_for_day='worked',hours_total=excluded.hours_total,base_pay_applies=true,deleted_at=NULL;
  UPDATE public.gigs SET start_date=least(start_date,p_day),end_date=greatest(end_date,p_day) WHERE id=p_work;
END
$$;

CREATE OR REPLACE FUNCTION platform.guard_hourly_gig_dates()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE target public.gig_dates;
BEGIN
  IF TG_OP='UPDATE' AND (new.gig_id,new.date) IS DISTINCT FROM (old.gig_id,old.date)
    AND EXISTS (SELECT 1 FROM platform.freelance_engagements e WHERE e.work_id=old.gig_id AND e.hourly_rate IS NOT NULL)
  THEN RAISE EXCEPTION 'Edit hourly time in the freelance project' USING ERRCODE='22023'; END IF;
  target := CASE WHEN TG_OP='DELETE' THEN old ELSE new END;
  IF NOT EXISTS (SELECT 1 FROM platform.freelance_engagements e WHERE e.work_id=target.gig_id AND e.hourly_rate IS NOT NULL) THEN RETURN target; END IF;
  -- Whole gig deletion can still soft-delete derived dates and later restore them.
  IF TG_OP='UPDATE' AND new.deleted_at IS NOT NULL AND EXISTS(
      SELECT 1 FROM public.gigs g WHERE g.id=target.gig_id AND g.deleted_at IS NOT NULL)
    AND (new.gig_id,new.date,new.hours_total,new.status_for_day,new.base_pay_applies)
      IS NOT DISTINCT FROM (old.gig_id,old.date,old.hours_total,old.status_for_day,old.base_pay_applies)
  THEN RETURN new; END IF;
  IF TG_OP='DELETE' OR target.deleted_at IS NOT NULL OR NOT target.base_pay_applies
    OR target.status_for_day IS DISTINCT FROM (CASE WHEN platform.freelance_day_minutes(target.gig_id,target.date,false)>0 THEN 'worked' ELSE 'booked' END)
    OR target.hours_total IS DISTINCT FROM platform.freelance_day_minutes(target.gig_id,target.date,true)::numeric/60
    OR (TG_OP='UPDATE' AND (new.gig_id,new.date) IS DISTINCT FROM (old.gig_id,old.date))
  THEN RAISE EXCEPTION 'Edit hourly time in the freelance project' USING ERRCODE='22023'; END IF;
  RETURN target;
END
$$;
