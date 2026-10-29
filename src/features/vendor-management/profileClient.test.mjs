import test from "node:test";
import assert from "node:assert/strict";
import {createProfileApi} from "./profileClient.js";
const initial={name:"Vendor",email:"vendor@example.com",contact:"12345678",postCode:"0123",businessAddress:"Main road 1",businessDescription:"About",taxId:"123456789"};
test("payout reads explicitly target the selected vendor and reject foreign profiles",async()=>{
  let variables;const api=createProfileApi(async(_query,values)=>{variables=values;return{adminVendorPayoutProfile:{id:"p1",vendorId:"other"}};},{});
  await assert.rejects(api.payout("v1"),/do not belong/);assert.deepEqual(variables,{vendorId:"v1"});
});
test("bank save uses explicit vendorId, preserves international fields and cannot self-verify",async()=>{
  let variables;const api=createProfileApi(async(_query,values)=>{variables=values;return{upsertVendorPayoutProfile:{success:true,payoutProfile:{id:"p1",vendorId:"v1"}}};},{});
  await api.savePayout("v1",{accountHolderName:" Vendor AS ",bankName:"Bank",accountNumber:"12345678901",vendorId:"other",bankDetailsVerified:true},{iban:"NO123",swiftBic:"BANKNO",country:"Norway",verificationStatus:"VERIFIED"});
  assert.equal(variables.input.vendorId,"v1");assert.equal(variables.input.iban,"NO123");assert.equal(variables.input.accountHolderName,"Vendor AS");
  assert.equal(Object.hasOwn(variables.input,"bankDetailsVerified"),false);assert.equal(Object.hasOwn(variables.input,"verificationStatus"),false);
});
test("missing account details stop before sending a bank mutation",async()=>{
  let calls=0;const api=createProfileApi(async()=>{calls++;},{});await assert.rejects(api.savePayout("v1",{accountHolderName:"Vendor",bankName:"",accountNumber:""},null),/account number/);assert.equal(calls,0);
});
test("contact-only edits preserve other business settings and four-digit postal codes",async()=>{
  const calls=[];const api=createProfileApi(()=>{}, {profile:async(...args)=>{calls.push(args);return{success:true};},targeted:async()=>{throw new Error("Unchanged details must not be saved");}});
  await api.business("v1",{...initial,name:"Renamed"},initial,{},"Admin correction");assert.equal(calls[0][0].id,"v1");assert.equal(calls[0][0].postCode,123);assert.equal(calls[0][0].name,"Renamed");assert.equal(calls[0][2],"Admin correction");
});
test("address and company edits use a vendor-targeted business mutation",async()=>{
  let args;const api=createProfileApi(()=>{},{targeted:async(...values)=>{args=values;return{success:true};},profile:async()=>{throw new Error("Unchanged contacts must not be saved");}});
  await api.business("v1",{...initial,businessDescription:"Updated"},initial,{mutations:{}},"Updated profile");assert.equal(args[0],"business");assert.equal(args[1],"v1");assert.equal(args[2].businessDescription,"Updated");assert.equal(args[4],"Updated profile");
});
test("partial profile updates report the partial failure instead of a false success",async()=>{
  const api=createProfileApi(()=>{},{targeted:async()=>({success:true}),profile:async()=>{throw new Error("Contact update failed");}});
  await assert.rejects(api.business("v1",{...initial,name:"New",businessAddress:"New street"},initial,{},"Correction"),/Some business details were saved/);
});
test("invalid postcodes are rejected before any business mutation",async()=>{
  const api=createProfileApi(()=>{},{targeted:async()=>{assert.fail("No write expected");},profile:async()=>{assert.fail("No write expected");}});await assert.rejects(api.business("v1",{...initial,postCode:"123"},initial,{},"Correction"),/four-digit/);
});