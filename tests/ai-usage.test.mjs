import assert from "node:assert/strict";
import test from "node:test";
import { readGatewayUsage } from "../src/lib/ai-usage.ts";

test("usage retains reported zero values and represents missing data explicitly", () => {
  assert.deepEqual(readGatewayUsage({prompt_tokens:53,completion_tokens:0,prompt_tokens_details:{cached_tokens:12},cost:0.00004}),
    {p_input:53,p_output:0,p_cached:12,p_cost:0.00004});
  assert.deepEqual(readGatewayUsage({prompt_tokens:-4,completion_tokens:"20",cost:Infinity}),
    {p_input:null,p_output:null,p_cached:null,p_cost:null});
});
