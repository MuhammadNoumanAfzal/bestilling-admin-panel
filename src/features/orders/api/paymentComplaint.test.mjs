import test from 'node:test';import assert from 'node:assert/strict';
import {complaintDecisionInput} from './paymentComplaint.js';
test('admin decision uses only a server offered action and fresh revision, never browser amount',()=>{
 const review={id:'c1',revision:'p3',allowedDecisions:[{id:'refund-quote1',amount:'400'}]};
 const input=complaintDecisionInput('order-1',review,'refund-quote1','Valid admin reason','uuid');assert.deepEqual(input,{orderId:'order-1',decisionId:'refund-quote1',note:'Valid admin reason',expectedRevision:'p3',idempotencyKey:'uuid'});assert.equal('amount'in input,false);
 for(const args of [['',review,'refund-quote1','Valid admin reason','uuid'],['order-1',review,'forged','Valid admin reason','uuid'],['order-1',review,'refund-quote1','short','uuid'],['order-1',{...review,revision:null},'refund-quote1','Valid admin reason','uuid'],['order-1',review,'refund-quote1','Valid admin reason','']])assert.throws(()=>complaintDecisionInput(...args));
});
