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

### A12 / A14 / A15 · M4 dependency

Shared authenticated cost reads use existing entitlement and RLS, deleted filters and half-open dates. Tax Ready and report rows now share expense, receipt and per-trip mileage calculations. Missing rates are explicit. Document period filtering precedes pagination with upload fallback. Signature requests batched by 100. Today only needs five payments. No migration. Synthetic tests cover rates, missing access, rounding, export input, capped responses and failures. Actual PDF/CSV files, storage and full browser parity remain open. Gross/net and signed payment semantics still need separate validation.

### M1 · development only

- platform_mvp_preferences rehearsed inside rollback then applied on ztktayggiadnnbxbrigw only. Adds nullable display_order and expands approved keys. No row rewrites, entitlement changes or RLS changes. Both workspace and mvp-preferences rollback tests passed after migration. Retain columns on client rollback. Never shrink the constraint over populated new keys.
- Pilot Tool Library, 13 tool definitions and seven Today widgets. GET /api/platform/v1/tools shares definitions only. Preserve old slugs, Pay Checker via Payment Monitor and legacy grants. Restore widget visibility and order when tool returns. Missing preferences inherit existing surfaces, ExtraJobs follows connection. No entitlement inferred. Today skips hidden data unless another widget needs it.
- Signup now selects occupations and tools. ExtraJobs selection controls markets and GigFit. Old drafts still require markets, pilot tool choices insert only when absent. Account confirmation and nonpilot-to-pilot preference transfer need further validation. AI provider access remains gated to the existing V2 preview. Time and invoice entry points focus existing engagement workflows. Client directory reuses companies. These are integration steps, not full standalone acceptance.
- A02/A03 local Chromium: 390 freelance to account and 1440 actor to markets, 13 choices, hide/show/reorder and responsive library passed with local HTTP fixtures. Run Next dev --webpack at 127.0.0.1:3105 with NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:5199 and a fictional anon key only, then run node scripts/test-mvp-local.mjs with playwright-core available. No auth email or provider calls. Not proof of real two-device persistence. Concurrent reorders need conflict handling.
- ExtraJobs 04be59f mvp-sitemap-regression changes only the obsolete test for the canonical published guide. All four library files passed. Zero new opportunity features.

### M3 · client and project workflows

- Development only. Applied platform_client_directory after rollback rehearsal. New pilot-only platform_create_client and platform_client_history reuse companies, the work request ledger, existing contacts and platform.work_financials. No replacement records or changes to production. For rollback restore the preceding web client first and retain the additive functions and all customer records.
- Client Manager supports search, client creation before a project, contact and billing edits, work balances and project handoff. Existing company routes retained. Time Tracker and Invoicing open focused views of the same project. Editing billed or reserved time stays locked. Suppress time changes if billing state is unavailable. No new fee, collection or delivery behavior.
- Post-migration development rollback tests passed for client-directory (two contacts, retry, second pilot denied, $200 earned / $75 received / $125 outstanding), freelance-foundation, freelance-billing, mvp-signup and mvp-preferences. These are synthetic SQL tests. End-to-end writes, legacy invoice compatibility, device parity and standalone work without a linked engagement remain open.
