import assert from "node:assert/strict";
import test from "node:test";
import { assistantIntent, paymentAmount, suggestedPaymentAmount, followingDate, workDateHours, workDateStatus } from "../src/lib/workspace-assistant.ts";

test("accepts the supported Workspace requests", () => {
  assert.equal(assistantIntent("Which gigs still owe me money?"), "outstanding");
  assert.equal(assistantIntent("Can you record a $75 payment for Friday's shoot?"), "payment");
  assert.equal(assistantIntent("Please create a collections solution"), "builder");
  assert.equal(assistantIntent("Update a work date"), "workDate");
  assert.equal(assistantIntent("Did I record a payment?"), "help");
  assert.equal(assistantIntent("Delete Friday's gig"), "help");
});

test("recognizes plain positive USD amounts without truncating cents or thousands", () => {
  assert.equal(suggestedPaymentAmount("Record a $75.50 payment"), "75.50");
  assert.equal(suggestedPaymentAmount("Record a $75.555 payment"), "");
  assert.equal(suggestedPaymentAmount("Record a $1,000 payment"), "");
  assert.equal(paymentAmount("75.50"), 75.5);
  for (const invalid of ["", "0", "-75", "1e2", "1,000", "75.555", "1000000000"]) {
    assert.equal(paymentAmount(invalid), null);
  }
});

test("validates work-date edits and daily search boundaries", () => {
  assert.equal(followingDate("2028-02-29"), "2028-03-01");
  assert.equal(followingDate("2026-12-31"), "2027-01-01");
  assert.equal(followingDate("2026-02-29"), null);
  assert.equal(workDateHours("0"), 0);
  assert.equal(workDateHours("7.25"), 7.25);
  assert.equal(workDateHours("24.01"), null);
  assert.equal(workDateStatus("worked"), true);
  assert.equal(workDateStatus("paid"), false);
});
