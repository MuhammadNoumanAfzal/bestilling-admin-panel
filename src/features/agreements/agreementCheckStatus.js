export function agreementCheckStatus(agreement, key) {
 const checks = agreement?.checks || {};
 const statuses = {
  signingOtpStatus: {NOT_REQUESTED:'Not requested',PENDING:'Awaiting code verification',VERIFIED:'Passed',EXPIRED:'Expired'},
  originalDocumentIntegrityStatus: {NOT_CHECKED:'Not checked',VALID:'Passed',INVALID:'Failed'},
  signedDocumentIntegrityStatus: {NOT_SIGNED:'Not signed yet',NOT_CHECKED:'Not checked',VALID:'Passed',INVALID:'Failed'},
 };
 if (statuses[key]) return statuses[key][checks[key]] || 'Not verified';
 if (checks[key] === true) return 'Passed';
 if (checks[key] === false && checks.checkedAt) return 'Failed';
 return 'Not verified';
}
