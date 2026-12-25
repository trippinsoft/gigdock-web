# Work locations for MCP

Apply sql/platform-mcp-locations.sql after platform-pilot-access and platform-freelance-billing. Verify public.gigs.location and public.gig_dates.location are nullable text fields. Run the migration transactionally. No grant is upgraded automatically.

Apply sql/platform-edit-solution-permissions.sql. Under External solution access, edit the existing grant to add locations:read and/or locations:write. Keep work:read and work_dates:read for ID lookup. Save and refresh tools if cached. The same token works until its original expiry on a server running this release.

* get_work_location takes work_id and optionally work_date_id. A blank or missing day override falls back to the gig address. A missing address returns null. Use source to distinguish day, gig and none.
* set_work_location takes work_id, target (gig or day), action (set or clear), and a fresh request_key. Include work_date_id only for day. Supply location only for set (1–500 characters). Confirm the target and change with the user. Reused keys fail without applying another write. A write-only token never receives address values.
* Example day override: `{"work_id":"<gig UUID>","work_date_id":"<date UUID>","target":"day","action":"set","location":"Studio B","request_key":"<unique key>"}`.

Run scripts/test-mcp-locations.mjs with Node 24 and @electric-sql/pglite installed locally (npm install --no-save --package-lock=false @electric-sql/pglite). Uses an in-memory fixture, the MCP handler, scope checks and migration. No live credentials required. Verify the same workflow against development before release.
