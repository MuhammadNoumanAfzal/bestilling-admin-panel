# Admin management on behalf of vendors: backend handoff

Reviewed against the live GraphQL schema on 2026-10-28. Backend implementation reported in commit `f89e331`. Live schema now confirms vendor-targeted settings/menu/closure operations, product deletion targeting, pricing and permissions. Only schema introspection was performed; no production records were changed. This repository contains the admin frontend, not backend resolver source.

Frontend integration now sends supported audit reasons for product/menu saves, publishing, deletion, settings and closure changes. Product deletion supplies vendorId. The pricing and permissions queries match the deployed contract. The requirements below are retained as the integration specification; authenticated end-to-end behavior and the database migration have not been independently verified.

The live `vendorUpdate` mutation still accepts only `input`, and its input has no reason field. Profile changes therefore rely on the backend automatic audit entry; the frontend does not send an unsupported reason argument.

## Frontend entry point

Vendors -> open a vendor -> **Manage vendor** (`/vendors/:vendorId/manage`). Eight tabs cover profile, menus, delivery, public page, orders, account, notifications and server activity. Menus includes add-ons, standalone products and item pricing. Delivery includes vendor-wide pricing, business hours and unavailable dates.

The frontend always keeps the administrator authenticated. It never signs in as a vendor and never sends an owner-only settings mutation without an explicit vendor target. Missing backend capabilities are displayed as unavailable, with writes disabled. Successful responses must explicitly contain `success: true`; failed reads are shown as errors.

## Already present in the schema

- Vendor profile: `vendorUpdate(input: VendorUpdateMutationInput!)`, with `input.id` identifying the vendor.
- Menu and product metadata, prices, tax, guest limits, publishing: `productMutation(input: ProductInput!, attachments: [ProductAttachmentInput])`. `input.vendor` identifies the vendor; `productType` is `menu` or `add-on`. `addOnType` distinguishes `DEPENDENT` and `INDEPENDENT` products. Publishing uses `menuStatus: "active"`, drafts `"draft"`, paused `"paused"`.
- Product deletion: `productDelete(id: ID)`. The frontend loads the item and checks its vendor first; the resolver must independently authorize and check ownership transactionally.
- Orders: `adminVendorOrders`, `adminOrder`, `adminUpdateOrderStatus`. Acceptance uses `ACCEPTED`, rejection `CANCELED`, completion `DELIVERED`. Cancellation and completion follow the server action flags. The frontend rechecks the order before submitting and supplies reason plus customer/vendor notification flags.
- Account: existing `updateVendorStatus` integration. Activate, suspend, deactivate require a reason; no permanent account deletion is introduced.
- Activity: `vendorAuditLog(vendorId)` supplies actor, action, timestamp, status and note. The UI does not invent client-side audit entries.

**Please confirm resolver authorization, vendor targeting, draft visibility and audit coverage for these existing operations. Schema availability alone does not prove that an admin is authorized.** In particular, `vendorAddOns(vendor: String, ...)` must permit authorized admins to list this vendor's draft and paused products, not silently limit the result to the authenticated user's own vendor.

## Required extensions to existing mutations

Add an optional `vendorId: ID` argument to these existing mutations, preserving current vendor self-service calls without that argument. Also support `reason: String` for audit context:

| Mutation | Existing input / arguments | Frontend section |
| --- | --- | --- |
| `vendorSettingsMutation` | `input: VendorSettingsInput!` | Business address, description, public page images |
| `updateVendorBusinessProfile` | `input: VendorBusinessProfileInput!` | Business details (supported by adapter) |
| `updateVendorDeliverySettings` | `input: VendorDeliverySettingsInput!` | Areas, fees, pickup, days, slots, limits |
| `updateVendorNotificationPreferences` | `input: VendorNotificationPreferencesInput!` | Email, SMS, push, order preferences |
| `updateVendorBusinessHours` | `input: [VendorBusinessHourInput!]!` | Weekly availability |
| `upsertVendorSpecialClosure` | `input: VendorSpecialClosureInput!` | Unavailable date ranges |
| `deleteVendorSpecialClosure` | `id: ID!` | Remove unavailable dates |
| `vendorKitchenStatusUpdate` | `isKitchenActive: Boolean!` | Pause / resume orders |
| `vendorMenuMutation` | Existing input, attachments and menuItems | Included menu dishes |

