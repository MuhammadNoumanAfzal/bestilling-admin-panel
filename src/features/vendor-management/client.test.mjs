import test from "node:test";
import assert from "node:assert/strict";
import { createManagementApi } from "./client.js";
test("unsupported self-service API is never called on behalf of another vendor", async () => {
  let calls = 0;
  const api = createManagementApi(async () => { calls++; });
  await assert.rejects(api.targeted("delivery", "vendor-1", {}, { mutations: { updateVendorDeliverySettings: ["input"] } }, "Reason"), /backend/);
  await assert.rejects(api.kitchen("vendor-1", true, { mutations: {} }, "Reason"), /backend/);
  assert.equal(calls, 0);
});
test("vendor-targeted settings include the explicit target and reason", async () => {
  let sent;
  const api = createManagementApi(async (query, variables) => { sent = { query, variables }; return { updateVendorDeliverySettings: { success: true } }; });
  await api.targeted("delivery", "vendor-1", { baseDeliveryFee: "0.00" }, { mutations: { updateVendorDeliverySettings: ["input", "vendorId", "reason"] } }, "Correction");
  assert.match(sent.query, /vendorId: \$vendorId/);
  assert.equal(sent.variables.vendorId, "vendor-1");
  assert.equal(sent.variables.reason, "Correction");
});
test("foreign product prevents both update and deletion before a mutation is sent", async () => {
  for (const action of ["save", "delete"]) {
    const calls = [];
    const api = createManagementApi(async (query) => { calls.push(query); return { product: { id: "p1", vendor: { id: "other-vendor" } } }; });
    await assert.rejects(action === "save" ? api.saveProduct({ id: "p1", vendor: "vendor-1", title: "Test" }) : api.removeProduct("p1", "vendor-1"), /does not belong/);
    assert.equal(calls.length, 1);
    assert.match(calls[0], /query AdminManagedProduct/);
  }
});
test("updates preserve attachments unless the editor explicitly changes them", async () => {
  const calls = [];
  const api = createManagementApi(async (query, variables) => {
    calls.push({ query, variables });
    if (query.includes("query AdminManagedProduct")) return { product: { id: "p1", vendor: { id: "v1" } } };
    return { productMutation: { success: true, instance: { id: "p1", vendor: { id: "v1" } } } };
  });
  await api.saveProduct({ id: "p1", vendor: "v1", priceWithTax: "10.00" });
  assert.equal(Object.hasOwn(calls[1].variables, "attachments"), false);
});
test("mutation failure never becomes a successful client response", async () => {
  const api = createManagementApi(async () => ({ vendorUpdate: { success: false, message: "Forbidden" } }));
  await assert.rejects(api.profile({ id: "v1", name: "Test" }), /Forbidden/);
});
test("permission discovery failure denies management access", async () => {
  const api = createManagementApi(async () => { throw new Error("Schema unavailable"); });
  const features = await api.features("v1");
  assert.deepEqual(features.permissions, []);
  assert.deepEqual(features.mutations, {});
});
test("explicit vendor permission list overrides fallback admin access", async () => {
  const api = createManagementApi(async query => query.includes("ManagementSchema") ?
    { __schema: { queryType: { fields: [{ name: "adminVendorPermissions", args: [{ name: "vendorId" }] }] }, mutationType: { fields: [] } } } :
    { adminVendorPermissions: ["vendor.profile.write"] });
  assert.deepEqual((await api.features("v1")).permissions, ["vendor.profile.write"]);
});
test("stale order action or wrong vendor fails before status mutation", async () => {
  let calls = 0;
  const api = createManagementApi(async () => { calls++; return { adminOrder: { id: "o1", vendor: { id: "v1" }, status: "DELIVERED", actions: { canCancel: false } } }; });
  await assert.rejects(api.orderStatus("o1", "v1", "CANCELED", "Reject"), /no longer available/);
  assert.equal(calls, 1);
});
test("order updates recheck ownership and send audit reason and notifications", async () => {
  let sent;
  const api = createManagementApi(async (query, variables) => {
    if (query.includes("query AdminManagedOrder")) return { adminOrder: { id: "o1", vendor: { id: "v1" }, status: "PENDING", actions: { canCancel: true } } };
    sent = variables; return { adminUpdateOrderStatus: { success: true } };
  });
  await api.orderStatus("o1", "v1", "ACCEPTED", "Accepted by phone");
  assert.deepEqual(sent.input, { orderId: "o1", status: "ACCEPTED", reason: "Accepted by phone", notifyCustomer: true, notifyVendor: true });
});
test("activity comes from the server and denied reads are not empty successes", async () => {
  const api = createManagementApi(async () => ({ vendorAuditLog: [{ id: "a1", actor: { fullName: "Admin" } }] }));
  assert.equal((await api.activity("v1"))[0].id, "a1");
  const denied = createManagementApi(async () => ({ vendorAuditLog: null }));
  await assert.rejects(denied.activity("v1"), /could not be loaded/);
});

