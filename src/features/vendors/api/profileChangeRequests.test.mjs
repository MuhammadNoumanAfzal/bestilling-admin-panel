import test from 'node:test';
import assert from 'node:assert/strict';
import {loadProfileChangeRequests,attachProfileChangeRequests} from './profileChangeRequests.js';
test('loads full queue, excludes applications and decided requests, deduplicates',async()=>{
 let calls=0;
 const records=[{id:'change_1',vendorId:'14',type:'Profile change',status:'PENDING'},{id:'application_2',status:'PENDING'},{id:'change_3',status:'APPROVED'}];
 const result=await loadProfileChangeRequests(async(q,{limit})=>{calls++;return {pending:{totalItems:101,items:limit===100?[]:Array.from({length:101},(_,i)=>records[i%3])},reviewing:{totalItems:0,items:[]}};});
 assert.equal(calls,2);assert.deepEqual(result,[records[0]]);
});
test('matches global vendor IDs and preserves vendors without requests',()=>{
 const rows=attachProfileChangeRequests([{id:btoa('Vendor:14')},{id:'15'}],[{id:'change_1',vendorId:'14'}]);
 assert.equal(rows[0].profileChangeRequests.length,1);assert.equal(rows[1].profileChangeRequests.length,0);
});
test('reports truncated backend queues instead of hiding requests',async()=>{
 await assert.rejects(()=>loadProfileChangeRequests(async()=>({pending:{totalItems:5,items:[]},reviewing:{totalItems:0,items:[]}})),/incomplete/);
});
