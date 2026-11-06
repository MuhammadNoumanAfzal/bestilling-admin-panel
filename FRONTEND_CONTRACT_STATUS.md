> Superseded support policy: closed tickets are now read-only for customer/vendor. They must create a new ticket. See CLOSED_SUPPORT_TICKET_POLICY.md; earlier automatic-reopening notes below are historical. Backend must remove automatic reopening.

# Frontend integration status after supplied backend contracts

Backend documentation supplied by the user reports commit 7b5793d and applied users.0048_vendorprofilechangerequest. This is supplied information, not a deployment performed from this workspace.

- Admin notifications: unified feed/count, persisted read/mark-all/archive/restore connected.
- Vendor notifications: replaced synthetic order rows and browser-local read state with myNotifications/myNotificationUnreadCount; persisted per-user read/mark-all/archive/restore, cursor pagination, date filtering, exact count badges and retry-safe count display connected. Archived tab and restore controls added. Settings preferences still use the existing settings API.
- Support: existing replySupportTicket contract connected on customer/vendor, OPEN response updates both list/detail, retry responses deduplicated, admin refresh retained. Automatic reopening, notifications and email are backend responsibilities.
- Profile changes: vendor already calls updateVendorBusinessProfile; admin uses the combined approval queue and general decision mutation with change_<id> unchanged. View now fetches adminVendorApprovalDetail and displays changed current/requested fields with approve/reject actions. JSON objects and JSON-encoded values are supported. Public/live values are not fabricated in the client.
- Acceptance: recommended updateVendorOrderStatus sends ACCEPTED, followed by PREPARING only if the backend has not advanced already. Customer acceptance email is backend-triggered.
- Reviews: latest contract supersedes the earlier submitOrderReview proposal. Customer order eligibility still loads customerOrder(id); submission now uses createVendorReview with orderId, vendorId, title, rating, comment and current authenticated profile identity. Backend remains responsible for verifying ownership/author and duplicate prevention. Duplicate rejection reloads eligibility. Reminder deep links /orders/:orderId?action=review open the order and review form when eligible. No fallback submission mutation or browser-triggered reminder email is used.
- Payment: server PAID customer-payment status displays Paid/Betalt in vendor list/detail. Existing admin clearing APIs remain connected; payment-cleared emails are backend-triggered, separate from vendor payouts.

## Observed live schema mismatch

During this integration, https://api.gocatering.no/graphql/ exposed createVendorReview but not customerOrder or adminVendorApprovalDetail. Confirm deployed commit, target environment and schema cache before authenticated end-to-end tests. Review and diff UIs show load failures rather than fabricate eligibility or requested changes. The guide's supplied sanitized responses were not obtained by this frontend session.

## Remaining verification

Deploy frontend changes; confirm the two missing live query roots; test vendor feed/count consistency with real vendor credentials, cross-device read/archive state, a change_<id> diff and decision, closed-ticket reply, a completed-order review and duplicate rejection, acceptance email, review reminder and payment-cleared email. No real order was accepted, paid or reviewed during schema checks.

Latest profile detail update: modal now uses adminVendorProfileChange(approvalId) with the server-provided changes array, labels and current canApprove/canReject permissions. This supersedes the adminVendorApprovalDetail integration described above. Approve/reject retains adminUpdateVendorApprovalStatus.
