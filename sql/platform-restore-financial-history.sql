CREATE OR REPLACE FUNCTION public.restore_gig(p_gig_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  actor uuid := auth.uid();
  deletion_marker timestamptz;
BEGIN
  SELECT deleted_at INTO deletion_marker FROM public.gigs
    WHERE id=p_gig_id AND user_id=actor FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not authorized or gig not found'; END IF;

  UPDATE public.gigs SET deleted_at=NULL,active=true,updated_at=now()
    WHERE id=p_gig_id AND user_id=actor;

  -- soft_delete_gig stamps the gig and its live children with the same timestamp.
  -- NULL and older child timestamps identify records outside that deletion.
  IF deletion_marker IS NULL THEN RETURN; END IF;
  UPDATE public.gig_dates SET deleted_at=NULL
    WHERE gig_id=p_gig_id AND user_id=actor AND deleted_at=deletion_marker;
  UPDATE public.gig_payments SET deleted_at=NULL
    WHERE gig_id=p_gig_id AND user_id=actor AND deleted_at=deletion_marker;
  UPDATE public.gig_bumps SET deleted_at=NULL
    WHERE gig_id=p_gig_id AND user_id=actor AND deleted_at=deletion_marker;
  UPDATE public.documents SET deleted_at=NULL
    WHERE gig_id=p_gig_id AND user_id=actor AND deleted_at=deletion_marker;
END
$$;
