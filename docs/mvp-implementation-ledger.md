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
- caffa98 verification. Chromium at 390 and 1440 passed signup branching, Tool Library changes, directory balance, client preselection, timer/manual controls, billed lock and focused invoices with no horizontal overflow. Fixed the local HTTP mock to honor company pagination and waited for the tool step before counting. These tests do not send writes to Supabase. Web Node runner 10/10 files and library runner 7/7 files passed, TypeScript produced no diagnostics. Prior work mapped to 0e8b98c (M0), c63b065 (guards), 62b5655 (M4 costs and documents), 7affa94 (M1).

## 2026-12-17 · independent workflows and regression evidence

**8072f31 · M3.** Rehearsed platform_independent_tools in rollback, then applied only to platform-development (ztktayggiadnnbxbrigw). Existing time table now requires exactly one of work_id or standalone_owner. Nullable timer work_id retains the unique active timer per account. Unassigned minutes carry no inferred earnings. Assignment transfers the same entry to authorized work under the canonical day trigger. No placeholder client. Over-24-hour sessions require manual correction. The personal list currently fetches all unassigned history. Add pagination before large account rollout.

Direct manual lines create one draft through existing fixed-fee and installment operations in a single transaction. The first item names the linked work and the invoice date anchors it. No extra tool activation, email, earnings or payment on draft. Use the existing project workflow for existing work. Voiding a draft does not delete the associated work. Review the impact of linked drafts on anticipated work displays before launch. Client Manager remains independently usable. On rollback revert consumers first and retain the schema and rows. Never restore NOT NULL over saved unassigned records. Ensure older clients handle a timer with no work ID.

**298d218 · M2/M4.** Advanced Reports now filters by occupation, preserves filters when changing period and labels exports. Combined includes unlinked records. Unclassified selects linked work without a role. Document date falls back to upload date. Refunds had been incorrectly excluded from the returned cash rows. Reports now count signed adjustments, mark partial recorded net and distinguish absent net from zero. Preserve the legacy zero-net rule pending reconciliation with native. CSV protects against formula-like titles. PDF remains browser print to PDF.

**781139e · M5.** Assistant can read unassigned time separately with date, note and exclusion filters. Project time also honors note search. No provider calls. No new access for existing MCP grants. Unassigned writes and direct manual invoices are web-only pending dedicated scoped and confirmed tool mappings. No Builder work.

### Evidence by layer

- TypeScript no emit clean. Node strip-types 10/10 test files and tsx library 8/8 passed. No live model behavior inferred.
- Development rollback SQL passed independent-tools, freelance-billing, freelance-foundation, client-directory, financial-regression, commercial-work-roles, assistant-gig-drafts, assistant-pilot-budget, assistant-reads, monetization, commercial-legacy-opportunities and solution-grants. Includes retry conflicts and cross-user tests. Mixed work fixture earned $771.25 ($231.25 background, $300 voice, $200 design, $40 unclassified). Design December cash $0 versus $50 paid in January for December work.
- Local HTTP fixtures, Chromium 390/1440. scripts/test-mvp-local.mjs exercised timer, manual entry, multiple lines, customer, Pro CSV download and Free export controls. Fixed timing around hydration. An intermediate run logged a script exception, absent on final run. Synthetic Free controls do not prove server entitlement isolation.
- scripts/check-report-files.cjs wrote and parsed eight CSV and eight Chromium print PDFs from the same production formatters with synthetic input. Includes empty reports, 501 documents, a spreadsheet-formula title, $300 + $700 - $50 = $950 and $200 partial net. No manual print-dialog, device or every-plan coverage implied.
- Live **development** credentials. Created one isolated synthetic pilot with random password, no email delivery. scripts/test-independent-auth.mjs passed password login, concurrent save retries, timer, new client, concurrent two-line $200 draft and zero earned/received. scripts/test-platform-storage.mjs passed document and profile asset upload, download, upsert, removal and denial checks. Only unique fixture objects removed.
- scripts/test-independent-browser.mjs used local Next on 3117 with real development Supabase and auth cookies from password login. Client and 37 minutes unassigned saved at 390px, two-line $120 draft and client history at 1440px. API reads confirmed writes. External browser requests deliberately blocked, producing fetch warnings. No login UI or native device test. scripts/test-dev-mcp.mjs exercised local HTTP and scoped MCP, discovery, denied work creation, four concurrent $75 payments producing one row, $200 earned/$125 outstanding, OAuth OPTIONS, workspace guard and revocation. Not a full external OAuth client flow. Revoked temporary grant and disabled synthetic login. Fictional work retained in development only.
- To repeat live tests use a fresh isolated development pilot only, GIGDOCK_FIXTURE_ID as UUID with independent-<uuid>@example.invalid, GIGDOCK_TEST_PASSWORD and GIGDOCK_TEST_PUBLISHABLE_KEY in the test process. Never commit credentials. Next must use the development URL and public key only. Scripts require Node and browser checks require playwright-core and Chromium. Disable the fixture when finished.

