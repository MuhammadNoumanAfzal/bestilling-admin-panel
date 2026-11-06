# Closed support tickets are read-only

Latest user requirement supersedes automatic reopening: once admin closes a support ticket, the requester cannot reply to that ticket. Customer/vendor must create a new ticket. Existing history remains readable.

Frontend: customer/vendor closed composers are replaced with a localized notice and Create new ticket link. Submission handlers block closed tickets and the reply API re-fetches ticket status immediately before sending to catch stale open screens. This does not eliminate a close/reply race; the backend must enforce the rule atomically.

Required backend change to existing replySupportTicket(input): lock the ticket in the transaction, verify ownership, reject a customer/vendor reply when status is CLOSED with success false and code TICKET_CLOSED, and create no message, reopening event or notification. Remove the previous automatic CLOSED-to-OPEN transition. Keep history and original status unchanged. Do not create a new ticket automatically; requester submits the regular createSupportTicket form.

Verify: closed composer absent in both panels; new-ticket link works; direct mutation to a closed ticket is rejected; an open screen closed by admin before send is rejected; no reopening/email is emitted; normal open ticket replies continue to work. Backend source is not available here, so backend enforcement remains pending.
