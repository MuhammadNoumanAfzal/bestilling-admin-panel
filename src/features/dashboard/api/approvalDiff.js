function asObject(value) {
 if (typeof value === "string") { try { value=JSON.parse(value); } catch { throw Error("Invalid approval values."); } }
 if (!value || typeof value !== "object" || Array.isArray(value)) return {};
 return value;
}
function stable(value) { if(Array.isArray(value))return value.map(stable);if(value && typeof value==="object")return Object.fromEntries(Object.keys(value).sort().map(key=>[key,stable(value[key])]));return value; }
export function approvalChanges(current, requested) {
 const before=asObject(current), after=asObject(requested);
 return Object.keys(after).filter(field=>JSON.stringify(stable(before[field]))!==JSON.stringify(stable(after[field]))).map(field=>({field,currentValue:before[field],requestedValue:after[field]}));
}
export const APPROVAL_DETAIL_QUERY = `query GetVendorProfileChange($approvalId: ID!) {
  adminVendorProfileChange(approvalId: $approvalId) {
    id vendorId vendorName status submittedAt canApprove canReject
    changes { field label currentValue requestedValue }
  }
}`;

export function normalizeProfileChangeDetail(data, approvalId) {
 const detail=data?.adminVendorProfileChange;
 if (!detail || String(detail.id)!==String(approvalId) || !Array.isArray(detail.changes) || detail.changes.some(change=>!change?.field)) throw Error("Invalid profile-change detail.");
 return {...detail,canApprove:detail.canApprove===true,canReject:detail.canReject===true};
}
