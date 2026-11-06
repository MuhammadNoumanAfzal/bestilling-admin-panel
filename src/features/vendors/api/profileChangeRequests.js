export const PROFILE_CHANGE_TAB = "Profile change requests";
const QUERY = `query VendorProfileRequestQueue($limit: Int!) {
 pending: adminPendingVendorApprovals(input: {status: PENDING, limit: $limit}) { totalItems items { id vendorId vendorName type status submittedAt canApprove canReject } }
 reviewing: adminPendingVendorApprovals(input: {status: REVIEWING, limit: $limit}) { totalItems items { id vendorId vendorName type status submittedAt canApprove canReject } }
}`;
export async function loadProfileChangeRequests(request) {
 let limit=100;
 for (;;) {
  const data=await request(QUERY,{limit});
  const queues=[data.pending,data.reviewing];
  if(queues.some(q=>!q || !Array.isArray(q.items) || !Number.isInteger(q.totalItems) || q.totalItems<0)) throw new Error("Unable to load profile change requests.");
  const required=Math.max(...queues.map(q=>q.totalItems));
  if(queues.some(q=>q.items.length<q.totalItems)) {
   if(required<=limit) throw new Error("The approval service returned an incomplete request list.");
   limit=required; continue;
  }
  return [...new Map(queues.flatMap(q=>q.items).filter(item=>
   (String(item.id).startsWith("change_") || String(item.type).toLowerCase()==="profile change") &&
   ["PENDING","REVIEWING"].includes(String(item.status).toUpperCase())
  ).map(item=>[String(item.id),item])).values()];
 }
}
function vendorKey(value) {
 const id=String(value ?? "");
 try { const decoded=atob(id); if(/^[A-Za-z][A-Za-z0-9_]*:[0-9]+$/.test(decoded)) return decoded.split(":").pop(); } catch { /* Plain IDs are supported too. */ }
 return id;
}
export function attachProfileChangeRequests(rows, requests) {
 return rows.map(row=>({...row,profileChangeRequests:requests.filter(item=>vendorKey(item.vendorId)===vendorKey(row.vendorId || row.id))}));
}
