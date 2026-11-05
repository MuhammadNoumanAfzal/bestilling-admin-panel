import test from "node:test";
import assert from "node:assert/strict";
import { getApprovalDetailPath } from "./approvalRoutes.js";
test("profile change requests open vendor records instead of new-application review",()=>{
 assert.equal(getApprovalDetailPath({id:"change_12",vendorId:"9",type:"Profile change"}),"/vendors/9/manage");
 assert.equal(getApprovalDetailPath({id:"12",vendorId:"9",type:"Profile change"}),"/vendors/9/manage");
 assert.equal(getApprovalDetailPath({id:"12",vendorId:"9",type:"Vendor application"}),"/vendors/9/review");
 assert.equal(getApprovalDetailPath({}),"/vendors");
});
