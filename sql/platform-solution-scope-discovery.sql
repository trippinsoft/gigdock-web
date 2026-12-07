CREATE FUNCTION public.platform_solution_scopes(p_token text)
RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT scopes FROM platform.solution_grants
  WHERE p_token ~ '^gdp_[0-9a-f]{64}$'
    AND token_hash=extensions.digest(p_token,'sha256')
    AND revoked_at IS NULL AND expires_at>now()
$$;
REVOKE EXECUTE ON FUNCTION public.platform_solution_scopes(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.platform_solution_scopes(text) TO anon, authenticated;
