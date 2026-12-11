CREATE OR REPLACE FUNCTION platform.guard_freelance_work_dates()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  completed date;
  old_completed date;
BEGIN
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
CREATE OR REPLACE TRIGGER platform_guard_freelance_work_dates
BEFORE INSERT OR UPDATE OF date,gig_id,status_for_day,base_pay_applies,deleted_at ON public.gig_dates
FOR EACH ROW EXECUTE FUNCTION platform.guard_freelance_work_dates();