### Release gates

scripts/check-migration-readiness.sql on development returned 45 migration entries with SQL bodies, six reconstruction steps, zero missing sampled relations and all three new functions restricted. Historical create_applied_opportunities is absent from the separate reconstructed chain. The management API still reports MIGRATIONS_FAILED and ACTIVE_HEALTHY. No history edits, reset, paid branch or production replay. Local Docker socket unavailable. Require clean isolated replay of the reconstructed chain and separately rehearse only validated production deltas against a schema-only production baseline. Compare grants, functions, triggers, roles and existing objects before release. Never mark the old migration applied based on table presence.

[Competitive evidence](mvp-competitive-evidence.md) covers ten official pricing pages. No competitive additions approved here. M2 returning users and full native equivalence remain open. M4 signed/zero net consistency, all filtered exports and real document associations still need end-to-end checks. M5 live provider, M6 approved commercial policy and sandbox channels, M7 approved native navigation and devices, M8 migration replay, external OAuth, provider delivery and release validation remain open. No production or ExtraJobs changes.

## Time Tracker to shared gigs · development only

Founder approved automatic shared gig creation. Applied platform_time_gigs to ztktayggiadnnbxbrigw after rollback rehearsal. Readiness inventory now finds 46 migrations with SQL bodies, six reconstruction steps and six restricted RPCs among those sampled. Supabase branch history still needs the separate replay gate.

- Web saves and stopped timers use platform_capture_time. A running timer retains its target, rate, client, project and role until stop. Cancellation creates no gig. Do not mass-convert old unassigned entries. The user can explicitly attach one, preserving its ID. The earlier personal-time API remains compatible for legacy callers.
- An optional project is linked through gigs.project_id. A time-origin engagement uses the existing time table, date projection and billing operations without requiring a company or formal project. The first 200 characters of the description name the gig, with a dated fallback. Only billable minutes project into hourly pay. The UI treats zero as a missing rate. Completing it prices previously logged billable minutes. Existing accepted rates stay locked. A client can be added later. Do not count hours or receipts again when invoicing.
- Reuse tracked engagements or eligible booked hourly USD gigs. Preserve older gigs with worked, deleted or special dates by excluding them from conversion. Adopting a booked gig makes Time Tracker authoritative for its hours. Corrections use the time editor. Do not silently switch the pay model. No external grant expansion or new cost. No native release. Rollback must retain nullable links, timer options and compatibility reads for already captured records. Never roll back by deleting time or rebuilding customer gigs.
- Post-migration rollback tests passed time-gigs, freelance-billing, freelance-foundation, independent-tools, client-directory, commercial-work-roles, financial-regression, assistant-reads, assistant-gig-drafts, monetization, commercial-legacy-opportunities and solution-grants. Checked calendar, invoice, role totals, no-client timer, late rate, cross-user denial, legacy hours and cancelled timer. Authenticated development API passed four same-key captures and two simultaneous stops. One gig, two entries, $300 earned. Web suites 10/10 and library suites 8/8 passed. TypeScript passed.
- Authenticated Chromium against local Next and isolated development Supabase. scripts/test-independent-browser.mjs changed only the fictional user's GigTrack preference, created a client and logged 120 billable minutes at $150 with GigTrack hidden. Reactivated it and followed the same gig ID from its list into gig details. Drafted from reserved time, confirmed issuance, recorded a $75 payment and verified the $225 balance on both the invoice and Payment Monitor, plus $300 earned and $75 received in client history. The cash date intentionally differed from the work date. Existing direct manual invoice workflow passed again. Browser test initially matched a hidden title and later timed out on a cold list load. Targeted the visible heading, waited for navigation and verified the complete rerun. Preferences changed via authenticated upsert, not via native taps. No external messages, payment collection or provider calls. Disabled fixture credentials after the test.
- Commits 19ba412 (migration, regression and concurrency tests) and 8b36250 (web and browser flows). Local synthetic Chromium scripts/test-mvp-local.mjs passed at 390 and 1440px including timer and manual redirects, signup, preferences, client handoff, CSV export and Free controls. Updated Assistant and platform tool descriptions to distinguish tracked hourly gigs from older unassigned entries. No change to external token scopes. Live model and physical device tests remain open.

