# Aperture Ledger

A local assignment and collections dashboard for a freelance photographer. Open Assignments, select a job, and view gross earned, payments received, and the remaining balance. Record a receipt on the collections screen to see its ID and refreshed totals.

## Run locally

Use Node.js 20 or newer and a GigDock account. Grant `work:read` and `financials:read` to view assignments and balances. Grant `work:write` to create assignments, `work_dates:write` to add or update dates, and `payments:write` to record receipts. Set `GIGDOCK_SOLUTION_TOKEN` in your local shell or secret manager before launching. Keep it out of source files and browser URLs.

```sh
GIGDOCK_ORIGIN=http://127.0.0.1:3000 node examples/photographer-collections/server.mjs
```

Open [Aperture Ledger](http://127.0.0.1:4317). Set `PORT` to change the local port. The app binds to IPv4 loopback.

## Verify the workflow

1. Create an assignment with a booked date and $50 hourly rate in a test account. Verify that it appears in Gig Tracker and Work Calendar. Set the date to Worked and enter four hours. Financial Insights and Aperture Ledger should both show $200 earned.
2. Enter a test receipt date and gross amount. Confirm that the receipt ID appears and that payments received and outstanding reflect the receipt.
3. Re-submit the same original form payload to confirm GigDock returns the same receipt ID and the balance changes once. The form generates a request key and reuses it for retries of that submission.
4. Revoke the solution token in GigDock. Submit a work-date edit from a tab that was open before revocation. Confirm that the app reports access denied and the saved hours and earnings remain unchanged.

The app fetches the public `GET /api/platform/v1` manifest and resolves the operation paths for `list_work`, `create_work`, `set_work_date`, `get_work_financials`, and `record_payment` from it. It sends the bearer token only in server-side requests to the configured GigDock origin.
