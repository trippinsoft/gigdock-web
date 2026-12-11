# GigDock platform development progress

## December 7, 2026

Work is based on `trippinsoft/gigdock-web` at `c8641b211eec559562c771875514d897579d3d7d` and targets the existing Supabase branch `platform-development` (`ztktayggiadnnbxbrigw`).

- The branch migration ledger contains 11 entries. Six establish the baseline schema, database code, policies, storage access and reference catalogs. The remaining entries record ownership and storage guards, privileged function grants, atomic OAuth token rotation, payment idempotency and pinned function search paths. These entries establish migration history. The original migration and integration test results still need to be reconciled with the prior conversation.
- The web `/mcp` endpoint now uses the same Supabase project URL as the other web clients. Configuration checks covered the development project, the existing production URL and missing configuration. A live MCP exchange was outside this verification.
- The sitemap now lists GigDock's canonical public pages following the ExtraJobs handoff. Redirected guides and casting discovery pages are excluded, and sitemap generation no longer queries opportunities.
- All six Node test files and five TypeScript library test files pass locally. The Next.js build passed with development Supabase configuration. The generated route manifest and sitemap XML matched the intended endpoints and URLs.

The prior platform conversation was absent from the task attachments. The remaining milestone list, integration test results and any development-only deployment requirements are pending review of that transcript.

## Master handoff implementation

The local Git branch is `platform-development`, based on `main` at `c8641b2`. All applied migrations below target only Supabase project `ztktayggiadnnbxbrigw`. The production aggregate status count showed 20 live legacy paid dates, five with recorded hours. This was a read-only count.

The December 2026 Platform Vision v2.0 governs product direction. The master technical handoff governs implementation and release gates. ExtraJobs remains an independent opportunity-discovery product. The initial platform proof centers on shared work data, independent experiences, and discoverable, authorized operations.

### Milestone checklist

- [x] Harden public OAuth registration, reduce community reporting exposure, and bound public submissions. OAuth quotas are per primary callback host. Feedback inserts now enforce ownership, initial status, and field lengths. Region requests coalesce duplicates over ten minutes. Anonymous public endpoints still lack a trusted per-source rate limit.
- [x] Support legacy paid dates in the authoritative financial paths exercised by GigDock and MCP. A legacy paid date is completed work. Payments remain separate cash records. Lifetime work financials retain a signed balance for credits and refunds.
- [x] Implement a shared operation slice for work creation, work-date updates, payment recording and lifetime earnings. An optional primary occupational role preserves unclassified historical work.
- [x] Add revocable, expiring solution credentials with scoped read and write permissions. Writes record successful target IDs and a request key. The ledger uses a per-grant namespace for external requests.
- [x] Expose HTTP discovery and a scoped MCP endpoint for the implemented operations. The existing OAuth/MCP endpoint retains its read contract.
- [x] Connect the four existing work views through the Workspace and prove shared data with an independently built photographer solution.
- [x] Add per-user Workspace activation and expose recent solution activity. Preserve named archived work when an old client calls the blank-draft discard operation.
- [ ] Finish the targeted privileged-function review and full regression of previously hardened functions, including ingestion. Rerun the security advisor before release and record retained intentional grants.
- [ ] Finish archived/restored/deleted combinations, period boundaries, expenses and mileage, and occupational financial filters.
- [ ] Complete the broader operation catalog, including soft-deleted work restoration, payment removal, and company/project management. Existing clients retain their current routes for these flows.
- [ ] Finish the remaining external-client and production-readiness checks. Production rollout requires a separate authorization.

### Applied development migrations

