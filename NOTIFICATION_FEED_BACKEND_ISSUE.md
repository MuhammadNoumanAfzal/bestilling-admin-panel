# Admin notification feed mismatch

Update: The backend developer supplied a storage/scope fix and integration guide. Frontend now uses the documented ALL feed and unified archive/restore mutations. Backend migration/deployment and authenticated verification are still required; the original response below is historical evidence, not a current live-state check.

Confirmed from the signed-in admin response on 2026-11-04:

```json
{"myNotifications":{"edges":[],"pageInfo":{"endCursor":null,"hasNextPage":false,"totalCount":0},"counts":{"total":0,"unread":0,"read":0,"archived":0,"highPriority":null}},"myNotificationUnreadCount":{"count":10}}
```

The list is empty before frontend filtering. Check the myNotifications and myNotificationUnreadCount resolvers against the same authenticated admin, recipient scope, archive rules, and notification storage. Determine whether the counter is stale or records are omitted; do not create placeholder notifications or reset unread records to hide the discrepancy. Unfiltered list counts and the unread-count resolver must agree. Verify unread, read, archived, cursor pagination, and read mutations use the same recipient scope.

Frontend now displays a service inconsistency notice, preserves the reported unread count, and disables Mark All Read while this unfiltered mismatch exists. Backend source is not present in this workspace.
