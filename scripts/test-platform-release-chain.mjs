import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";

const baselineDir = process.env.GIGDOCK_REHEARSAL_DIR;
assert.ok(baselineDir && isAbsolute(baselineDir), "Set GIGDOCK_REHEARSAL_DIR to the absolute path of the local rehearsal directory.");
const require = createRequire(join(baselineDir, "package.json"));
const { PGlite } = require("@electric-sql/pglite");
const { pgcrypto } = require("@electric-sql/pglite/contrib/pgcrypto");
const { pg_trgm } = require("@electric-sql/pglite/contrib/pg_trgm");
const root = fileURLToPath(new URL("../", import.meta.url));
const db=new PGlite({extensions:{pgcrypto,pg_trgm}});
async function run(name,sql) {
  try { await db.exec(sql); console.log("PASS",name); }
  catch(e) { console.error("FAIL",name,e.message,e.detail??"",e.where??""); process.exit(1); }
}
await run("local Supabase schema shims",`
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
CREATE SCHEMA extensions; CREATE EXTENSION pgcrypto SCHEMA extensions; CREATE EXTENSION pg_trgm SCHEMA extensions;
CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_user_meta_data jsonb DEFAULT '{}');
CREATE FUNCTION auth.uid() RETURNS uuid STABLE LANGUAGE sql AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claim.sub',true),''), nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid $$;
CREATE FUNCTION auth.email() RETURNS text STABLE LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.email',true),'') $$;
CREATE FUNCTION auth.jwt() RETURNS jsonb STABLE LANGUAGE sql AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}') $$;
CREATE SCHEMA storage;
CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text,name text);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION storage.foldername(text) RETURNS text[] IMMUTABLE LANGUAGE sql AS $$
 SELECT (string_to_array($1,'/'))[1:array_length(string_to_array($1,'/'),1)-1] $$;
GRANT USAGE ON SCHEMA public,auth,extensions,storage TO anon,authenticated,service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO anon,authenticated,service_role;
`);
for(let i=1;i<=6;i++) await run("baseline "+i,await readFile(join(baselineDir, `base${i}.sql`),"utf8"));
async function functions() {
  return (await db.query(`
    SELECT format('%I.%I(%s)',n.nspname,p.proname,pg_get_function_identity_arguments(p.oid)) AS name,
      pg_get_functiondef(p.oid) AS definition, p.proacl::text AS acl,
      coalesce((SELECT string_agg(
        format('GRANT EXECUTE ON FUNCTION %I.%I(%s) TO %s%s;',n.nspname,p.proname,
          pg_get_function_identity_arguments(p.oid),CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE quote_ident(r.rolname) END,
          CASE WHEN a.is_grantable THEN ' WITH GRANT OPTION' ELSE '' END),' ')
        FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
        LEFT JOIN pg_roles r ON r.oid=a.grantee
        WHERE a.grantee=0 OR r.rolname IN ('anon','authenticated','service_role')),'') AS grants
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prokind='f'
  `)).rows;
}
async function policies() {
  return (await db.query(`
    SELECT format('%I ON %I.%I',policyname,schemaname,tablename) AS name,
      'CREATE POLICY '||format('%I ON %I.%I',policyname,schemaname,tablename)||' AS '||permissive||' FOR '||cmd||
      ' TO '||(SELECT string_agg(CASE WHEN r='public' THEN 'PUBLIC' ELSE quote_ident(r) END,', ') FROM unnest(roles) r)||
      coalesce(' USING ('||qual||')','')||coalesce(' WITH CHECK ('||with_check||')','')||';' AS definition
    FROM pg_policies WHERE schemaname IN ('public','storage')
  `)).rows;
}
const baselineFunctions=new Map((await functions()).map(f=>[f.name,f]));
const baselinePolicies=new Map((await policies()).map(p=>[p.name,p.definition]));
const prerequisites=(await readdir(root+"/sql/release-prerequisites")).sort().map(f=>"sql/release-prerequisites/"+f);
const progress=await readFile(root+"/docs/platform-development-progress.md","utf8");
const files=[...prerequisites,...[...progress.matchAll(/\| \d{14} \| platform_[a-z_]+ \| `(sql\/platform-[^\x60]+\.sql)` \|/g)].map(m=>m[1])];
assert.equal(files.length,26);
const migrationStatements = [];
for (const file of files) {
  const sql = await readFile(join(root, file), "utf8");
  migrationStatements.push(`-- ${file}\n${sql.trimEnd()}`);
  await run(file, sql);
}
await run("open isolated test fixture access", "UPDATE platform.pilot_settings SET restricted=false WHERE singleton;");
const tests=(await readdir(root+"/sql/tests")).filter(x=>x.endsWith(".sql")).sort();
for(const file of tests) await run(file,await readFile(root+"/sql/tests/"+file,"utf8"));
await run("five-solution data contracts and scoped revocation",`
BEGIN;
INSERT INTO auth.users(id,email) VALUES ('d72b6d84-85c0-49d9-bf62-e515b78b58b4','local-workflow@example.invalid');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','d72b6d84-85c0-49d9-bf62-e515b78b58b4',true);
DO $$ DECLARE w uuid; credential record; totals record; BEGIN
 w:=(public.platform_create_work('work','Five-solution fixture','2026-12-01',NULL,25)->>'work_id')::uuid;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(public.load_filtered_gigs(NULL,NULL,'recent')) item
              WHERE item->>'id'=w::text)
    OR NOT EXISTS(SELECT 1 FROM public.gig_dates WHERE gig_id=w AND date='2026-12-01' AND status_for_day='booked')
 THEN RAISE EXCEPTION 'Tracker or Calendar did not see the work'; END IF;
 PERFORM public.platform_set_work_date('hours',w,'2026-12-01','worked',8);
 IF (public.load_insights_overview('2026-12-01','2027-01-01','month')->>'gross_earned')::numeric IS DISTINCT FROM 200
 THEN RAISE EXCEPTION 'Insights did not report the work'; END IF;
 PERFORM public.platform_record_payment('receipt',w,'2026-12-02',75);
 SELECT * INTO STRICT totals FROM public.load_gig_earnings_summary(w);
 IF totals.remaining IS DISTINCT FROM 125 THEN RAISE EXCEPTION 'Payment Monitor balance mismatch'; END IF;
 SELECT * INTO STRICT credential FROM public.platform_grant_solution('Photographer fixture',ARRAY['work:read','financials:read','payments:write']);
 IF NOT EXISTS(SELECT 1 FROM public.platform_solution_list_work(credential.access_token) WHERE work_id=w)
 THEN RAISE EXCEPTION 'Photographer could not find assignment'; END IF;
 PERFORM public.platform_solution_record_payment(credential.access_token,'photo-receipt',w,'2026-12-03',25);
 SELECT * INTO STRICT totals FROM public.platform_solution_work_financials(credential.access_token,w);
 IF totals.remaining IS DISTINCT FROM 100 THEN RAISE EXCEPTION 'Scoped data contract mismatch'; END IF;
 IF NOT public.platform_revoke_solution(credential.grant_id) THEN RAISE EXCEPTION 'Revocation failed'; END IF;
 BEGIN
   PERFORM public.platform_solution_record_payment(credential.access_token,'after-revocation',w,'2026-12-04',25);
   RAISE EXCEPTION 'Revoked solution wrote a payment';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
 SELECT * INTO STRICT totals FROM public.load_gig_earnings_summary(w);
 IF totals.remaining IS DISTINCT FROM 100 THEN RAISE EXCEPTION 'Revocation changed the balance'; END IF;
END $$;
ROLLBACK;
`);

