import { assertVendorOwner, canonicalId, orderActions, serializeProductInput, unwrapMutation } from "./model.js";
import * as Q from "./queries.js";

export function createManagementApi(request) {
  function contextualRequest(query, operation, variables, supported, context = {}) {
    const args = supported?.mutations?.[operation] || [];
    for (const [name, type] of [["vendorId", "ID!"], ["reason", "String!"]]) {
      if (!args.includes(name) || context[name] === undefined) continue;
      query = query.replace("(", "($" + name + ": " + type + ", ");
      query = query.replace(operation + "(", operation + "(" + name + ": $" + name + ", ");
      variables = { ...variables, [name]: context[name] };
    }
    return request(query, variables);
  }
  async function features(vendorId) {
    try {
      const result = await request(Q.SCHEMA_QUERY, {});
      const schema = result?.__schema;
      if (!schema) throw new Error("Feature availability could not be verified.");
      const mutations = Object.fromEntries(schema.mutationType.fields.map(field => [field.name, field.args.map(arg => arg.name)]));
      const permissionField = schema.queryType.fields.find(field => field.name === "adminVendorPermissions" && field.args.some(arg => arg.name === "vendorId"));
      const queryNames = schema.queryType.fields.map(field => field.name);
      const permissions = permissionField ? (await request(
        "query AdminVendorPermissions($vendorId: ID!) { adminVendorPermissions(vendorId: $vendorId) }", { vendorId },
      )).adminVendorPermissions : null;
      if (permissionField && !Array.isArray(permissions)) throw new Error("Vendor permissions could not be verified.");
      return { mutations, queryNames, permissions, verified: true, error: "" };
    } catch (error) {
      if (error?.isAuthenticationError) throw error;
      return { mutations: {}, permissions: [], verified: false, error: "Management access could not be verified. Refresh or contact your administrator." };
    }
  }
  async function snapshot(id) {
    const result = (await request(Q.VENDOR_WORKSPACE_QUERY, { id })).vendor;
    if (!result || canonicalId(result.id) !== canonicalId(id)) throw new Error("Unable to load settings for this vendor.");
    return result;
  }
  async function detail(id, vendorId) {
    const result = (await request(Q.PRODUCT_DETAIL_QUERY, { id })).product;
    if (!result) throw new Error("This item is no longer available.");
    return assertVendorOwner(result, vendorId);
  }
  async function saveProduct(input, attachments, supported, reason) {
    if (!input.vendor) throw new Error("Select a vendor first.");
    if (input.id) await detail(input.id, input.vendor);
    const variables = { input: serializeProductInput(input), ...(attachments === undefined ? {} : { attachments }) };
    const result = unwrapMutation(await contextualRequest(Q.SAVE_PRODUCT, "productMutation", variables, supported, { reason }), "productMutation");
    if (result.instance) assertVendorOwner(result.instance, input.vendor);
    return result;
  }
  async function saveMenu(input, attachments, menuItems, supported, reason) {
    if (!supported?.mutations?.vendorMenuMutation?.includes("vendorId")) throw new Error("Menu dishes need vendor management support from the backend.");
    if (input.id) await detail(input.id, input.vendor);
    const vendor = input.vendor;
    const menuInput = Object.fromEntries(Object.entries(input).filter(([key]) => !["vendor", "productType", "minimumQuantity"].includes(key)));
    const query = "mutation AdminSaveManagedMenu($vendorId: ID!, $input: VendorMenuInput!, $attachments: [ProductAttachmentInput], $items: [MenuItemInput]) { vendorMenuMutation(vendorId: $vendorId, input: $input, attachments: $attachments, menuItems: $items) { success message instance {id vendor {id}} } }";
    const result = unwrapMutation(await contextualRequest(query, "vendorMenuMutation", { vendorId: vendor, input: menuInput, items: menuItems, ...(attachments === undefined ? {} : { attachments }) }, supported, { reason }), "vendorMenuMutation");
    if (result.instance) assertVendorOwner(result.instance, vendor);
    return result;
  }
  async function removeProduct(id, vendorId, supported, reason) {
    await detail(id, vendorId);
    return unwrapMutation(await contextualRequest(Q.DELETE_PRODUCT, "productDelete", { id }, supported, { vendorId, reason }), "productDelete");
  }
  async function targeted(key, vendorId, input, supported, reason) {
    const operation = Q.TARGETED_OPERATIONS[key];
    if (!operation || !supported?.mutations?.[operation.name]?.includes("vendorId")) {
      throw new Error("This setting needs vendor management support from the backend.");
    }
    // The actor always remains the authenticated administrator. No vendor impersonation.
    const hasReason = supported.mutations[operation.name].includes("reason");
    const query = "mutation AdminManageVendor($vendorId: ID!, $input: " + operation.type +
      (hasReason ? ", $reason: String!" : "") + ") { " + operation.name +
      "(vendorId: $vendorId, input: $input" + (hasReason ? ", reason: $reason" : "") + ") { " + operation.selection + " } }";
    return unwrapMutation(await request(query, { vendorId, input, ...(hasReason ? { reason } : {}) }), operation.name);
  }
  return {
    features, snapshot, detail, saveProduct, saveMenu, removeProduct, targeted,
    async options() { return request(Q.TAXONOMY_QUERY, {}); },
    async pricing(vendorId, supported) {
      if (!supported.queryNames?.includes("adminVendorPricing")) return null;
      try {
        return (await request("query AdminVendorPricing($vendorId: ID!) { adminVendorPricing(vendorId: $vendorId) { currency minimumOrderValue minimumGuests extraCharges {name amount} } }", { vendorId })).adminVendorPricing;
      } catch (error) {
        // Older resolvers return integer zero to a Decimal serializer. Recover
        // only that explicitly reported value, never a missing/forbidden price.
        const failures = error?.graphqlErrors;
        const confirmedZeroMinimum = !error?.isAuthenticationError && !error?.isAuthorizationError &&
          Array.isArray(failures) && failures.length > 0 && failures.every(failure =>
            JSON.stringify(failure.path) === JSON.stringify(["adminVendorPricing", "minimumOrderValue"]) &&
            /^Received not compatible Decimal ["']0(?:\.0+)?["']$/.test(failure.message || ""));
        if (!confirmedZeroMinimum) throw error;
        const metadata = (await request("query AdminVendorPricingZeroCompatibility($vendorId: ID!) { adminVendorPricing(vendorId: $vendorId) { currency minimumGuests extraCharges {name amount} } }", { vendorId })).adminVendorPricing;
        if (!metadata || !metadata.currency || !Number.isSafeInteger(metadata.minimumGuests) || !Array.isArray(metadata.extraCharges)) throw error;
        return { ...metadata, minimumOrderValue: "0.00" };
      }
    },
    async savePricing(vendorId, input, supported, reason) {
      if (!supported.mutations.adminUpdateVendorPricing?.includes("vendorId")) throw new Error("Vendor-wide pricing needs backend support.");
      return unwrapMutation(await request("mutation AdminVendorPricingUpdate($vendorId: ID!, $input: AdminVendorPricingInput!, $reason: String!) { adminUpdateVendorPricing(vendorId: $vendorId, input: $input, reason: $reason) { success message errors {field message code} } }", { vendorId, input, reason }), "adminUpdateVendorPricing");
    },
    async orderDetail(orderId, vendorId) {
      const data = (await request("query AdminManagedOrder($id: ID!) { adminOrder(id: $id) { id orderNumber status hasPendingVendorAdjustment hasPendingModificationRequest vendor {id} actions {canCancel canMarkDelivered} } }", { id: orderId })).adminOrder;
      if (!data) throw new Error("This order is no longer available.");
      return assertVendorOwner(data, vendorId);
    },
    async orderStatus(orderId, vendorId, status, reason) {
      if (!String(reason || "").trim()) throw new Error("A reason is required.");
      const order = await this.orderDetail(orderId, vendorId);
      if (!orderActions(order).some(action => action.value === status)) throw new Error("This action is no longer available. Refresh the order.");
      return unwrapMutation(await request("mutation AdminManagedOrderStatus($input: AdminUpdateOrderStatusInput!) { adminUpdateOrderStatus(input: $input) { success message code order {id status} } }", {
        input: { orderId, status, reason, notifyCustomer: true, notifyVendor: true },
      }), "adminUpdateOrderStatus");
    },
    async profile(input, supported, reason) { return unwrapMutation(await contextualRequest(Q.SAVE_PROFILE, "vendorUpdate", { input }, supported, { reason }), "vendorUpdate"); },
    async menus(vendorId, page = 1) {
      const data = await request("query AdminManagedMenus($vendorId: ID!, $page: Int!, $pageSize: Int!) { adminVendorMenus(vendorId: $vendorId, pagination: {page: $page, pageSize: $pageSize}) { items {id title category description status imageUrl price {amount currency formatted}} pageInfo {page totalPages totalItems hasNextPage hasPreviousPage} } }", { vendorId, page, pageSize: 20 });
      if (!data.adminVendorMenus) throw new Error("Menus could not be loaded.");
      const list = data.adminVendorMenus;
      if (list.items.length) {
        const variables = Object.fromEntries(list.items.map((item, index) => ["id" + index, item.id]));
        const declarations = list.items.map((_, index) => "$id" + index + ": ID!").join(", ");
        const fields = list.items.map((_, index) => "card" + index + ": product(id: $id" + index + ") { id vendor { id } minimumGuests pricingType }").join(" ");
        const metadata = await request("query AdminManagedMenuCards(" + declarations + ") { " + fields + " }", variables);
        list.items = list.items.map((item, index) => {
          const card = metadata["card" + index];
          if (!card) throw new Error("Menu details could not be loaded.");
          assertVendorOwner(card, vendorId);
          return { ...item, minimumGuests: card.minimumGuests, pricingType: card.pricingType, productType: "menu" };
        });
      }
      return list;
    },
    async products(vendorId, after = null) {
      const query = Q.CATALOG_QUERY.replace("vendorMenus(", "vendorAddOns(");
      const data = await request(query, { vendor: String(vendorId), first: 20, after, productType: "add-on" });
      if (!data.vendorAddOns) throw new Error("Products could not be loaded.");
      const list = data.vendorAddOns;
      for (const edge of list.edges || []) assertVendorOwner(edge.node, vendorId);
      return { items: (list.edges || []).map(edge => edge.node), pageInfo: list.pageInfo };
    },
    async orders(vendorId, page = 1) {
      const data = await request(Q.VENDOR_ORDERS, { vendorId, page, pageSize: 20 });
      if (!data.adminVendorOrders) throw new Error("Orders could not be loaded.");
      return data.adminVendorOrders;
    },
    async activity(vendorId) {
      const data = await request(Q.ACTIVITY_QUERY, { vendorId });
      if (!Array.isArray(data.vendorAuditLog)) throw new Error("Activity could not be loaded.");
      return data.vendorAuditLog;
    },
    async kitchen(vendorId, isKitchenActive, supported, reason) {
      const args = supported?.mutations?.vendorKitchenStatusUpdate;
      if (!args?.includes("vendorId")) throw new Error("Pause/resume needs vendor management support from the backend.");
      const withReason = args.includes("reason");
      const query = "mutation AdminKitchen($vendorId: ID!, $active: Boolean!" + (withReason ? ", $reason: String!" : "") +
        ") { vendorKitchenStatusUpdate(vendorId: $vendorId, isKitchenActive: $active" + (withReason ? ", reason: $reason" : "") + ") { success message } }";
      return unwrapMutation(await request(query, { vendorId, active: isKitchenActive, ...(withReason ? { reason } : {}) }), "vendorKitchenStatusUpdate");
    },
    async removeClosure(id, vendorId, supported, reason) {
      if (!supported?.mutations?.deleteVendorSpecialClosure?.includes("vendorId")) throw new Error("Closure removal needs vendor management support from the backend.");
      return unwrapMutation(await contextualRequest("mutation AdminRemoveClosure($id: ID!, $vendorId: ID!) { deleteVendorSpecialClosure(id: $id, vendorId: $vendorId) { success message errors {field message code} } }", "deleteVendorSpecialClosure", { id, vendorId }, supported, { reason }), "deleteVendorSpecialClosure");
    },
  };
}
