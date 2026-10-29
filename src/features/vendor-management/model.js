export const MANAGEMENT_ROLES = new Set(["admin", "system-manager"]);
export const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
export const PERMISSIONS = {
  profile: "vendor.profile.write", menus: "vendor.menus.write", products: "vendor.products.write",
  pricing: "vendor.pricing.write", availability: "vendor.availability.write", delivery: "vendor.delivery.write",
  page: "vendor.page.write", orders: "vendor.orders.write", account: "vendor.account.write",
  notifications: "vendor.notifications.write", activity: "vendor.activity.read",
};
export function hasPermission(user, section, permissions) {
  if (permissions !== null && permissions !== undefined) return permissions.includes(PERMISSIONS[section]);
  // Conservative fallback for the existing API. Other admin-panel roles are read-only.
  return MANAGEMENT_ROLES.has(String(user?.role || "").toLowerCase());
}
export function canonicalId(value) {
  const text = String(value ?? "");
  if (/^\d+$/.test(text)) return text;
  try {
    const decoded = atob(text);
    if (/^[A-Za-z][A-Za-z0-9_]*:\d+$/.test(decoded)) return decoded.split(":").pop();
  } catch { /* Plain IDs are also supported. */ }
  return text;
}
export function assertVendorOwner(entity, vendorId) {
  if (!entity?.vendor?.id || canonicalId(entity.vendor.id) !== canonicalId(vendorId)) {
    throw new Error("This item does not belong to the selected vendor.");
  }
  return entity;
}
export function decimal(value, label, { max = Infinity, required = true } = {}) {
  const text = String(value ?? "").trim();
  if (!text && !required) return null;
  if (!/^\d+(?:\.\d{1,2})?$/.test(text) || Number(text) > max || !Number.isFinite(Number(text))) {
    throw new Error(label + " must be a non-negative number with at most two decimal places.");
  }
  return Number(text).toFixed(2);
}
export function integer(value, label, min = 0) {
  const text = String(value ?? "").trim();
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(Number(text)) || Number(text) < min) {
    throw new Error(label + " must be a whole number of at least " + min + ".");
  }
  return Number(text);
}
export function imageUrl(value) {
  if (!value) return "";
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("Images require an HTTPS URL without credentials.");
  return url.href;
}
export function validateSlots(slots) {
  const groups = {};
  for (const slot of slots) {
    if (!DAYS.includes(slot.day) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(slot.start) ||
        !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(slot.end) || slot.start >= slot.end) {
      throw new Error("Each time slot needs a day and an end time after its start time.");
    }
    const entries = groups[slot.day] ||= [];
    if (entries.some(other => slot.start < other.end && other.start < slot.end)) throw new Error("Time slots on the same day must not overlap.");
    entries.push(slot);
  }
  return slots;
}
export function validateDateRange(start, end) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start || "") || !/^\d{4}-\d{2}-\d{2}$/.test(end || "") ||
      new Date(start).toISOString().slice(0, 10) !== start || new Date(end).toISOString().slice(0, 10) !== end || start > end) {
    throw new Error("Choose a valid start date and an end date on or after it.");
  }
}
export function parseArray(value) {
  if (Array.isArray(value)) return value;
  try { const parsed = JSON.parse(value || "[]"); return Array.isArray(parsed) ? parsed : []; } catch { return []; }
}
export function taxonomySelection(values, options = []) {
  return parseArray(values).map(value => {
    const raw = String(typeof value === "object" && value ? value.id || value.name || "" : value);
    const found = options.find(option => canonicalId(option.id) === canonicalId(raw) || String(option.name || "").toLowerCase() === raw.toLowerCase());
    return found?.id || raw;
  }).filter(Boolean);
}
export function catalogInput(form, vendorId, kind) {
  const title = String(form.title || "").trim();
  if (!title) throw new Error("A title is required.");
  if (!["menus", "products"].includes(kind)) throw new Error("Invalid catalog section.");
  const input = {
    ...(form.id ? { id: form.id } : {}), vendor: vendorId, name: title, title,
    description: String(form.description || "").trim(), productType: kind === "menus" ? "menu" : "add-on",
    priceWithTax: decimal(form.priceWithTax, "Price"), taxPercent: decimal(form.taxPercent ?? 0, "Tax", { max: 100 }),
    minimumGuests: integer(form.minimumGuests ?? 1, "Minimum guests", 1),
    minimumQuantity: integer(form.minimumQuantity ?? 1, "Minimum quantity", 1),
    pricingType: form.pricingType || "per-person", menuStatus: form.menuStatus || "draft",
    minLeadTimeHours: integer(form.minLeadTimeHours ?? 0, "Lead time"),
    isAvailabilityWindowEnabled: Boolean(form.isAvailabilityWindowEnabled),
  };
  if (form.category) input.category = form.category;
  for (const key of ["dietaryTags", "foodTypes"]) { if (Array.isArray(form[key])) input[key] = form[key]; }
  if (kind === "products" && Array.isArray(form.allergens)) input.allergens = form.allergens;
  if (kind === "products") input.addOnType = form.addOnType || "DEPENDENT";
  if (input.isAvailabilityWindowEnabled) {
    validateDateRange(form.availableFrom, form.availableUntil);
    input.availableFrom = form.availableFrom; input.availableUntil = form.availableUntil;
  } else { input.availableFrom = null; input.availableUntil = null; }
  return input;
}
// ProductInput uses String for JSON arrays; VendorMenuInput uses actual lists.
// Normalize only at the product transport boundary, keeping editor state as arrays.
export function serializeProductInput(input) {
  const result = { ...input };
  for (const field of ["dietaryTags", "availableDays", "blackoutDates"]) {
    if (Array.isArray(result[field])) result[field] = JSON.stringify(result[field]);
  }
  return result;
}
export function unwrapMutation(data, key) {
  const payload = data?.[key];
  if (payload?.success !== true) {
    const error = new Error(payload?.errors?.find(item => item.message || item.messages?.length)?.message || payload?.errors?.find(item => item.messages?.length)?.messages.join(" ") || payload?.message || "The server did not confirm this change.");
    error.fieldErrors = payload?.errors || [];
    throw error;
  }
  return payload;
}

