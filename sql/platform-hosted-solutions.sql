CREATE TABLE platform.hosted_solutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 100),
  description text NOT NULL CHECK (char_length(description)<=500),
  template text NOT NULL CHECK (template='collections'),
  share_key uuid UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE platform.hosted_installations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  solution_id uuid NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  template text NOT NULL CHECK (template='collections'),
  removed_at timestamptz,
  UNIQUE(user_id,solution_id)
);

ALTER TABLE platform.hosted_solutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.hosted_installations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON platform.hosted_solutions,platform.hosted_installations FROM PUBLIC,anon,authenticated;

CREATE FUNCTION platform.create_hosted_solution(actor uuid, operation_name text, request_key text,
  p_title text,p_description text,p_template text)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO ''
AS $$
DECLARE result jsonb; solution_id uuid;
BEGIN
  IF NOT platform.has_pilot_access(actor) THEN
    RAISE EXCEPTION 'Workspace access denied' USING ERRCODE='42501';
  END IF;
  IF p_template IS DISTINCT FROM 'collections' OR p_title IS NULL OR length(btrim(p_title)) NOT BETWEEN 1 AND 100
     OR p_description IS NULL OR length(p_description)>500 THEN
    RAISE EXCEPTION 'Invalid template details' USING ERRCODE='22023';
  END IF;
  result := platform.begin_work_request(actor,operation_name,request_key,
    jsonb_build_object('title',btrim(p_title),'description',p_description,'template',p_template));
  IF result IS NOT NULL THEN RETURN result; END IF;
  INSERT INTO platform.hosted_solutions(creator_id,title,description,template)
    VALUES(actor,btrim(p_title),p_description,p_template) RETURNING id INTO solution_id;
  RETURN platform.finish_work_request(actor,operation_name,request_key,
    jsonb_build_object('solution_id',solution_id,'preview_path','/workspace/hosted/'||solution_id));
END
$$;
REVOKE ALL ON FUNCTION platform.create_hosted_solution(uuid,text,text,text,text,text) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.platform_create_hosted_solution(p_request_key text,p_title text,p_description text,p_template text)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$ SELECT platform.create_hosted_solution(auth.uid(),'create_hosted_solution',p_request_key,p_title,p_description,p_template) $$;

