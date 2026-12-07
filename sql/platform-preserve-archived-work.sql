CREATE OR REPLACE FUNCTION public.delete_draft_gig(p_gig_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
BEGIN
  -- Named inactive work is history. Only an unlinked, blank draft is discardable.
  PERFORM 1 FROM public.gigs
  WHERE id=p_gig_id AND user_id=auth.uid() AND active=false
    AND btrim(title)='' AND deleted_at IS NULL
  FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;

  IF EXISTS (SELECT 1 FROM public.gig_payments WHERE gig_id=p_gig_id)
     OR EXISTS (SELECT 1 FROM public.documents WHERE gig_id=p_gig_id) THEN
    RETURN;
  END IF;

  DELETE FROM public.gig_dates WHERE gig_id=p_gig_id AND user_id=auth.uid();
  DELETE FROM public.gigs WHERE id=p_gig_id AND user_id=auth.uid();
END
$$;