For menu editing keep `input: VendorMenuInput!`, `attachments: [ProductAttachmentInput]`, `menuItems: [MenuItemInput]`. The frontend sends `vendorId` separately and sends dishes as `menuItems`. Preserve existing optional add-on associations when omitted. Do not replace them with an empty list. The frontend preserves attachments when unchanged and retains non-cover gallery images when replacing a cover.

When `vendorId` is provided, resolve that vendor explicitly, authorize the administrator's section permission, and never fall back to `me.vendor`. Reject cross-vendor product, menu item, closure, service area and attachment IDs. For omitted vendorId retain the existing authorized self-service behavior.

Delivery uses lowercase modes `both`, `delivery`, `pickup`, and weekday codes `mo`, `tu`, `we`, `th`, `fr`, `sa`, `su`. Decimal amounts are strings, e.g. `"150.00"`. Confirm that business-hour `day` accepts full lowercase weekday names, as the current admin form sends `monday` through `sunday`.

Example after implementing the extension:

```graphql
mutation AdminDelivery($vendorId: ID!, $input: VendorDeliverySettingsInput!, $reason: String!) {
  updateVendorDeliverySettings(vendorId: $vendorId, input: $input, reason: $reason) {
    success
    message
    errors { field message code }
  }
}
```

## New vendor-wide pricing contract

Implemented by the backend and confirmed in the live schema. The frontend uses this contract:

```graphql
extend type Query {
  adminVendorPricing(vendorId: ID!): AdminVendorPricing
  adminVendorPermissions(vendorId: ID!): [String!]!
}

type AdminVendorPricing {
  currency: String!
  minimumOrderValue: Decimal!
  minimumGuests: Int!
  extraCharges: [AdminVendorExtraCharge!]!
}
type AdminVendorExtraCharge { name: String!, amount: Decimal! }
input AdminVendorExtraChargeInput { name: String!, amount: Decimal! }
input AdminVendorPricingInput {
  currency: String!
  minimumOrderValue: Decimal!
  minimumGuests: Int!
  extraCharges: [AdminVendorExtraChargeInput!]!
}
type AdminVendorManagementError { field: String, message: String!, code: String }
type AdminVendorPricingPayload {
  success: Boolean!
  message: String
  errors: [AdminVendorManagementError!]
}
extend type Mutation {
  adminUpdateVendorPricing(vendorId: ID!, input: AdminVendorPricingInput!, reason: String!): AdminVendorPricingPayload!
}
```

Apply these minimums and extra charges in checkout and order pricing on the server, including any customer/vendor API consumers. A stored admin setting must not merely change its displayed value. Validate currency against supported currencies, nonnegative finite amounts, minimumGuests >= 1, and named charges. Specify tax treatment and pricing precedence for existing bookings before releasing this endpoint.

## Permissions and auditing

`adminVendorPermissions(vendorId)` must return only effective grants for the authenticated administrator and selected vendor:

- `vendor.profile.write`
- `vendor.menus.write`
- `vendor.products.write`
- `vendor.pricing.write`
- `vendor.availability.write`
- `vendor.delivery.write`
- `vendor.page.write`
- `vendor.orders.write`
- `vendor.account.write`
- `vendor.notifications.write`
- `vendor.activity.read`

If this field exists, the frontend honors its list exactly, including an empty list. Until it exists, only existing `admin` and `system-manager` roles receive editable controls; other admin-panel roles are read-only. If feature discovery fails, all management writes are disabled. The server must enforce every operation regardless of UI state and should additionally provide appropriate read permissions for sensitive data.

Persist audit records atomically with every successful change, including existing vendorUpdate, productMutation, productDelete and order/account changes. Record the administrator from auth context, target vendor, entity ID, action, time, changed fields / before-after diff and reason where supplied. Do not trust actor IDs from request input. Redact credentials and unnecessary personal information. Product mutations now support audit reasons and the frontend supplies them. The generic vendorUpdate profile mutation still has no reason argument; it requires automatic audit coverage.

Keep existing orders, invoices and payment history when menus/products are removed or accounts suspended/deactivated. Enforce allowed order transitions, ownership and revisions inside the write transaction; a frontend preflight read cannot prevent a concurrent update. Return explicit failures and field validation errors. Clarify image URL/file ID cleanup rules so old image references cannot override replacements.

## Acceptance checks before production enablement

