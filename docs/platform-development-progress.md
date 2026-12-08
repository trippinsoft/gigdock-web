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
