import test from "node:test";
import assert from "node:assert/strict";
import { mergeApprovalQueues } from "./approvalQueue.js";
test("includes new registrations and existing vendor profile changes once", () => {
 const result=mergeApprovalQueues({totalItems:3,items:[{id:"application",type:"New vendor"},{id:"profile",type:"Profile change"}]},{totalItems:2,items:[{id:"review",type:"Profile change"}]});
 assert.equal(result.total,5); assert.equal(result.items.length,3); assert.ok(result.items.every(item=>item.queueRecord));
});
test("uses totalItems rather than the limited preview length",()=>{
 assert.equal(mergeApprovalQueues({totalItems:130,items:[{id:"1"}]},{totalItems:4,items:[]}).total,134);
});
test("removed approvals reduce the total and duplicate preview rows are deduplicated",()=>{
 const result=mergeApprovalQueues({totalItems:1,items:[{id:"1"}]},{totalItems:0,items:[{id:"1"}]});assert.equal(result.total,1);assert.equal(result.items.length,1);
});
test("does not report missing queues as zero",()=>{assert.throws(()=>mergeApprovalQueues(null,{totalItems:0,items:[]}),/Unable to load/);});