| Version | Migration | Repository SQL |
| --- | --- | --- |
| 20261207130654 | platform_public_access | `sql/platform-public-access.sql` |
| 20261207130906 | platform_work_operations | `sql/platform-work-operations.sql` |
| 20261207131140 | platform_submission_guards | `sql/platform-submission-guards.sql` |
| 20261207131226 | platform_completed_paid_dates | `sql/platform-completed-paid-dates.sql` |
| 20261207131404 | platform_solution_grants | `sql/platform-solution-grants.sql` |
| 20261207131956 | platform_solution_scope_discovery | `sql/platform-solution-scope-discovery.sql` |
| 20261207132048 | platform_asset_replacement | `sql/platform-asset-replacement.sql` |
| 20261207132526 | platform_scoped_work_writes | `sql/platform-scoped-work-writes.sql` |
| 20261207132635 | platform_workspace_preferences | `sql/platform-workspace-preferences.sql` |
| 20261207135247 | platform_preserve_archived_work | `sql/platform-preserve-archived-work.sql` |
| 20261207162158 | platform_work_activation | `sql/platform-work-activation.sql` |
| 20261207163952 | platform_editor_operations | `sql/platform-editor-operations.sql` |
| 20261207175219 | platform_restore_financial_history | `sql/platform-restore-financial-history.sql` |
| 20261207201943 | platform_period_insights | `sql/platform-period-insights.sql` |
| 20261207204023 | platform_opportunity_publication | `sql/platform-opportunity-publication.sql` |
| 20261208130343 | platform_pilot_access | `sql/platform-pilot-access.sql` |
| 20261208151513 | platform_reference_operations | `sql/platform-reference-operations.sql` |
| 20261208171323 | platform_hosted_solutions | `sql/platform-hosted-solutions.sql` |
| 20261208210403 | platform_assistant_reads | `sql/platform-assistant-reads.sql` |
| 20261208231014 | platform_assistant_pilot_budget | `sql/platform-assistant-pilot-budget.sql` |
| 20261209042510 | platform_ai_conversations | `sql/platform-ai-conversations.sql` |
| 20261210151634 | platform_assistant_gig_drafts | `sql/platform-assistant-gig-drafts.sql` |
| 20261210233955 | platform_commercial_work_roles | `sql/platform-commercial-work-roles.sql` |
| 20261211032504 | platform_freelance_foundation | `sql/platform-freelance-foundation.sql` |
| 20261211032755 | platform_freelance_same_day_completion | `sql/platform-freelance-same-day-completion.sql` |
| 20261211040706 | platform_freelance_billing | `sql/platform-freelance-billing.sql` |
| 20261211040710 | platform_freelance_stripe_test | `sql/platform-freelance-stripe-test.sql` |
| 20261211040939 | platform_freelance_hourly_corrections | `sql/platform-freelance-hourly-corrections.sql` |
| 20261211192636 | platform_monetization | `sql/platform-monetization.sql` |
| 20261211220949 | platform_ai_failed_usage | `sql/platform-ai-failed-usage.sql` |
| 20261211230555 | platform_builder_included_allowance | `sql/platform-builder-included-allowance.sql` |

### Verification

- The Gig Tracker editor now saves work and removes dates through shared RPCs. Payment Monitor uses a shared RPC for edits to existing payments. A development rollback fixture verified recalculated earnings, preserved paid hours, replay behavior, and ownership enforcement. The browser test below covered the Gig Tracker and Payment Monitor edit paths.

- Work activation regression covered archive and reactivation, preserved lifetime earnings and the outstanding balance, verified retry behavior, and denied a cross-user archive. The shared operation is available to GigDock sessions.

- Rollback SQL checks covered OAuth redirects, anonymous aggregate permissions, normal feedback submission, ownership restrictions, idempotency, refunds, overpayments, soft-deleted dates, scoped writes and revoked grants.
- HTTP tests verified discovery, anonymous rejection, four concurrent payment requests converging on one payment, a mismatched replay rejection, scoped MCP parity and the Workspace sign-in gate.
- Four simultaneous OAuth authorization-code exchanges returned one successful response. Four simultaneous refreshes returned one successful rotation. These checks use the actual development HTTP endpoints and a fictional account.
- Supabase Storage returned the expected bytes for document and profile asset creation and replacement. Cross-folder uploads and anonymous private document reads were blocked. The fictional files were removed through Storage.
- The independent photographer app discovered the platform API, loaded the same fictional work that appeared in the four GigDock views, and recorded $25 against a $125 balance. GigDock showed $100 outstanding after the receipt. The photographer app then received access denied after revocation, while the balance remained $100 in GigDock.

