# Acceptance register

Partial evidence only. All scenarios remain open until end-to-end verification. Fixture names refer to sql/tests/platform-*.sql.

ID | Scenario | Expected | Evidence at intake
---|---|---|---
| A01 | Existing native/web account after migration | all gigs, payments, docs, roles, saved/applied and entitlements preserved | legacy fixture only |
| A02 | Activate/remove/reorder tools/widgets on two devices | synced preferences; no records deleted; hidden tools not queried unnecessarily | workspace failed pilot setup |
| A03 | New multi-occupation user, no entertainment role | no forced GigFit/market questions; appropriate tool choices | onboarding unit only |
| A04 | Existing ExtraJobs discovery, alert and application | behavior preserved; active/lapsed access correct; GigDock records reachable | commercial-legacy-opportunities |
| A05 | Guarantee/hourly/flat/day-rate gigs, multiple dates, bumps | canonical totals equal existing expected results | commercial-work-roles |
| A06 | Tentative/booked/worked/paid, archived work | no unworked earnings; history preserved; calendar and gig views agree | financial-lifecycle |
| A07 | $800 earned, $500 received, $300 owed across work types | invoice and payment monitor reconcile without double count | financial-regression, exact mix pending |
| A08 | December deposit, January fixed completion, refund | cash/earnings recognized in correct periods; balance reopens | freelance-foundation |
| A09 | Hourly timer/manual, billable/nonbillable, move entry | correct time and accrual; no duplicate; billed entries protected | freelance-billing |
| A10 | Two invoices, partial receipt, allocation, credit, void draft | accurate balances, no duplicate cash, reservations released correctly | freelance-billing |
| A11 | Standalone invoice/client/time tools | no requirement to activate other tools; shared records reusable | standalone pending |
| A12 | Expense + receipt + mileage with historical/missing rate | actual costs and potential deduction separate; report and tax data correct | placeholders confirmed |
| A13 | Combined/role/unclassified and archived data | consistent totals across tools, reports and AI | commercial-work-roles |
| A14 | Document year with more than retrieval page limit | complete scoped results, signed access, private storage and deletion behavior | 500 cap confirmed |
| A15 | PDF/CSV exports | same data/scope/totals as displayed, valid files and complete records | file checks pending |
| A16 | Cross-user record IDs, storage, grants, invoice token | unauthorized reads/writes denied; revoked access denied immediately | solution-grants failed pilot setup |
| A17 | AI thread resume and multi-turn confirmed write | private context, one write on retry, stale revision rejected | unit only |
| A18 | MCP OAuth/scopes, location and financial queries | canonical data, scope enforcement, legacy compatibility, revocation | assistant-reads, MCP pending |
| A19 | Free/Pro/trial/expiry/cancellation/downgrade | consistent server enforcement; no data loss; correct paid-through access | native units |
| A20 | Alerts-to-Pro upgrade and channel billing | no double charge; correct entitlement; sandbox only | sandbox pending |
| A21 | AI allowance, credit and failure handling | correct usage ledger, no double debit, no charge for failed customer action | ai-usage unit |
| A22 | Native device, email/push, invoice link and calendar feed | real isolated delivery verified, ownership/revocation correct | delivery blocked |
| A23 | Migration rehearsal and rollback | recoverable deployment, preserved data and compatible old clients | rehearsal pending |
| A24 | Accessibility/responsive/performance/analytics | usable core flows, no excessive hidden requests, accurate event attribution | device and analytics pending |

## Development retests

- A02/A03. Workspace and mvp-preferences pass after adding pilot fixtures and applying the preference migration. mvp-signup passes with draft validation. Verify account confirmation, nonpilot transition and simultaneous device changes separately.
- A08–A11. freelance-foundation, freelance-billing and client-directory pass after the directory migration. The client can exist without an engagement. Time and invoices still use an engagement. Verify full workflows with real sessions and returning customers.
- A12/A14/A15. Cost and scoped retrieval unit tests replace the placeholder baseline. Actual storage objects and file comparisons remain open.
- A16. solution-grants passed with pilot fixtures. client-directory checks isolation between two authorized users. Storage and invoice-link tests remain separate gates.

## Independent workflow increment · see ledger for commands and limits

| Scenarios | New evidence | Remaining acceptance |
|---|---|---|
| A01–04 | Development legacy SQL and 390/1440 local onboarding passed | Returning customers, native and synced devices, alerts |
| A05–08, A13 | Commercial roles, financial regression and freelance SQL passed, including December work paid in January | Reconcile all visible totals across clients and exports |
| A09–11 | Real authenticated API timer, concurrent save and draft retries, Chromium client, time, direct invoice and history persisted | Assignment under concurrency, full invoice lifecycle in browser, real device |
| A12, A14–15 | Development Storage API tests plus actual local CSV/PDF generation and parsing, 501-document boundary | Full UI associations, signed-link expiry and all report scopes |
| A16–18 | SQL isolation, scoped API/MCP concurrent payment and revocation, Assistant unit and SQL tests | External OAuth, new operation scopes, live Haiku |
| A19–24 | Monetary policy SQL, Free and Pro fixture controls, competitor evidence and migration diagnostic | Commercial approval, channels, device and release gates stay open |

## Time-created gigs · development evidence

