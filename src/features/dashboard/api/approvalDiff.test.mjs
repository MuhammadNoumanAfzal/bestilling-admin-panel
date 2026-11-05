import test from "node:test";
import assert from "node:assert/strict";
import { approvalChanges, normalizeProfileChangeDetail, APPROVAL_DETAIL_QUERY } from "./approvalDiff.js";
test("shows only requested changed fields, including cleared values",()=>{assert.deepEqual(approvalChanges({name:"Old",phone:"123",untouched:true},{name:"New",phone:""}),[{field:"name",currentValue:"Old",requestedValue:"New"},{field:"phone",currentValue:"123",requestedValue:""}]);});
test("handles scalar JSON and ignores object key order",()=>{assert.deepEqual(approvalChanges('{"a":{"x":1,"y":2}}',{a:{y:2,x:1}}),[]);assert.throws(()=>approvalChanges("bad JSON",{}),/Invalid/);});

test("uses exact changed-fields contract and fresh server permissions",()=>{
 assert.match(APPROVAL_DETAIL_QUERY,/adminVendorProfileChange\(approvalId: \$approvalId\)/);
 const detail=normalizeProfileChangeDetail({adminVendorProfileChange:{id:"change_12",canApprove:false,canReject:true,changes:[{field:"businessName",label:"Business name",currentValue:"Old",requestedValue:"New"}]}},"change_12");
 assert.equal(detail.canApprove,false);assert.equal(detail.canReject,true);assert.equal(detail.changes[0].label,"Business name");
 assert.throws(()=>normalizeProfileChangeDetail({adminVendorProfileChange:{id:"other",changes:[]}},"change_12"),/Invalid/);
 assert.throws(()=>normalizeProfileChangeDetail({adminVendorProfileChange:{id:"change_12",changes:null}},"change_12"),/Invalid/);
});