The latest recorded security advisor run showed zero mutable search-path findings, 12 RLS tables without policies, 15 anonymous-callable definer functions, 54 authenticated-callable definer functions, and one leaked-password protection setting. The private idempotency, grant and audit tables intentionally deny direct access. New anonymous platform RPCs authorize against a hashed, scoped, active solution credential before using any private data. The remainder of the legacy authorization review and the auth configuration assessment are release tasks.

### Five-solution browser verification

Chromium on the development instance verified creation and editing in Gig Tracker, an eight-hour completion at $25 per hour in Work Calendar, $200 in Financial Insights, and a payment created and edited through Payment Monitor. Scoped MCP returned the same $120 outstanding balance after the payment edit. The independent photographer app recorded another $25, and GigDock and MCP agreed on $95 outstanding. Revocation through the Workspace blocked the photographer assignment page with HTTP 403 and preserved the $95 balance in GigDock.

Browser testing exposed two defects. The Gig Tracker save handler no longer checks stale client date counts after the first date is saved. The database still checks for a saved day before draft activation. The photographer app now sends same-origin referrer information so browser form submissions pass the existing origin check. The reference workflow was verified in stages against the same fictional record.

The photographer app also created a booked assignment through the scoped `create_work` capability. Chromium verified that the assignment appeared in Gig Tracker and Work Calendar. A same-date update through `set_work_date` recorded four hours at $50 per hour. Aperture Ledger and Financial Insights both showed $200 earned. After revocation in Workspace, submitting a seven-hour edit from the already-open photographer form returned HTTP 403. The owner’s financial summary remained $200. This required no new database migration.

### Financial release regression

The rollback suite verifies period boundaries for earned gross and received gross/net, lifetime balances for archived gigs, and restoration of work and payments deleted with a gig. The previous restoration revived an independently deleted payment. Restoration now matches the parent deletion timestamp. The test also checks classified versus unclassified earnings at the database level and expense and mileage access for entitled, non-entitled, and expired accounts.

Period Insights includes archived named work and signed gross and net cash movements by payment date. The occupation selector limits earnings and receipts to a role or unclassified work. The historical three-argument RPC remains available and uses the same implementation as the new filtered overload. The rollback test reconciles a $120 December earnings total to $100 of classified work and $20 of unclassified work, and a $75 gross/$60 net receipt with a $15 gross/$10 net refund. The expiry test documents current entitlement behavior, which hides existing expense and mileage records on expiry.

### Standalone MCP client verification

The official MCP TypeScript SDK 1.26.0 connected over Streamable HTTP to the local web app configured for development Supabase. Tool discovery returned the five permitted operations. The client created a work record, marked its date worked for four hours at $50, and recorded a $75 payment. A replay returned the original payment ID. The owner revoked the grant, and the same connected client received access denied on a subsequent work-date update. An authenticated owner query confirmed four hours, one payment, $200 earned, and $125 outstanding.

### Release-candidate checks

Chromium verified archived earnings, signed refunds, and occupation filter persistence. Three development discovery redirects pointed to ExtraJobs destinations that returned HTTP 200. A development ingestion fixture exposed draft visibility through the anonymous role. The publication migration restricts public discovery to active, published, nondeleted listings and preserves draft access for authors and curators. The rollback fixture passed after the change. Live RSS and external classification were outside this run. Legacy read-only MCP testing is outside the release gate per the founder.

See the [release runbook](platform-release-runbook.md) for migration sequencing and remaining rollout checks.

### Release boundary

Keep the six reconstruction migrations and the development ledger separate from future production changes. Compare function definitions, roles, grants and storage policies against production before generating a production release migration. Use aggregate-only preflight checks for existing cross-user references and legacy OAuth registrations. Record a database restore point and export the current function definitions before rollout. For rollback, restore the prior application version and function definitions while preserving new work and payment rows. Keep additive columns and tables until their contents and active consumers have been reviewed. No production schema changes or deployment have been performed.

