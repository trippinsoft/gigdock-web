CREATE FUNCTION public.platform_set_work_active(p_request_key text, p_work_id uuid, p_active boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  actor uuid := auth.uid();
  response jsonb;
BEGIN
  IF p_work_id IS NULL OR p_active IS NULL THEN
    RAISE EXCEPTION 'Invalid work state' USING ERRCODE='22023';
  END IF;
  response := platform.begin_work_request(actor,'set_work_active',p_request_key,
    jsonb_build_object('work_id',p_work_id,'active',p_active));
  IF response IS NOT NULL THEN RETURN response; END IF;

  -- Blank drafts and soft-deleted work use separate lifecycle operations.
  UPDATE public.gigs SET active=p_active
    WHERE id=p_work_id AND user_id=actor AND deleted_at IS NULL AND btrim(title)<>'';
  IF NOT FOUND THEN RAISE EXCEPTION 'Work unavailable' USING ERRCODE='42501'; END IF;

  RETURN platform.finish_work_request(actor,'set_work_active',p_request_key,
    jsonb_build_object('work_id',p_work_id,'active',p_active));
END
$$;
REVOKE EXECUTE ON FUNCTION public.platform_set_work_active(text,uuid,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_set_work_active(text,uuid,boolean) TO authenticated;
