# GigDock — Master Product & Implementation Specification

**Version 1.0 | 16 December 2026 | Codex implementation handoff**

**Status:** Product direction and 13-tool lineup approved; commercial framework provisionally accepted; technical sequencing proposed. This is authorization to plan and implement the approved scope in development, not to promote production, spend money, or expand product scope without approval.

## 1. Mission and product thesis

GigDock gives independent workers the infrastructure and certainty that traditional employees receive from their employers. The founder brief (Wonder Session Synthesis, v1.0) identifies uncertainty, fragmented systems, and the unpaid administrative burden as the underlying problem. Its two jobs to be done are finding work and managing the work already obtained. The worker, not the hiring organization, owns the single source of truth.

Positioning: **All the ways you work. One place to manage them.** A personal professional operating system, not merely a job board, time tracker, CRM or accounting app. Serve entertainment workers, traditional freelancers and people with multiple occupations in one account. Do not force a background actor into a client/invoice workflow or a freelancer into a casting workflow. The original opportunity-agent, community and marketplace ideas are longer-term possibilities, not automatic MVP requirements.

Success is useful standalone tools plus increased value from shared records, actionable intelligence, and less administrative work. Avoid unsupported claims of replacing 80% of a competitor or saving a fixed amount; compare actual customer workflows and subscriptions.

## 2. Decision hierarchy and implementation contract

- MUST: approved product direction, data preservation, existing functionality, security, shared architecture, 13 tools, ExtraJobs scope freeze.
- PROVISIONAL: Section 14 commercial framework accepted for now; implement configurable policy. Do not silently make trial, storage, usage, introductory discount or billing-transition assumptions permanent.
- PROPOSED: detailed Client Manager scope, Time Tracker standalone UX, competitive improvements, release order, native navigation. Validate against existing code; surface material choices before implementing new scope.
- DEFERRED: third-party marketplace, Builder/customer-created tools, creator monetization, comprehensive CRM automation, full accounting, live integrated client payment processing, unless separately approved. Preserve useful existing foundations without exposing unfinished experiences.
- This document supersedes the withdrawn Section 14A competitive workbook as a development authority. Prior designs and historical code are evidence, not instructions to add features. Where requirements conflict, preserve customer functionality and ask for a decision only when necessary.
- Codex may refactor, fix verified defects, test, prepare migrations and deploy development previews. No production deployment/migration, subscription mutation, paid AI/provider diagnostic, real external delivery or material new cost without explicit authorization. Never delete or overwrite customer data to simplify migration.

## 3. Repository reconciliation — milestone zero

Inspect all relevant repositories and confirm current heads, deployment mapping, active worktrees, uncommitted work and access. Known snapshots from this planning review (not necessarily latest):

| Repository | Branch | Observed commit |
|---|---|---|
| trippinsoft/gigvault | main | 9ced3085459a6cf17f7d73cc8d154a875b1ae6c3 |
| trippinsoft/extrajobs-web | main | 06ccc8b22d3dcd8c6f2a32e391c5d130e84d3ea2 |
| trippinsoft/gigdock-web | main | c8641b211eec559562c771875514d897579d3d7d |
| trippinsoft/gigdock-web | platform-development | 4d5423ec9ba2329377cf2fe8bb8b59cc76d3384d |
| trippinsoft/gigdock-web | gigdock-v2 | e8e8ca798a9ec814ce5de8a6d42f30e4b34f6a51 |

Production Supabase RolePay: `thewnhnbbjendvgezmmx`; development: `ztktayggiadnnbxbrigw`. Verify project IDs and credentials before every database operation. V2 preview previously `https://gigdock-web-git-gigdock-v2-gig-dock.vercel.app`; verify current mapping. A restricted production platform pilot was documented on Dec 8; do not assume main is the deployed commit. Vision marketing branches are design references, not production application branches. Discover additional relevant repos and backend deployments, including ingestion, notification workers and native build configuration. Do not inspect unrelated personal projects.

Create `docs/mvp-feature-baseline.md` (or structured CSV plus concise narrative), `docs/mvp-implementation-ledger.md`, and a traceable acceptance-test register. Inventory every customer-facing and operational capability, including hidden/conditional screens, data access, shared components, edge functions, migrations, APIs, reports, exports, auth, analytics, admin, notification and billing flows. Record feature ID, source path/commit, reachable UI, native/web/V2 state, data dependency, entitlement, tests, and disposition: preserve / restructure / correct / approved build / deferred. Distinguish implemented code from tested runtime behavior; absence of a search hit is not proof of absence. Compare branches and live schema read-only; avoid overwriting newer work. Run existing tests and document baseline failures before modifications. Use small commits and preserve rollback paths. Do not require founders to review a catalog of already-known features; present only conflicts, material risks, genuine gaps and decisions.