1. Authorized admin can modify vendor A while their own account and vendor B stay unchanged.
2. Each denied section permission is rejected server-side, including handcrafted GraphQL requests. Non-admin vendor users cannot supply another vendorId.
3. Product, closure, dish and order IDs belonging to B are rejected when A is the target.
4. Draft and paused items appear for authorized admins; paging preserves the selected vendor.
5. Publish, delete, suspend and order status updates preserve historical orders and payments.
6. Every successful mutation produces a durable server audit entry with the authenticated admin actor; failed changes produce no success entry.
7. Pricing changes affect checkout calculations correctly, not only the admin page.
8. Existing vendor self-service requests without vendorId continue working.
9. Retry, network errors and concurrent order updates never produce a false success or an invalid transition.

Local verification covers mocked transport authorization/ownership/failure cases, value validation, lint and production bundling. No authenticated production mutation or end-to-end backend behavior has been tested.

## Orders reference screens

Selected-vendor Orders now includes summary metrics, status/date filters, 10-row paging, details, printing, customer history and included-dish adjustment requests. Read queries use adminOrders(input: {vendorId, page, pageSize}) and adminOrder; adjustment dish source uses explicit vendorOrder(id), and submission uses createVendorOrderAdjustment(input). All records and replacement menus are checked against the selected vendor. The client rechecks pending requests and ownership before submission and preserves a retry idempotency key. Event/date, guest count, delivery address and price overrides are excluded from the adjustment payload.

The deployed schema accepts these operations (validated with skipped resolvers), but authenticated admin access to vendorOrder and createVendorOrderAdjustment has not been independently verified. Backend resolvers must authorize admin/system-manager for the selected order, audit the authenticated actor and validate all nested item IDs inside the transaction. If the existing vendor-specific resolver rejects admins, extend that resolver or provide an admin equivalent; frontend schema validation does not establish resolver authorization.

## Catalog transport compatibility

The live schema uses different representations for similar editor fields. ProductInput.dietaryTags, availableDays and blackoutDates are String fields carrying JSON arrays. VendorMenuInput uses native lists for those fields. The editor retains arrays, and serializeProductInput encodes only product mutation variables; foodTypes and allergens remain ID lists. Already serialized strings are not encoded twice.

The product detail query returns allergens as strings. taxonomySelection resolves saved names/IDs to the taxonomy checkbox IDs without dropping unrecognized saved values. Product/menu variable validation was checked against the live schema with skipped resolvers, and regression tests cover these differences. No product was created or changed during these checks.
## Vendor Settings layout and writes

The Profile tab now uses a Settings page with Business profile and Account and security views. Business details, operating information, bank details, closures, language and notifications have independent save scopes. The bank mutation always supplies input.vendorId and preserves untouched international bank fields. Verification status comes from the server and cannot be set by this form.

Business/contact changes may require both updateVendorBusinessProfile and vendorUpdate. These are separate server operations; if only the first succeeds, the client reports a partial save and asks the user to refresh. A single transactional backend mutation would be needed for atomic updates across both resources.

Regional language uses vendorSettingsMutation with explicit vendorId, rather than the owner-only updateVendorRegionalPreferences API. Account information is read from the selected vendor's businessSettings; the UI does not change the authenticated administrator's password or sign-in information. Standalone business city is not exposed by the current profile input; city information remains part of Business address.

Order loading now uses the vendor-filtered adminOrders list directly, including invoice references, status, customer, delivery schedule and permitted actions. It does not fan out into adminOrder detail resolvers for every list row. Pages are published progressively, requests stop paging after navigation, non-advancing pages fail explicitly, and failures offer a local retry. List delivery timestamps are displayed in the selected vendor's configured timezone.

### Vendor Settings: global commission display

The Settings card now reuses `adminCommissionSettings { globalCommission { rate } }`, requesting only the global rate and using the current vendor token. A read-only live request confirmed that this selection returns the configured rate (10.00 at verification). No admin credentials or other vendors' overrides are requested. Expected permission denial is isolated from session invalidation and leaves the global value unavailable rather than inventing a default.

The applied rate is independently read through `me.vendor.effectiveCommissionPercentage` (currently Int). Global and applied rates must not substitute for each other; zero is valid and absent values remain unavailable. Changes to display rates never recalculate historical commissions.

A dedicated vendor-authenticated query such as `vendorCommissionSettings { globalRate effectiveRate source updatedAt }` would be preferable long term. It should resolve the authenticated vendor server-side and preserve decimal precision for both values. The current frontend is connected through the existing queries and does not require that new endpoint to show the global rate.