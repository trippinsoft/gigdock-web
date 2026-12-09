BEGIN;
INSERT INTO auth.users (id,email) VALUES
 ('f05b4917-db86-4e1f-8fe4-0977fe8ab601','threads-owner@example.invalid'),
 ('f05b4917-db86-4e1f-8fe4-0977fe8ab602','threads-other@example.invalid');
INSERT INTO platform.pilot_accounts(user_id) VALUES
 ('f05b4917-db86-4e1f-8fe4-0977fe8ab601'),('f05b4917-db86-4e1f-8fe4-0977fe8ab602');
INSERT INTO platform.hosted_solutions(id,creator_id,title,description,template) VALUES
 ('f05b4917-db86-4e1f-8fe4-0977fe8ab603','f05b4917-db86-4e1f-8fe4-0977fe8ab601','Private solution','','collections');
INSERT INTO platform.ai_conversations(id,user_id,kind,solution_id,title) VALUES
 ('f05b4917-db86-4e1f-8fe4-0977fe8ab604','f05b4917-db86-4e1f-8fe4-0977fe8ab601','builder','f05b4917-db86-4e1f-8fe4-0977fe8ab603','Builder only');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','f05b4917-db86-4e1f-8fe4-0977fe8ab601',true);
DO $test$
DECLARE
  builder uuid := 'f05b4917-db86-4e1f-8fe4-0977fe8ab604';
  original jsonb;
  restored jsonb;
  thread_id uuid;
  last_turn bigint;
BEGIN
  original := public.platform_assistant_append_turn(NULL,NULL,'Compare earnings','November was $300');
  thread_id := (original->>'id')::uuid;
  last_turn := (original->'turns'->0->>'id')::bigint;
  restored := public.platform_assistant_append_turn(thread_id,last_turn,'What about December?','December was $680');
  IF jsonb_array_length(restored->'turns') <> 2 OR jsonb_array_length(public.platform_assistant_threads()) <> 1
  THEN RAISE EXCEPTION 'Wrong restored conversation'; END IF;
  IF jsonb_array_length(public.platform_assistant_thread(thread_id,last_turn)->'turns') <> 0
  THEN RAISE EXCEPTION 'Earlier messages page leaked newer messages'; END IF;
  BEGIN
    PERFORM public.platform_assistant_append_turn(thread_id,last_turn,'Stale turn','Do not append');
    RAISE EXCEPTION 'Stale append not rejected';
  EXCEPTION WHEN serialization_failure THEN NULL;
  END;
  BEGIN
    PERFORM public.platform_assistant_thread(builder);
    RAISE EXCEPTION 'Builder read through Assistant';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.platform_assistant_append_turn(builder,NULL,'Overwrite builder','Denied');
    RAISE EXCEPTION 'Builder write through Assistant';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub','f05b4917-db86-4e1f-8fe4-0977fe8ab602',true);
  IF jsonb_array_length(public.platform_assistant_threads()) <> 0 THEN RAISE EXCEPTION 'Another user saw the thread'; END IF;
  BEGIN
    PERFORM public.platform_assistant_thread(thread_id);
    RAISE EXCEPTION 'Another user read the thread';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.platform_assistant_append_turn(thread_id,NULL,'Cross-account','Denied');
    RAISE EXCEPTION 'Another user wrote to the thread';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END
$test$;
ROLLBACK;
