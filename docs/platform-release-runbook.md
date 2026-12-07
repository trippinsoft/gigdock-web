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

## Rollout and rollback

After founder authorization, confirm the restore point, apply the reviewed additive SQL, then deploy the matching web commit to a limited cohort. Verify the published ExtraJobs flow, complete a scoped work and payment scenario, and reconcile earnings and cash receipts.

If a release regression requires rollback, restore the previous web deployment and reinstate the captured function and policy definitions and grants. Retain additive columns, grants, audit rows, work dates, and payment data pending review. Confirm that legacy application reads still reconcile before resuming rollout.

Production rollout remains gated on the schema comparison, rehearsal, release-candidate workflow smoke test, and founder approval.
