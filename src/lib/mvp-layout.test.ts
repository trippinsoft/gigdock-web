import {test} from "node:test";
import assert from "node:assert/strict";
import { solutionListings, widgets, workspaceLayout } from "./solution-listings";

test("thirteen independent keys and seven widgets, legacy Pay Checker stays outside catalog",()=>{
  assert.equal(new Set(solutionListings.map(t=>t.key)).size,13);
  assert.equal(new Set(solutionListings.map(t=>t.slug)).size,13);
  assert.equal(widgets.length,7);
  assert(!workspaceLayout([{solution_key:"pay-checker",enabled:true,display_order:null}],false).visible.some(w=>w.owner==="extrajobs"));
});
test("reordering or hiding does not erase widget preferences or disable other tools",()=>{
  const prefs = [
    {solution_key:"invoices",enabled:true,display_order:0},
    {solution_key:"widget-money",enabled:true,display_order:0},
    {solution_key:"widget-insight",enabled:false,display_order:1},
    {solution_key:"insights",enabled:false,display_order:null},
    {solution_key:"gigs",enabled:false,display_order:null},
  ];
  const layout=workspaceLayout(prefs,true);
  assert.equal(layout.tools[0].key,"invoices");
  assert(!layout.visible.some(w=>w.owner==="insights" || w.owner==="gigs"));
  assert(layout.visible.some(w=>w.owner==="calendar"));
  prefs[3].enabled=true;
  const restored=workspaceLayout(prefs,true);
  assert.equal(restored.visible[0].key,"widget-money");
  assert(!restored.visible.some(w=>w.key==="widget-insight"));
  assert(restored.tools.find(t=>t.key==="time")?.enabled);
});

test("ExtraJobs uses the legacy connection only until a tool preference exists",()=>{
  for(const connected of [false,true]){
    assert.equal(workspaceLayout([],connected).extraJobsEnabled,connected);
    for(const enabled of [false,true]){
      const prefs=[{solution_key:"extrajobs",enabled,display_order:null}];
      const layout=workspaceLayout(prefs,connected);
      assert.equal(layout.extraJobsEnabled,enabled);
      assert.equal(layout.visible.some(w=>w.owner==="extrajobs"),enabled);
      const hidden=workspaceLayout([...prefs,{solution_key:"widget-opportunities",enabled:false,display_order:null}],connected);
      assert.equal(hidden.extraJobsEnabled,enabled);
      assert(!hidden.visible.some(w=>w.owner==="extrajobs"));
    }
  }
});