## API-only Workspace reference solutions

Development migration `20261208151513_platform_reference_operations` adds paginated payment history, outstanding work and work-date reads, scoped payment edits, and period financial totals. The existing editor and public payment edit use the same database operation. Existing Insights and its public projection share a single period calculation.

The Workspace links to four reference screens whose work and payment data flows use the public HTTP API. Payment Monitor reviews outstanding work and records, edits, and corrects receipts. Work Calendar lists a month and edits a work date. Gig Tracker lists active work and creates an hourly assignment with an initial booked date. Financial Insights shows monthly financial totals. The existing application views remain available, including fuller gig editing and reporting.

The browser test verified these screens through their public HTTP requests. A fictional assignment earned $200, received a $75 payment, then the payment was edited to $100 and offset by a $25 correction. The ending outstanding balance was $125. The separate creator quickstart discovered the operation and read the same $125 using a bearer token. The quickstart returned HTTP 403 after revocation. The isolated rehearsal passed the full 22-migration chain and 13 SQL regressions.

Creator onboarding now includes a [quickstart](platform-creator-quickstart.md) for HTTP and MCP and a runnable client. Manual tokens remain the connection method. A hosted OAuth consent flow and feature parity with the older full Gig Tracker and reporting screens remain open. These changes are on development.

## Hosted solution creation and private sharing

- [x] Create and preview a private collections solution from Workspace.
- [x] Create the same draft with the scoped HTTP or MCP operation.
- [x] Share with an unlisted link. A signed-in pilot member explicitly adds the solution and sees their own balances without exchanging tokens.
- [x] Disable the link to block new installations. Installed copies remain usable until their owners remove them. Removing a copy leaves work and payments intact.
- [x] Verify the hosted flow in Chromium with two fictional development accounts and the scoped MCP endpoint.
- [ ] Expand beyond the collections template. Add creator profiles and a submission flow for a curated marketplace.
- [ ] Build a first-party assistant for querying work and drafting record updates. Require confirmation before executing a proposed write. Reuse the same operations and permissions when adding solution creation to the assistant.

Development migration `20261208171323` adds private draft and installation tables and the `solutions:write` scope. The collections template uses the same balance calculation as Payment Monitor. Its configuration contains a title and description. The share page contains only that metadata and the template name. The link is unlisted and anyone who receives it can view the description. Keep personal and customer information out of the description. The local rehearsal passed 23 incremental migrations and 14 SQL regressions, including financial regressions. The hosted regression also passed on development Supabase in a rolled-back transaction. Production was untouched.

Chromium showed $200 outstanding in the creator’s preview and $100 in the recipient’s installed copy. A signed-out visitor could see template metadata. After the creator disabled the link it returned 404, while the existing installation still loaded. Removing the installation blocked access to that copy. MCP tool discovery returned the draft operation for a draft-only connection. An identical replay returned the same draft. Next.js built successfully using a local font fixture after the default build could not reach Google Fonts.

## Workspace assistant

- [x] Add a pilot-gated assistant at `/workspace/assistant` for outstanding balances, new gross payment receipts, and private collections drafts.
- [x] Reuse the same authenticated HTTP operations as the reference solutions. The assistant uses built-in request matching with no model provider or paid infrastructure.
- [x] Require users to choose the work and payment date, review the gross amount, and separately confirm the write. Retrying from the same review reuses the original idempotency key.
- [x] Give the assistant the same collections draft operation available via MCP. Creators preview the private draft and enable sharing separately from Workspace.

This first release supports a limited set of requests. For payment prompts, GigDock may suggest a dollar amount, but requires the user to select the exact gig and payment date. An open-ended model integration, more work and payment actions, additional templates, creator profiles, and marketplace submission remain open.

Chromium verified a $200 gross receivable against development Supabase, checked that reviewing a $75 receipt wrote nothing, then dropped the first successful write response. Retrying preserved the original request and produced exactly one receipt. Both the assistant and the private draft showed the new $125 balance. The seven Node test files, TypeScript checks, and local release rehearsal passed. The local Next.js build used the existing font fixture to avoid fetching Google Fonts.