### Starting evidence (not an exhaustive audit)

Native: `components/GigDetailBlock.js`, `GigDatesBottomSheetBlock.js`, `EntityManagerBlock.js`, `PaymentBlock.js`, `WorkFinancialEntry.js`, `DocumentListBlock.js`, `app/HoursEntryScreen.js`, `app/EditGigDetailScreen.js`, `app/BottomTabNavigator/CalendarNav/index.js`, `app/CalendarSyncScreen.js`, `app/BottomTabNavigator/GigNav/index.js`, `app/AddDocumentScreen.js`, `app/BottomTabNavigator/SettingsNav/{InsightsScreen,TaxPrepScreen,ReportDetailScreen}.js`, `utils/{workFinancials,reportDefinitions,documentTypes,featurePolicy}.js`. Four pay types (guarantee, hourly, flat, day rate), gig/date/status management, bumps, payments, company/project management, calendar feed, expense/mileage/receipt entry and document storage already exist. Preserve all other verified capabilities too.

Web: `src/components/AppShell.tsx`, `src/app/(app)/{today,calendar,gigs,payments,documents,insights,reports,tax-ready,settings}/`, `src/components/signup/OnboardingWizard.tsx`, `src/lib/solution-listings.ts`, `src/app/(app)/workspace/actions.ts`, `src/app/(app)/workspace/freelance/`, `src/app/(app)/workspace/payment-monitor/`, `src/app/(app)/expenses/WorkCosts.tsx`, `src/app/(app)/mileage/`. V2 registry currently has eight listings, including Pay Checker; activation upserts enabled state, not a complete ordered modular workspace. Existing Pay Checker capabilities must remain accessible even though it is not a separate approved MVP tool.

Read `docs/platform-development-progress.md`, `platform-api.md`, `platform-release-runbook.md`, `platform-tests.md`, `platform-freelance-foundation.md`, `platform-freelance-billing.md`, `platform-commercial-assessment.md`, `platform-monetization.md`, `entitlements-schema.md`, `stripe-production-setup.md` and `sql/tests/`. V2 development history documents multi-role filtering, web expenses/mileage, private document access, persistent AI threads, confirmed gig drafts, fixed/hourly freelance billing, timers, invoices, allocations, credits, revocable links, synthetic Stripe tests and AI usage policies. Reuse; verify current behavior. Historical local/rollback/Chromium tests are not current release certification. Native devices, actual provider delivery, live AI and configured Stripe sandbox were outstanding in the documented history.

## 4. Platform experience

Workspace means the entire personalized environment. Today is home. Tools are functional experiences. Tool Library is discovery and activation. Widgets are home components owned by tools. Do not introduce a redundant Workspace destination or My GigDock branding. Keep global Ask AI bottom-right on web; full-screen conversation history accessible from the panel. No separate primary AI navigation item. Preserve existing contextual behavior.

Desktop: extend existing left navigation with activated tools, in user-selected order. Mobile web: adapt existing responsive navigation. Native: preserve current navigation and workflows until an approved design maps Today, Tools, Add and other destinations; do not assume a proposed bottom-tab layout is final. Eventual native/web functional parity and synced preferences required; sequence release with founder approval.

Tool Library: all 13 first-party tools discoverable, each with purpose, capabilities, preview and activation/launch controls. No marketplace or Builder UI. A tool can be installed independently of other tools and uninstalled without deleting data. Activation is not entitlement or authorization. First-party tools do not require separate consent grants to read the customer's authorized records. Hidden tools must not prevent shared data calculations or access through installed tools. Provide necessary lightweight entry/picker flows in each tool (e.g., create client in Invoicing without installing Client Manager). Do not duplicate underlying records.

