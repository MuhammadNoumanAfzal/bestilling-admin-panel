export function hasNotificationFeedMismatch({ totalItems, unreadCount }, { status, search, type } = {}) {
  return totalItems === 0 && unreadCount > 0 && !search?.trim() && !type && (!status || status === "ALL" || status === "UNREAD");
}

export const CURRENT_NOTIFICATION_FIELDS = `
  id type title emailSubject message isRead readAt isArchived archivedAt createdAt sentAt priority role audience
  deliveries { channel status deliveredAt }
  actorType actorId actorName note metadata
  entity { entityType entityId entityCode actionUrl }
`;
export const CURRENT_NOTIFICATIONS_QUERY = `
  query AdminCurrentNotifications($first: Int!, $after: String, $filter: MyNotificationsFilterInput) {
    myNotifications(first: $first, after: $after, filter: $filter) {
      edges { cursor node { ${CURRENT_NOTIFICATION_FIELDS} } }
      pageInfo { endCursor hasNextPage totalCount }
      counts { total unread read archived highPriority }
    }
    myNotificationUnreadCount { count }
  }
`;
export const CURRENT_UNREAD_QUERY = `query AdminCurrentUnreadCount { myNotificationUnreadCount { count } }`;
export const CURRENT_MARK_READ = `mutation AdminReadCurrentNotification($id: ID!) {
  markNotificationRead(id: $id) { success message notification { id isRead readAt } }
}`;
export const CURRENT_MARK_ALL_READ = `mutation AdminReadAllCurrentNotifications {
  markAllMyNotificationsRead { success message updatedCount }
}`;

export const CURRENT_ARCHIVE = `mutation AdminArchiveNotification($id: ID!) {
  archiveNotification(id: $id) { success message }
}`;
export const CURRENT_UNARCHIVE = `mutation AdminUnarchiveNotification($id: ID!) {
  unarchiveNotification(id: $id) { success message }
}`;

function count(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("The server returned an invalid notification count.");
  return value;
}

export function createCurrentNotificationClient(request, normalize = (node) => node) {
  async function list({ page = 1, pageSize = 10, status = null, search = null, type = null } = {}) {
    const safePage = Math.max(1, Math.floor(Number(page) || 1));
    const first = Math.min(100, Math.max(1, Math.floor(Number(pageSize) || 10)));
    const filter = { status: "ALL" };
    if (["UNREAD", "READ", "ARCHIVED"].includes(status)) filter.status = status;
    if (search?.trim()) filter.search = search.trim();
    if (type) filter.type = type;
    let after = null;
    const seenCursors = new Set();
    for (let currentPage = 1; currentPage <= safePage; currentPage++) {
      const data = await request(CURRENT_NOTIFICATIONS_QUERY, { first, after, filter: Object.keys(filter).length ? filter : null });
      const connection = data?.myNotifications;
      if (!connection || !Array.isArray(connection.edges) || !connection.pageInfo) throw new Error("The server returned an invalid notification feed.");
      const unreadCount = count(data?.myNotificationUnreadCount?.count);
      const totalItems = count(connection.pageInfo.totalCount);
      const pageInfo = { page: currentPage, pageSize: first, totalItems, totalPages: Math.max(1, Math.ceil(totalItems / first)), unreadCount };
      if (currentPage === safePage) return { items: connection.edges.map((edge) => normalize(edge.node)).filter(Boolean), pageInfo, counts: connection.counts };
      if (!connection.pageInfo.hasNextPage) return { items: [], pageInfo: { ...pageInfo, page: safePage }, counts: connection.counts };
      const cursor = connection.pageInfo.endCursor;
      if (!cursor || seenCursors.has(cursor)) throw new Error("Notification pagination did not advance.");
      seenCursors.add(cursor);
      after = cursor;
    }
  }
  return {
    list,
    async unreadCount() { return count((await request(CURRENT_UNREAD_QUERY, {}))?.myNotificationUnreadCount?.count); },
    async bell() { const result = await list({ pageSize: 5, status: "UNREAD" }); return { unreadCount: result.pageInfo.unreadCount, items: result.items }; },
    async archive(id) {
      const result = (await request(CURRENT_ARCHIVE, { id }))?.archiveNotification;
      if (!result?.success) throw new Error(result?.message || "Unable to archive notification.");
      return { id, message: result.message };
    },
    async unarchive(id) {
      const result = (await request(CURRENT_UNARCHIVE, { id }))?.unarchiveNotification;
      if (!result?.success) throw new Error(result?.message || "Unable to restore notification.");
      return { id, message: result.message };
    },
    async markRead(id) {
      const result = (await request(CURRENT_MARK_READ, { id }))?.markNotificationRead;
      if (!result?.success || !result.notification?.isRead || String(result.notification.id) !== String(id)) throw new Error(result?.message || "Unable to mark notification as read.");
      return { id: result.notification.id, status: "READ", statusLabel: "Read", isRead: true, readAt: result.notification.readAt || "", readAtDisplay: "Opened in app" };
    },
    async markAllRead() {
      const result = (await request(CURRENT_MARK_ALL_READ, {}))?.markAllMyNotificationsRead;
      if (!result?.success) throw new Error(result?.message || "Unable to mark notifications as read.");
      return { count: count(result.updatedCount), message: result.message };
    },
  };
}