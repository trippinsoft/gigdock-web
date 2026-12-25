CREATE FUNCTION public.platform_edit_solution_permissions(p_grant_id uuid, p_expected text[], p_scopes text[])
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE actor uuid := auth.uid();
BEGIN
  IF actor IS NULL OR NOT platform.has_pilot_access(actor) THEN
    RAISE insufficient_privilege;
  END IF;
  IF coalesce(array_ndims(p_scopes),0) <> 1 OR cardinality(p_scopes) NOT BETWEEN 1 AND 14
     OR cardinality(p_scopes) <> (SELECT count(DISTINCT s) FROM unnest(p_scopes) s)
     OR NOT p_scopes <@ ARRAY['work:read','financials:read','payments:write','work:write','work_dates:write','payments:read','work_dates:read','payments:edit','solutions:write','billing:read','billing:draft','billing:projects','locations:read','locations:write']
  THEN RAISE invalid_parameter_value; END IF;
  UPDATE platform.solution_grants SET scopes=p_scopes
    WHERE id=p_grant_id AND user_id=actor AND revoked_at IS NULL
      AND expires_at>now() AND scopes=p_expected;
  RETURN FOUND;
END
$$;
REVOKE ALL ON FUNCTION public.platform_edit_solution_permissions(uuid,text[],text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_edit_solution_permissions(uuid,text[],text[]) TO authenticated;
