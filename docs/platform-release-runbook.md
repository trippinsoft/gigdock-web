# GigDock platform release runbook

## Development verification

- The Insights browser check reconciled $120 earned, $60 gross received, and $50 net received. It verified that the occupation selection survived period navigation and opening and closing payment details. The classified and unclassified totals were $100 and $20.
- The development app returned permanent redirects for the opportunities index, locations, and the Georgia casting route. All three public ExtraJobs destinations returned HTTP 200.
- The development ingestion database regression used a fictional RSS item in a rollback transaction. Service-role writes linked the source record to its opportunity, populated its role data, and published the opportunity. Anonymous discovery could see the published listing. A new policy prevents public and other ordinary users from seeing unapproved drafts and preserves access for authors and curators.
- The development `ingest-rss` edge function is deployed. The active invocation path uses an external model and does not expose an isolated dry run in the inspected source. Live feed processing and model calls were outside this verification. Use controlled input and an approved execution budget if this must be exercised before release.
- Legacy read-only MCP testing is outside the release gate per the founder. The scoped MCP write and revoke path remains covered.

## Migration sequence

Use the production ledger and PostgreSQL definitions to compare each candidate before planning application. The six `platform_baseline_*` entries reconstruct an empty development branch. The populated production schema must be evaluated separately.