## Assistant and Builder

GigDock Assistant is available from the main navigation for pilot users. It answers balance questions, records receipts, and reviews updates to existing availability-checked, booked, or worked dates on active gigs. Work-date review shows the current and proposed status and hours. Confirmation uses the existing idempotent `set_work_date` operation and updates the records used by Work Calendar and financial reporting.

GigDock Builder at `/workspace/builder` owns template creation, creator previews, and share controls. Owner links returned by existing HTTP and MCP clients still work and redirect to Builder. Installed solutions open in Workspace. Builder offers a `solutions:write` connection for an external AI client, with revocation available in Workspace. In-app model credits and other templates remain future work.

Chromium verified the split against development Supabase. The assistant showed a four-to-five-hour change before confirmation and left the first value intact until save. The resulting balance was $250 at $50 per hour. Builder created and shared a draft. Its draft-only MCP connection exposed one tool, and the returned legacy preview URL redirected to Builder. The Node tests, TypeScript check, and local migration rehearsal passed.

## Assistant read-only MCP parity

Development migration `20261208210403` shares the five original MCP reads with authenticated Workspace sessions. Pilot and ownership checks apply to the new session entry point. The original MCP tool names and tokens still work. The rollback test compares all five outputs and verifies a $200 earning, $75 receipt, $125 outstanding balance, denied cross-account gig lookup, and no anonymous execute grant.

The Assistant can show earnings and receipts, look up pay by company or gig title, explain a gig’s day-by-day pay, filter work records, and show outstanding balances. It recognizes common date phrases and ISO ranges, compares two periods, and carries the previous query into date follow-ups. Asking for outstanding balances including archived gigs uses the existing platform balance list. Request matching runs locally without an external model. It covers these supported requests and their common variations.

Chromium verified company matching, a per-gig pay breakdown, a two-month comparison, a year follow-up, missing-date filtering, and outstanding balances against development Supabase. All eight Node test files and the local migration rehearsal passed. The development SQL parity test used fictional data and rolled back.

## Haiku read-planning pilot

The GigDock Vision preview sends a bounded user question, local date, and up to four previous read plans to Claude Haiku 4.5 over Vercel AI Gateway using deployment OIDC. It validates up to four returned plans against the existing read contracts. GigDock's database supplies all amounts and records. Existing payment and work-date paths still use separate review and confirmation.

The development migration `20261208231014` adds a one-time allowance of 400 model call reservations. Each reservation is consumed before dispatch, including on failure. Requests are limited to a 6,000-byte serialized input and 420 generated tokens. At the verified Gateway list pricing of $1 per million input and $5 per million output tokens, the conservative limit is below the approved $10. The allowance never resets automatically. Unknown responses or unavailable AI fall back to the existing query parser and display a notice. No model call can be made through production routes.

Vision Assistant now puts the answer before supporting details. Highest-earning month uses a single Insights monthly trend query for the selected year. Worked-gig counts use the distinct worked count from Insights. Comparisons use a compact table and secondary metrics are expandable. Haiku can phrase the reply using short summaries of the returned figures. Its output is checked against the supplied numeric values, with a direct GigDock answer available immediately if the wording request fails. Wording calls also use the existing pilot reservation.

Haiku now chooses how to phrase and format a read answer within the existing 420-token cap. The Assistant renders Markdown text and keeps a verified GigDock result available beneath the reply. It accepts equivalent USD formatting, including `$680` and `$680.00`, and falls back to the verified result if the model introduces an unsupported dollar amount.

Assistant responses no longer render the redundant **Verified result** or **Details** disclosures. The verified fallback answer, requested comparison tables, and links to relevant gigs remain available.

Assistant payment-detail requests now use the existing Insights receipt records instead of an annual aggregate. The reply lists each recorded date, the linked gig, and gross and available net amounts. A request for exact receipts can run without a model call, and a follow-up about payment dates reuses the preceding period. This is an authenticated, pilot-gated read with no database migration.

