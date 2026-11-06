> Superseded support policy: closed tickets are now read-only for customer/vendor. They must create a new ticket. See CLOSED_SUPPORT_TICKET_POLICY.md; earlier automatic-reopening notes below are historical. Backend must remove automatic reopening.

# Remaining backend contracts and triggers

The supplied attachment covers ADMIN notification storage, list/count consistency, read, mark-all-read, archive and restore only. Its admin frontend integration is already applied locally. It does not establish vendor support, automatic ticket reopening, profile-change approval creation, or any email trigger. Schema existence does not confirm resolver behavior or deployed fixes.

## 5. Vendor notification count

Please confirm the vendor's own token can use the following unified API and read mutations with the same vendor-specific recipient scope. Supply an authenticated sample list/count response and confirm that orders, support, finance and other vendor notifications are all included.

```graphql
query VendorNotificationContract($first: Int!, $after: String, $filter: MyNotificationsFilterInput) {
  myNotifications(first: $first, after: $after, filter: $filter) {
    edges { cursor node { id type title message isRead isArchived createdAt entity { entityType entityId actionUrl } } }
    pageInfo { endCursor hasNextPage totalCount }
    counts { total unread read archived highPriority }
  }
  myNotificationUnreadCount { count }
}
```

Variables: {"first":20,"after":null,"filter":{"status":"ALL"}}. Test UNREAD, READ and ARCHIVED too.

Confirm markNotificationRead(id), markAllMyNotificationsRead, archiveNotification(id) and unarchiveNotification(id) work with vendor credentials and cannot affect another vendor. If vendor must use different APIs, provide their exact query/mutation documents, inputs, responses and persisted read rules.

Current vendor frontend merges vendorFinanceNotifications with synthetic order notifications and counts loaded rows, so its count can depend on fetch size and browser-local read markers. Do not treat this as fixed by the admin-only patch. We need one authoritative complete feed/count before replacing this integration.

Existing finance-only count API (not evidence of a complete vendor inbox):

```graphql
query VendorFinanceUnreadCount {
  vendorFinanceNotifications(first: 1) { totalCount unreadCount }
}
```

## 6. Closed support ticket reopens on a customer/vendor reply

Update: Backend developer now confirms replySupportTicket saves requester replies and CLOSED-to-OPEN changes atomically, protects admin replies/internal notes, logs reopening, dispatches admin notifications/email, and deduplicates identical retries within 90 seconds. Frontend consumes returned status in both list/detail, permits closed replies, and deduplicates returned messages by ID. This is a supplied backend confirmation; authenticated end-to-end behavior and email delivery have not been verified.


Existing API; no new frontend mutation needed:

```graphql
mutation ReplySupportTicket($input: ReplySupportTicketInput!) {
  replySupportTicket(input: $input) {
    success message
    messageItem { id message side createdAt author { id fullName role } }
    ticket { id status lastMessageAt unreadCount }
  }
}
```

Variables: {"input":{"ticketId":"TICKET_ID","message":"My issue is still unresolved."}}.

In the same transaction, save an authorized requester reply and change CLOSED to OPEN; admin replies/internal notes must not reopen. Preserve history/assignment and notify the admin. Return the persisted OPEN status and consistent list/detail/count results. Please confirm implementation and provide a closed-to-open sample. Full acceptance criteria: SUPPORT_TICKET_REOPEN_BACKEND.md. Customer/vendor frontend is ready to consume the returned status.

## 7. Vendor profile-change approvals

Update: Backend developer now confirms updateVendorBusinessProfile creates pending change_<id> records for existing active vendors, preserves the live profile, and applies/discards changes via adminUpdateVendorApprovalStatus. Admin queue totals and decision calls already integrate this contract; Reviewing/Pending actions and profile-specific vendor-record navigation are now connected. This is a supplied backend confirmation, not an authenticated runtime verification. A requested-versus-current field detail query is still missing, so the current View action shows vendor records, not a pending change diff.

Frontend reads the general queue, not just vendor registration status:

```graphql
query PendingApprovalQueues {
  pending: adminPendingVendorApprovals(input: {status: PENDING, limit: 100}) {
    totalItems
    items { id vendorId vendorName type status canApprove canReject submittedAt }
  }
  reviewing: adminPendingVendorApprovals(input: {status: REVIEWING, limit: 100}) {
    totalItems
    items { id vendorId vendorName type status canApprove canReject submittedAt }
  }
}
mutation DecideVendorApproval($input: AdminUpdateVendorApprovalStatusInput!) {
  adminUpdateVendorApprovalStatus(input: $input) {
    success message approval { id status updatedAt }
  }
}
```

Decision variables: {"input":{"approvalId":"APPROVAL_ID","status":"APPROVED"}}; rejection may include reason.

