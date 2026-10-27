import { executeProtectedGraphqlRequest } from "../../../app/api/protectedGraphqlClient.js";
import { getAdminSupportTicketsRequest } from "../../support/api/supportApi.js";
import {
  ADMIN_ORDER_NOTIFICATIONS_QUERY,
  CREATE_ADMIN_NOTIFICATION_MUTATION,
  ADMIN_FINANCE_NOTIFICATIONS_QUERY,
  FINANCE_NOTIFICATION_DETAIL_QUERY,
  MARK_ALL_FINANCE_NOTIFICATIONS_READ_MUTATION,
  MARK_FINANCE_NOTIFICATION_READ_MUTATION,
} from "./notificationsQueries.js";

const ADMIN_FINANCE_AUDIENCE = "ADMIN";

export async function createAdminNotificationRequest(input) {
  const data = await executeProtectedGraphqlRequest(CREATE_ADMIN_NOTIFICATION_MUTATION, { input });
  const payload = data?.createAdminNotification;

  if (!payload?.success) {
    const firstFieldError = payload?.errors?.find((error) => error?.message)?.message;
    throw new Error(firstFieldError || payload?.message || "Unable to create the notification.");
  }

  return {
    ...payload,
    notificationId: payload?.notification?.id || "",
  };
}

function appendNotificationContext(path, notification) {
  const normalizedPath = String(path || "").trim();

  if (!normalizedPath || /^https?:\/\//i.test(normalizedPath)) {
    return normalizedPath;
  }

  const notificationId = String(notification?.id || "").trim();
  if (!notificationId) {
    return normalizedPath;
  }

  const separator = normalizedPath.includes("?") ? "&" : "?";
  return `${normalizedPath}${separator}notificationId=${encodeURIComponent(notificationId)}`;
}
function parseNotificationMetadata(value) {
  if (!value) {
    return {};
  }

  if (typeof value === "object") {
    return value;
  }

  try {
    const parsed = JSON.parse(String(value));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function normalizeSupportTicketId(value) {
  const rawValue = String(value || "").trim();

  if (!rawValue) {
    return "";
  }

  const withoutQuery = rawValue.split(/[?#]/)[0].replace(/^\/+|\/+$/g, "");
  const lastSegment = withoutQuery.split("/").filter(Boolean).pop() || rawValue;
  const cleanValue = lastSegment.replace(/^support-ticket-/i, "").trim();

  return cleanValue && cleanValue !== ":id" ? cleanValue : "";
}

function getSupportTicketIdFromNotification(notification) {
  const metadata = parseNotificationMetadata(notification?.metadata);
  const rawMetadata = parseNotificationMetadata(notification?.rawMetadata);
  const actionUrl = String(notification?.actionUrl || "").trim();
  const supportPathMatch = actionUrl.match(/(?:^|\/)support\/([^/?#]+)/i);

  const candidates = [
    notification?.supportTicketId,
    notification?.ticketId,
    notification?.entityId,
    metadata.supportTicketId,
    metadata.ticketId,
    metadata.id,
    rawMetadata.supportTicketId,
    rawMetadata.ticketId,
    rawMetadata.id,
    supportPathMatch?.[1],
    isSupportNotificationId(notification?.id) ? notification.id : "",
  ];

  for (const candidate of candidates) {
    const ticketId = normalizeSupportTicketId(candidate);
    if (ticketId) {
      return ticketId;
    }
  }

  return "";
}

function buildSupportTicketTarget(notification) {
  const ticketId = getSupportTicketIdFromNotification(notification);

  return appendNotificationContext(
    ticketId ? `/support/${encodeURIComponent(ticketId)}` : "/support",
    notification,
  );
}

function formatDisplayDate(value, options = {}) {
  if (!value) {
    return "Not available";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: options.includeTime === false ? undefined : "short",
  }).format(date);
}

function formatAudienceLabel(audienceType) {
  switch (String(audienceType || "").toUpperCase()) {
    case "CLIENT":
    case "CUSTOMER":
      return "Customers";
    case "VENDOR":
      return "Vendors";
    case "ADMIN":
      return "Admins";
    default:
      return "Finance";
  }
}

function formatTypeLabel(code) {
  return String(code || "")
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatStatusLabel(item) {
  if (item?.isRead) {
    return "Read";
  }

  return "Unread";
}

function deriveChannels(item) {
  return ["in-app"];
}

function sortNotificationsByCreatedAtDesc(items) {
  return [...items].sort((left, right) => {
    const leftTime = new Date(left?.createdAt || 0).getTime();
    const rightTime = new Date(right?.createdAt || 0).getTime();
    return rightTime - leftTime;
  });
}

function getNotificationDedupKey(item) {
  const entityType = String(item?.entityType || item?.metadata?.type || "").trim().toUpperCase();
  const entityId = String(item?.entityId || item?.orderId || item?.payoutId || item?.invoiceId || "").trim();
  const createdAt = String(item?.createdAt || "").trim();
  const title = String(item?.title || "").trim().toLowerCase();
  const message = String(item?.message || "").trim().toLowerCase();

  return [entityType, entityId, createdAt, title, message].join("|");
}

function dedupeNotifications(items = []) {
  const seenKeys = new Set();

  return items.filter((item) => {
    const key = getNotificationDedupKey(item);

    if (seenKeys.has(key)) {
      return false;
    }

    seenKeys.add(key);
    return true;
  });
}

function formatRelativeTime(value) {
  if (!value) {
    return "Just now";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Just now";
  }

  const diffInSeconds = Math.round((date.getTime() - Date.now()) / 1000);
  const absSeconds = Math.abs(diffInSeconds);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

  if (absSeconds < 60) {
    return rtf.format(diffInSeconds, "second");
  }

  const diffInMinutes = Math.round(diffInSeconds / 60);
  if (Math.abs(diffInMinutes) < 60) {
    return rtf.format(diffInMinutes, "minute");
  }

  const diffInHours = Math.round(diffInMinutes / 60);
  if (Math.abs(diffInHours) < 24) {
    return rtf.format(diffInHours, "hour");
  }

  return rtf.format(Math.round(diffInHours / 24), "day");
}

function buildAdminNotificationTarget(item) {
  if (item?.payoutId) {
    return appendNotificationContext(
      `/payouts/${encodeURIComponent(item.payoutId)}`,
      item,
    );
  }

  if (item?.orderId) {
    return appendNotificationContext(
      `/orders/${encodeURIComponent(item.orderId)}`,
      item,
    );
  }

  if (item?.invoiceId) {
    return appendNotificationContext(
      `/payouts?invoiceId=${encodeURIComponent(item.invoiceId)}`,
      item,
    );
  }

  return appendNotificationContext("/notifications", item);
}

export function resolveAdminNotificationTarget(notification) {
  const actionUrl = String(notification?.actionUrl || "").trim();
  const entityId = String(notification?.entityId || "").trim();
  const entityType = String(notification?.entityType || "").trim().toUpperCase();
  const type = String(notification?.type || "").trim().toUpperCase();
  const isSupportNotification = entityType === "SUPPORT_TICKET" || type === "SUPPORT_REPLY" || type === "SUPPORT_TICKET_UPDATED" || isSupportNotificationId(notification?.id);

  if (/^https?:\/\//i.test(actionUrl)) {
    return actionUrl;
  }

  if (actionUrl) {
    let normalizedPath = actionUrl.replace(/^\/admin\b/i, "");

    if (isSupportNotification || /(?:^|\/)support(?:\/|$)/i.test(normalizedPath)) {
      return buildSupportTicketTarget(notification);
    }

    if (entityId && normalizedPath.includes(":id")) {
      normalizedPath = normalizedPath.replace(":id", encodeURIComponent(entityId));
    }

    if (normalizedPath && normalizedPath !== "/" && !normalizedPath.includes(":")) {
      return appendNotificationContext(normalizedPath, notification);
    }
  }

  if (isSupportNotification) {
    return buildSupportTicketTarget(notification);
  }

  if (entityType === "ORDER" || type === "ORDER_UPDATED" || type === "ORDER_CANCELLED") {
    return appendNotificationContext(
      entityId ? `/orders/${encodeURIComponent(entityId)}` : "/orders",
      notification,
    );
  }

  if (entityType === "PAYOUT" || type === "PAYOUT_UPDATED") {
    return appendNotificationContext(
      entityId ? `/payouts/${encodeURIComponent(entityId)}` : "/payouts",
      notification,
    );
  }

  if (entityType === "INVOICE") {
    return appendNotificationContext(
      entityId ? `/payouts?invoiceId=${encodeURIComponent(entityId)}` : "/payouts",
      notification,
    );
  }

  if (entityType === "VENDOR" || type === "VENDOR_APPROVED") {
    return appendNotificationContext(
      entityId ? `/vendors/${encodeURIComponent(entityId)}` : "/vendors",
      notification,
    );
  }

  if (entityType === "CUSTOMER") {
    return appendNotificationContext(
      entityId ? `/customers/${encodeURIComponent(entityId)}` : "/customers",
      notification,
    );
  }

  return appendNotificationContext("/notifications", notification);
}

function buildMetadata(item) {
  return {
    invoiceId: item?.invoiceId || "",
    orderId: item?.orderId || "",
    payoutId: item?.payoutId || "",
    paymentStatus: item?.paymentStatus || "",
    settlementStatus: item?.settlementStatus || "",
    payoutStatus: item?.payoutStatus || "",
    actorType: item?.actorType || "",
    actorId: item?.actorId || "",
    actorName: item?.actorName || "",
    note: item?.note || "",
    rejectionReason: item?.rejectionReason || "",
    receiptUrl: item?.receiptUrl || "",
    transferReference: item?.transferReference || "",
    paymentDate: item?.paymentDate || "",
    audience: item?.audience || "",
    type: item?.type || "",
  };
}

function buildMessage(item) {
  const fragments = [String(item?.message || "").trim()];

  if (item?.note) {
    fragments.push(`Note: ${item.note}`);
  }

  if (item?.rejectionReason) {
    fragments.push(`Reason: ${item.rejectionReason}`);
  }

  if (item?.transferReference) {
    fragments.push(`Reference: ${item.transferReference}`);
  }

  return fragments.filter(Boolean).join(" ");
}

function normalizeNotification(item) {
  const metadata = buildMetadata(item);
  const statusLabel = formatStatusLabel(item);

  return {
    id: item?.id ?? "",
    title: item?.title ?? "Finance notification",
    subject: item?.title ?? "Finance notification",
    message: buildMessage(item),
    code: item?.type ?? "",
    type: item?.type ?? "",
    typeLabel: formatTypeLabel(item?.type),
    status: statusLabel.toUpperCase(),
    statusLabel,
    createdAt: item?.createdAt ?? "",
    createdAtDisplay: formatDisplayDate(item?.createdAt),
    readAt: "",
    readAtDisplay: item?.isRead ? "Opened in app" : "",
    scheduledAt: formatDisplayDate(item?.createdAt),
    audience: formatAudienceLabel(item?.audience),
    channels: deriveChannels(item),
    sendEmail: false,
    sendPush: false,
    sendInApp: true,
    sentBy: item?.actorName || "Finance system",
    actionUrl: buildAdminNotificationTarget(item),
    entityId: item?.payoutId || item?.orderId || item?.invoiceId || "",
    entityType: item?.payoutId ? "PAYOUT" : item?.orderId ? "ORDER" : "INVOICE",
    entityCode: item?.invoiceId || item?.orderId || item?.payoutId || "",
    priority: item?.isRead ? "normal" : "high",
    audienceType: item?.audience ?? "",
    audienceId: "",
    actorType: item?.actorType ?? "",
    actorId: item?.actorId ?? "",
    isRead: Boolean(item?.isRead),
    isArchived: false,
    metadata,
    rawMetadata: Object.keys(metadata).length ? JSON.stringify(metadata, null, 2) : "",
    timeLabel: formatRelativeTime(item?.createdAt),
    note: metadata.note,
    rejectionReason: metadata.rejectionReason,
    receiptUrl: metadata.receiptUrl,
    transferReference: metadata.transferReference,
    paymentDate: metadata.paymentDate,
    invoiceId: metadata.invoiceId,
    orderId: metadata.orderId,
    payoutId: metadata.payoutId,
    paymentStatus: metadata.paymentStatus,
    settlementStatus: metadata.settlementStatus,
    payoutStatus: metadata.payoutStatus,
  };
}

function getSupportNotificationId(ticketId) {
  return `support-ticket-${ticketId}`;
}

function isSupportNotificationId(id) {
  return String(id || "").startsWith("support-ticket-");
}

function isOrderNotification(notificationOrId) {
  if (typeof notificationOrId === "string") {
    return String(notificationOrId).startsWith("order-");
  }

  return String(notificationOrId?.entityType || "").toUpperCase() === "ORDER";
}

function normalizeSupportNotification(item) {
  const unreadCount = Number(item?.unreadAdminCount || 0) || 0;
  const requesterType = String(item?.requester?.type || item?.type || "").toUpperCase();
  const audience = requesterType === "VENDOR" ? "Vendors" : "Customers";
  const createdAt = item?.lastMessageAt || item?.updatedAt || item?.createdAt || "";
  const requesterName = item?.requester?.fullName || item?.user || "Support requester";
  const subject = item?.subject || "Support ticket";

  return {
    id: getSupportNotificationId(item?.id),
    title: unreadCount > 1 ? `${unreadCount} unread support messages` : "New support response",
    subject,
    message: `${requesterName}: ${subject}`,
    code: "SUPPORT_REPLY",
    type: "SUPPORT_REPLY",
    typeLabel: "Support Reply",
    status: "UNREAD",
    statusLabel: "Unread",
    createdAt,
    createdAtDisplay: formatDisplayDate(createdAt),
    readAt: "",
    readAtDisplay: "",
    scheduledAt: formatDisplayDate(createdAt),
    audience,
    channels: ["in-app"],
    sendEmail: false,
    sendPush: false,
    sendInApp: true,
    sentBy: requesterName,
    actionUrl: `/support/${encodeURIComponent(item?.id || "")}`,
    entityId: item?.id || "",
    entityType: "SUPPORT_TICKET",
    entityCode: item?.id || "",
    priority: "high",
    audienceType: requesterType || "ADMIN",
    audienceId: "",
    actorType: requesterType,
    actorId: item?.requester?.id || "",
    isRead: false,
    isArchived: false,
    metadata: {
      supportTicketId: item?.id || "",
      unreadAdminCount: unreadCount,
      requesterType,
      type: "SUPPORT_REPLY",
    },
    rawMetadata: "",
    timeLabel: formatRelativeTime(createdAt),
    note: "",
    rejectionReason: "",
    receiptUrl: "",
    transferReference: "",
    paymentDate: "",
    invoiceId: "",
    orderId: "",
    payoutId: "",
    paymentStatus: "",
    settlementStatus: "",
    payoutStatus: "",
    notificationSource: "support",
  };
}
function normalizeOrderNotification(item) {
  const statusLabel = formatStatusLabel(item);
  const typeLabel = formatTypeLabel(item?.type || "NEW_ORDER_PLACED");

  return {
    id: item?.id ?? "",
    title: item?.title ?? "Order notification",
    subject: item?.title ?? "Order notification",
    message: String(item?.message || "").trim() || "A new order requires admin attention.",
    code: item?.type ?? "NEW_ORDER_PLACED",
    type: item?.type ?? "NEW_ORDER_PLACED",
    typeLabel,
    status: statusLabel.toUpperCase(),
    statusLabel,
    createdAt: item?.createdAt ?? "",
    createdAtDisplay: formatDisplayDate(item?.createdAt),
    readAt: "",
    readAtDisplay: item?.isRead ? "Opened in app" : "",
    scheduledAt: formatDisplayDate(item?.createdAt),
    audience: formatAudienceLabel(item?.audience || "ADMIN"),
    channels: deriveChannels(item),
    sendEmail: false,
    sendPush: false,
    sendInApp: true,
    sentBy: item?.actorName || "Order system",
    actionUrl: item?.orderId ? `/orders/${encodeURIComponent(item.orderId)}` : "/orders",
    entityId: item?.orderId || "",
    entityType: "ORDER",
    entityCode: item?.orderId || "",
    priority: item?.isRead ? "normal" : "high",
    audienceType: item?.audience ?? "ADMIN",
    audienceId: "",
    actorType: item?.actorType ?? "",
    actorId: item?.actorId ?? "",
    isRead: Boolean(item?.isRead),
    isArchived: false,
    metadata: {
      orderId: item?.orderId || "",
      actorType: item?.actorType || "",
      actorId: item?.actorId || "",
      actorName: item?.actorName || "",
      audience: item?.audience || "ADMIN",
      type: item?.type || "NEW_ORDER_PLACED",
    },
    rawMetadata: "",
    timeLabel: formatRelativeTime(item?.createdAt),
    note: "",
    rejectionReason: "",
    receiptUrl: "",
    transferReference: "",
    paymentDate: "",
    invoiceId: "",
    orderId: item?.orderId || "",
    payoutId: "",
    paymentStatus: "",
    settlementStatus: "",
    payoutStatus: "",
  };
}

async function fetchAdminFinanceNotifications({ first = 50, status = null } = {}) {
  const data = await executeProtectedGraphqlRequest(ADMIN_FINANCE_NOTIFICATIONS_QUERY, {
    first,
    status,
  });

  return data?.adminFinanceNotifications || {
    edges: [],
    unreadCount: 0,
    totalCount: 0,
  };
}

async function fetchAdminSupportNotifications({ first = 50, status = null } = {}) {
  if (status === "READ") {
    return {
      items: [],
      unreadCount: 0,
      totalCount: 0,
    };
  }

  const result = await getAdminSupportTicketsRequest({
    search: null,
    status: null,
    userType: null,
    dateFrom: null,
    dateTo: null,
    page: 1,
    pageSize: Math.max(first, 25),
    sortBy: "updatedAt",
    sortOrder: "DESC",
  });
  const unreadTickets = (result.items || []).filter(
    (item) => Number(item?.unreadAdminCount || 0) > 0,
  );
  const items = unreadTickets.slice(0, first).map(normalizeSupportNotification);
  const unreadCount = unreadTickets.reduce(
    (sum, item) => sum + (Number(item?.unreadAdminCount || 0) || 0),
    0,
  );

  return {
    items,
    unreadCount,
    totalCount: unreadTickets.length,
  };
}
async function fetchAdminOrderNotifications({ first = 50, status = null } = {}) {
  const data = await executeProtectedGraphqlRequest(ADMIN_ORDER_NOTIFICATIONS_QUERY, {
    first,
    status,
  });

  return data?.adminOrderNotifications || {
    edges: [],
    unreadCount: 0,
    totalCount: 0,
  };
}

async function fetchCombinedAdminNotifications({ first = 50, status = null } = {}) {
  const [financeConnection, orderConnection, supportConnection] = await Promise.all([
    fetchAdminFinanceNotifications({ first, status }),
    fetchAdminOrderNotifications({ first, status }).catch(() => ({
      edges: [],
      unreadCount: 0,
      totalCount: 0,
    })),
    fetchAdminSupportNotifications({ first, status }).catch(() => ({
      items: [],
      unreadCount: 0,
      totalCount: 0,
    })),
  ]);

  const financeItems = Array.isArray(financeConnection?.edges)
    ? financeConnection.edges.map((edge) => normalizeNotification(edge?.node)).filter(Boolean)
    : [];
  const orderItems = Array.isArray(orderConnection?.edges)
    ? orderConnection.edges.map((edge) => normalizeOrderNotification(edge?.node)).filter(Boolean)
    : [];
  const supportItems = Array.isArray(supportConnection?.items) ? supportConnection.items : [];
  const dedupedItems = dedupeNotifications([...financeItems, ...orderItems, ...supportItems]);
  const items = sortNotificationsByCreatedAtDesc(dedupedItems);
  const unreadCount = Math.max(
    items.filter((item) => !item.isRead && !item.isArchived).length,
    Number(financeConnection?.unreadCount || 0) + Number(orderConnection?.unreadCount || 0) + Number(supportConnection?.unreadCount || 0),
  );
  const totalCount = Math.max(
    items.length,
    Number(financeConnection?.totalCount || 0) + Number(orderConnection?.totalCount || 0) + Number(supportConnection?.totalCount || 0),
  );

  return {
    items,
    unreadCount,
    totalCount,
  };
}

export async function getMyNotificationsRequest({ page, pageSize, status } = {}) {
  const safePage = Math.max(1, page || 1);
  const safePageSize = Math.max(1, pageSize || 10);
  const connection = await fetchCombinedAdminNotifications({
    // Fetch only the rows required to build the requested combined page.
    first: safePage * safePageSize,
    status: status === "UNREAD" ? "UNREAD" : status === "READ" ? "READ" : null,
  });
  const allItems = Array.isArray(connection?.items) ? connection.items : [];
  const totalItems = Number(connection?.totalCount ?? allItems.length) || 0;
  const startIndex = (safePage - 1) * safePageSize;
  const items = allItems.slice(startIndex, startIndex + safePageSize);

  return {
    items,
    pageInfo: {
      page: safePage,
      pageSize: safePageSize,
      totalItems,
      totalPages: Math.max(1, Math.ceil(Math.max(totalItems, allItems.length) / safePageSize)),
      unreadCount: Number(connection?.unreadCount ?? 0) || 0,
    },
  };
}

export async function getMyNotificationUnreadCountRequest() {
  const connection = await fetchCombinedAdminNotifications({ first: 1 });
  return Number(connection?.unreadCount ?? 0) || 0;
}

export async function getNotificationBellRequest() {
  const connection = await fetchCombinedAdminNotifications({ first: 5 });

  return {
    unreadCount: Number(connection?.unreadCount ?? 0) || 0,
    items: Array.isArray(connection?.items) ? connection.items.slice(0, 5) : [],
  };
}

export async function getNotificationCountsRequest() {
  const connection = await fetchCombinedAdminNotifications({ first: 1 });
  return {
    total: Number(connection?.totalCount ?? 0) || 0,
    unread: Number(connection?.unreadCount ?? 0) || 0,
    archived: 0,
    highPriority: Number(connection?.unreadCount ?? 0) || 0,
  };
}

export async function markNotificationReadRequest(id, notification = null) {
  if (isSupportNotificationId(id) || isOrderNotification(notification)) {
    return {
      id,
      status: "READ",
      statusLabel: "Read",
      isRead: true,
      readAt: "",
      readAtDisplay: "Opened in app",
    };
  }

  const data = await executeProtectedGraphqlRequest(MARK_FINANCE_NOTIFICATION_READ_MUTATION, {
    id,
  });
  const result = data?.markFinanceNotificationRead;
  const readNotification = result?.notification;

  if (!result?.success || !readNotification?.id) {
    throw new Error(result?.message || "Unable to mark notification as read.");
  }

  return {
    id: readNotification.id,
    status: "READ",
    statusLabel: "Read",
    isRead: true,
    readAt: "",
    readAtDisplay: "Opened in app",
  };
}

export async function markAllNotificationsReadRequest() {
  const data = await executeProtectedGraphqlRequest(
    MARK_ALL_FINANCE_NOTIFICATIONS_READ_MUTATION,
    {
      audience: ADMIN_FINANCE_AUDIENCE,
    },
  );
  const result = data?.markAllFinanceNotificationsRead;

  if (!result?.success) {
    throw new Error(result?.message || "Unable to mark notifications as read.");
  }

  return {
    count: 0,
    message: result?.message || "Notifications marked as read.",
  };
}

export async function archiveNotificationRequest() {
  throw new Error("Finance notifications cannot be archived.");
}

export async function unarchiveNotificationRequest() {
  throw new Error("Finance notifications cannot be unarchived.");
}

export async function getFinanceNotificationDetailRequest(id) {
  const data = await executeProtectedGraphqlRequest(FINANCE_NOTIFICATION_DETAIL_QUERY, { id });
  return normalizeNotification(data?.financeNotification);
}