## Tool-driven Vision Assistant

The Vision pilot uses a read-only tool loop in place of a predefined report planner. Haiku can choose a dataset, filter by date, request rows or totals, exclude the earliest or latest record, and request additional reads before writing its own reply. Work and payment calculations use the existing Insights and MCP-backed reads. Record searches use the signed-in user's Supabase session and RLS. Expense and mileage entitlement checks still apply. Other parts of GigDock retain their existing read and confirmed write flows.

Each model step uses the same one-time pilot reservation and can send at most 9,000 input bytes and generate at most 420 output tokens. A turn can make at most four such calls. Tests cover a two-read mock conversation, selection on different datasets, and the excluded-gig example. The underlying development records reconcile to two worked gigs and $680 gross after excluding the first worked gig, Pine Street Event.

## Persistent Assistant conversations

Development migration `20261209042510` adds private, typed conversation storage. Assistant reads and writes require an authenticated pilot owner and explicitly select the assistant type. A Builder conversation must be associated with a hosted solution. The Assistant functions cannot read or append Builder messages. The existing Builder remains an independent destination and has no shared thread picker or panel.

The Vision Assistant thread picker supports multiple conversations, refresh, and earlier messages. The dedicated page, global panel, and Workspace entry use the same store. A global panel opened on a gig passes its ID as context, and tools still enforce ownership. The model receives a bounded server-loaded history. Successful turns are saved together and concurrent stale appends are rejected. Existing confirmed payment and date forms are still separate. A dedicated Builder conversation and preview are pending.

The full Assistant and Ask AI panel now keep the prompt field at the bottom while conversation history scrolls independently. Opening a conversation or receiving a new reply brings the latest turn into view. Loading earlier turns keeps the history available above the current position.

## Multi-turn Assistant gig drafts

Vision can draft a new gig with a title, first work date, rate and pay type, existing project, and location. An incomplete draft stays in its Assistant conversation. Confirming uses the existing work creation and editor operations in one transaction. Confirmation is tied to the reviewed draft revision and retries return the same gig. The first date is required by the existing work creation flow. Builder histories remain separate. Conversational editing of already-saved gigs is a follow-up.

## Commercial implementation assessment

The [commercial assessment](platform-commercial-assessment.md) records the December 10 scope, compatibility evidence, and acceptance tests for the first three commercial priorities. The local release-chain rehearsal and unit tests passed. Live development schema inspection was read-only. The next proposed implementation step is the ExtraJobs and Background Gig Tracker compatibility pass, followed by shared occupation filtering and the first freelance billing workflow.

## Commercial implementation

- Compatibility tests exercise active and lapsed ExtraJobs Alerts access, paid-through cancellation, public opportunity discovery, saved and applied history, alert preferences, and notification-device record isolation with fictional accounts. Development Auth and Storage confirmed login, private upload, metadata association and rename, signed viewing, anonymous denial, and cleanup of the fixture. Native mobile and actual provider delivery still require device and delivery fixtures.
- Development migration `20261210233955` adds Graphic designer to the existing catalog and preserves omission of the role field for older work update callers. Gig creation and editing can leave older work unclassified. Calendar, Financial Insights, Payment Monitor, Gig Tracker, Document Manager, Expense Tracker, Mileage Tracker and Pay Checker use the shared work classification where applicable. Unattached documents and costs are visible in combined views. Assistant can resolve role keys and request combined or filtered work and reporting data.
- Expense and mileage web surfaces use the existing entitlement, ownership and relationship guards. They support creation, edits, period and role filters, removal and restoration. Document Manager retains the existing permanently deleted file behavior and can filter by the linked gig role. Pay Checker uses authoritative gig totals and links to the existing compensation breakdown. Payment Monitor can also open active work with a zero remaining balance.
- The cross-occupation regression verifies $771.25 earned across four fictional engagements, work-period receipts that differ from cash received in the month, outstanding balances, optional role behavior for legacy callers, and cross-account isolation. The release-chain rehearsal passed. No billing or audition development was included.