Please provide the exact vendor mutation that submits a profile-change request, its editable fields, and a sample response. Confirm it creates a separate approval record (with a profile-change type), keeps the approved public profile unchanged until approval, and includes it in queue totals. Approval applies the proposed values; rejection preserves the old values. Need a review detail query exposing current versus requested field values; provide the actual schema, not a new unconfirmed name. Counts must exclude decided records and not double-count existing applications. The queue/count frontend is connected, but request creation/application is not verified.

## 10. Customer email when vendor accepts an order

Update: The acceptance email integration guide has now been supplied. Vendor frontend now uses updateVendorOrderStatus(id, status, note), sends ACCEPTED, and consumes order { id status fulfillmentStatus acceptedAt }. Automatic PREPARING follows only when not already advanced. The old mutation below is retained as historical contract context; no separate email-send request is made. Schema validation, lifecycle tests, and build pass; real email delivery remains unverified.

Existing vendor action:

```graphql
mutation UpdateOrderStatus($id: ID!, $status: String!, $note: String) {
  orderStatusUpdate(id: $id, status: $status, note: $note) {
    success message instance { id status }
  }
}
```

On successful acceptance/confirmation, backend must enqueue one customer confirmation email with order reference/details and customer order link, using the customer's language. Make notification idempotent so the immediate PREPARING update does not send a duplicate. Ideally acceptance atomically enters PREPARING; current vendor frontend sends ACCEPTED through updateVendorOrderStatus, then PREPARING only if needed. No frontend send-email mutation should be necessary. Confirm event/status names, email template, recipient, worker configuration and delivery/retry behavior; supply a successful mail delivery example with sensitive data removed.

## 14. Order review action and reminders

Update: Backend developer supplied customerOrder(id) review eligibility and submitOrderReview(input). Customer order-details review UI now connects that contract: 1?5 rating/comment, eligibility and existing review, duplicate refresh, EN/NO, and /orders/:orderId?action=review deep links. Live schema checked during integration does not yet expose either root, so backend deployment is required before end-to-end verification. Reminders are backend-triggered; frontend sends no email mutation. Earlier contract exploration below is historical.

An existing review mutation was found in the live schema; please confirm order-level authorization and eligibility before a new API is created:

```graphql
mutation SubmitOrderLinkedVendorReview($input: VendorReviewInput!) {
  createVendorReview(input: $input) {
    success message
    review { id rating title comment status createdOn }
  }
}
```

Existing input example:

```json
{"input":{"vendorId":"VENDOR_ID","orderId":"ORDER_ID","rating":5,"title":"Great catering","comment":"Great food and delivery.","authorName":"CUSTOMER_NAME","authorEmail":"CUSTOMER_EMAIL"}}
```

The existing orderId field is optional String; server must verify that the authenticated customer owns that completed order, vendor matches, rating is valid, and a duplicate order review cannot be created. Do not trust author identity supplied by the browser alone.

Please provide the ACTUAL customer order-details query with fields for order-level canReview, ineligibility reason, and existing submitted review. These eligibility fields are requested capabilities, not verified existing field names. Vendor-level canReview already exists but is insufficient to determine per-order eligibility/duplicates. Confirm review moderation rules and the response for an already-reviewed order.

On completion/delivery, backend should create a customer in-app notification and email reminder linking to the order review action. Confirm reminder timing, language and idempotency; do not send reminders for canceled orders or already-submitted reviews. Frontend order-details review button/form remains to be implemented once this contract is confirmed; existing vendor reviews UI alone does not complete this requirement.

## 18. Vendor email when an order's payment clears

Update: A payment-cleared backend integration guide has now been supplied. Vendor order list/detail queries fetch customerPaymentStatus; PAID displays a green Paid/Betalt badge. Existing admin clearing actions remain connected. Actual email delivery still requires backend deployment and authenticated delivery verification. The guide uses markCustomerPaymentReceived(orderId, input), but the live schema currently exposes markCustomerPaymentReceived(id, reference, note); the frontend retains that verified signature.

Backend trigger required, rather than a frontend email query. Please identify the exact payment-clearance mutation/webhook and order payment status field(s). Send the vendor one localized confirmation when payment is confirmed cleared, including order reference, cleared amount/currency, clearance date and vendor order link. Distinguish customer payment clearance from vendor payout settlement; confirm which event the client intends. Ensure duplicate callbacks/retries cannot duplicate emails and do not send on pending/failed payment. Supply the existing mutation/query contract and a sample successful cleared-order response plus delivery evidence with sensitive data removed.

## Notification guide correction

The newest supplied sample uses NotificationFilterInput and node.actionUrl, but the live schema still expects MyNotificationsFilterInput and entity { actionUrl }. The frontend retains the verified schema. No rewrite to the incompatible example is needed.

## Requested delivery from backend

For each item: exact supported GraphQL documents/variables, one sanitized authenticated response, supported roles, deployed commit/migration status, and server-side trigger test results. Do not share tokens or passwords. For email triggers, confirm deployed email worker/provider configuration and delivery outcome; a GraphQL schema entry does not prove an email was sent.
