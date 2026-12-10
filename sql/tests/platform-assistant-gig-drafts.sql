BEGIN;
INSERT INTO auth.users(id,email) VALUES
 ('ee100001-1111-1111-1111-111111111111','draft-owner@example.invalid'),
 ('ee100002-1111-1111-1111-111111111111','draft-other@example.invalid');
INSERT INTO platform.pilot_accounts(user_id)
 SELECT id FROM auth.users WHERE email IN ('draft-owner@example.invalid','draft-other@example.invalid');
INSERT INTO public.projects(id,user_id,title) VALUES
 ('ee100003-1111-1111-1111-111111111111','ee100001-1111-1111-1111-111111111111','Project X'),
 ('ee100004-1111-1111-1111-111111111111','ee100002-1111-1111-1111-111111111111','Other project');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','ee100001-1111-1111-1111-111111111111',true);

DO $test$
DECLARE
  thread jsonb;
  thread_id uuid;
  revision uuid;
  turn_id bigint;
  work uuid;
BEGIN
  thread := public.platform_assistant_append_gig_draft(NULL,NULL,'New Gig at $200/day','What date?',
    '{"title":"New Gig","payType":"dayRate","rate":200}');
  thread_id := (thread->>'id')::uuid;
  turn_id := (thread->'turns'->0->>'id')::bigint;
  revision := (thread->'gigDraft'->>'revision')::uuid;
  BEGIN
    PERFORM public.platform_assistant_confirm_gig(thread_id,revision);
    RAISE EXCEPTION 'Missing date accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  BEGIN
    PERFORM public.platform_assistant_append_gig_draft(thread_id,turn_id,'Other project','Project',
      '{"projectId":"ee100004-1111-1111-1111-111111111111"}');
    RAISE EXCEPTION 'Foreign project accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  thread := public.platform_assistant_append_gig_draft(thread_id,turn_id,'Put it under Project X','Project added',
    '{"projectId":"ee100003-1111-1111-1111-111111111111"}');
  turn_id := (thread->'turns'->1->>'id')::bigint;
  thread := public.platform_assistant_append_gig_draft(thread_id,turn_id,'Dec 15 at 42 Main St','Ready to review',
    '{"location":"42 Main St","date":"2026-12-15"}');
  IF (public.platform_assistant_thread(thread_id)->'gigDraft') IS DISTINCT FROM thread->'gigDraft'
    OR thread->'gigDraft'->>'projectTitle' IS DISTINCT FROM 'Project X'
    OR EXISTS(SELECT 1 FROM public.gigs WHERE title='New Gig')
  THEN RAISE EXCEPTION 'Draft persistence or isolation failed'; END IF;
  BEGIN
    PERFORM public.platform_assistant_confirm_gig(thread_id,revision);
    RAISE EXCEPTION 'Stale confirmation accepted';
  EXCEPTION WHEN serialization_failure THEN NULL;
  END;
  revision := (thread->'gigDraft'->>'revision')::uuid;
  PERFORM set_config('request.jwt.claim.sub','ee100002-1111-1111-1111-111111111111',true);
  BEGIN
    PERFORM public.platform_assistant_confirm_gig(thread_id,revision);
    RAISE EXCEPTION 'Foreign confirmation accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub','ee100001-1111-1111-1111-111111111111',true);
  thread := public.platform_assistant_confirm_gig(thread_id,revision);
  work := (thread->'gigDraft'->>'workId')::uuid;
  IF public.platform_assistant_confirm_gig(thread_id,revision) IS DISTINCT FROM thread
    OR (SELECT count(*) FROM public.gigs WHERE title='New Gig') <> 1
    OR NOT EXISTS (SELECT 1 FROM public.gigs WHERE id=work AND pay_type='dayRate' AND pay_flat_rate=200
      AND project_id='ee100003-1111-1111-1111-111111111111' AND location='42 Main St')
    OR NOT EXISTS (SELECT 1 FROM public.gig_dates WHERE gig_id=work AND date='2026-12-15' AND status_for_day='booked')
  THEN RAISE EXCEPTION 'Saved gig or retry mismatch'; END IF;
  PERFORM public.platform_set_work_date('draft-worked',work,'2026-12-15','worked',8);
  IF public.calculate_gig_earned_amount(work) IS DISTINCT FROM 200::numeric THEN
    RAISE EXCEPTION 'Day-rate earnings mismatch';
  END IF;
END
$test$;
ROLLBACK;
