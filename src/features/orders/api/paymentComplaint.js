export const VERSIONED_COMPLAINT_CAPABILITY=`query AdminPaymentCapabilities{paymentCapabilities{apiVersion supportsAdminComplaintResolution}}`;
export const COMPLAINT_CAPABILITY=`query AdminComplaintCapability{__schema{queryType{fields{name}} mutationType{fields{name}}}}`;
export const ADMIN_PAYMENT_COMPLAINT=`query AdminPaymentComplaint($orderId:ID!){adminOrderPaymentComplaint(orderId:$orderId){id revision status message capturePaused allowedDecisions{id label description amount currency}}}`;
export const RESOLVE_PAYMENT_COMPLAINT=`mutation ResolvePaymentComplaint($orderId:ID!,$decisionId:ID!,$note:String,$expectedRevision:String!,$idempotencyKey:String!){adminResolvePaymentComplaint(orderId:$orderId,decisionId:$decisionId,note:$note,expectedRevision:$expectedRevision,idempotencyKey:$idempotencyKey){success message}}`;
export function complaintDecisionInput(orderId,review,decisionId,reason,key){
 if(!orderId||!review?.id||!review.revision||!review.allowedDecisions?.some(row=>row.id===decisionId)||String(reason||'').trim().length<10||!key)throw new Error('Refresh the review, select an allowed decision and enter a reason.');
 return {orderId,decisionId,note:reason.trim(),expectedRevision:review.revision,idempotencyKey:key};
}
