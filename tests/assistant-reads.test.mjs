import assert from "node:assert/strict";
import test from "node:test";
import { planAssistantRead } from "../src/lib/assistant-reads.ts";

const today = new Date(2026, 11, 8);

test("compares two periods and carries the query into a follow-up", () => {
  const plans = planAssistantRead("Compare earnings this month vs last month", undefined, today);
  assert.deepEqual(plans, [
    { operation: "get_earnings", start: "2026-12-01", end: "2026-12-31" },
    { operation: "get_earnings", start: "2026-11-01", end: "2026-11-30" },
  ]);
  assert.equal(planAssistantRead("What about last year?", plans[0], today)[0].start, "2025-01-01");
});

test("looks up companies, filtered gig lists and outstanding amounts", () => {
  assert.deepEqual(planAssistantRead('How much did I earn from "December Films" last year?', undefined, today)[0], {
    operation: "get_earnings_by_company", company: "December Films", start: "2025-01-01", end: "2025-12-31",
  });
  assert.equal(planAssistantRead("List gigs missing dates", undefined, today)[0].filter, "missing_dates");
  assert.equal(planAssistantRead("Find gigs matching Studio", undefined, today)[0].search, "Studio");
  assert.equal(planAssistantRead("Which gigs still owe me money?", undefined, today)[0].operation, "get_outstanding");
  assert.deepEqual(planAssistantRead("Delete everything", undefined, today), []);
});
