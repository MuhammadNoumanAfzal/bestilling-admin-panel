import { assertVendorOwner, canonicalId, unwrapMutation } from "./model.js";
export const ORDER_DETAIL = `query ManagedOrderDetail($id: ID!) { adminOrder(id: $id) {
  id orderNumber status eventType eventDate eventTime guestCount placedAt updatedAt
  hasPendingVendorAdjustment hasPendingModificationRequest
  customer { id fullName email phone totalOrders defaultAddress {line1 line2 city postalCode country} }
  vendor {id} delivery {address {line1 line2 city postalCode country} scheduledAt}
  amount {currency subtotal tax deliveryFee serviceFee tip discount total formattedTotal}
  items {id menuItemId name imageUrl quantity personCount unitPrice totalPrice notes addons {id name quantity totalPrice}}
  actions {canCancel canMarkDelivered}
} }`;
export const ORDER_LIST = `query ManagedVendorOrders($input: AdminOrdersInput!) {
  adminOrders(input:$input) {
    items {id orderNumber status eventType guestCount customer {fullName} vendor {id}
      delivery {scheduledAt} hasPendingVendorAdjustment hasPendingModificationRequest
      actions {canCancel canMarkDelivered}}
    pageInfo {page totalPages totalItems hasNextPage}
  }
}`;
export function deliveryParts(value, timeZone = "Europe/Oslo") {
  if (!value) return {deliveryDate:"",deliveryTime:""};
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return {deliveryDate:"",deliveryTime:""};
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {timeZone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(date).map(part=>[part.type,part.value]));
  return {deliveryDate:parts.year+"-"+parts.month+"-"+parts.day,deliveryTime:parts.hour+":"+parts.minute+":"+parts.second};
}
export const ADJUSTMENT_ORDER = `query ManagedAdjustmentOrder($id: ID!) { vendorOrder(id: $id) {
  id vendor {id} canModify hasPendingVendorAdjustment hasPendingModificationRequest
  items {id productId quantity productName product {id vendor {id} name description menuItems {edges {node {id title description}}}}}
} }`;
export function adjustmentAllowed(order) {
  return ["PENDING", "ACCEPTED", "PREPARING"].includes(order?.status) && !order.hasPendingVendorAdjustment && !order.hasPendingModificationRequest;
}
export function createOrderManagementApi(request, base) {
  async function detail(id, vendorId) {
    const order = (await request(ORDER_DETAIL, { id })).adminOrder;
    if (!order || canonicalId(order.id) !== canonicalId(id)) throw new Error("This order could not be loaded.");
    return assertVendorOwner(order, vendorId);
  }
  async function source(id, vendorId) {
    const order = (await request(ADJUSTMENT_ORDER, { id })).vendorOrder;
    if (!order || canonicalId(order.id) !== canonicalId(id)) throw new Error("Included dishes could not be loaded for this order.");
    assertVendorOwner(order, vendorId);
    for (const item of order.items || []) { if (item.product) assertVendorOwner(item.product, vendorId); }
    return order;
  }
  async function replacementMenus(vendorId) {
    const menus = []; let page = 1, more = true;
    while (more) {
      const list = await base.menus(vendorId, page++); more = Boolean(list.pageInfo?.hasNextPage);
      const items = await Promise.all(list.items.map(item => base.detail(item.id, vendorId)));
      menus.push(...items.filter(item => item.menuStatus === "active"));
    }
    return menus;
  }
  return {
    detail, source, replacementMenus,
    async list(vendorId, {onProgress, isCancelled = () => false, timeZone = "Europe/Oslo"} = {}) {
      if (!vendorId) throw new Error("Select a vendor first.");
      const rows = [], seen = new Set();
      let page = 1, more = true;
      while (more && !isCancelled()) {
        const data = await request(ORDER_LIST, {input:{vendorId,page,pageSize:100,limit:100}});
        if (isCancelled()) return rows;
        const list = data.adminOrders;
        if (!Array.isArray(list?.items) || !list.pageInfo) throw new Error("Orders could not be loaded. Please try again.");
        if (list.pageInfo.page != null && list.pageInfo.page !== page) throw new Error("Order pagination did not advance.");
        if (!list.items.length && list.pageInfo.hasNextPage) throw new Error("Order pagination did not advance.");
        for (const item of list.items) {
          assertVendorOwner(item, vendorId);
          const key = canonicalId(item.id);
          if (!key || seen.has(key)) throw new Error("Order pagination did not advance.");
          seen.add(key);
          rows.push({...item,customerName:item.customer?.fullName || "",event:item.eventType || "",guests:item.guestCount,...deliveryParts(item.delivery?.scheduledAt,timeZone)});
        }
        more = Boolean(list.pageInfo.hasNextPage);
        if (more && list.pageInfo.totalPages != null && page >= list.pageInfo.totalPages) throw new Error("Order pagination did not advance.");
        onProgress?.([...rows], {loading:more,totalItems:list.pageInfo.totalItems});
        page++;
      }
      return rows;
    },
    async adjust(id, vendorId, input) {
      const current = await detail(id, vendorId);
      if (!adjustmentAllowed(current)) throw new Error("This order can no longer be adjusted. Refresh the order.");
      if (!["ITEM_UNAVAILABLE", "OTHER"].includes(input.reason) || !input.idempotencyKey || !input.includedDishReplacements?.length) throw new Error("Select a reason and at least one dish replacement.");
      const original = await source(id, vendorId);
      if (original.canModify === false || original.hasPendingVendorAdjustment || original.hasPendingModificationRequest) throw new Error("This order is locked or already has a pending change.");
      const verifiedMenus = new Map();
      const seen = new Set();
      for (const change of input.includedDishReplacements) {
        const item = original.items.find(row => canonicalId(row.id) === canonicalId(change.orderItemId));
        const key = change.orderItemId + ":" + change.removedMenuItemId;
        if (seen.has(key) || change.quantity !== 1 || !item?.product?.menuItems?.edges?.some(({ node }) => canonicalId(node.id) === canonicalId(change.removedMenuItemId))) throw new Error("A selected dish does not belong to this order.");
        seen.add(key);
        let menu = verifiedMenus.get(change.replacementMenuId);
        if (!menu) { menu = await base.detail(change.replacementMenuId, vendorId); verifiedMenus.set(change.replacementMenuId, menu); }
        assertVendorOwner(menu, vendorId);
        if (menu.menuStatus !== "active" || !menu.menuItems?.some(dish => canonicalId(dish.id) === canonicalId(change.replacementMenuItemId))) throw new Error("Choose a published replacement dish from this vendor.");
      }
      // Fixed whitelist: no price, customer, guest count or delivery changes from this screen.
      return unwrapMutation(await request(`mutation ManagedOrderAdjustment($input: VendorOrderAdjustmentInput!) {
        createVendorOrderAdjustment(input:$input) {success message errors {field message code} adjustment {id status}}
      }`, { input: { orderId: original.id, reason: input.reason, vendorNote: String(input.vendorNote || "").trim(), idempotencyKey: input.idempotencyKey,
        includedDishReplacements: input.includedDishReplacements, removedItemsJson: [], addedItemsJson: [] } }), "createVendorOrderAdjustment");
    },
  };
}
export function orderStatusLabel(order) {
  if (order.hasPendingVendorAdjustment || order.hasPendingModificationRequest) return "Modified";
  return ({PENDING:"New",ACCEPTED:"Accepted",DELIVERED:"Delivered",CANCELED:"Canceled",PREPARING:"Preparing",OUT_FOR_DELIVERY:"Out for delivery",MODIFIED:"Modified",REFUNDED:"Refunded"})[order.status] || order.status;
}
export function filterOrders(rows, status, preset, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return rows.filter(row => {
    const label = orderStatusLabel(row);
    if (status !== "All" && (status === "Pending" ? row.status !== "PENDING" : label !== status)) return false;
    if (preset === "all") return true;
    const date = new Date(String(row.deliveryDate || "").slice(0,10) + "T00:00:00");
    if (!Number.isFinite(date.getTime())) return false;
    const days = Math.round((date - today) / 86400000);
    return preset === "today" ? days === 0 : preset === "week" ? days >= 0 && days < 7 : days <= 0 && days > -30;
  });
}