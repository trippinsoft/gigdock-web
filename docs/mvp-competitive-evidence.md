# MVP competitive evidence

Snapshot for the independent-tools development increment. US dollar amounts shown in retrieved official pricing pages, excluding taxes, payment fees and add-ons. Annual equivalents require annual commitment. Where pages expose several promotions or billing tabs, verify checkout before quoting. No purchases or competitor account trials. “Match” means scope overlap on a task evidenced in GigDock tests, not equivalent maturity, usability or availability. Unverified competitor capabilities remain unknown.

| Official source | Offer observed | Comparison with tested or inspected GigDock workflows |
|---|---|---|
| [Harvest](https://www.getharvest.com/pricing) | Free one seat and two projects, Teams from $9/seat/month annual or $11 monthly | Match on manual time, invoicing and expenses. Free is a credible alternative. Desktop and native timer parity unknown. |
| [Toggl](https://toggl.com/pricing) | Free manual and real-time tracking, Starter $9/user/month displayed with billable rates | Match for time capture. Unassigned entries can move to a rated project. Standalone capture now uses the shared hourly gig rate even without a project. |
| [Clockify](https://clockify.me/pricing) | Standard timesheet and billing $5.49/seat/month annual | Match for billable time to draft. Approval chains and team administration outside scope. |
| [Moxie](https://www.withmoxie.com/pricing) | Starter $10/month annual or $12 monthly, Pro $20 annual equivalent or $25 monthly | Client work, time and AI overlap. Moxie also supports expenses and mileage. GigDock has no demonstrated advantage on these alone. |
| [Bonsai](https://www.hellobonsai.com/pricing) | Displayed Basic $9/user/month, Essentials $19 including invoices and payments | Match on time and invoice records. Proposal and contract tooling goes beyond storing accepted scope. Defer. |
| [HoneyBook](https://www.honeybook.com/pricing) | Starter $30/month billed annually in promotional copy, alternate yearly offer also present | Match on client records and invoicing. Collecting real client payments is blocked by explicit policy. Do not imply equivalent collection. |
| [Zoho Invoice](https://www.zoho.com/us/invoice/pricing/) | Free, two users, three projects, 500 invoices/year, branding | Strong free alternative. Manual amounts and dated drafts overlap. Delivery and owner file round trips still need validation. |
| [Wave](https://www.waveapps.com/pricing) | Starter $0, Pro $19 USD monthly | Basic invoicing is available free. Differentiate through non-invoice compensation. No accounting replacement claim. |
| [Everlance](https://www.everlance.com/pricing) | Professional $119.99/year or $19.99/month | Manual travel and expense records overlap. Automatic expense tracking and filing go beyond GigDock's preparation reports. |
| [Notion](https://www.notion.com/pricing) | Free $0, Plus $10/seat/month displayed | Configurable workspaces overlap. GigDock's tested compensation and payment rules are a different use case. Comparable rule coverage unknown. |

## Release implications

A worker with payroll and invoices needs answers across both. Demonstrate the same person's guaranteed hours, bumps, payroll company and non-invoiced balances alongside time, a deposit, two invoices and a refund. The database tests cover parts separately. Require agreement between payment history, outstanding earned, invoiced balances, Tax Ready, exports, AI and scoped MCP before claiming this advantage. No evidence supports exclusive aggregation, superior AI, savings or blanket replacement. No extra ExtraJobs work.

The important gaps for launch are existing commitments. Verify time capture on devices, invoice delivery and revocation, exports for large mixed histories, and safe AI retry. Avoid reimplementing existing timers, billing reservations, contact snapshots or payment allocations.

**Rate decision implemented in development.** A timer or manual time entry can establish the rate on a lightweight gig without a formal project or client. Repeated time uses the existing rate. Separate entry-level rate snapshots and variable-rate repricing remain out of scope. An invoice still requires a client and a positive rate.

Time Tracker covers manual capture, timer capture, optional associations, billable status and draft billing. Separate hours and minutes improve manual entry. These comparisons establish feature coverage only. Ease of editing, finding entries, reviewing a week and recovering a running timer require comparative workflow testing before making a parity or superiority claim.

## Solo time tracking workflow comparison
Scope is web, starting on the tracker with an existing project. Counts exclude typing, loading, and optional metadata. Competitor paths come from the published [Toggl List View](https://support.toggl.com/en-us/article/tracking-time-in-list-view-1pt3xo2/) and [Clockify entry guide](https://clockify.me/help/track-time-and-expenses/creating-a-time-entry). No timed competitor sessions were performed.

| Goal | Toggl | Clockify | GigDock MVP |
|---|---|---|---|
| Capture now | Start timer, add details | Start, add description and project | Start timer in one click. Choose destination before starting to reuse a gig. Changing assignments while running remains a gap. |
| Return and stop | Stop running timer | Stop running timer | Previously open project then stop. Now one click from tracker with elapsed clock. |
| Repeat work | Reuse a prior list entry | Play beside entry | Continue beside project entry starts a new session for today with notes and billable flag. Standalone unassigned rows require assignment first. |
| Backfill time | Manual entry with times or duration | Manual, enter interval or duration, Add | Manual entry, enter hours and minutes, Log time. Missing start/end interval and flexible duration shorthand. |
| Correct work | Edit fields in list | Edit time entry | Select project entry, edit expanded form, save. Extra navigation compared with inline editing. Billed and reserved entries locked. |
| Review week | List and timesheet | Weekly timesheet | Week arrows, filter by client, project or description, see matching total and billable split. No editable weekly grid. |
| Bill | Separate invoice workflow requires further verification | Separate invoice workflow requires further verification | Follow entry to project, open Invoicing, select unbilled entries and draft. No comparative speed claim. |

Prioritize inline editing and flexible duration/interval entry for founder review. Compare repeated tasks by actions and accuracy before claiming superiority.
