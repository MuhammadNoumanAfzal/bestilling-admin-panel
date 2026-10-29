import test from "node:test";
import assert from "node:assert/strict";
import { catalogSections, taxonomySelection, hasPermission, assertVendorOwner, catalogInput, decimal, integer, imageUrl, validateSlots, validateDateRange, unwrapMutation, orderActions } from "./model.js";
test("permissions fail closed for custom roles and honor explicit server denials", () => {
  assert.equal(hasPermission({ role: "editor" }, "profile", null), false);
  assert.equal(hasPermission({ role: "admin" }, "profile", null), true);
  assert.equal(hasPermission({ role: "admin" }, "profile", []), false);
  assert.equal(hasPermission({ role: "editor" }, "profile", ["vendor.profile.write"]), true);
});
test("cross-vendor and missing ownership are rejected, Relay IDs are supported", () => {
  assert.throws(() => assertVendorOwner({ vendor: { id: "2" } }, "1"), /does not belong/);
  assert.throws(() => assertVendorOwner({}, "1"), /does not belong/);
  assert.equal(assertVendorOwner({ vendor: { id: btoa("VendorType:1") } }, "1").vendor.id, btoa("VendorType:1"));
});
test("money rejects negative, exponent, excess precision, blanks and non-finite values", () => {
  for (const value of ["-1", "1e3", "1.001", "", Infinity, NaN, "1xyz"]) assert.throws(() => decimal(value, "Price"));
  assert.equal(decimal("12.3", "Price"), "12.30");
  assert.equal(decimal("", "Optional", { required: false }), null);
  assert.throws(() => decimal(101, "Tax", { max: 100 }));
  assert.throws(() => integer("1.5", "Guests", 1));
  assert.throws(() => integer(0, "Guests", 1));
});
test("slot validation rejects reversed and overlapping hours but allows adjacent slots", () => {
  assert.throws(() => validateSlots([{ day: "monday", start: "17:00", end: "09:00" }]));
  assert.throws(() => validateSlots([{ day: "monday", start: "09:00", end: "12:00" }, { day: "monday", start: "11:00", end: "13:00" }]));
  assert.equal(validateSlots([{ day: "monday", start: "09:00", end: "12:00" }, { day: "monday", start: "12:00", end: "13:00" }]).length, 2);
});
test("date ranges and remote image URLs are validated", () => {
  assert.throws(() => validateDateRange("2026-02-30", "2026-03-01"));
  assert.throws(() => validateDateRange("2026-10-30", "2026-10-29"));
  validateDateRange("2026-10-30", "2026-10-30");
  for (const value of ["javascript:alert(1)", "http://example.com/a.png", "https://name:password@example.com/a.png"]) assert.throws(() => imageUrl(value));
  assert.equal(imageUrl("https://example.com/a.png"), "https://example.com/a.png");
});
test("catalog payload is explicitly bound to its vendor and keeps zero prices", () => {
  const result = catalogInput({ title: " Test ", priceWithTax: "0", minimumGuests: 1, minimumQuantity: 2, addOnType: "INDEPENDENT" }, "vendor-1", "products");
  assert.equal(result.vendor, "vendor-1");
  assert.equal(result.name, "Test");
  assert.equal(result.priceWithTax, "0.00");
  assert.equal(result.productType, "add-on");
  assert.equal(result.addOnType, "INDEPENDENT");
  assert.throws(() => catalogInput({ title: " ", priceWithTax: 1 }, "vendor-1", "menus"));
});
test("success must be explicit and server validation messages survive", () => {
  assert.throws(() => unwrapMutation({ save: { message: "Not saved" } }, "save"), /Not saved/);
  assert.throws(() => unwrapMutation({ save: { success: false, errors: [{ field: "name", messages: ["Name is invalid"] }] } }, "save"), /Name is invalid/);
  assert.throws(() => unwrapMutation({ save: { success: false, errors: [{ field: "price", message: "Price is invalid" }] } }, "save"), /Price is invalid/);
  assert.equal(unwrapMutation({ save: { success: true } }, "save").success, true);
});
test("order completion and cancellation require server action flags", () => {
  assert.deepEqual(orderActions({ status: "DELIVERED", actions: {} }), []);
  assert.deepEqual(orderActions({ status: "PENDING", actions: { canCancel: true } }).map(action => action.value), ["ACCEPTED", "CANCELED"]);
  assert.equal(orderActions({ status: "PREPARING", actions: { canMarkDelivered: true } })[0].value, "DELIVERED");
});

test("screenshot editor taxonomy choices are persisted without adding unsupported menu allergens", () => {
  const form = { title: "Meal", priceWithTax: "50", allergens: ["a1"], foodTypes: ["f1"], dietaryTags: ["d1"] };
  const product = catalogInput(form, "v1", "products");
  assert.deepEqual(product.allergens, ["a1"]);
  assert.deepEqual(product.foodTypes, ["f1"]);
  assert.deepEqual(product.dietaryTags, ["d1"]);
  const menu = catalogInput(form, "v1", "menus");
  assert.equal(Object.hasOwn(menu, "allergens"), false);
  assert.deepEqual(menu.dietaryTags, ["d1"]);
});
test("pending customer review prevents conflicting order status actions", () => {
  assert.deepEqual(orderActions({status:"PENDING",hasPendingVendorAdjustment:true,actions:{canCancel:true}}), []);
  assert.deepEqual(orderActions({status:"ACCEPTED",hasPendingModificationRequest:true,actions:{canMarkDelivered:true}}), []);
});

test("saved allergen strings and taxonomy objects resolve to actual checkbox IDs", () => {
  const options=[{id:"1",name:"Gluten"},{id:"2",name:"Egg"}];
  assert.deepEqual(taxonomySelection(["Gluten","2"],options),["1","2"]);
  assert.deepEqual(taxonomySelection([{id:"1",name:"Gluten"}],options),["1"]);
  assert.deepEqual(taxonomySelection('["Egg"]',options),["2"]);
  assert.deepEqual(taxonomySelection(["unknown"],options),["unknown"]);
});

test("All shows only menus while type filters isolate add-ons and single products", () => {
  const rows=[{id:"m",productType:"menu",menuStatus:"active"},{id:"a",productType:"add-on",addOnType:"DEPENDENT",menuStatus:"draft"},{id:"s",productType:"add-on",addOnType:"INDEPENDENT",menuStatus:"active"}];
  assert.deepEqual(catalogSections(rows,"menus","all").map(section=>section.items.map(item=>item.id)),[["m"]]);
  assert.deepEqual(catalogSections(rows,"menus","addons")[0].items.map(item=>item.id),["a"]);
  assert.deepEqual(catalogSections(rows,"menus","single")[0].items.map(item=>item.id),["s"]);
  assert.deepEqual(catalogSections(rows,"products","all").map(section=>section.key),["addons","single"]);
});
test("status tabs retain all three sections, including empty creation cards with the selected status", () => {
  const sections=catalogSections([{id:"a",productType:"add-on",addOnType:"DEPENDENT",menuStatus:"draft"}],"menus","draft");
  assert.deepEqual(sections.map(section=>section.key),["menus","addons","single"]);
  assert.deepEqual(sections.map(section=>section.items.length),[0,1,0]);
  assert.equal(sections[0].create.menuStatus,"draft");
  assert.equal(sections[2].create.addOnType,"INDEPENDENT");
  assert.ok(catalogSections([],"menus","paused").every(section=>section.create.menuStatus==="paused"));
});