const undoDefinitions=[
  "DROP TRIGGER guard_pilot_solution_grant ON platform.solution_grants;",
];
for(const f of await functions()) {
  const old=baselineFunctions.get(f.name);
  if(old?.definition!==f.definition && old) undoDefinitions.push(old.definition+";");
  if(!old || old.acl!==f.acl) {
    undoDefinitions.push(`REVOKE ALL ON FUNCTION ${f.name} FROM PUBLIC,anon,authenticated,service_role;`);
    if(old?.grants) undoDefinitions.push(old.grants);
  }
}
for(const p of await policies()) {
  const old=baselinePolicies.get(p.name);
  if(old!==p.definition) {
    undoDefinitions.push(`DROP POLICY ${p.name};`);
    if(old) undoDefinitions.push(old);
  }
}
for (const table of ["gig_payments", "gigs", "projects", "documents", "gig_dates", "companies"]) {
  undoDefinitions.push(`DROP TRIGGER platform_owned_links ON public.${table};`);
}
undoDefinitions.push(
  "ALTER TABLE public.feedback DROP CONSTRAINT feedback_submission_bounds;",
  "ALTER TABLE public.beta_signups DROP CONSTRAINT beta_signup_submission_bounds;",
);
await run("candidate data survives rollback of functions, grants and policies",`
INSERT INTO auth.users(id,email) VALUES ('d72b6d84-85c0-49d9-bf62-e515b78b58b4','local-chain@example.invalid');
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','d72b6d84-85c0-49d9-bf62-e515b78b58b4',false);
DO $$ DECLARE w uuid; BEGIN
 w:=(public.platform_create_work('r','Chain fixture','2026-12-01',NULL,25)->>'work_id')::uuid;
 PERFORM public.platform_set_work_date('d',w,'2026-12-01','worked',8);
 PERFORM public.platform_record_payment('p',w,'2026-12-02',75);
 PERFORM set_config('test.rehearsal.work',w::text,false);
END $$;
RESET ROLE;
${undoDefinitions.join("\n")}
SET ROLE authenticated;
DO $$ DECLARE summary jsonb; BEGIN
 summary:=public.load_insights_overview('2026-12-01','2027-01-01','month');
 IF (summary->>'gross_earned')::numeric IS DISTINCT FROM 200 OR (summary->>'received')::numeric IS DISTINCT FROM 75
 OR (SELECT count(*) FROM public.gig_payments WHERE gig_id=current_setting('test.rehearsal.work')::uuid)<>1
 THEN RAISE EXCEPTION 'Legacy financial rollback mismatch'; END IF;
 IF has_function_privilege('anon','public.platform_solution_create_work(text,text,text,date,text,numeric)','EXECUTE')
 THEN RAISE EXCEPTION 'Candidate external write remained enabled'; END IF;
END $$;
RESET ROLE;
`);
for (const current of await functions()) {
  const baseline = baselineFunctions.get(current.name);
  if (baseline) {
    assert.equal(current.definition, baseline.definition, current.name);
    assert.equal(current.grants, baseline.grants, current.name);
  }
}
assert.deepEqual(new Map((await policies()).map((policy) => [policy.name, policy.definition])), baselinePolicies);
console.log("PASS restored baseline function definitions, execution grants, and policies");

const outputDir = process.env.GIGDOCK_REHEARSAL_OUTPUT_DIR;
if (outputDir) {
  assert.ok(isAbsolute(outputDir), "Set an absolute rehearsal output path.");
  await mkdir(outputDir, { recursive: true });
  await Promise.all([
    writeFile(join(outputDir, "upgrade.sql"), `-- Ordered additive release SQL. Production execution requires founder authorization.\nBEGIN;\n${migrationStatements.join("\n\n")}\nCOMMIT;\n`),
    writeFile(join(outputDir, "rollback.sql"), `-- Restore prior behavior while retaining additive tables and records.\nBEGIN;\nSET LOCAL check_function_bodies = false;\n${undoDefinitions.join("\n")}\nCOMMIT;\n`),
  ]);
}
await db.close();
