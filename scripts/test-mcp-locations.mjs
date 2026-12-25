import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { stripTypeScriptTypes } from "node:module";
const file = (path) => readFileSync(path, "utf8");
const asModule = (ts) =>
  "data:text/javascript;base64," +
  Buffer.from(stripTypeScriptTypes(ts)).toString("base64");
const route = file("src/app/api/platform/v1/mcp/route.ts")
  .replace(
    "@/lib/oauth",
    asModule(
      "export function createSupabaseAnon(){return {rpc:globalThis.rpc}}",
    ),
  )
  .replace(
    "@/lib/platform-operations",
    asModule(file("src/lib/platform-operations.ts")),
  );
const { POST } = await import(asModule(route));
const db = new PGlite({ extensions: { pgcrypto } });
try {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth; CREATE SCHEMA platform; CREATE SCHEMA extensions;
CREATE EXTENSION pgcrypto SCHEMA extensions;
CREATE TABLE auth.users(id uuid primary key);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT current_setting('test.actor')::uuid $$;
CREATE TABLE gigs(id uuid PRIMARY KEY,user_id uuid,active boolean DEFAULT true,deleted_at timestamp,location text);
CREATE TABLE gig_dates(id uuid PRIMARY KEY,gig_id uuid,user_id uuid,deleted_at timestamp,location text);
`);
  await db.exec(
    file("sql/platform-solution-grants.sql").split(
      "CREATE FUNCTION public.platform_grant_solution",
    )[0],
  );
  await db.exec(file("sql/platform-pilot-access.sql").split("ALTER POLICY")[0]);
  await db.exec(file("sql/platform-mcp-locations.sql"));
  const [a, b, g, h, d, z] = Array.from({ length: 6 }, () =>
    crypto.randomUUID(),
  );
  await db.exec(`set test.actor='${a}';insert into auth.users values ('${a}'),('${b}');insert into platform.pilot_accounts values ('${a}');
insert into gigs(id,user_id) values ('${g}','${a}'),('${h}','${b}');insert into gig_dates values ('${d}','${g}','${a}'),('${z}','${h}','${b}');`);
  async function grant(scope) {
    return (
      await db.query(
        "select access_token from platform_grant_solution('test',array[$1::text])",
        [scope],
      )
    ).rows[0].access_token;
  }
  const read = await grant("locations:read"),
    write = await grant("locations:write"),
    legacy = await grant("work:read");
  await db.exec("set role anon");
  globalThis.rpc = async (name, args) => {
    const keys = Object.keys(args);
    try {
      return {
        data: (
          await db.query(
            "select public." +
              name +
              "(" +
              keys.map((k, i) => k + "=> $" + (i + 1)).join(",") +
              ") as data",
            Object.values(args),
          )
        ).rows[0].data,
      };
    } catch (error) {
      if (!["42501", "23505"].includes(error.code)) throw error;
      return { error };
    }
  };
  async function call(t, name, input) {
    let r = await POST(
      new Request("https://local/mcp", {
        method: "POST",
        headers: { authorization: "Bearer " + t },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: name ? "tools/call" : "tools/list",
          params: { name, arguments: input },
        }),
      }),
    );
    let j = await r.json();
    return j.result ?? j.error;
  }
  const get = "get_work_location",
    set = "set_work_location",
    base = { work_id: g },
    day = { ...base, work_date_id: d };
  const put = (v, loc) => ({
    ...v,
    action: loc ? "set" : "clear",
    location: loc,
    target: v.work_date_id ? "day" : "gig",
    request_key: crypto.randomUUID(),
  });
  for (let [t, expected] of [
    [read, get],
    [write, set],
    [legacy, "list_work"],
  ])
    assert.deepEqual(
      (await call(t)).tools.map((x) => x.name),
      [expected],
    );
  for (let [t, name, args] of [
    [legacy, get, base],
    [read, set, put(base, "X")],
    [write, get, base],
    [read, get, { work_id: h }],
    [write, set, put({ work_id: h }, "X")],
    [read, get, { ...base, work_date_id: z }],
    [write, set, put({ ...base, work_date_id: z }, "X")],
  ])
    assert.ok((await call(t, name, args)).isError);
  const verify = async (v, expected) =>
    assert.equal(
      (await call(read, get, v)).structuredContent.data.effective_location,
      expected,
    );
  await verify(day, null);
  let first = put(base, "Default");
  await call(write, set, first);
  await verify(day, "Default");
  await call(write, set, put(day, "Studio"));
  await verify(day, "Studio");
  await verify(base, "Default");
  await call(write, set, put(day));
  await verify(day, "Default");
  await call(write, set, put(base));
  await verify(day, null);
  assert.ok((await call(write, set, first)).isError);
  assert.equal(
    (await call(write, set, { ...first, target: "day" })).code,
    -32602,
  );
  await db.exec(
    "reset role;update platform.solution_grants set revoked_at=now();set role anon",
  );
  assert.ok((await call(read, get, day)).isError);
  console.log("MCP + PostgreSQL tests passed");
} catch (e) {
  console.error(e.message, e.code, e.stack.slice(0, 280));
  process.exitCode = 1;
} finally {
  await db.close();
}
