export function getVendorSlug(name) {
  return `${name ?? ""}`
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

export function getVendorDetailPath(vendor) {
  const slug = getVendorSlug(typeof vendor === "string" ? vendor : vendor?.name);
  return slug ? `/vendors/${encodeURIComponent(slug)}` : "/vendors";
}

export function getVendorManagementPath(vendor) {
  let id = String(vendor?.vendorId || vendor?.id || "");
  try {
    const decoded = atob(id);
    if (/^[A-Za-z][A-Za-z0-9_]*:\d+$/.test(decoded)) id = decoded.split(":").pop();
  } catch { /* Plain IDs are supported. */ }
  return id ? "/vendors/" + encodeURIComponent(id) + "/manage" : getVendorDetailPath(vendor) + "/manage";
}
