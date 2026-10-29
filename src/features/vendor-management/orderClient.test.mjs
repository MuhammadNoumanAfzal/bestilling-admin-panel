import test from "node:test";
import assert from "node:assert/strict";
import { createOrderManagementApi, deliveryParts, filterOrders, orderStatusLabel, adjustmentAllowed } from "./orderClient.js";
const order = { id:"o1", vendor:{id:"v1"}, status:"ACCEPTED", amount:{total:"100"} };
const source = { id:"o1", vendor:{id:"v1"}, canModify:true, items:[{id:"i1",product:{id:"m1",vendor:{id:"v1"},menuItems:{edges:[{node:{id:"d1"}}]}}}] };
const change = {orderItemId:"i1",removedMenuItemId:"d1",replacementMenuId:"m2",replacementMenuItemId:"d2",quantity:1};
const input = {reason:"ITEM_UNAVAILABLE",vendorNote:"Customer contacted",idempotencyKey:"key-1",includedDishReplacements:[change]};
function fixture(overrides = {}) {
  const calls=[];
  const api=createOrderManagementApi(async(query,variables)=>{
    calls.push({query,variables});
    if(query.includes("query ManagedOrderDetail")) return {adminOrder:overrides.order || order};
    if(query.includes("query ManagedAdjustmentOrder")) return {vendorOrder:overrides.source || source};
    return {createVendorOrderAdjustment:overrides.payload || {success:true,adjustment:{id:"a1",status:"PENDING"}}};
  },{detail:async()=>overrides.menu || {id:"m2",vendor:{id:"v1"},menuStatus:"active",menuItems:[{id:"d2"}]}});
  return {api,calls};
}
test("order detail and raw source reject foreign vendors before exposing a screen",async()=>{
  for(const method of ["detail","source"]){const {api}=fixture({order:{...order,vendor:{id:"v2"}},source:{...source,vendor:{id:"v2"}}});await assert.rejects(api[method]("o1","v1"),/does not belong/);}
});
test("adjustment rechecks order state and blocks pending changes and fulfilled orders",async()=>{
  for(const current of [{...order,status:"DELIVERED"},{...order,hasPendingVendorAdjustment:true},{...order,hasPendingModificationRequest:true}]){const {api,calls}=fixture({order:current});await assert.rejects(api.adjust("o1","v1",input),/no longer be adjusted/);assert.equal(calls.length,1);}
});
test("adjustments reject foreign original dishes and repeated dish replacements",async()=>{
  for(const replacements of [[{...change,removedMenuItemId:"foreign"}],[change,change]]){const {api,calls}=fixture();await assert.rejects(api.adjust("o1","v1",{...input,includedDishReplacements:replacements}),/does not belong/);assert.equal(calls.some(call=>call.query.includes("mutation")),false);}
});
test("replacement must be published, owned by the vendor and contain the selected dish",async()=>{
  for(const menu of [{vendor:{id:"v2"},menuStatus:"active",menuItems:[{id:"d2"}]},{vendor:{id:"v1"},menuStatus:"draft",menuItems:[{id:"d2"}]},{vendor:{id:"v1"},menuStatus:"active",menuItems:[{id:"other"}]}]){const {api,calls}=fixture({menu});await assert.rejects(api.adjust("o1","v1",input));assert.equal(calls.length,2);}
});
test("successful adjustment preserves idempotency and whitelists fields instead of accepting price or delivery edits",async()=>{
  const {api,calls}=fixture();await api.adjust("o1","v1",{...input,orderId:"foreign",newTotal:"0",proposedGuestCount:999,proposedCity:"Elsewhere"});
  const sent=calls.at(-1).variables.input;
  assert.equal(sent.orderId,"o1");assert.equal(sent.idempotencyKey,"key-1");assert.deepEqual(sent.includedDishReplacements,[change]);assert.deepEqual(sent.removedItemsJson,[]);
  for(const field of ["newTotal","proposedGuestCount","proposedCity"])assert.equal(Object.hasOwn(sent,field),false);
});
test("server adjustment failures remain errors and never become a local success",async()=>{
  const {api}=fixture({payload:{success:false,errors:[{message:"Admin adjustments are not permitted"}]}});await assert.rejects(api.adjust("o1","v1",input),/not permitted/);
});
test("order list validates every vendor when enriching real invoice references",async()=>{
  const api=createOrderManagementApi(async()=>({adminOrders:{items:[{id:"o1",vendor:{id:"foreign"},orderNumber:"INV-1"}],pageInfo:{page:1,hasNextPage:false}}}),{orders:async()=>({items:[{id:"o1"}],pageInfo:{hasNextPage:false}})});
  await assert.rejects(api.list("v1"),/does not belong/);
});
test("order tabs reflect pending requests and date filters use delivery dates",()=>{
  const rows=[{status:"PENDING",deliveryDate:"2026-10-28"},{status:"ACCEPTED",deliveryDate:"2026-10-30"},{status:"ACCEPTED",hasPendingVendorAdjustment:true,deliveryDate:"2026-10-27"}];
  assert.equal(orderStatusLabel(rows[2]),"Modified");assert.equal(adjustmentAllowed(rows[2]),false);
  assert.equal(filterOrders(rows,"All","today",new Date(2026,9,28)).length,1);
  assert.equal(filterOrders(rows,"All","week",new Date(2026,9,28)).length,2);
  assert.equal(filterOrders(rows,"Modified","all").length,1);
  assert.equal(filterOrders(rows,"Pending","all").length,1);
});
test("vendor order list uses one direct query with ready-to-display rows, not per-order enrichment",async()=>{
  const requests=[],progress=[];
  const api=createOrderManagementApi(async(query,variables)=>{requests.push({query,variables});return{adminOrders:{items:[{id:"o1",orderNumber:"INV-1",vendor:{id:"v1"},status:"ACCEPTED",eventType:"Tapas",guestCount:12,customer:{fullName:"Customer"},delivery:{scheduledAt:"2026-10-31T09:00:00Z"},actions:{canCancel:true}}],pageInfo:{page:1,totalPages:1,totalItems:1,hasNextPage:false}}};},{orders:()=>assert.fail("No separate vendor order page expected")});
  const rows=await api.list("v1",{onProgress:(rows,state)=>progress.push({rows,state})});
  assert.equal(requests.length,1);assert.match(requests[0].query,/adminOrders\(input:/);assert.equal(requests[0].variables.input.vendorId,"v1");
  assert.equal(rows[0].customerName,"Customer");assert.equal(rows[0].event,"Tapas");assert.equal(rows[0].guests,12);assert.equal(rows[0].deliveryDate,"2026-10-31");assert.equal(rows[0].deliveryTime,"10:00:00");
  assert.equal(progress[0].state.loading,false);
});
test("first order page is published before remaining pages finish",async()=>{
  const events=[];
  const api=createOrderManagementApi(async(_query,variables)=>{const page=variables.input.page;events.push("request-"+page);return{adminOrders:{items:[{id:"o"+page,vendor:{id:"v1"}}],pageInfo:{page,totalPages:2,totalItems:2,hasNextPage:page===1}}};},{});
  const rows=await api.list("v1",{onProgress:(rows,state)=>events.push("render-"+rows.length+"-"+state.loading)});
  assert.deepEqual(events,["request-1","render-1-true","request-2","render-2-false"]);assert.equal(rows.length,2);
});
test("leaving Orders stops additional pagination requests",async()=>{
  let calls=0,cancelled=false;const api=createOrderManagementApi(async()=>{calls++;return{adminOrders:{items:[{id:"o1",vendor:{id:"v1"}}],pageInfo:{page:1,totalPages:3,hasNextPage:true}}};},{});
  await api.list("v1",{isCancelled:()=>cancelled,onProgress:()=>{cancelled=true;}});assert.equal(calls,1);
});
test("repeated or malformed order pagination fails instead of looping indefinitely",async()=>{
  let calls=0;const api=createOrderManagementApi(async()=>{calls++;return{adminOrders:{items:[{id:"o1",vendor:{id:"v1"}}],pageInfo:{page:1,totalPages:2,hasNextPage:true}}};},{});
  await assert.rejects(api.list("v1"),/pagination did not advance/);assert.equal(calls,2);
});
test("delivery date and time are shown in the vendor timezone",()=>{
  assert.deepEqual(deliveryParts("2026-10-31T23:30:00Z"),{deliveryDate:"2026-11-01",deliveryTime:"00:30:00"});
  assert.deepEqual(deliveryParts(null),{deliveryDate:"",deliveryTime:""});
});
