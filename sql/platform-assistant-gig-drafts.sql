CREATE TABLE platform.assistant_gig_drafts (
  thread_id uuid PRIMARY KEY REFERENCES platform.ai_conversations(id) ON DELETE CASCADE,
  revision uuid NOT NULL DEFAULT gen_random_uuid(),
  fields jsonb NOT NULL,
  work_id uuid
);
ALTER TABLE platform.assistant_gig_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON platform.assistant_gig_drafts FROM PUBLIC, anon, authenticated;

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
  ),'turns',coalesce((
    SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM (
      SELECT id,prompt,answer FROM platform.ai_conversation_turns
      WHERE conversation_id=p_id AND (p_before IS NULL OR id<p_before)
      ORDER BY id DESC LIMIT 25
    ) t
  ), '[]'::jsonb));
END
$$;

CREATE FUNCTION public.platform_assistant_append_gig_draft(
  p_id uuid, p_expected bigint, p_prompt text, p_answer text, p_patch jsonb
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  thread jsonb;
  target_thread uuid;
  proposal jsonb;
  rate numeric;
  work_date date;
BEGIN
  -- The existing append function locks and checks the Assistant thread for the whole transaction.
  thread := public.platform_assistant_append_turn(p_id,p_expected,p_prompt,p_answer);
  target_thread := (thread->>'id')::uuid;
  IF jsonb_typeof(p_patch) IS DISTINCT FROM 'object' OR p_patch = '{}'::jsonb
     OR p_patch - ARRAY['title','date','payType','rate','location','projectId'] <> '{}'::jsonb THEN
    RAISE EXCEPTION 'Invalid gig draft changes' USING ERRCODE='22023';
  END IF;
  SELECT fields INTO proposal FROM platform.assistant_gig_drafts d WHERE d.thread_id=target_thread AND work_id IS NULL;
  proposal := coalesce(proposal,'{}'::jsonb) || p_patch;
  IF EXISTS (
    SELECT 1 FROM jsonb_each(proposal) AS item(key,value)
    WHERE jsonb_typeof(value) NOT IN ('null',CASE WHEN key='rate' THEN 'number' ELSE 'string' END)
  ) OR length(btrim(proposal->>'title')) NOT BETWEEN 1 AND 200 OR length(proposal->>'location') > 300
    OR (proposal->>'payType') NOT IN ('dayRate','hourly','flatRate') THEN
    RAISE EXCEPTION 'Invalid gig draft fields' USING ERRCODE='22023';
  END IF;
  rate := (proposal->>'rate')::numeric;
  work_date := (proposal->>'date')::date;
  IF rate NOT BETWEEN 0 AND 1000000 OR rate <> round(rate,2)
    OR (work_date IS NOT NULL AND (NOT isfinite(work_date) OR to_char(work_date,'YYYY-MM-DD') <> proposal->>'date')) THEN
    RAISE EXCEPTION 'Invalid rate or date' USING ERRCODE='22023';
  END IF;
  IF proposal->>'projectId' IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.projects p WHERE p.id=(proposal->>'projectId')::uuid AND p.user_id=auth.uid()
  ) THEN RAISE EXCEPTION 'Project unavailable' USING ERRCODE='42501'; END IF;
  INSERT INTO platform.assistant_gig_drafts AS d(thread_id,fields) VALUES (target_thread,proposal)
  ON CONFLICT ON CONSTRAINT assistant_gig_drafts_pkey DO UPDATE
    SET revision=excluded.revision, fields=excluded.fields, work_id=NULL;
  RETURN public.platform_assistant_thread(target_thread);
END
$$;

CREATE FUNCTION public.platform_assistant_confirm_gig(p_id uuid, p_revision uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  actor uuid := auth.uid();
  draft platform.assistant_gig_drafts;
  work uuid;
  pay_type text;
  rate numeric;
BEGIN
  PERFORM 1 FROM platform.ai_conversations
    WHERE id=p_id AND user_id=actor AND kind='assistant' AND platform.has_pilot_access(actor) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Conversation unavailable' USING ERRCODE='42501'; END IF;
  SELECT * INTO draft FROM platform.assistant_gig_drafts WHERE thread_id=p_id;
  IF NOT FOUND OR draft.revision IS DISTINCT FROM p_revision THEN
    RAISE EXCEPTION 'Gig draft changed' USING ERRCODE='40001';
  END IF;
  IF draft.work_id IS NOT NULL THEN RETURN public.platform_assistant_thread(p_id); END IF;
  pay_type := draft.fields->>'payType';
  rate := (draft.fields->>'rate')::numeric;
  IF draft.fields->>'title' IS NULL OR draft.fields->>'date' IS NULL
    OR (pay_type IS NULL) <> (rate IS NULL) THEN
    RAISE EXCEPTION 'Add a title, work date and any missing rate details' USING ERRCODE='22023';
  END IF;
  work := (public.platform_create_work(
    'assistant:'||p_revision,draft.fields->>'title',(draft.fields->>'date')::date,NULL,
    CASE WHEN pay_type='hourly' THEN rate END
  )->>'work_id')::uuid;
  PERFORM public.platform_update_work('assistant:'||p_revision,work,jsonb_build_object(
    'title',draft.fields->>'title','location',draft.fields->>'location','project_id',draft.fields->>'projectId',
    'pay_type',pay_type,'pay_hourly_rate',CASE WHEN pay_type='hourly' THEN rate END,
    'pay_flat_rate',CASE WHEN pay_type IN ('dayRate','flatRate') THEN rate END,'is_unpaid',false
  ));
  UPDATE platform.assistant_gig_drafts SET work_id=work WHERE thread_id=p_id;
  -- Advance the thread version so a model response started before confirmation can't overwrite the saved draft.
  PERFORM public.platform_assistant_append_turn(p_id,(
    SELECT max(id) FROM platform.ai_conversation_turns WHERE conversation_id=p_id
  ),'Confirm and save gig','Saved the gig.');
  RETURN public.platform_assistant_thread(p_id);
END
$$;

REVOKE ALL ON FUNCTION public.platform_assistant_append_gig_draft(uuid,bigint,text,text,jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.platform_assistant_confirm_gig(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_assistant_append_gig_draft(uuid,bigint,text,text,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.platform_assistant_confirm_gig(uuid,uuid) TO authenticated;