1. Compare the five additive prerequisite migrations in `sql/release-prerequisites/` to the production schema, grants, policy definitions, and migration ledger. The files are recovered from development's recorded migration statements.
2. Compare and stage the subsequent additive migrations in the order recorded in [the development ledger table](platform-development-progress.md#applied-development-migrations). The resulting sequence must include the publication policy migration if it is absent in production.
3. Run read-only aggregate preflight checks for invalid cross-owner links, existing redirect host formats, drafts and nonpublic listings, and duplicate migration entries. Verify UUID, storage, and function dependencies against the production schema. Capture current definitions and ACLs for every function and policy changed.
4. Rehearse the migration and rollback against representative test fixtures. Verify ordinary discovery, authenticated author and curator access, Insights, and the five-solution workflow against the same release candidate.

## Release rehearsal results

- The read-only production ledger contained 93 migration entries and zero platform-named entries. In the selected catalog comparison, 32 development objects were absent in production and 13 objects with matching names had different definitions. This comparison covers platform RPCs and tables and selected policies and older RPCs.
- Production aggregate preflight found zero cross-owner date, payment, or gig-to-project/company links in the joins checked. The OAuth scheme and loopback-host portability check returned zero exceptions. It did not run the full new registration validator against historical registrations.
- The publication change would exclude 1,957 currently active-flag rows from unauthenticated discovery: 1,111 expired, 790 hidden, and 57 drafts. The probe identified no active-status records in that set.
- A transaction on development installed the captured production Insights and opportunity visibility definitions, reapplied the candidate migrations for those surfaces, and created fictional work with $200 earned and a $75 payment. Reinstating the production definitions preserved the new rows and reconciled the same totals through the previous Insights contract. The outer transaction rolled back the fixture and temporary definition changes. This was a rehearsal of two migrations against captured production definitions. A separate isolated rehearsal covers the complete additive chain below.
- The five-solution HTTP smoke test passed against the local release candidate with a fresh fictional account. The photographer payment changed the outstanding balance from $125 to $100 in GigDock. Revocation denied access and preserved the balance. This run exercised application pages and form submission over HTTP.

## Isolated migration chain

The six recorded production-derived reconstruction statements were applied to an empty, local PGlite database with minimal Supabase Auth and Storage schemas. The run applied all 20 additive migrations in ledger order, then passed all 11 rollback SQL regression files. A separate five-solution data test exercised the Tracker and Calendar reads, period Insights, Payment Monitor, and the scoped operations used by MCP and the photographer app. The independent payment changed $125 outstanding to $100, and revocation blocked the next write.

Rollback restored the previous public function definitions, public function execution grants, and public and Storage policies while retaining the additive schema. The original Insights function still showed $200 earned and a single $75 payment after the rollback. The anonymous role could no longer execute the new external work-write RPC.

To repeat the rehearsal, install `@electric-sql/pglite@0.3.15` into a temporary directory. From the development migration ledger, export the recorded SQL of the six `platform_baseline_*` entries in ledger order as `base1.sql` through `base6.sql` in that directory. Use the directory's absolute path for `GIGDOCK_REHEARSAL_DIR` and run `node scripts/test-platform-release-chain.mjs`. The harness creates an in-memory database and requires no project credentials.

The isolated run covers PostgreSQL behavior with Auth and Storage shims. Managed Supabase Auth, PostgREST, and Storage HTTP behavior are covered by prior development checks. The five-solution HTTP smoke test was run separately on managed development. The isolated rehearsal does not establish that the reconstruction exactly matches current production.

## Final production preflight

A December 8 read-only catalog comparison matched all 1,087 checked entries against the rehearsed baseline. The comparison included public table columns, constraints, triggers, indexes, views, function bodies and configuration, execution grants for the application roles, and public and Storage policies. Production runs PostgreSQL 17.6 and has the required Auth and Storage helpers, three roles and three buckets. The platform schema is absent as expected. The document ownership check found zero mismatches in links to gigs, dates, projects, and payments.

Set `GIGDOCK_REHEARSAL_OUTPUT_DIR` to have the rehearsal emit the exact ordered `upgrade.sql` and the data-preserving `rollback.sql`. An additional isolated run applied both emitted files and passed the SQL suite and balance preservation checks. Rollback removes six new ownership triggers and two new submission constraints, restores the previous function and policy definitions and execution grants, and retains the additive tables and records. The production migration ledger is outside these generated SQL files. Record deployed migration versions through the approved deployment method and verify the ledger before and after application.

The preflight covered the release prerequisites. It performed no production writes and made no deployment. Capture and confirm a current restore point immediately before any authorized rollout.

## Rollout and rollback

After founder authorization, confirm the restore point, apply the reviewed additive SQL, then deploy the matching web commit to a limited cohort. Verify the published ExtraJobs flow, complete a scoped work and payment scenario, and reconcile earnings and cash receipts.

If a release regression requires rollback, restore the previous web deployment and reinstate the captured function and policy definitions and grants. Retain additive columns, grants, audit rows, work dates, and payment data pending review. Confirm that legacy application reads still reconcile before resuming rollout.

The production schema preflight, isolated SQL rehearsal, and managed development smoke tests are complete. A controlled production rollout requires explicit founder approval. Live RSS processing has an additional budget and fixture dependency.

## Pilot activation

The pilot migration starts with the allowlist enforced and empty. After confirming the current production recovery point, allowlist only the founder-designated account. Resolve it to the confirmed Supabase Auth UUID and verify the lookup returns exactly one active account. Keep the public capability manifest available for discovery. Workspace and signed-in platform operation routes check account eligibility server-side. Grant issuance, token discovery, and scoped RPC execution also check eligibility in PostgreSQL. Removing an account from the pilot denies its existing tokens.

With fictional accounts, the managed development regression verified eligible access, denial of grant issuance to an ineligible account, and denial of already-issued tokens after removing eligibility. The local isolated rehearsal applied 21 migrations, ran 12 SQL regression files, and restored the previous function definitions, grants and policies while preserving work and payments. The updated web candidate passed TypeScript checks.

The production rollback deployment is `dpl_A8aWHE2h34oDRqUx6VVcLnxnsAv7`. The current database restore point still requires confirmation. The production web deploy and pilot activation remain pending.

## Production pilot activated

The founder confirmed the December 8 physical backup at 07:07:46 UTC and authorized a direct production rollout. Supabase recorded the ordered 21 migrations and confirmed pilot membership in the single deployment migration `20261208143931_platform_controlled_release`. The allowlist is restricted to the designated tester. A non-pilot ID was denied. A rollback-only production fixture verified a single $75 payment after retry, $200 gross earned, $125 outstanding and revocation of write access.

Vercel built commit `4d5423ec9ba2329377cf2fe8bb8b59cc76d3384d` for production as `dpl_9xY3vXQkva55x4rXF5QHaAuE9XcP`. It reached Ready and was assigned to the production aliases. Live HTTP checks passed for the sign-in page, the signed-out Workspace redirect, capability discovery, anonymous API and MCP rejection, and the ExtraJobs locations redirect and destination. The founder later confirmed that the designated pilot account successfully opened Workspace and Payment Monitor in production.

## GigDock v2 draft

Use the GitHub branch `gigdock-v2` for ongoing draft changes. Vercel builds that branch as a Preview in the existing GigDock project. The branch-scoped Preview configuration uses the development Supabase project `ztktayggiadnnbxbrigw`, with service-role access and Stripe billing disabled. Its stable branch URL is `https://gigdock-web-git-gigdock-v2-gig-dock.vercel.app`.

Verify the deployment target is Preview, check that it picked up the pushed commit, and test the changed route using a development account before handing off. The draft build rejects a production target or a different database. Production promotion and additive database changes are separate release actions requiring founder authorization.

### Vision homepage and canonical draft URL

The original 18 source files of Vercel deployment `dpl_rJkAJfBA4se2qYJXm9DcKYaoByuH` were recovered byte-for-byte and archived in `gigdock-vision-source` at `e75c6e1`. That branch disables Vercel auto-deployment.

The `gigdock-v2` build exports the Vision site in isolation, serves it at the preview homepage, and links to the existing authenticated Workspace, Assistant, and Builder. Preview assets are placed under `/vision-site`. Builds outside the draft branch continue to serve their existing homepage. Use `GIGDOCK_VISION_BUILD=1 npm run build` to rehearse the combined site locally.

The intended draft address is `https://gigdock-vision.vercel.app`. After each validated draft build, verify the Vision alias points at it. The original immutable Vision deployment remains the rollback target for the alias.
