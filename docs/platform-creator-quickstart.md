# Build with GigDock

## Discover and connect

1. Open `GET /api/platform/v1` on the target deployment. Its manifest lists operation IDs, JSON input and output, required bearer scope, verb, and path. Use the deployment that advertises the capabilities you plan to call.
2. In a pilot account, open Workspace and create an external solution token. Select only the scopes the solution needs. To try collections, select **Read work earnings and balances**. Copy the token into the application's server environment as `GIGDOCK_SOLUTION_TOKEN`. Use the user's token for that user's requests.
3. Run `node examples/creator-quickstart/read-outstanding.mjs`. Use `GIGDOCK_ORIGIN=http://127.0.0.1:3000` for a local development build. The sample resolves the operation through discovery and reads one page of outstanding balances. Pass the printed next cursor as the first argument to read another page.
4. Revoke the solution in Workspace and run the same command again. The API returns forbidden. Previously saved work and payments remain available to the owner.

The initial connection uses a manually issued token. Each user can grant their own scopes and revoke their own connection. A hosted OAuth consent and callback flow is a separate onboarding feature.

## Choose HTTP or MCP

- **HTTP** works for browser apps with a backend, mobile apps, and scripts. Send JSON and a bearer token from your backend. The response wraps data as `{ "data": ... }`.
- **MCP** works for agents. Use Streamable HTTP at `/api/platform/v1/mcp`, supply the same bearer token, and call `tools/list`. Discovery returns only tools permitted by the credential. Some clients need custom authorization-header support. Successful MCP tool results wrap the same operation data in `structuredContent.data`.

## Build a collections workflow

- Use `list_outstanding_work` and `get_work_financials` for balances. `financials:read` covers these reads and `get_period_financials`.
- Use `list_payments` with `payments:read` for the receipt history.
- Use `record_payment` with `payments:write` for receipts and negative corrections. Use `edit_payment` with `payments:edit` for edits to existing receipts.
- Each write takes a client-generated `request_key`. Retry the original operation with the same key and body. Changing a previous request requires a new key. Avoid duplicating a payment merely because a response was lost.
- Use the last returned record ID as `after` for operations with a cursor. A page contains up to 100 records. Inspect the manifest for the cursor input and corresponding response ID.

## Build a work workflow

- Use `list_work` with `work:read` and `create_work` with `work:write`. Creation includes the first booked date.
- Use `list_work_dates` with `work_dates:read` and `set_work_date` with `work_dates:write`. Date windows include the start and exclude the end date.
- Use `get_period_financials` and show gross earned, cash received, and work-period outstanding separately. Signed corrections affect receipts in the period in which they were recorded.
- Reuse the [Aperture Ledger example](../examples/photographer-collections/README.md) for an independent server-rendered solution that creates assignments, updates work dates, and records receipts.

Use HTTPS for hosted deployments and keep credentials out of frontend JavaScript, URLs, and logs. To diagnose a failed write, distinguish invalid input, missing permission, and a conflicting idempotency request before retrying.

## Create and share a hosted solution

Open **Workspace → Open GigDock Builder**, name the collections solution, and choose **Create private draft**. The preview shows your current outstanding balances. In Builder, choose **Enable share link**, then **Copy link**. Anyone with the link can see the title and description. Eligible recipients sign in, choose **Add to Workspace**, and see their own balances. Disabling the link blocks new installs. Recipients can remove their installed copies.

Under **Connect your AI**, copy the MCP endpoint and create a draft-only token. Configure it as a bearer token in your AI client. Ask, “Create a private collections solution called Studio Receivables. It should help me review unpaid client work. Return the preview link.” The client can discover `create_hosted_solution` with `template: "collections"`, a title, a description, and a stable `request_key`. Open the returned `preview_path` in GigDock. It takes you to Builder, where you can preview or enable the share link. The HTTP API exposes the same operation under `solutions:write`.
