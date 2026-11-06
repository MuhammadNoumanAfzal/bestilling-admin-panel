> Superseded support policy: closed tickets are now read-only for customer/vendor. They must create a new ticket. See CLOSED_SUPPORT_TICKET_POLICY.md; earlier automatic-reopening notes below are historical. Backend must remove automatic reopening.

# Reopen closed support tickets when the requester replies

Update: Backend developer now confirms replySupportTicket saves requester replies and CLOSED-to-OPEN changes atomically, protects admin replies/internal notes, logs reopening, dispatches admin notifications/email, and deduplicates identical retries within 90 seconds. Frontend consumes returned status in both list/detail, permits closed replies, and deduplicates returned messages by ID. This is a supplied backend confirmation; authenticated end-to-end behavior and email delivery have not been verified.


Frontend is prepared in the customer and vendor panels: closed-ticket replies remain enabled, English/Norwegian notices explain reopening, and both the conversation and ticket list apply the status returned by the reply mutation. Admin ticket details already refresh every 10 seconds and on focus. Server-side reopening is handled by the supplied backend update, not these frontend repositories.

## Existing mutation (no new frontend API needed)

```graphql
mutation ReplySupportTicket($input: ReplySupportTicketInput!) {
  replySupportTicket(input: $input) {
    success
    message
    messageItem {
      id
      side
      message
      createdAt
      author { id fullName role }
    }
    ticket {
      id
      status
      lastMessageAt
      unreadCount
    }
  }
}
```

Variables:

```json
{"input":{"ticketId":"TICKET_ID","message":"My issue is still unresolved."}}
```

## Required backend behavior

- Authenticate the caller and verify ownership/access. For a customer/vendor reply to their CLOSED ticket, persist the reply and change status to OPEN in the same transaction. OPEN represents reopened; do not introduce a new REOPENED enum solely for this feature.
- Return the persisted OPEN status in replySupportTicket.ticket.status. Subsequent supportTicket and mySupportTickets reads must agree, including from another browser.
- Admin replies and internal notes must not reopen a closed ticket. Other ticket states should retain their existing behavior; this request targets CLOSED only.
- Preserve ticket ID, conversation, attachments, and assignment. Record the reopening in the activity history with actor and timestamp.
- Update admin unread/activity counters and send the assigned admin/support inbox an in-app notification linked to the ticket, using the same notification recipient scope as its list/count APIs. Avoid duplicate notifications on retries.
- Blank, invalid, unauthorized, or failed replies must not reopen a ticket. Serialize concurrent close/reply operations so saved status reflects the actual operation order.

## Verification

Close a ticket as admin; reply as its customer/vendor; confirm one new message, OPEN status, updated admin counters, and an admin notification. Repeat for both roles, a fresh browser, an admin reply (stays CLOSED), an empty/unauthorized reply (no changes), and a retried send (no duplicate notification). Automatic reopening requires backend deployment and has not been verified in an authenticated session.
