import test from "node:test";
import assert from "node:assert/strict";
import { countUnreadSupportMessages } from "./supportUnreadCount.js";
test("sums messages across all pages rather than counting tickets or only page one",async()=>{
 const count=await countUnreadSupportMessages(async page=>page===1?{items:[{id:"a",unreadAdminCount:3},{id:"b",unreadAdminCount:0}],pageInfo:{hasNextPage:true}}:{items:[{id:"b",unreadAdminCount:0},{id:"c",unreadAdminCount:2}],pageInfo:{hasNextPage:false}});assert.equal(count,5);
});
test("read tickets contribute zero and empty inbox returns zero",async()=>{assert.equal(await countUnreadSupportMessages(async()=>({items:[],pageInfo:{hasNextPage:false}})),0);});
test("failure or nonadvancing pagination does not become zero",async()=>{
 await assert.rejects(countUnreadSupportMessages(async()=>{throw Error("Offline");}),/Offline/);
 await assert.rejects(countUnreadSupportMessages(async()=>({items:[{id:"a",unreadAdminCount:1}],pageInfo:{hasNextPage:true}})),/did not advance/);
});