## Commercial validation and solution listings

The official Solution Library now gives each listing its own name, icon, publisher, description, detail URL and launch destination. The listing slug and display metadata are separate from the Workspace preference key and shared work operations. The current product names, work routes, private Builder drafts and operation identifiers are preserved.

The authenticated Assistant read layer now uses the same period reporting operation for combined and role-specific questions with explicit dates. The development fixture reconciled $400 earned across four gigs, including $160 for graphic design, $40 unclassified, and $30 received after the work period. Calendar-date and worked-gig reads returned the correct record in each role. These requests used the real development database with no model calls.

Delivery readiness inspection found the Expo push and Resend email workers deployed in development. Development has no registered enabled push device, no configured scheduler in the database, no delivery history and no dedicated inbox in the connected Resend account. The workers have no single-recipient test mode. Actual delivery requires an isolated test inbox and a registered development device. GitHub exposed only the web repository and the workspace has no native simulator or development build. Native testing requires a development-configured Draftbit build and test device. Live Haiku response validation remains pending after the earlier paid diagnostic was rejected by automatic approval review.

## Freelance fixed-fee foundation

[Technical design and Stripe assessment](platform-freelance-foundation.md). Development migration `20261211032504` adds private accepted terms, project time, invoices and reviewed Assistant time drafts over existing companies, projects, gigs, expenses and receipts. Completion recognizes the fixed fee on its canonical date. One invoice per engagement uses signed existing receipts to derive its balance. Invoice issuance locks the draft internally, and the downloaded HTML is available only to the owner for manual delivery.

The local release-chain rehearsal and live development rollback fixture passed. A fictional developer recorded $300 in December without earning the fixed fee, completed in January, applied the deposit, settled $700, and reopened $50 with a refund. Linked expenses yielded $920 estimated profit before the refund. Combined January earnings also included $200 of background work. The Assistant time draft survived follow-up and confirming twice saved one entry. No external sends, model diagnostics, subscription changes or Stripe API writes were needed.

An authenticated Chromium walkthrough against development created a fictional client and project, recorded the deposit and time, completed the engagement, drafted and issued the invoice, recorded settlement, and downloaded the escaped HTML invoice. Migration `20261211032755` corrected same-day completion and prevents independently removing the recognized completion date while preserving whole-gig soft delete and restore. The expanded SQL fixture passed in development.

## Hourly and repeat freelance billing

[Billing design, operating limits and sandbox configuration](platform-freelance-billing.md). Development migrations `20261211040706`, `20261211040710` and `20261211040939` add ongoing hourly engagements, editable timer and manual time, reserved invoice items, deposit and milestone invoices, canonical receipt allocations, credits, client contacts, and revocable invoice links. Moving an unbilled entry also removes the old accrued work hours. The historical final invoice remains accessible via its existing path.

All three acceptance scenarios passed in the local release-chain rehearsal and as rolled-back fixtures on development Supabase. Chromium verified two hourly invoices on one ongoing project, the guest view, and immediate link revocation. The authenticated MCP HTTP smoke used a fictional project and scoped grant to create hourly work, log time, draft an invoice and read billing. It revoked the grant afterward. The confirmed Assistant invoice operation was covered by the database test. No live model call was made.

Sandbox reconciliation tests checked a partial direct payment, refund, duplicate delivery under different event IDs, and rejection of the wrong connected account. No Stripe API call or actual provider delivery was necessary for the fixture. Vision configuration currently lacks the dedicated sandbox Checkout and invoice-email settings; native device workflows and live notification delivery still require their test setup. Production, subscriptions and live payment infrastructure were untouched.

## Monetization foundations

The [monetization design](platform-monetization.md) and development migration `20261211192636` add separate AI usage pools, monthly allowance and credit policies, owner reports, and a configurable marketplace commission. The Assistant preview dispatch is instrumented. Builder model integration and commercial checkouts remain pending. The local release rehearsal and live development rollback fixture passed with synthetic usage. No paid model call or payment was made.
