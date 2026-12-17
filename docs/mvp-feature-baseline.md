# MVP preservation baseline

Read with [source register](mvp-source-register.csv), [schema comparison](mvp-schema-baseline.md), [acceptance register](mvp-acceptance.md) and [ledger](mvp-implementation-ledger.md). The source register indexes screens, operational files, shared code, SQL and tests at immutable commits. Route candidates and direct data/permission signals are lexical evidence only. Layout guards, redirects, dynamic keys and indirect helpers need runtime verification. A file can be dormant. Preserve behavior by default.

N = trippinsoft/gigvault main 9ced308. X = extrajobs-web main 06ccc8b. W, P, V = gigdock-web main c8641b2, platform-development 4d5423e and gigdock-v2 e8e8ca7. Each matches the spec. Paths below are relative to native app/ or web src/app/(app)/ unless indicated. P adds a restricted workspace to W. V retains core routes and extends P. “Shared” means same underlying entities, not certified client parity.

ID | Native evidence | Web and V2 entry | Data, policy and disposition | Acceptance
---|---|---|---|---
T01 ExtraJobs | HomeNav, OpportunityDetailScreen, SettingsNav/OpportunityAlertsScreen | X public opportunities, guides, alerts, apply, saved, GigFit, account. W/V connection and redirects | Preserve discovery, source URLs, market/role matches, application/save history, opportunity links and alert grants. X also ships gig routes. Keep handoff before separation. No feature expansion | A01 A04 A22
T02 GigTrack | GigNav, EditGigDetailScreen, HoursEntryScreen, BumpsEntryScreen | gigs, gigs/[id]/edit, V workspace/gig-tracker | Preserve gigs, dates, payroll, hiring, status, four pay modes, bumps, archive, role and legacy draft paths. Full editor remains essential | A05 A06 A13
T03 Time Tracker | HoursEntryScreen is date hours | V workspace/freelance/[id] | Extract standalone manual/time UI from project flow. Preserve timer anchor and invoice reservations | A09 A11
T04 Client Manager | CompanyCreateScreen, ProjectPickerScreen | companies, projects, payroll and V freelance contacts | Restructure around shared organizations and snapshots. Advanced CRM deferred | A11 A16
T05 Payment Monitor | AddPaymentScreen, EditPaymentScreen | payments and V workspace/payment-monitor, pay-checker | Preserve gig_payments and verification, distinguish invoice allocations. Check signed corrections and 500-row limit | A07 A08 A10
T06 Work Calendar | CalendarNav, CalendarSyncScreen | calendar and V workspace/work-calendar | Preserve flags, dates, payment indicators, feed ownership and revocation | A06 A22
T07 Financial Insights | SettingsNav/InsightsScreen | insights and V workspace/financial-insights | Gross vs received, role scope, missing net and history. Existing plan rules apply | A07 A13
T08 Advanced Reports | SettingsNav/ReportDetailScreen, utils/ReportExportService.js | reports/[report], ReportTable, ReportExport | Correct cost placeholders, verify all eight report types and plan gates | A12 A15
T09 Expense Tracker | ExpenseEntryScreen | V expenses/WorkCosts | work_expenses, receipt links, soft removal, current can_use_expenses_mileage gate | A12 A13
T10 Mileage Tracker | MileageEntryScreen, utils/workFinancials.js | V mileage via WorkCosts | work_mileage and date-specific rates. Same gate. Deduction separate | A12
T11 Document Management | AddDocumentScreen, EditDocumentScreen | documents | Private bucket, signed URLs, type and record links. Correct cap without changing deletion | A14 A16
T12 Tax Ready | SettingsNav/TaxPrepScreen | tax-ready and reports/taxReady | Correct annual cost gaps. Preserve plan checks and upload-date fallback | A12 A15
T13 Invoicing | no standalone parity established | V workspace/freelance, invoice-view token route | Preserve legacy fixed and flexible billing, lines, allocations, contacts, download and revocable links. Separate UI needed. Live collection deferred | A08–11 A16 A22
S01 Account | RegisterScreen, ProfileSetupScreen, AppSettingsScreen | signup, signup/complete, auth/callback, profile, connections, settings, feedback, delete-account | Preserve pending draft claim, default performer uniqueness, roles distinct from opportunity type, auth recovery | A01 A03
S02 Money | ManageSubscriptionScreen, utils/featurePolicy.js, purchasesService.native.js | pro, account/billing, api/stripe, pricing | Shared entitlements, grace, cancellation and store access. No policy changes | A19–21
S03 Workspace | BottomTabNavigator, AddNav | today, AppShell, V workspace/library | Restructure activation independently of RLS, hide creation UI only with compatibility. Keep legacy routes | A02 A24
S04 AI | native parity unverified | AskAiPanel, workspace/assistant, api/platform/assistant, api/platform/v1, OAuth, supabase/functions/mcp | Pilot, owner, grant and quotas separate. Preserve confirmed writes and thread history. Builder deferred | A16–18 A21
S05 Operations | backend/opportunity-intake, connections, revenuecat, rebrand-production | admin routes, ingestion, sitemap, alerts, webhooks, Amplitude | Maintain admin checks, attribution, deduplication, notification isolation, canonical URLs and billing signatures | A04 A19 A22–24

## Migration and rollback

Follow platform-release-runbook and platform-tests with current metadata, not historical release status. Development's first six entries reconstruct a missing baseline. Production consolidated the pilot into platform_controlled_release. Compare function definitions, grants, constraints, history and existing links before additive deltas. Never replay baseline, copy accounts or reset history. Rehearse with synthetic data and old clients, verify backup including separate storage recovery, preserve pilot gate, deploy compatible database additions before clients only after approval. Roll back app to recorded deployment, disable new access and retain new data. Rehearse corrective forward SQL separately. No destructive down migration.

### Workspace entry point reconciliation

Compared the 13 listing destinations with the existing web routes, ExtraJobs port and native screen inventory above. This checks entry points and component reuse. Device behavior requires its own evidence.

| Tool | Primary experience | Retained behavior or remaining check |
|---|---|---|
| ExtraJobs | /opportunities | Existing discovery, saved and applied workflows. Delivery still needs device tests |
| GigTrack | /gigs | Full master list, search, filters and detail editors. Quick creation and role view remain linked |
| Time Tracker | /workspace/freelance?tool=time | Standalone timer and time capture complement the existing gig hours editor |
| Client Manager | /workspace/clients | Client history and contacts. Company and payroll editors remain in settings |
| Payment Monitor | /payments | Outstanding, received and all views. Role filtering and recording shortcut retained |
| Work Calendar | /calendar | Original grid and day actions. Calendar sync and native assignment parity still open |
| Financial Insights | /insights | Trends and period controls with linked monthly breakdown |
| Advanced Reports | /reports | Existing detail and export routes |
| Expense Tracker | /expenses | Existing cost editor with receipt association and access checks |
| Mileage Tracker | /mileage | Existing mileage editor, same access checks |
| Document Management | /documents | Existing library and private upload sheet |
| Tax Ready | /tax-ready | Existing annual review and reports |
| Invoicing | /workspace/freelance?tool=invoices | Direct and engagement billing share existing billing operations |
