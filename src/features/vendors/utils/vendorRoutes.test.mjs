import test from "node:test";
import assert from "node:assert/strict";
import { getVendorManagementPath } from "./vendorRoutes.js";

test("admin management remains reachable for suspended, inactive and pending vendors", () => {
  for (const status of ["Active", "Suspended", "Inactive", "Deactivated", "Rejected", "Pending Approval", "Changes Requested"]) {
    assert.equal(getVendorManagementPath({ id: "42", name: "Same name", status }), "/vendors/42/manage");
  }
});

test("application review uses the vendor ID rather than application ID", () => {
  assert.equal(getVendorManagementPath({ id: "application-9", vendorId: "42", name: "Vendor" }), "/vendors/42/manage");
});

test("Relay vendor IDs resolve to the stable management route", () => {
  assert.equal(getVendorManagementPath({ id: btoa("VendorType:42"), name: "Renamed vendor" }), "/vendors/42/manage");
});