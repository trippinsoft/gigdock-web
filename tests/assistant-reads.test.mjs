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

test("validates compound model output and rejects write or unbounded plans", async () => {
  const {parseAssistantPlan} = await import("../src/lib/assistant-reads.ts");
  const valid = [
    {operation:"get_earnings",start:"2026-11-01",end:"2026-11-30"},
    {operation:"get_earnings",start:"2026-12-01",end:"2026-12-31"},
    {operation:"get_outstanding"},
  ];
  assert.deepEqual(parseAssistantPlan(JSON.stringify({plans:valid})).plans,valid);
  assert.equal(parseAssistantPlan('{"plans":[{"operation":"record_payment","amount":75}]}'),null);
  assert.equal(parseAssistantPlan('{"plans":[{"operation":"get_earnings","start":"2026-02-29"}]}'),null);
  assert.equal(parseAssistantPlan('{"plans":[{"operation":"list_gigs","owner_id":"someone"}]}'),null);
  assert.equal(parseAssistantPlan(JSON.stringify({plans:Array(5).fill(valid[0])})),null);
});

test("resolves best-month and worked-gig questions without batching", async () => {
  const { directAssistantRead } = await import("../src/lib/assistant-reads.ts");
  const { bestMonthAnswer } = await import("../src/lib/assistant-answer.ts");
  assert.deepEqual(directAssistantRead("What month did I make the most?", today), {
    operation: "get_best_month", start: "2026-01-01", end: "2026-12-31",
  });
  assert.deepEqual(directAssistantRead("How many gigs did I work this year?", today), {
    operation: "get_earnings", focus: "gigs", start: "2026-01-01", end: "2026-12-31",
  });
  assert.match(bestMonthAnswer([{date:"2026-11-01",gross:300},{date:"2026-12-01",gross:680}], "2026"), /December 2026 at \$680\.00/);
  assert.match(bestMonthAnswer([], "2026"), /No earnings/);
  assert.equal(directAssistantRead("How many gigs did I work and who owes me?", today), undefined);
});

test("lets Haiku choose wording while checking explicit dollar values", async () => {
  const { hasSupportedDollarAmounts } = await import("../src/lib/assistant-answer.ts");
  const facts = ["December 2026 was $680.00 gross.", "$1,500.00 outstanding."];
  assert.equal(hasSupportedDollarAmounts("**December:** $680 gross.", facts), true);
  assert.equal(hasSupportedDollarAmounts("USD 1500 remains due.", facts), true);
  assert.equal(hasSupportedDollarAmounts("December was your best month.", facts), true);
  assert.equal(hasSupportedDollarAmounts("Gross earned was $681.", facts), false);
  assert.equal(hasSupportedDollarAmounts("Gross earned was -$680.", facts), false);
});

test("routes requests for exact payments and follow-up dates to itemized receipts", async () => {
  const { directAssistantRead } = await import("../src/lib/assistant-reads.ts");
  const receipts = {operation:"list_payment_receipts",start:"2026-01-01",end:"2026-12-31"};
  assert.deepEqual(directAssistantRead("Show me the exact payments received and when in 2026",today),receipts);
  assert.deepEqual(directAssistantRead("When exactly?",today,{operation:"get_earnings",focus:"received",start:receipts.start,end:receipts.end}),receipts);
  assert.equal(directAssistantRead("How much did I receive total in 2026?",today),undefined);
});
