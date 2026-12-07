CREATE OR REPLACE FUNCTION public.mcp__auth(p_token text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid;
  v_id uuid;
begin
  if p_token is null or p_token !~ '^gd_' then
    raise exception 'invalid_token' using errcode = '28000';
  end if;
  select t.user_id, t.id into v_user, v_id
  from public.mcp_tokens t
  where t.token_hash = encode(sha256(p_token::bytea), 'hex')
    and t.revoked_at is null
    and (t.expires_at is null or t.expires_at > now())
  for update;
  if v_user is null then
    raise exception 'invalid_token' using errcode = '28000';
  end if;
  update public.mcp_tokens set last_used_at = now() where mcp_tokens.id = v_id;
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', v_user, 'role', 'authenticated')::text,
    true
  );
  return v_user;
end;
$function$;
CREATE OR REPLACE FUNCTION public.oauth_exchange_code(p_code text, p_code_verifier text, p_client_id uuid, p_redirect_uri text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  r record;
  v_access text;
  v_refresh text;
  v_name text;
begin
  select * into r
  from public.oauth_codes c
  where c.code_hash = encode(sha256(p_code::bytea), 'hex')
    and c.used_at is null
    and c.expires_at > now()
  for update;
  if r is null or r.client_id is distinct from p_client_id
     or r.redirect_uri is distinct from p_redirect_uri then
    raise exception 'invalid_grant';
  end if;
  if p_code_verifier is null or p_code_verifier !~ '^[A-Za-z0-9._~-]{43,128}$' then
    raise exception 'invalid_grant';
  end if;
  if public.oauth__b64url_sha256(p_code_verifier) is distinct from r.code_challenge then
    raise exception 'invalid_grant';
  end if;
  update public.oauth_codes set used_at = now() where id = r.id;

  select client_name into v_name from public.oauth_clients where client_id = p_client_id;
  v_access := public.oauth__rand('gd_');
  v_refresh := public.oauth__rand('gdr_');
  insert into public.mcp_tokens (user_id, name, token_hash, token_prefix, client_id, expires_at, refresh_token_hash)
  values (
    r.user_id,
    coalesce(v_name, 'MCP client'),
    encode(sha256(v_access::bytea), 'hex'),
    left(v_access, 9),
    p_client_id,
    now() + interval '30 days',
    encode(sha256(v_refresh::bytea), 'hex')
  );
  return jsonb_build_object(
    'access_token', v_access,
    'refresh_token', v_refresh,
    'token_type', 'Bearer',
    'expires_in', 30 * 24 * 3600,
    'scope', r.scope
  );
end;
$function$;
CREATE OR REPLACE FUNCTION public.oauth_issue_code(p_client_id uuid, p_redirect_uri text, p_code_challenge text, p_scope text DEFAULT 'read'::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user uuid := auth.uid();
  v_code text;
begin
  if v_user is null then
    raise exception 'not_signed_in';
  end if;
  if not exists (
    select 1 from public.oauth_clients c
    where c.client_id = p_client_id and p_redirect_uri = any (c.redirect_uris)
  ) then
    raise exception 'invalid_client_or_redirect';
  end if;
  if p_code_challenge is null or p_code_challenge !~ '^[A-Za-z0-9_-]{43}$' then
    raise exception 'invalid_code_challenge';
  end if;
  v_code := public.oauth__rand('gda_');
  insert into public.oauth_codes (code_hash, client_id, user_id, redirect_uri, code_challenge, scope, expires_at)
  values (
    encode(sha256(v_code::bytea), 'hex'),
    p_client_id, v_user, p_redirect_uri, p_code_challenge,
    coalesce(nullif(btrim(p_scope), ''), 'read'),
    now() + interval '10 minutes'
  );
  return v_code;
end;
$function$;
CREATE OR REPLACE FUNCTION public.oauth_refresh_token(p_refresh_token text, p_client_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  r record;
  v_access text;
  v_refresh text;
begin
  select * into r
  from public.mcp_tokens t
  where t.refresh_token_hash = encode(sha256(p_refresh_token::bytea), 'hex')
    and t.revoked_at is null
  for update;
  if r is null or p_client_id is null or r.client_id is distinct from p_client_id then
    raise exception 'invalid_grant';
  end if;
  v_access := public.oauth__rand('gd_');
  v_refresh := public.oauth__rand('gdr_');
  update public.mcp_tokens
  set token_hash = encode(sha256(v_access::bytea), 'hex'),
      token_prefix = left(v_access, 9),
      refresh_token_hash = encode(sha256(v_refresh::bytea), 'hex'),
      expires_at = now() + interval '30 days',
      last_used_at = now()
  where id = r.id;
  return jsonb_build_object(
    'access_token', v_access,
    'refresh_token', v_refresh,
    'token_type', 'Bearer',
    'expires_in', 30 * 24 * 3600,
    'scope', 'read'
  );
end;
$function$;
