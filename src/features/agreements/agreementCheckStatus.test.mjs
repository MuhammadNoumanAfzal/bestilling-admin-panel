import test from 'node:test';
import assert from 'node:assert/strict';
import {agreementCheckStatus as status} from './agreementCheckStatus.js';
test('unsigned status uses scoped verification fields instead of legacy booleans',()=>{
 const a={checks:{emailVerified:true,documentIntegrityValid:true,signingOtpStatus:'NOT_REQUESTED',originalDocumentIntegrityStatus:'VALID',signedDocumentIntegrityStatus:'NOT_SIGNED'}};
 assert.equal(status(a,'signingOtpStatus'),'Not requested');
 assert.equal(status(a,'originalDocumentIntegrityStatus'),'Passed');
 assert.equal(status(a,'signedDocumentIntegrityStatus'),'Not signed yet');
});
test('OTP stages, integrity failures and missing values remain distinct',()=>{
 for(const [value,label] of Object.entries({PENDING:'Awaiting code verification',VERIFIED:'Passed',EXPIRED:'Expired'}))assert.equal(status({checks:{signingOtpStatus:value}},'signingOtpStatus'),label);
 assert.equal(status({checks:{signedDocumentIntegrityStatus:'INVALID'}},'signedDocumentIntegrityStatus'),'Failed');
 assert.equal(status({checks:{}},'signingOtpStatus'),'Not verified');
 assert.equal(status({checks:{companyFound:false,checkedAt:'2026-11-18'}},'companyFound'),'Failed');
});
