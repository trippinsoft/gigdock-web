BEGIN;
SET LOCAL ROLE service_role;
INSERT INTO public.raw_ingestions(id,source_type,source_name,external_id,raw_text)
VALUES ('5d07a502-0f76-4a01-80da-400fee8a2e56','rss','Release fixture','release-ingestion-fixture','Fictional opportunity');
INSERT INTO public.opportunities(id,type,source_type,status,title,casting_specs)
VALUES ('5d07a502-0f76-4a01-80da-400fee8a2e57','opportunity','ai_extracted','draft','Fictional release opportunity','{}');
UPDATE public.raw_ingestions SET status='processed',processed_at=now(),
  opportunity_id='5d07a502-0f76-4a01-80da-400fee8a2e57'
WHERE id='5d07a502-0f76-4a01-80da-400fee8a2e56';
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.raw_ingestions i JOIN public.opportunities o ON o.id=i.opportunity_id
    WHERE i.id='5d07a502-0f76-4a01-80da-400fee8a2e56' AND i.status='processed'
      AND o.roles->0->>'label'='Fictional release opportunity'
  ) THEN RAISE EXCEPTION 'Ingestion output and normalized role were not linked'; END IF;
END $$;
SET LOCAL ROLE anon;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.opportunities WHERE id='5d07a502-0f76-4a01-80da-400fee8a2e57')
  THEN RAISE EXCEPTION 'Anonymous discovery returned an ingest draft'; END IF;
END $$;
SET LOCAL ROLE service_role;
UPDATE public.opportunities SET status='active'
WHERE id='5d07a502-0f76-4a01-80da-400fee8a2e57';
SET LOCAL ROLE anon;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.opportunities WHERE id='5d07a502-0f76-4a01-80da-400fee8a2e57')
  THEN RAISE EXCEPTION 'Anonymous discovery could not see a published opportunity'; END IF;
END $$;
ROLLBACK;
