# Platform verification

Use the existing `platform-development` Supabase project `ztktayggiadnnbxbrigw`. The SQL files under `sql/tests` use fictional users and run inside rollback transactions. Apply the development migrations in ledger order before running them.

The live integration scripts share one fictional fixture. On an isolated branch, generate a password in your shell, set it as `GIGDOCK_TEST_PASSWORD`, and run `sql/tests/platform-http-fixture.psql` with your development database connection. The setup prints a one-time token and work ID. Set those values as `GIGDOCK_TEST_TOKEN` and `GIGDOCK_TEST_WORK_ID`. Set `GIGDOCK_TEST_PUBLISHABLE_KEY` to the development publishable key and `GIGDOCK_TEST_ORIGIN` to `http://127.0.0.1:3000`.

1. Start the GigDock app with the development Supabase URL and publishable key.
2. Run `node scripts/test-platform-http.mjs` to exercise operation discovery, idempotent payment concurrency and scoped MCP.
3. Run `node scripts/test-platform-oauth.mjs` and `node scripts/test-platform-storage.mjs`. These use the confirmed fictional auth account. The Storage script removes its fixture files.
4. Start the independent photographer example on port 4317 with the same token as `GIGDOCK_SOLUTION_TOKEN` and the GigDock origin as `GIGDOCK_ORIGIN`.
5. Run `node scripts/test-platform-solutions.mjs` to test the four authenticated GigDock views and the photographer workflow. Run this last. It adds a second payment and revokes the token.

Use `NODE_USE_ENV_PROXY=1` on runtimes that require an HTTP proxy for Node, such as the Cloud preview environment. Scripts must use the development fixture. Production customer data is outside these tests.