test("catalog updates carry an audit reason without clearing omitted attachments", async () => {
  let sent;
  const api = createManagementApi(async (query, variables) => {
    sent = { query, variables };
    return { productMutation: { success: true, instance: { id: "p1", vendor: { id: "v1" } } } };
  });
  await api.saveProduct({ vendor: "v1", title: "New product" }, undefined, { mutations: { productMutation: ["input", "reason"] } }, "Vendor requested update");
  assert.match(sent.query, /productMutation\(reason: \$reason,/);
  assert.equal(sent.variables.reason, "Vendor requested update");
  assert.equal(sent.variables.input.vendor, "v1");
  assert.equal(Object.hasOwn(sent.variables, "attachments"), false);
});

test("product deletion includes explicit vendor and reason after verifying ownership", async () => {
  let sent;
  const api = createManagementApi(async (query, variables) => {
    if (query.includes("query AdminManagedProduct")) return { product: { id: "p1", vendor: { id: "v1" } } };
    sent = { query, variables }; return { productDelete: { success: true } };
  });
  await api.removeProduct("p1", "v1", { mutations: { productDelete: ["id", "vendorId", "reason"] } }, "Discontinued");
  assert.deepEqual(sent.variables, { id: "p1", vendorId: "v1", reason: "Discontinued" });
  assert.match(sent.query, /productDelete\(reason: \$reason, vendorId: \$vendorId,/);
});

test("full menu save includes target and audit reason while retaining omitted add-on associations", async () => {
  let sent;
  const api = createManagementApi(async (query, variables) => {
    sent = { query, variables }; return { vendorMenuMutation: { success: true, instance: { id: "m1", vendor: { id: "v1" } } } };
  });
  await api.saveMenu({ vendor: "v1", title: "Buffet", productType: "menu", minimumQuantity: 1 }, undefined, [{ title: "Rice" }], { mutations: { vendorMenuMutation: ["input", "vendorId", "reason"] } }, "Updated dishes");
  assert.equal(sent.variables.vendorId, "v1");
  assert.equal(sent.variables.reason, "Updated dishes");
  assert.equal(Object.hasOwn(sent.variables.input, "vendor"), false);
  assert.equal(Object.hasOwn(sent.variables, "optionalAddOnIds"), false);
  assert.match(sent.query, /vendorMenuMutation\(reason: \$reason, vendorId:/);
});

test("closure removal preserves the explicit target and audit reason", async () => {
  let sent;
  const api = createManagementApi(async (query, variables) => {
    sent = { query, variables }; return { deleteVendorSpecialClosure: { success: true } };
  });
  await api.removeClosure("c1", "v1", { mutations: { deleteVendorSpecialClosure: ["id", "vendorId", "reason"] } }, "Reopening");
  assert.deepEqual(sent.variables, { id: "c1", vendorId: "v1", reason: "Reopening" });
  assert.match(sent.query, /deleteVendorSpecialClosure\(reason: \$reason, id:/);
});
test("menu cards load guest and price metadata in one batch and reject foreign vendor metadata", async () => {
  for (const vendor of ["v1", "other"]) {
    let calls = 0;
    const api = createManagementApi(async (query, variables) => {
      calls++;
      if (query.includes("query AdminManagedMenus")) return { adminVendorMenus: { items: [{ id: "m1", title: "Buffet" }], pageInfo: {} } };
      assert.match(query, /query AdminManagedMenuCards/);
      assert.deepEqual(variables, { id0: "m1" });
      return { card0: { id: "m1", vendor: { id: vendor }, minimumGuests: 10, pricingType: "per-person" } };
    });
    if (vendor === "v1") assert.equal((await api.menus("v1")).items[0].minimumGuests, 10);
    else await assert.rejects(api.menus("v1"), /does not belong/);
    assert.equal(calls, 2);
  }
});
test("product writes JSON-encode string-backed array fields without changing ID-list fields", async () => {
  let sent;
  const api = createManagementApi(async (_query, variables) => { sent = variables.input; return { productMutation: { success: true, instance: {id:"p1",vendor:{id:"v1"}} } }; });
  const input = {vendor:"v1",title:"Meal",dietaryTags:["2","3"],availableDays:["mo"],blackoutDates:[],foodTypes:["f1"],allergens:["a1"]};
  await api.saveProduct(input);
  assert.equal(sent.dietaryTags, '["2","3"]');
  assert.equal(sent.availableDays, '["mo"]');
  assert.equal(sent.blackoutDates, '[]');
  assert.deepEqual(sent.foodTypes,["f1"]);
  assert.deepEqual(sent.allergens,["a1"]);
  assert.deepEqual(input.dietaryTags,["2","3"]);
});

test("existing serialized dietary tags are not double encoded", async () => {
  let sent;
  const api = createManagementApi(async (_query, variables) => { sent = variables.input; return {productMutation:{success:true}}; });
  await api.saveProduct({vendor:"v1",dietaryTags:'["2"]'});
  assert.equal(sent.dietaryTags,'["2"]');
});

test("menu writes retain native dietary tag and meal-type lists", async () => {
  let sent;
  const api = createManagementApi(async (_query, variables) => { sent=variables.input; return {vendorMenuMutation:{success:true}}; });
  await api.saveMenu({vendor:"v1",dietaryTags:["2","3"],foodTypes:["f1"]},undefined,[],{mutations:{vendorMenuMutation:["vendorId","input"]}},"Updated tags");
  assert.deepEqual(sent.dietaryTags,["2","3"]);
  assert.deepEqual(sent.foodTypes,["f1"]);
});
test("editing suspended vendor records does not change account status", async () => {
  const calls = [];
  const api = createManagementApi(async (query, variables) => {
    calls.push({ query, variables });
    return { vendorUpdate: { success: true, message: "Saved" } };
  });
  await api.profile({ id: "42", name: "Updated business" }, { mutations: {} }, "Correct business details");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].variables.input.id, "42");
  assert.equal(Object.hasOwn(calls[0].variables.input, "status"), false);
  assert.doesNotMatch(calls[0].query, /updateVendorStatus/);
});
test("confirmed backend zero Decimal minimum is recovered without changing other prices", async () => {
  const calls = [];
  const error = new Error('Received not compatible Decimal "0"');
  error.graphqlErrors = [{ message: error.message, path: ["adminVendorPricing", "minimumOrderValue"] }];
  const api = createManagementApi(async (query, variables) => {
    calls.push({ query, variables });
    if (calls.length === 1) throw error;
    return { adminVendorPricing: { currency: "NOK", minimumGuests: 5, extraCharges: [{ name: "Setup", amount: "125.50" }] } };
  });
  assert.deepEqual(await api.pricing("9", { queryNames: ["adminVendorPricing"] }), {
    currency: "NOK", minimumGuests: 5, minimumOrderValue: "0.00", extraCharges: [{ name: "Setup", amount: "125.50" }],
  });
  assert.equal(calls.length, 2);
  assert.equal(calls[1].variables.vendorId, "9");
  assert.doesNotMatch(calls[1].query, /minimumOrderValue/);
});

test("permission, unrelated Decimal and nonzero failures never become free pricing", async () => {
  for (const scenario of [
    { message: 'Received not compatible Decimal "12"', path: ["adminVendorPricing", "minimumOrderValue"] },
    { message: 'Received not compatible Decimal "0"', path: ["adminVendorPricing", "extraCharges", 0, "amount"] },
    { message: 'Received not compatible Decimal "0"', path: ["adminVendorPricing", "minimumOrderValue"], denied: true },
    { message: "Permission denied", path: ["adminVendorPricing"] },
  ]) {
    let calls = 0;
    const error = new Error(scenario.message);
    error.graphqlErrors = [{ message: scenario.message, path: scenario.path }];
    error.isAuthorizationError = Boolean(scenario.denied);
    const api = createManagementApi(async () => { calls++; throw error; });
    await assert.rejects(api.pricing("9", { queryNames: ["adminVendorPricing"] }), error);
    assert.equal(calls, 1);
  }
});