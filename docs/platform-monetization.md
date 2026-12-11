# Monetization foundations

AI accounting uses one private ledger for Assistant and Builder with separate monthly pools. Each call is reserved before dispatch. An account, experience and UTC month are locked for allowance checks. An unfinished attempt temporarily reserves capacity. Finalized failed attempts stay visible for cost analysis and release that capacity. The pilot safety cap still counts every dispatch attempt. Input, output and cache tokens and gateway-reported cost stay nullable when unavailable. The owner report includes a count of calls with known cost so incomplete cost data cannot be mistaken for complete totals. Prompts, output and credentials are excluded. The current Haiku preview remains subject to its existing 400-attempt pilot limit. AI Builder does not yet dispatch model calls through this integration.

Administrative configuration uses private policy rows and idempotent credit grant references. Policy selects from existing Free and Pro entitlement rules, including current legacy Premium grants. Free and Pro start with zero included GigDock-funded Builder calls. The included Assistant allowances are plan-based and their values remain unset. Before enabling sold credits, define the purchase and refund lifecycle, credit expiration, and billing unit. The pilot enforces technical call limits. Customer-facing credit consumption has no committed billing unit and is separate from provider call counts. An externally funded call can be metered separately without drawing from GigDock allocations. Provider configuration, BYOK storage, checkout, warning policy for external infrastructure and Builder model integration are follow-up work.

Marketplace's initial commission is a configurable 1500 basis points. Use stable offer identifiers outside solution code, with entitlement records keyed by account and offer. Support free grants, perpetual one-time grants, and period-based subscriptions, plus bundles that grant multiple offers. Keep the gross sale, commission, processing fees, creator earnings and refunds in distinct ledger amounts. Do not couple installed solutions or access to existing work and exports to the payment provider. No marketplace purchase or payout is enabled.

Integrated client payment policies are separate from marketplace and subscriptions. A policy can specify percentage and cap by plan. No integrated fee rate is seeded. Snapshot the effective fee on checkout, record processor fees and net proceeds separately, and reconcile signed adjustments against the payment. Manual receipts skip the fee policy. Preserve earnings and cash reporting as separate concepts. Card and ACH should be tested in Stripe Connect first. ACH requires asynchronous settlement support and a policy for returns. PayPal and Venmo evaluation follows the Connect pilot.

Existing subscription rows, pricing, production billing and access to historical records are outside this change.

## Subscription and creator accounts

The initial customer plans are GigDock Free and GigDock Pro. Keep existing entitlement compatibility and leave pricing, included solutions and resource allowances undecided. Creator registration is a free designation attached to the same account, open to both plans, subject to verification and marketplace terms. It is independent of payment-provider onboarding.

Personal builds, private sharing, creator registration, submission, approved publication and seller payouts are distinct capabilities. Registration grants eligibility to submit and sell regardless of plan. Publication requires marketplace approval, and receiving payouts requires separate financial onboarding. Design Creator Studio to surface submissions, solution versions, offers, analytics, earnings and payouts on that account. No paid Builder plan, creator registration flow or commercial checkout is introduced here.

Provider-attempt costs and future customer-credit accounting remain separate. In particular, platform or provider failures should never debit purchased customer credits. Internal monetization administration can use the current private policy configuration until the administration UI becomes a priority.


## Builder funding and solution contracts

Builder supports three development paths as the integrations land:

1. GigDock-funded Builder calls funded by purchased one-time packs or recurring monthly credit allocations. This is separate from the Free and Pro customer plans.
2. Bring-your-own-AI using supported provider credentials and authorized model access. Record this funding source separately from GigDock-funded calls.
3. External development using documented GigDock interfaces. Claude Code, Codex and conventional development tools can use those contracts. Manual creation remains available without AI.

Builder is separate from Assistant in tools, conversation history, usage and monetization. Builder can use development-appropriate models, including suitable Claude and Codex models. Assistant remains focused on ordinary business interactions with included plan allowances designed to minimize additional purchases. Development, execution, storage and hosting limits are independent of who funds the model.

Use one versioned solution specification regardless of authoring environment. The specification should describe the solution's identity, resources, requested capabilities and entry points. Apply the same server-side permission validation, packaging, versioning, and marketplace submission and review process to every path. The current hosted template and scoped external draft API are starting points. A portable specification and a common validation and packaging pipeline are still to be implemented.

Creator registration and initial submission are free for eligible Free and Pro accounts, subject to verification, marketplace review and resource safeguards. The configured marketplace commission remains 15%. Prices, purchased credit sizes, infrastructure allowances, provider integrations and commercial activation remain undecided.