### Integrated customer acceptance

Added a single-account rollback test and reran commercial-legacy-opportunities, commercial-work-roles, time-gigs, freelance-billing, financial-lifecycle and financial-regression. All seven SQL suites passed on platform-development. See mvp-acceptance.md for scope. No product defect reproduced or production change required.

Expanded scripts/check-migration-readiness.sql. Development has 46 migration bodies including six reconstruction steps. The historical create_applied_opportunities entry is absent, yet the reconstructed table has both foreign keys, unique user/opportunity pairs, RLS and owner checks for select, insert and delete. Supabase still reports MIGRATIONS_FAILED alongside ACTIVE_HEALTHY. Preserve history and require isolated clean replay and schema comparison before release. No reset or synthetic history entries. No fresh browser, device or external delivery claims.

### Vercel MVP preview 071d594

Deployment dpl_GtJM8w8nnXM7JPWR7yAWHcTjewtU ready. Preview-only branch settings use development Supabase and disable service key, Stripe secrets and analytics. Confirmed protected share reaches GigDock login. A separate synthetic account authenticated with Supabase and supplied session cookies to Chromium. No production writes. Keep share tokens out of source. Live AI and external delivery remain gated.

### Restore full tool destinations — 0770bee

All 13 destinations reviewed in mvp-feature-baseline.md. Four simplified views now remain as optional shortcuts. Calendar day actions use existing upload, cost and gig editors. Preview dpl_9ZMfcS73RrBxjMku8Nd9VFDciJGh. TypeScript clean, 61 Node and 11 library tests passed. Earlier desktop test raced month navigation. Added an explicit wait and reran both widths successfully.

### Workspace consistency — 1f6700e

Reused MasterRow, MetricCard, tool icons and GigDock's visual scale across client, time, project and billing workflows. Active navigation now distinguishes Time Tracker from Invoicing. Connected client to preselected invoice and combined time capture modes. Shared field styles scoped to tool surfaces. Preview dpl URL gigdock-3934hwy2c-gig-dock.vercel.app reported READY for 1f6700e. Protected preview access remains unchanged. Automatic review blocked creating or reusing a public share link, so the hosted session was not retested.

### Today to Profile work roles

Restored the missing work-roles anchor with WorkRolesPicker, server catalog and signed-in profile reads, and the existing set_work_roles action. Kept Work Markets and GigFit separate. Invalidate Today and Profile after successful role or market changes. No migrations or customer edits. Development catalog contained 17 active roles.

### ExtraJobs activation

The Tool Library selection now controls Workspace navigation, the feed and Today. Existing accounts inherit the old connection until a workspace preference is stored. Widget visibility remains independent. Old Connections links open the ExtraJobs listing for Workspace users. Non-workspace accounts retain Connections. No changes to saved or applied records, notification preferences, subscriptions or standalone ExtraJobs.

### Workspace navigation continuity — 4a440a4

Shared AccountShell across the application layout and signed-in ExtraJobs, Feedback and Delete Account. Removed duplicate preference read for catalog entries. Protected preview gigdock-pknyeyp37-gig-dock.vercel.app reported READY.

### Expense categories
Both web expense forms accept readable names and suggest the ten native choices. Normalize on save, format on read. No schema changes. Custom names use title case on web and may display as Other on native.

### Restore Assistant in MVP preview
Shared preview guard for Workspace, Assistant, panel, chat, planning and confirmations. Both approved branches require development Supabase. Existing account thread storage unchanged. Fallback now recognizes did I make.

### Assistant usage and thread regression
Development migration platform_meter_assistant and MVP preview-only ASSISTANT_USAGE_TOKEN. General service key remains disabled. RPC binds Assistant usage to auth.uid() and checks server token, retaining existing quotas. Increased serialized chat ceiling to 18 KB to accommodate tool definitions and follow-ups. Failure messages distinguish availability and length.

### Time entry usability
Manual capture and engagement forms accept hours and minutes, converted server-side to the existing whole-minute duration. The Assistant can use the saved gig and work date to review a contextual hours correction through the existing work-date operation. The confirmation shows the proposed total before saving.

Assistant gig hours. Haiku can request a review of total hours on an existing gig date. Client verifies the gig and date through platform reads and uses the shared confirmation and set_work_date operation. 64 checks passed including a synthetic tool call. Live model and authenticated confirmation pending.

Time Tracker flow review. Development migration platform_week_time. Added searchable week totals, project entry links, live elapsed time and direct stop/continue. See competitive evidence and acceptance register.
