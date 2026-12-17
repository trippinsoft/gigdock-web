-- Read-only development diagnostics. No customer data. A clean result cannot certify branch replay.
WITH history AS (
 SELECT version,name,cardinality(statements) AS statements FROM supabase_migrations.schema_migrations
), expected AS (
 SELECT unnest(ARRAY['public.opportunities','public.applied_opportunities','public.gigs','public.gig_payments',
 'public.platform_workspace_preferences','platform.freelance_time','platform.billing_invoices']) AS object_name
)
SELECT (SELECT count(*) FROM history) AS migration_count,
 (SELECT count(*) FROM history WHERE name LIKE 'platform_baseline_%') AS reconstruction_steps,
 (SELECT count(*) FROM history WHERE coalesce(statements,0)=0) AS missing_bodies,
 (SELECT count(*) FROM history WHERE name='create_applied_opportunities') AS historical_first_step,
 (SELECT name FROM history ORDER BY version DESC LIMIT 1) AS latest,
 (SELECT array_agg(object_name) FROM expected WHERE to_regclass(object_name) IS NULL) AS missing_relations,
 (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
   WHERE n.nspname='public' AND p.proname IN ('platform_personal_time','platform_personal_time_action','platform_direct_invoice','platform_capture_time','platform_time_choices','platform_complete_time_terms')
   AND has_function_privilege('authenticated',p.oid,'EXECUTE') AND NOT has_function_privilege('anon',p.oid,'EXECUTE')) AS restricted_rpcs;