Today: reuse useful existing modules (Next up, Needs attention, Your money, Today's insight, Upcoming work, Recent activity, Opportunities for you). Map them to tool-owned widget definitions; avoid loading hidden widget data. Support zero or multiple widgets per tool, default widget activation, independent removal/add/reorder, synchronized layout. Removing a tool hides its widgets; retain records and decide restore preference behavior explicitly. No forced widget for every tool. Registry version-controlled; stable keys independent of display names; server/shared definition accessible to native. Preferences per user, RLS-protected, stable ordering, cross-device sync, sensible migration defaults.

Onboarding: universal multi-occupation selection; recommended tools with user choice; ExtraJobs market and GigFit questions only where relevant; account creation then Today. Existing customers retain accounts, roles, saved/applied history, records and subscriptions. Map existing usage and connections to initial tool activation without loss. Do not force everyone through background actor setup. All Work default, occupation filter where relevant, include legacy unclassified records. Unlinked costs/documents remain in combined views; clarify attribution rather than silently assign.

## 5. Approved first-party tools (13)

Each tool must provide standalone value, appropriate shared integration, existing feature preservation, relevant AI operations, entitlement enforcement and tests. The following requirements are minimum intent, not permission to remove omitted existing functionality. New additions beyond the agreed scope require evidence and approval.

### 5.1 ExtraJobs — scope closed

Preserve existing aggregated opportunity discovery, source ingestion/deduplication, role/market filters, search, GigFit, saved/applied state, alerts, external application flow, public SEO pages, and current opportunity-to-gig associations. Do not add new discovery, application, marketplace or casting features for MVP. Separate the ExtraJobs website back into an opportunity-focused product; remove redundant gig-management navigation from that product only after preserving customer access to records in GigDock. Shared account/auth/data/entitlements; GigDock may activate ExtraJobs as a tool. Reuse existing handoff to work records; any needed routing/transition is integration, not a new opportunity feature. Preserve URLs, canonical/redirect behavior, notification preferences, delivery isolation and existing subscriptions. No new feature development for ExtraJobs.

Acceptance: anonymous discovery and existing signed-in saved/applied/alerts workflows unchanged; eligible and lapsed entitlements behave correctly; customer can reach existing gigs from GigDock; no lost history or duplicate account. Verify actual provider delivery in isolated fixtures before release.

### 5.2 GigTrack — gig management, not generic time tracking

Preserve creation/editing/archiving/restoring of gigs, title, occupation, status, project/production, hiring and payroll company, location, notes, dates, four pay types, rates/guaranteed hours, overtime and other existing compensation rules, additional pay/bumps, work-date hours, payment and document associations, filtering and search. Availability Checked may be labeled Tentative; preserve underlying status compatibility. Use Worked rather than Completed for entertainment work. Existing freelance work models must not distort entertainment workflows. Work-date hours remain part of GigTrack even with independent Time Tracker. Preserve existing draft cleanup and deletion safeguards.

Acceptance: all four compensation types and multi-date/bumps cases reconcile to existing authoritative calculations; editing one date does not corrupt other dates; old native clients can still create/update records; archived work remains in historical financials; opportunity links survive migration.

### 5.3 Time Tracker — newly approved independent tool

Reuse V2 project time, timer, manual entries, billable/nonbillable, correction and invoice reservation foundation. Standalone timer and manual entry must not require activating GigTrack or Invoicing. Provide necessary lightweight project/client context when applicable; support time records not yet billed. Display time history and totals; proposed weekly timesheet and unbilled view should be verified against existing functionality and approved scope. Preserve existing project rate and date anchoring rules; billed entries cannot be silently changed. Do not force background workers to use timers. If time contributes to gig-date hours or earnings, use one canonical projection, never count both independently.

Acceptance: start/stop timer, manual entry, edit unbilled entry, billable/nonbillable distinction, cross-device timer behavior and duplicate prevention; moving entry removes old accrual; billed time locked or corrected through explicit workflow; standalone use and optional invoice integration work.

### 5.4 Client Manager — newly approved independent tool

Reuse company/client/project/contact entities and V2 billing contacts. Distinguish hiring company, payroll company and client roles without duplicating the same organization unnecessarily. Initial proposed scope: client profiles and contacts, notes, linked gigs/projects, rates/terms, invoice/payment history, balances and profitability. Basic standalone create/edit/search and history are core; verify existing fields and relationships first. Relationship timeline, default rates/terms and advanced profitability need scope validation, not automatic rebuild. Do not implement comprehensive CRM pipelines, proposals, e-signatures, portals or automation without approval. Invoicing can create/select basic customer records independently.

Acceptance: client can be managed without other tools installed; shared edits appear in linked work and invoice drafting; issued invoice recipient/rate snapshots remain unchanged; balances reconcile; no cross-user links or duplicate financial records.

### 5.5 Payment Monitor

Preserve payment creation/editing, gross/net, date/method/notes, partial receipts, outstanding amount prefill, progress indicators, gig associations and authoritative earnings/received balances. Include both invoiced and non-invoiced work; distinguish cash received from work-period coverage. Reuse V2 monitor and Pay Checker functionality. Proposed competitive outcomes: actionable overdue/aging, expected payment dates, discrepancies, follow-up support and payment history by company. Verify which exist; add only approved missing pieces. Do not classify a balance as overdue without a known due date or explicit rule; no autonomous sending.

Acceptance: $300 entertainment earned and received plus $500 freelance earned/$200 received gives $800 earned, $500 received, $300 outstanding; invoice outstanding is the same obligation, not an extra $300. Partial/refund/credit and archived work tests; no duplicate payment on retry.

### 5.6 Work Calendar

Preserve month view, existing availability/tentative/booked/worked/paid indicators, multiple gigs per day, payment visualization, additional-pay indicator, work-date editing, gig creation from selected date, status changes, availability, monthly earnings, external calendar subscription and sharing. Preserve native detail interactions. Previously agreed direction: other work events/deadlines/due dates distinct from work dates and compensation; verify existing implementation, design separately from earned work. Multi-gig payment display semantics need explicit validation. No two-way sync, public booking or team scheduling expansion by default.

Acceptance: calendar and gig edits reflect same records; selected date retained on create; tentative work does not accrue earnings; separate reminders/events never create earnings; calendar feed ownership and revocation tested.

### 5.7 Financial Insights

Preserve gross earned, cash received, period-attributable payment coverage, outstanding, net completeness, monthly/annual views, work activity, average earnings, company/project breakdowns, trends and drilldowns. All Work and occupation views use canonical shared calculations. Include actual expenses and mileage distinctly, and net before taxes with explicit completeness. Competitive outcome: understandable profitability across occupations and clients; effective hourly rates only when effort denominator is known. Do not invent estimates or treat missing net as zero. Avoid budgeting, bank sync and full accounting scope creep.

Acceptance: period earned vs received differ correctly across month boundary; role totals plus unclassified reconcile to combined; actual expenses reduce estimated profit, mileage deduction shown separately; archived records included; zero and missing data handled distinctly.

### 5.8 Advanced Reports

Preserve Earnings Summary, Payments, Gross & Net, Gig History, By Company, Expenses & Mileage, Documents and Tax Ready report access; retain existing export capabilities (verify PDF/CSV parity). Structured reports differ from dashboard insights. Reuse shared data, filters and date semantics. Verified prior source issue: `src/lib/reportDefs.ts` in V2 used empty expense/mileage placeholders despite entry surfaces; recheck current code and replace with authorized real records. Validate exports against displayed totals and all matching records, not an arbitrary latest-N subset.

Acceptance: expenses/mileage reports contain recorded entries and accurate totals; reports match Insights/Payment Monitor under same scope; PDF/CSV readable and complete; no data leakage; free raw exports remain available under proposed policy.

### 5.9 Expense Tracker

Preserve manual create/edit/remove/restore as supported, amount/date/category/merchant/notes, optional gig association, receipt upload/link, period/role filtering, category totals and actual expense calculations. Reuse `work_expenses`, receipt document links and existing V2 reimbursable expense reservation. Do not rebuild receipt storage. Expense deletion must not silently delete a receipt. Reimbursement and invoice transfer must not double count cash or expenses. Bank imports and automated receipt extraction not required absent approval.

Acceptance: standalone expense without gig, associated expense and receipt, edits/removal/restoration, role and period totals; reimbursable item reserved once and invoice-linked; authorization prevents cross-account links.

### 5.10 Mileage Tracker

Preserve manual distance/date/business purpose, start/end locations, optional gig association, notes, edit/remove/restore, filters, total business miles and effective-dated deduction rates. Missing rate produces unknown deduction rather than stale fallback. Mileage deduction is not actual cash expense. Automatic GPS tracking, route estimation, suggested trips and saved destinations are not approved new requirements. Do not claim automatic mileage app replacement.

Acceptance: trip standalone and linked, historical rate selection, missing rate, combined and filtered totals, export and Tax Ready consistency; no automatic fabricated mileage.

### 5.11 Document Management

Preserve independent and linked uploads, PDF/images, camera/photo/file entry where supported, name/date/type/notes, existing filename-based type suggestions, category filters, secure preview/download, edit/move/delete and tax document views. Existing categories include pay stub, voucher, call sheet, receipt, contract, W-2, 1099, other tax document, other. Preserve private storage and signed access. Recheck prior web retrieval cap (latest 500 before year filtering); query by scope and paginate to avoid incomplete records. Reconcile undated document handling between native and web. Proposed category grouping and advanced search/bulk export/AI extraction require scope validation. No e-signature or shared client portal.

Acceptance: independent and gig-linked uploads, receipt association, authorized signed viewing, anonymous denial, metadata/file failure handling, edit/delete semantics, complete year-filtered results beyond page limit. Preserve current permanent file deletion behavior unless explicitly changed; confirm destructive actions.

### 5.12 Tax Ready

Preserve annual income and gross/net records, missing information indicators, tax document organization, expenses, mileage, receipt completeness, checklist and reports. Native already integrates costs and mileage; web Tax Ready previously hardcoded empty expenses/mileage status. Fix verified parity gap using real authorized data. Separate work earned from cash received and actual expenses from possible mileage deductions; clarify tax basis, employment classification and unknown values rather than infer from occupation. Do not provide tax filing, personalized tax advice or bank reconciliation as MVP. Proposed accountant package should reuse existing exports and be validated for scope.

Acceptance: year boundary, payment received in later year, expense and receipt counts, mileage rate, undated tax docs, missing net, complete annual export. Tool can access necessary records without installing all other tools. No claim of tax compliance certification.

### 5.13 Invoicing — independent tool

Reuse V2 fixed-fee/hourly billing foundation, accepted terms, time entries, draft/issue lifecycle, deposit/milestone/repeat invoices, reimbursable expenses, receipt allocations, partial payments, credits/refunds, client contact snapshots, revocable links and owner download. Standalone invoice creation must not require a GigTrack or Time Tracker installation; lightweight client/line-item entry. Support practical invoice creation, delivery and management, terms/due dates, numbering and professional export using existing functionality where possible. Verify gaps in independent UI, PDF and email delivery; implement approved core delivery with isolated provider testing. No live Stripe Connect client collection until separately approved; preserve sandbox foundation. Do not automatically send on issue. No recurring invoices, proposals or portal expansion by default.

Acceptance: fixed-fee deposit received before earned completion, hourly multiple invoices, partial payment, refund, credit, void draft releases reserved items, issued line snapshots immutable, duplicate retry safe, guest link revocation immediate. Invoice issuance never creates earnings; receipt allocation never creates cash twice. Verify actual email delivery only to authorized test recipient; no live collection.

## 6. Shared architecture and financial integrity

Retain existing Next.js/Vercel, Expo/Draftbit native, Supabase and Stripe stack. Modular monolith with shared private professional data; no microservice rewrite. Use existing tables, canonical RPCs and tested operations. Direct Supabase reads need not all migrate to HTTP; centralize shared business rules and mutations where correctness matters. Version operation contracts and preserve legacy clients. Stable record identifiers; ownership enforced server-side and in RLS. Separate tool activation, widget preferences, commercial entitlements and data authorization.

Relevant existing entities: gigs, gig_dates, gig_payments, gig_bumps, projects, companies, documents, work_expenses, work_mileage, business_mileage_rates, profiles/work_roles, opportunity/saved/applied/alerts, calendar feed tokens, entitlements, stripe_customers, workspace preferences, freelance terms/time/invoices/allocations, AI conversations/usage and MCP grants. Verify actual schema and migration order; names here are navigation aids. Preserve source opportunity IDs, payment history, storage paths, legacy role omissions and archived records. Prefer additive migrations and compatibility views/functions over destructive replacement.

Canonical semantics:
- Work earned is recognized on the applicable worked date or fixed-fee completion under existing rules. Tentative/booked alone do not earn. Bump-only cases and day/flat/guaranteed/hourly rules must preserve authoritative behavior.
- Cash received is signed gross receipts by payment date, independent of work date. Net received is separately recorded; unknown net is unknown, not zero. Period coverage is receipts allocated to work earned in that period, including later receipts where applicable. Label each clearly.
- Outstanding is the remaining obligation, not an additional expense or invoice amount. Preserve signed corrections and refunds; do not silently discard overpayment/credit. An invoice represents a request for payment, not earnings or cash. Deposit before completion can create cash without earnings. An allocation links a receipt to invoice(s) without creating new cash. Draft reservations prevent duplicate billing; issued line snapshots are immutable.
- Actual expenses reduce estimated profit; mileage deduction is a separate possible tax deduction, not a cash outflow. Distinguish reimbursements from expense records and avoid double-counting. Report completeness and unclassified records explicitly.
- Consistent inclusive UI date selection converted to half-open server ranges; respect date-only work records and local time zones. USD and integer cents/consistent rounding as existing; do not silently introduce multicurrency. Use canonical per-date/per-line rounding rules and document any differences.
- Role filter across all relevant tools and AI; All Work includes unclassified and appropriate unattached records. A record appears once in combined totals. Preserve historical data on archive and subscription downgrade.

Security: validate owner on every linked record, deny cross-account access, use private storage and signed URLs, least-privilege grants, safe OAuth token rotation/revocation, rate limits, idempotency, audit trail for sensitive mutations, no secrets in logs or client bundles. Verify function execute privileges/search paths, service-role boundaries, CSRF/origin and webhook signatures. Public invoice links hashed/revocable, no-store/no-referrer and minimal data. Maintain existing RLS and release prerequisites. No live customer fixtures in development without approved anonymization.

## 7. Ask AI and external MCP

Ask AI is a global capability, not a tool. Preserve floating contextual panel and full-screen Assistant, persistent private threads and conversation continuity. Contextual entry may reference current gig or tool, never bypass ownership. Reuse existing `src/components/AskAiPanel.tsx`, `src/app/(app)/workspace/assistant/`, `src/app/api/platform/assistant/`, `src/lib/assistant-*`, `sql/platform-ai-conversations.sql`, `platform-assistant-gig-drafts.sql`, `platform-assistant-reads.sql` and usage policies. Existing Haiku via Vercel AI Gateway is a foundation, not a mandatory permanent provider. Maintain bounded history, tool calls, usage measurement and safe fallback. No arbitrary model-generated SQL or unsupported financial arithmetic; retrieve canonical data and present grounded results. Preserve existing draft review/idempotency and confirmed payment/work-date actions.

Target coverage: authorized reads/search/filter/aggregate across all 13 tools, work locations and work-day locations, mileage start/end, companies/projects, dates/statuses/hours/bumps, payments, expenses, documents metadata, clients, time, invoices, financial summaries. Verify fields against actual schema; previous Assistant and MCP work projections omitted location. Support practical conversational create/update through shared validated operations: gig, project, work date/status/hours, payment, time, expenses, mileage, client and invoice drafts as applicable. Verify what already exists; prioritize common actions, do not expose destructive or external-send operations autonomously. Review meaningful writes before commit, validate latest revision, idempotent retry and auditable result. Destructive actions deferred or explicitly confirmed. No unauthorized document-content extraction, tax advice, routing automation or autonomous applications.

External AI integration is MCP only. Consolidate the legacy OAuth MCP (`supabase/functions/mcp/index.ts` and OAuth endpoints) and newer scoped `/api/platform/v1/mcp` operations into one official supported MCP experience. Founders prefer upgrading existing implementation rather than unnecessary replacement. Preserve OAuth discovery, existing clients and safe migration of grants; retire duplicate endpoint only after compatibility validation. Codex chooses implementation path based on evidence. Reuse shared business operations for built-in AI and external MCP, explicit read/write scopes, least privilege, revoke immediately, audit and idempotency. Pro-only MCP under provisional policy; customer pays own external AI inference, no GigDock inference credits consumed. Do not promise Grok or other client compatibility until tested. No generic third-party integration expansion.

Acceptance: persistent threads resume across panel/full view; context and owner isolation; combined/role-specific canonical answers; location query; multi-turn gig/time/invoice draft and confirm once; invalid or stale draft rejected; entitlement and quota checks server-side; external OAuth connection, scoped reads/writes, revoked token denial, legacy compatibility. Test using mocks/fixtures first; real model calls require approved budget.

## 8. Commercial framework (provisionally accepted)

Regular GigDock Pro $14.99/month or $149/year; introductory $9.99/month or $99/year. Proposed first 12 months at introductory price, clear renewal terms, not lifetime. Free $0. ExtraJobs Alerts $30/year existing; included in Pro, preserve standalone product. Do not assume a monthly Alerts price. No double payment: design upgrade/remaining paid-period credit or equivalent with channel-specific rules; verify Stripe/Apple/Google constraints before implementation. Preserve active/trialing/paid-through cancellation and existing grants. No silent cancellation or live subscription changes. Existing paid customer count was reported zero in earlier discussion, not a current verified fact.

All 13 tools installable on Free and Pro; core records retained and accessible on downgrade. Pro monetizes advanced insights, billing, intelligence, automation, premium alerts, storage and AI. This is a policy proposal, not a mandate to build unapproved features. Configure entitlement keys, limits and UI copy centrally, enforce on server and synchronize native/web. Existing Pro-only expense/mileage/document associations require explicit migration to revised basic-free policy; verify access implications. Raw data export and access to customer records should not be held hostage by downgrade.

| Tool | Free policy | Pro policy |
|---|---|---|
| ExtraJobs | existing discovery/GigFit/save/apply | existing premium alerts |
| GigTrack | unlimited core gig records | advanced intelligence/automation |
| Time Tracker | manual and timer | advanced billable/billing workflows |
| Client Manager | basic client management | advanced relationship/client intelligence |
| Payment Monitor | record payments/balances | advanced analysis/follow-ups |
| Work Calendar | core existing calendar | advanced scheduling where supported |
| Financial Insights | essential summaries | comprehensive analysis/profitability |
| Advanced Reports | raw/basic exports | professional reports |
| Expense Tracker | manual categorized recording | advanced analysis/reimbursement |
| Mileage Tracker | manual recording | advanced analysis/reporting |
| Document Management | basic storage | expanded storage/organization |
| Tax Ready | annual overview | full preparation experience |
| Invoicing | basic invoicing | advanced billing workflows |

Proposed trial: 14 days, no card, opt in at meaningful premium encounter, revert to Free without loss. Trial eligibility, timing, discount renewal and store mechanics require final approval. No auto-start or hardcoded pricing assumptions.

AI: Free and Pro persistent conversations, basic authorized reads/writes, contextual assistance; limited Free allowance, generous Pro allowance, advanced analysis Pro, additional credits purchasable on both; MCP Pro only. Reuse V2 `platform-monetization.sql`, AI usage pools and policies. Separate included monthly allowance and purchased credits; define expiry and consumption order transparently. Measure representative full-turn inference costs including tool loops, retries and provider overhead; set configurable budgets before public rollout. Earlier illustrative budgets Free $0.05–0.10/month and Pro $0.75–1.25/month are hypotheses, not approved caps. Do not charge customer for failed operation; record actual provider costs separately. No creator/runtime subsidies, marketplace commission or Builder checkout in MVP. Do not promise unlimited AI. Confirm unit economics, store fees and credit pricing before commercial launch.

Analytics: preserve existing Amplitude identity/event contracts, deduplicate native/web and crawler traffic; instrument onboarding, tool activation/usage, meaningful actions, multi-tool retention, premium encounters, trial start/end, conversion by tool/occupation, renewals, cancellation, AI cost/usage, MCP adoption, alerts conversion and delivery. Avoid sending private document contents, financial notes or prompts to analytics. Define events and denominators in docs; validate on development fixtures.

## 9. Competitive readiness — evidence gate

Do not repeat withdrawn Section 14A recommendations. Compare actual current product and approved MVP against current official competitor documentation and tested workflows. For each relevant competitor (e.g., Moxie, Bonsai, HoneyBook, Harvest, Toggl, Clockify, Zoho Invoice, Wave, Everlance, Notion), identify match / exceed / differentiate / genuinely missing / unknown. Competitor feature not found is not proof of absence. Moxie already offers expense and mileage capabilities; do not claim otherwise. ExtraJobs aggregation is the founder's differentiated offering; no new MVP features and no unverified exclusivity claim in public marketing.

Focus on basic time tracking replacement, essential client/invoice workflows, cross-income payment monitoring, financial/tax intelligence and AI/MCP. Preserve entertainment-specific differentiators: guaranteed pay, bumps, payroll company, work-date status, non-invoiced payroll reconciliation. Independent tools and multi-occupation records are differentiators to validate. Compare actual plan prices and essential workflows; disclose free alternatives and missing features. No blanket parity or savings claims. Propose only missing high-value features with source evidence, estimated effort, dependencies, acceptance criteria and tradeoffs; founder approves additions. Do not delay release for feature-count parity or implement competitor feature lists wholesale.

## 10. Milestones and delivery gates

1. **M0 — reconcile and safeguard.** Complete baseline, verify branches/deployments/schema, run tests, record defects, map migrations and rollback, produce implementation plan. Report only material conflicts and blockers; proceed with approved work, not new scope.
2. **M1 — modular platform.** Shared registry/preferences, Today/widgets, navigation, Tool Library, universal onboarding, migration defaults. Test independent activation, ordering, cross-device sync and no data loss.
3. **M2 — existing tools and ExtraJobs separation.** Integrate current experiences, preserve native/web functionality and URLs, shared occupation filters and account/alert compatibility. No ExtraJobs expansion.
4. **M3 — freelance tools.** Standalone Time Tracker, Client Manager, Invoicing on existing foundation; reconcile time, receipts and billing. Validate core standalone and connected workflows.
5. **M4 — financial integrity and approved competitive gaps.** Correct expense/mileage report and Tax Ready data, pagination/completeness and period semantics, validate all report/export paths. Implement only separately approved competitive additions.
6. **M5 — AI/MCP.** Consolidate, extend authorized coverage, persistent contextual conversations, safe writes, quotas and compatibility. Mock/fixture tests before approved paid diagnostics.
7. **M6 — commercial.** Configurable entitlements, subscription/trial/offer policy, credits, existing customer transition, channel parity, analytics. Sandbox only until authorized.
8. **M7 — native integration.** Align navigation and tools with approved design, sync preferences and records, preserve all native workflows, verify iOS/Android as supported. Native release timing requires founder decision; do not declare web-only MVP by assumption.
9. **M8 — release readiness.** End-to-end regression, security, migration rehearsal, provider delivery, subscription and store validation, performance/accessibility, rollback plan, controlled pilot and production approval.

Codex may reorder technical dependencies, parallelize independent work, and fix blockers earlier. Maintain milestone status and evidence in ledger. Each milestone report: completed changes, commit/PR, tests actually run and results, known failures, migration effects, remaining risks, next work, decisions required. Do not report unexecuted tests as passed. Use development preview and synthetic fixtures; do not promote production automatically.

## 11. Cross-tool acceptance suite (minimum)

| ID | Scenario | Expected outcome |
|---|---|---|
| A01 | Existing native/web account after migration | all gigs, payments, docs, roles, saved/applied and entitlements preserved |
| A02 | Activate/remove/reorder tools/widgets on two devices | synced preferences; no records deleted; hidden tools not queried unnecessarily |
| A03 | New multi-occupation user, no entertainment role | no forced GigFit/market questions; appropriate tool choices |
| A04 | Existing ExtraJobs discovery, alert and application | behavior preserved; active/lapsed access correct; GigDock records reachable |
| A05 | Guarantee/hourly/flat/day-rate gigs, multiple dates, bumps | canonical totals equal existing expected results |
| A06 | Tentative/booked/worked/paid, archived work | no unworked earnings; history preserved; calendar and gig views agree |
| A07 | $800 earned, $500 received, $300 owed across work types | invoice and payment monitor reconcile without double count |
| A08 | December deposit, January fixed completion, refund | cash/earnings recognized in correct periods; balance reopens |
| A09 | Hourly timer/manual, billable/nonbillable, move entry | correct time and accrual; no duplicate; billed entries protected |
| A10 | Two invoices, partial receipt, allocation, credit, void draft | accurate balances, no duplicate cash, reservations released correctly |
| A11 | Standalone invoice/client/time tools | no requirement to activate other tools; shared records reusable |
| A12 | Expense + receipt + mileage with historical/missing rate | actual costs and potential deduction separate; report and tax data correct |
| A13 | Combined/role/unclassified and archived data | consistent totals across tools, reports and AI |
| A14 | Document year with more than retrieval page limit | complete scoped results, signed access, private storage and deletion behavior |
| A15 | PDF/CSV exports | same data/scope/totals as displayed, valid files and complete records |
| A16 | Cross-user record IDs, storage, grants, invoice token | unauthorized reads/writes denied; revoked access denied immediately |
| A17 | AI thread resume and multi-turn confirmed write | private context, one write on retry, stale revision rejected |
| A18 | MCP OAuth/scopes, location and financial queries | canonical data, scope enforcement, legacy compatibility, revocation |
| A19 | Free/Pro/trial/expiry/cancellation/downgrade | consistent server enforcement; no data loss; correct paid-through access |
| A20 | Alerts-to-Pro upgrade and channel billing | no double charge; correct entitlement; sandbox only |
| A21 | AI allowance, credit and failure handling | correct usage ledger, no double debit, no charge for failed customer action |
| A22 | Native device, email/push, invoice link and calendar feed | real isolated delivery verified, ownership/revocation correct |
| A23 | Migration rehearsal and rollback | recoverable deployment, preserved data and compatible old clients |
| A24 | Accessibility/responsive/performance/analytics | usable core flows, no excessive hidden requests, accurate event attribution |

Use existing regression fixtures as starting points, not replacements for current tests. Expand with edge cases and record expected vs actual. No release claim based only on screenshots or source review.

## 12. Open decisions and known limitations

- Detailed Client Manager feature boundary and standalone Time Tracker projectless UX; both tools approved, not every proposed subfeature.
- Exact Free/Pro boundaries, storage limits, AI allowances/credits, trial and introductory duration, renewal and upgrade mechanics; framework accepted for now, configure and finalize before launch.
- Native navigation design, native/web release sequencing, widget restoration preference, initial migration mapping, role attribution for unattached records and multi-gig calendar visualization.
- Competitive gaps require evidence and approval; no ExtraJobs expansion. Live client payment collection deferred. Provider email/push, native devices and live AI validation require isolated test setup and approval where cost or external delivery involved.
- Previous source review was incomplete. Repository trees and selected source files were inspected; full source, live schema, deployment and runtime reconciliation are M0. No code or production changes were made in preparing this specification. The founder brief is strategic context, not approval of its longer-term agent/community/marketplace concepts.

## 13. Initial Codex execution prompt

Read this entire specification before modifying any repository. Treat it as the governing MVP product direction, with the decision hierarchy in Section 2. Begin with M0. Inspect all relevant repositories, current branches, deployed versions, migrations and tests; preserve existing native/web/V2 features and data. Create the baseline and implementation ledger, identify actual defects and conflicts, and map the work into milestones. Do not present a generic feature wishlist or rebuild working functionality. Proceed with approved, reversible development work after reconciliation; request founder input only for material product decisions, new scope, cost, destructive changes or production actions. ExtraJobs feature scope is frozen. Keep Time Tracker and Client Manager distinct from GigTrack, and Invoicing independently usable. Use shared records and authoritative calculations. Maintain evidence of tests and commits. Do not deploy to production or apply production migrations without explicit authorization. Return a concise first report with repository/branch findings, preservation risks, verified blockers, proposed development branch strategy, and the next concrete implementation tasks.
