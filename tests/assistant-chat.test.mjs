import assert from "node:assert/strict";
import test from "node:test";
import { runWorkChat, parseWorkQuery, presentWorkRows } from "../src/lib/assistant-chat.ts";

test("an exclusion changes the filtered records and total together", () => {
  const q = parseWorkQuery('{"dataset":"worked_gigs","start":"2026-01-01","end":"2026-12-31","view":"summary","exclude":"earliest"}');
  assert.ok(q);
  const rows = [{title:"Lakeview",date:"2026-12-05",gross:200},{title:"Pine",date:"2026-11-19",gross:300},{title:"Harbor",date:"2026-12-03",gross:480}];
  const result = presentWorkRows(rows,q);
  assert.equal(result.count,2);
  assert.equal(result.totals.gross,680);
  assert.equal(result.excluded.title,"Pine");
  assert.match(presentWorkRows([...rows,{title:"Same day",date:"2026-11-19",gross:1}],q).error,/More than one/);
});

test("the same selection and summary work on expenses and receipts", () => {
  const q = parseWorkQuery('{"dataset":"expenses","view":"summary","exclude":"latest"}');
  assert.ok(q);
  assert.deepEqual(presentWorkRows([{date:"2026-01-05",amount:7.15},{date:"2026-01-08",amount:10}],q).totals,{amount:7.15});
  assert.equal(parseWorkQuery('{"dataset":"payments","sql":"select *"}'),null);
  assert.equal(parseWorkQuery('{"dataset":"payments","start":"2026-02-30"}'),null);
  assert.equal(parseWorkQuery('{"dataset":"payments","user_id":"another-user"}'),null);
  assert.equal(parseWorkQuery('{"dataset":"delete_gig"}'),null);
});

test("Haiku can make a follow-up read and its final response is returned verbatim", async () => {
  const { runWorkChat } = await import("../src/lib/assistant-chat.ts");
  const chosen = [];
  const reply = "**$680 gross across two gigs.** I excluded Pine Street Event.";
  const result = await runWorkChat([{role:"user",content:"Summarize my gigs minus the first one"}], async (messages) => {
    if (messages.length === 1) return {message:{role:"assistant",content:null,tool_calls:[
      {type:"function",id:"a",function:{name:"read_work_data",arguments:'{"dataset":"worked_gigs","start":"2026-01-01","end":"2026-12-31"}'}}
    ]}};
    if (messages.length === 3) {
      assert.equal(JSON.parse(messages.at(-1).content).count,3);
      return {message:{role:"assistant",content:null,tool_calls:[
        {type:"function",id:"b",function:{name:"read_work_data",arguments:'{"dataset":"worked_gigs","start":"2026-01-01","end":"2026-12-31","exclude":"earliest","view":"summary"}'}}
      ]}};
    }
    assert.equal(JSON.parse(messages.at(-1).content).totals.gross,680);
    return {message:{role:"assistant",content:reply}};
  }, async q => {
    chosen.push(q);
    return presentWorkRows([{title:"Pine Street Event",date:"2026-11-19",gross:300},
      {title:"Harbor",date:"2026-12-03",gross:480},{title:"Lakeview",date:"2026-12-05",gross:200}],q);
  });
  assert.equal(chosen.length,2);
  assert.deepEqual(result,{answer:reply});
});

test("draft tools accept only reviewable fields and return the model's reply", async () => {
  const { parseGigProposal, gigDraftReady } = await import("../src/lib/assistant-gig-draft.ts");
  const { runWorkChat } = await import("../src/lib/assistant-chat.ts");
  const request = '{"title":"New Gig","payType":"dayRate","rate":200}';
  assert.equal(parseGigProposal('{"projectId":"untrusted-id"}'), null);
  assert.equal(parseGigProposal('{"date":"2026-02-29"}'), null);
  assert.equal(parseGigProposal('{"rate":200.001}'), null);
  assert.equal(gigDraftReady(parseGigProposal(request)), false);
  assert.equal(gigDraftReady({ ...parseGigProposal(request), date:"2026-12-15" }), true);
  const result = await runWorkChat([{role:"user",content:"Add a new gig at 200 per day"}], async messages => {
    if (messages.length === 1) return {message:{role:"assistant",content:null,tool_calls:[
      {type:"function",id:"draft",function:{name:"draft_new_gig",arguments:request}}
    ]}};
    assert.equal(JSON.parse(messages.at(-1).content).saved, false);
    return {message:{role:"assistant",content:"What is the first work date?"}};
  }, async () => assert.fail("Expected a draft request"), async args => ({draft:parseGigProposal(args),saved:false}));
  assert.deepEqual(result,{answer:"What is the first work date?"});
});

test("project time accepts a partial draft and asks for review without writing", async () => {
  const { runWorkChat } = await import("../src/lib/assistant-chat.ts");
  const { parseProjectTime } = await import("../src/lib/assistant-project-time.ts");
  assert.equal(parseProjectTime('{"minutes":1.25}'), null);
  assert.equal(parseProjectTime('{"date":"2027-02-29"}'), null);
  assert.equal(parseProjectTime('{"saved":true}'), null);
  const result = await runWorkChat([{role:"user",content:"Make it 45 minutes and nonbillable"}], async messages => {
    if (messages.length === 1) return {message:{role:"assistant",content:null,tool_calls:[
      {id:"project-time",type:"function",function:{name:"draft_project_time",arguments:'{"minutes":45,"billable":false}'}}
    ]}};
    assert.deepEqual(JSON.parse(messages.at(-1).content),{draft:{minutes:45,billable:false},saved:false});
    return {message:{role:"assistant",content:"Review the updated entry."}};
  }, async () => assert.fail("Unexpected read"), async () => assert.fail("Unexpected gig draft"), async args => ({
    draft:parseProjectTime(args),saved:false,
  }));
  assert.deepEqual(result,{answer:"Review the updated entry."});
});

test("natural gig hours requests produce a review without executing a write", async () => {
  const details = { work_id: "12345678-1234-1234-1234-123456789abc", date: "2026-12-01", hours: 4 };
  const result = await runWorkChat([{role:"user",content:"Please record those hours"}],
    async () => ({message:{tool_calls:[{function:{name:"review_gig_hours",arguments:JSON.stringify(details)}}]}}),
    () => assert.fail("unexpected query"));
  assert.deepEqual(result.gigHours, details);
});