export function orderActions(order) {
  if (order?.hasPendingVendorAdjustment || order?.hasPendingModificationRequest) return [];
  const actions = [];
  if (order?.status === "PENDING") actions.push({ value: "ACCEPTED", label: "Accept order" });
  if (order?.actions?.canCancel) actions.push({ value: "CANCELED", label: order.status === "PENDING" ? "Reject order" : "Cancel order" });
  if (order?.actions?.canMarkDelivered) actions.push({ value: "DELIVERED", label: "Mark completed" });
  return actions;
}

const DAY_CODES = ["mo", "tu", "we", "th", "fr", "sa", "su"];
export function dayName(value) { const day = String(value || "").toLowerCase(); return DAYS.includes(day) ? day : DAYS[DAY_CODES.indexOf(day)] || ""; }
export function dayCode(value) { return DAY_CODES[DAYS.indexOf(dayName(value))] || ""; }

export function catalogSections(items, kind, filter) {
  const statusFilter = ["active", "draft", "paused"].includes(filter);
  const groups = [
    { key: "menus", label: "Menus", create: {}, matches: item => item.productType !== "add-on" },
    { key: "addons", label: "Add-ons", create: { productType: "add-on", addOnType: "DEPENDENT" }, matches: item => item.productType === "add-on" && item.addOnType !== "INDEPENDENT" },
    { key: "single", label: "Single Products", create: { productType: "add-on", addOnType: "INDEPENDENT" }, matches: item => item.productType === "add-on" && item.addOnType === "INDEPENDENT" },
  ];
  return groups.filter(group => {
    if (kind === "products" && group.key === "menus") return false;
    if (filter === "all") return kind === "menus" ? group.key === "menus" : true;
    return statusFilter || group.key === filter;
  }).map(group => ({
    key: group.key, label: group.label,
    create: { ...group.create, menuStatus: statusFilter ? filter : "draft" },
    items: items.filter(item => group.matches(item) && (!statusFilter || String(item.status || item.menuStatus || "draft").toLowerCase() === filter)),
  }));
}
