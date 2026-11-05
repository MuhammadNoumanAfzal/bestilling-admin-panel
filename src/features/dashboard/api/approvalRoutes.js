export function getApprovalDetailPath(approval) {
  const vendorId = encodeURIComponent(String(approval?.vendorId || ""));
  if (!vendorId) return "/vendors";
  const isProfileChange = String(approval?.id || "").startsWith("change_") || String(approval?.type || "").toLowerCase() === "profile change";
  return "/vendors/" + vendorId + (isProfileChange ? "/manage" : "/review");
}
