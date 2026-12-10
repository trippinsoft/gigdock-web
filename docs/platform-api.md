# GigDock platform API v1

The public capability manifest at `GET /api/platform/v1` is the contract for operation identifiers, input and output schemas, paths and required scopes. Operation calls accept JSON and return a `data` envelope. Common errors include `authentication_required`, `invalid_solution_token`, `invalid_input` and `forbidden`.

An authenticated GigDock user can issue a credential in Workspace under External solution access. Each credential belongs to that user's selected scopes, expires after 30 days and is shown once. Use it as a server-side `Authorization: Bearer <token>` header. Workspace can revoke it immediately for new requests. The database stores a digest, and it resolves ownership from the grant.

- `work:read` lists active owned work, 100 rows per page, using the last returned work ID as the `after` cursor.
- `work:write` creates work and its initial booked date in one transaction.
- `work_dates:write` adds or updates an owned work date and its recorded hours.
- `financials:read` reads lifetime gross earned, gross received and the signed remaining amount for a work record. Positive remaining is outstanding. Negative remaining is credit. This operation uses the same calculations as the work detail.
- `payments:write` records gross payments, with optional net amount and notes.

The session-only `set_work_active` operation archives or reactivates named work. It preserves work dates, payments, and lifetime financials. Soft-deleted work follows the existing restoration workflow.

Repeat the original request key with the same input to retry a write. Use a fresh key for a distinct write. The operation and grant scope each key. Successful external writes record the grant, operation, target record ID, request key and time.

The scoped MCP endpoint at `POST /api/platform/v1/mcp` uses the same credential and schemas. `tools/list` shows the grant's permitted tools. It supports stateless JSON responses and requires a manually provisioned solution credential. The legacy `/mcp` endpoint continues to use its existing OAuth and read-only tools.

See the [photographer example](../examples/photographer-collections/README.md) for an independently built solution that consumes only discovery and the HTTP operations.

## Reference solution operations

The [creator quickstart](platform-creator-quickstart.md) covers discovery, scoped credentials, revocation, and a runnable collections client. Workspace reference screens use the same HTTP operation paths with their signed-in session. Third-party backends use a scoped bearer credential.

The reference suite adds `list_outstanding_work` and `get_period_financials` under `financials:read`, `list_payments` under `payments:read`, `edit_payment` under `payments:edit`, and `list_work_dates` under `work_dates:read`. A negative `record_payment` amount represents a correction. The versioned manifest is the source for exact request and response schemas.

Commercial occupation views use the shared `primary_role_key`. The financial input omits it for combined totals and uses an empty string for legacy unclassified work. Calendar dates and outstanding work now include the nullable role so clients can offer the same views. Period financial totals report both `gross_received` (receipt date in the period) and `gross_received_for_work_period` (gross receipts associated with work performed in the period, including receipts outside it).