| Scenario | Passed | Still open |
|---|---|---|
| A02 / A11 | GigTrack disabled during time capture, enabled afterward, matching gig identity in GigTrack. Independent client, time and invoice workflows persisted. | Real-device sync and tool installation across devices |
| A05 / A09 | Billable and nonbillable projection, late rate, legacy hours preserved, timer cancel, same-key concurrent capture and stop | Native editor, long-running timer recovery and preexisting special work |
| A07 / A10 / A13 | Authenticated web $300 earned and invoiced once, $75 payment, $225 balance. SQL role and calendar checks. | Provider delivery, native and live Assistant parity |
| A16 | Second pilot denied, development functions have restricted execution, legacy grants regression passed | Full access review and migration replay |

### Combined customer journeys

Development SQL under authenticated role with synthetic identities, rolled back. Run sql/tests/platform-customer-journeys.sql against the isolated development branch. All three passed.

| Journey | Verified | Still requires |
|---|---|---|
| Entertainment | Discover, save, apply, convert to booked gig twice without duplication, mark worked, guarantee and overtime plus $25 bump, voucher metadata, $100 payment and $131.25 remaining | Device workflow, actual voucher file and notifications together |
| Freelance | Client, two hours at $150, 30 nonbillable minutes, automatic GigTrack record, $25 expense, $275 estimated profit, invoice, retried partial payment and settlement | Complete signed-in UI journey and provider delivery |
| Combined | Three calendar records, two occupations plus $40 unclassified, December earned $571.25, December payments $175, January payments $225, $171.25 still due. Second user cannot see gigs or voucher | Cross-device parity and live Assistant |

### Hosted Chromium regression on 071d594

390px client creation, 120 billable minutes at $150 with GigTrack hidden, reactivation and shared gig, hourly draft, issuance and $75 partial payment left $225. At 1440px a two-line $120 draft appeared in client history. Added entertainment and legacy fixtures via development SQL. Verified both occupations in Calendar, GigTrack and Payment Monitor, including $131.25 entertainment balance. December Insights displayed rounded $571 combined, $300 design, $231 background and $40 unclassified. Workspace, Documents and Reports opened. Form login, full opportunity conversion through UI, file transfer, exports and physical devices were outside this run.

### 0770bee Workspace navigation regression

- Hosted development session with separate fictional account. Verified Library destinations, calendar booking, related expense URL and empty day availability action at 390 and 1440px. Confirmed desktop New gig prefilled the chosen date. All four old entry URLs reached full screens. Test account disabled.
- Local synthetic browser at both widths passed calendar navigation and opening the upload sheet, plus standalone and report regressions.
- Still open for this change are native calendar sync, existing-gig assignment parity, persisting availability changes and completing calendar-originated expense and document writes. A rendered action alone does not establish parity.

### Workspace consistency — 1f6700e

TypeScript passed. Node 61 and library 11 tests passed. Synthetic Chromium at 390 and 1440 passed signup, library order and visibility, calendar to document, client selection into invoice and project, time capture, timer start and stop, description retained on manual mode switch, two-line invoice draft, report and free controls. Reviewed local screenshots. Hosted authenticated flows and physical devices remain unverified for this revision.

### Work role prompt regression

scripts/test-profile-roles.mjs passed with local Next and authenticated development Supabase. A fictional pilot with markets but no roles opened the Today link at 390px, saved two catalog roles and Other with detail, then reloaded. At 1440px removing Other cleared its detail, retained both roles and markets and removed the Today prompt. The initial test used a conditional attention panel as its readiness check. Replaced that check with Customize Today and reran with a fresh fixture. Both test accounts disabled. TypeScript and 61 Node tests passed. No physical device or hosted session claimed.

### Single ExtraJobs control

TypeScript and 12 library tests passed. Focused local Chromium fixture at 390 and 1440px verified activation with the legacy connection off, feed search and Saved/Applied tabs, Connections redirect, hiding and direct feed link returning to the listing. Fixed the browser stub to return a list for the opportunity refresh. No live account or delivery test in this pass.

### ExtraJobs menu continuity

Focused local Chromium with synthetic account at 390 and 1440. Activated ExtraJobs, hid Mileage Tracker, clicked ExtraJobs from navigation and compared ordered labels and hrefs. Both matched with ExtraJobs active. Verified search and Saved/Applied controls, legacy connection redirect, Hide and activation prompt. Test waits for each preference change. TypeScript, 61 Node and 12 library checks passed across this change. No hosted session or device claim.

- Expense categories passed authenticated local Chromium with development Supabase. Created Office Supplies at mobile width, reloaded and edited to Parking & Tolls at desktop width. Verified one $200 record stored as parking_tolls. Disposable login disabled. 14 library and 61 regression tests passed. Native device and freelance form not exercised.

- Assistant preview and fallback regression. 63 Node checks passed including exact annual question and branch/environment isolation. Live Haiku and returning account thread retrieval still require verification.

- Development rollback test passed unauthorized token rejection, usage reservation/finalization, two conversation turns and reload under authenticated role with synthetic replies. 63 Node tests and type check passed. Live Gateway reply still unverified.

Time Tracker. Chromium 390 and 1440 component fixture passed weekly totals, previous week action, client search, Continue payload, Stop payload and four-hour input. Development database rollback passed week boundaries and second-account isolation. Type check passed. Full authenticated browser persistence, competitor account sessions and native devices remain unverified.
