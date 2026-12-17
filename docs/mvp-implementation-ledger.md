# Implementation ledger

Authority: [master v1.0](GigDock-Master-Specification.md). [Baseline](mvp-feature-baseline.md) and [acceptance](mvp-acceptance.md) are intake snapshots. Append dated evidence and superseding results here.

## 2026-12-17 · M0

- Verified Git heads against all five supplied hashes. Production www.gigdock.co is P dpl_9xY3vXQkva55x4rXF5QHaAuE9XcP, **not main**. www.extrajobs.co is X dpl_4nemHTbgHtnXFyAVgmFTtBTWLCvB. V2 preview is V dpl_CVmwPtWWWXEfxmvrdUFXFhNCj3xg. Native app.config 1.2.120 and eas.json are build evidence only. Installed/store builds unknown.
- Local platform-development a5db606 diverges from remote P but differs from V only under vision-site. Preserve it and clean worktrees vision-modern 65b5ebf, vision-redesign detached V and vision-workspace 54ba774. Native and ExtraJobs fresh clean main snapshots. New mvp-13-integration from V contains W and P ancestry. No merges or promotions. Keep branch CI isolated until development credentials verified.
- Verified RolePay main and development ref against branch metadata. Development health ACTIVE_HEALTHY but MIGRATIONS_FAILED. 42 vs 95 migration entries, 189 vs 137 public function names, same 13 Edge names, code and secrets parity unknown. Preference constraint allows eight keys in development vs four in production, no order. No live data inspection. No schema writes.
- Baseline Node 24 strip-types test files: W 6/6, P 6/6, V 10/10. V library 5/5 via tsx, tsc no emit clean. Native initial Babel missing, temporary isolated dependencies then 179/179 including intake location. X library 3/4 after providing Next. Sitemap test expects a retired guide that now has a canonical page and registry listing. Preserve public URL pending reconciliation.
- Development rollback SQL: commercial-work-roles, commercial-legacy-opportunities, financial-regression, financial-lifecycle, freelance-foundation, freelance-billing and assistant-reads passed. workspace and solution-grants failed pilot RLS. No external delivery or paid inference.
- Gates still open: hidden routes and old-client runtime, Edge/cron versions, migration history repair, isolated provider and device tests, competitive evidence, subscription policy and native sequencing. Follow spec M1–M8. Prioritize verified M4 data omissions alongside M1. No native rollout, billing or live deployment authorized.

### M0 follow-up (baseline 0e8b98c)

A02 and A16: added both fictional users to the pilot inside the two rollback fixtures. Both reruns passed including isolation. No policy change. Next build guard now includes mvp-13-integration. Negative production URL checks and positive development preview config check run locally. Keep this branch off automatic deployments. No changes to existing pilot, native or ExtraJobs.