CREATE FUNCTION public.platform_solution_create_hosted_solution(p_token text,p_request_key text,p_title text,p_description text,p_template text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  solution platform.solution_grants := platform.authorize_solution(p_token,'solutions:write');
  result jsonb;
BEGIN
  result := platform.create_hosted_solution(solution.user_id,'create_hosted_solution:'||solution.id,
    p_request_key,p_title,p_description,p_template);
  INSERT INTO platform.solution_audit_events(grant_id,user_id,operation,request_key,target_id)
    VALUES(solution.id,solution.user_id,'create_hosted_solution',p_request_key,(result->>'solution_id')::uuid)
    ON CONFLICT DO NOTHING;
  RETURN result;
END
$$;
REVOKE EXECUTE ON FUNCTION public.platform_solution_create_hosted_solution(text,text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.platform_solution_create_hosted_solution(text,text,text,text,text) TO anon,authenticated;

CREATE FUNCTION public.platform_set_hosted_share(p_solution_id uuid,p_enabled boolean)
RETURNS uuid LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$
  UPDATE platform.hosted_solutions
  SET share_key=CASE WHEN p_enabled THEN coalesce(share_key,gen_random_uuid()) END
  WHERE id=p_solution_id AND creator_id=auth.uid() AND platform.has_pilot_access(auth.uid())
  RETURNING share_key
$$;

CREATE FUNCTION public.platform_get_shared_solution(p_share_key uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT jsonb_build_object('title',title,'description',description,'template',template)
  FROM platform.hosted_solutions WHERE share_key=p_share_key
    AND platform.has_pilot_access(creator_id)
$$;
REVOKE EXECUTE ON FUNCTION public.platform_get_shared_solution(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.platform_get_shared_solution(uuid) TO anon,authenticated;

CREATE FUNCTION public.platform_install_hosted_solution(p_share_key uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  actor uuid := auth.uid();
  draft platform.hosted_solutions;
  installed_id uuid;
BEGIN
  IF NOT platform.has_pilot_access(actor) THEN
    RAISE EXCEPTION 'Workspace access denied' USING ERRCODE='42501';
  END IF;
  SELECT * INTO draft FROM platform.hosted_solutions WHERE share_key=p_share_key
    AND platform.has_pilot_access(creator_id) FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Share link unavailable' USING ERRCODE='42501'; END IF;
  INSERT INTO platform.hosted_installations(user_id,solution_id,title,description,template)
    VALUES(actor,draft.id,draft.title,draft.description,draft.template)
    ON CONFLICT(user_id,solution_id) DO UPDATE SET removed_at=NULL
    RETURNING id INTO installed_id;
  RETURN installed_id;
END
$$;

CREATE FUNCTION public.platform_remove_hosted_installation(p_installation_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$
  UPDATE platform.hosted_installations SET removed_at=now()
  WHERE id=p_installation_id AND user_id=auth.uid() AND removed_at IS NULL
$$;

CREATE FUNCTION public.platform_list_hosted_solutions()
RETURNS TABLE(id uuid,title text,description text,is_creator boolean,share_key uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT s.id,s.title,s.description,true,s.share_key
    FROM platform.hosted_solutions s WHERE s.creator_id=auth.uid() AND platform.has_pilot_access(auth.uid())
  UNION ALL
  SELECT i.id,i.title,i.description,false,NULL::uuid
    FROM platform.hosted_installations i WHERE i.user_id=auth.uid() AND i.removed_at IS NULL
      AND platform.has_pilot_access(auth.uid())
  ORDER BY title,id
$$;

CREATE FUNCTION public.platform_hosted_collections(p_instance_id uuid,p_after uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE actor uuid := auth.uid();
BEGIN
  IF NOT platform.has_pilot_access(actor) OR NOT EXISTS (
    SELECT 1 FROM platform.hosted_solutions WHERE id=p_instance_id AND creator_id=actor AND template='collections'
    UNION ALL
    SELECT 1 FROM platform.hosted_installations WHERE id=p_instance_id AND user_id=actor
      AND template='collections' AND removed_at IS NULL
  ) THEN RAISE EXCEPTION 'Solution unavailable' USING ERRCODE='42501'; END IF;
  RETURN platform.outstanding_work(actor,p_after);
END
$$;

REVOKE EXECUTE ON FUNCTION public.platform_create_hosted_solution(text,text,text,text),
  public.platform_set_hosted_share(uuid,boolean),public.platform_install_hosted_solution(uuid),
  public.platform_remove_hosted_installation(uuid),public.platform_list_hosted_solutions(),
  public.platform_hosted_collections(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.platform_create_hosted_solution(text,text,text,text),
  public.platform_set_hosted_share(uuid,boolean),public.platform_install_hosted_solution(uuid),
  public.platform_remove_hosted_installation(uuid),public.platform_list_hosted_solutions(),
  public.platform_hosted_collections(uuid,uuid) TO authenticated;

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
     OR coalesce(array_ndims(p_scopes),0) <> 1 OR cardinality(p_scopes) NOT BETWEEN 1 AND 9
     OR array_position(p_scopes,NULL) IS NOT NULL
     OR NOT p_scopes <@ ARRAY['work:read','financials:read','payments:write','work:write','work_dates:write','payments:read','work_dates:read','payments:edit','solutions:write'] THEN
    RAISE EXCEPTION 'Invalid solution grant' USING ERRCODE='22023';
  END IF;
  RETURN QUERY
    INSERT INTO platform.solution_grants AS grants(user_id,name,scopes,token_hash)
      VALUES(actor,btrim(p_name),p_scopes,extensions.digest(token,'sha256'))
      RETURNING grants.id,token,grants.expires_at;
END
$$;
