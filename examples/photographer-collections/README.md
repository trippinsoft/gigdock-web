# Aperture Ledger

A local collections dashboard for a freelance photographer. Open Assignments, select a job, and view gross earned, payments received, and the remaining balance. Record a receipt on the collections screen to see its ID and refreshed totals.

## Run locally

Use Node.js 20 or newer and an account with work records in GigDock. Supply a GigDock solution token granted `work:read`, `financials:read`, and `payments:write` for that account. Set `GIGDOCK_SOLUTION_TOKEN` in your local shell or secret manager before launching. Keep it out of source files and browser URLs.

```sh
GIGDOCK_ORIGIN=http://127.0.0.1:3000 node examples/photographer-collections/server.mjs
```

Open [Aperture Ledger](http://127.0.0.1:4317). Set `PORT` to change the local port. The app binds to IPv4 loopback.

## Verify the workflow

1. Open the assignments list and pick a job with an outstanding balance in a test account.
2. Enter a test receipt date and gross amount. Confirm that the receipt ID appears and that payments received and outstanding reflect the receipt.
3. Re-submit the same original form payload to confirm GigDock returns the same receipt ID and the balance changes once. The form generates a request key and reuses it for retries of that submission.
4. Revoke the solution token in GigDock, then reopen the list or assignment. The dashboard shows the access error returned by GigDock.

The app fetches the public `GET /api/platform/v1` manifest and resolves the operation paths for `list_work`, `get_work_financials`, and `record_payment` from it. It sends the bearer token only in server-side requests to the configured GigDock origin.
