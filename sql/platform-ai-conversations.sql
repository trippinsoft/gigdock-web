CREATE TABLE platform.ai_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('assistant', 'builder')),
  solution_id uuid REFERENCES platform.hosted_solutions(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 90),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((kind = 'assistant' AND solution_id IS NULL) OR (kind = 'builder' AND solution_id IS NOT NULL))
);
CREATE INDEX ai_conversations_owner ON platform.ai_conversations(user_id, kind, updated_at DESC, id);
CREATE TABLE platform.ai_conversation_turns (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conversation_id uuid NOT NULL REFERENCES platform.ai_conversations(id) ON DELETE CASCADE,
  prompt text NOT NULL CHECK (char_length(prompt) BETWEEN 1 AND 500),
  answer text NOT NULL CHECK (char_length(answer) BETWEEN 1 AND 4000)
);
CREATE INDEX ai_conversation_turns_history ON platform.ai_conversation_turns(conversation_id, id DESC);
ALTER TABLE platform.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.ai_conversation_turns ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON platform.ai_conversations, platform.ai_conversation_turns FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.platform_assistant_threads()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY updated_at DESC,id), '[]'::jsonb) FROM (
    SELECT id,title,updated_at FROM platform.ai_conversations
    WHERE user_id=auth.uid() AND kind='assistant' AND platform.has_pilot_access(auth.uid())
    ORDER BY updated_at DESC,id LIMIT 50
  ) t
$$;

CREATE FUNCTION public.platform_assistant_thread(p_id uuid, p_before bigint DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE v_title text;
BEGIN
  SELECT c.title INTO v_title FROM platform.ai_conversations c
   WHERE c.id=p_id AND c.user_id=auth.uid() AND c.kind='assistant' AND platform.has_pilot_access(auth.uid());
  IF NOT FOUND THEN RAISE EXCEPTION 'Conversation unavailable' USING ERRCODE='42501'; END IF;
  RETURN jsonb_build_object('id',p_id,'title',v_title,'turns',coalesce((
    SELECT jsonb_agg(to_jsonb(t) ORDER BY id) FROM (
      SELECT id,prompt,answer FROM platform.ai_conversation_turns
      WHERE conversation_id=p_id AND (p_before IS NULL OR id<p_before)
      ORDER BY id DESC LIMIT 25
    ) t
  ), '[]'::jsonb));
END
$$;

CREATE FUNCTION public.platform_assistant_append_turn(p_id uuid, p_expected bigint, p_prompt text, p_answer text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE actor uuid := auth.uid(); thread_id uuid := p_id; latest bigint;
BEGIN
  IF NOT platform.has_pilot_access(actor) THEN RAISE EXCEPTION 'Conversation unavailable' USING ERRCODE='42501'; END IF;
  IF thread_id IS NULL THEN
    INSERT INTO platform.ai_conversations(user_id,kind,title) VALUES (actor,'assistant',left(btrim(p_prompt),90))
    RETURNING id INTO thread_id;
  ELSE
    PERFORM 1 FROM platform.ai_conversations
    WHERE id=thread_id AND user_id=actor AND kind='assistant' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Conversation unavailable' USING ERRCODE='42501'; END IF;
    SELECT max(id) INTO latest FROM platform.ai_conversation_turns WHERE conversation_id=thread_id;
    IF latest IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'Conversation changed' USING ERRCODE='40001'; END IF;
    UPDATE platform.ai_conversations SET updated_at=clock_timestamp() WHERE id=thread_id;
  END IF;
  INSERT INTO platform.ai_conversation_turns(conversation_id,prompt,answer)
  VALUES (thread_id,p_prompt,p_answer);
  RETURN public.platform_assistant_thread(thread_id);
END
$$;

REVOKE ALL ON FUNCTION public.platform_assistant_threads() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.platform_assistant_thread(uuid,bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.platform_assistant_append_turn(uuid,bigint,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.platform_assistant_threads() TO authenticated;
GRANT EXECUTE ON FUNCTION public.platform_assistant_thread(uuid,bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.platform_assistant_append_turn(uuid,bigint,text,text) TO authenticated;
