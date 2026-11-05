import { createCurrentNotificationClient } from "./currentNotificationClient.js";
import { executeProtectedGraphqlRequest } from "../../../app/api/protectedGraphqlClient.js";
import {
  CREATE_ADMIN_NOTIFICATION_MUTATION,
  FINANCE_NOTIFICATION_DETAIL_QUERY,
} from "./notificationsQueries.js";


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

function deriveChannels() {
  return ["in-app"];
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

function isSupportNotificationId(id) {
  return String(id || "").startsWith("support-ticket-");
}

function normalizeCurrentNotification(node) {
  if (!node?.id) return null;
  const item = normalizeNotification(node);
  const entity = node.entity || {};
  return {
    ...item,
    title: node.title, subject: node.emailSubject || node.title, message: node.message,
    archivedAt: node.archivedAt || "", sentAt: node.sentAt || "", role: node.role || "",
    deliveries: node.deliveries || [],
    channels: [...new Set(["in-app", ...(node.deliveries || []).map(item => String(item.channel || "").toLowerCase().replace("in_app", "in-app")).filter(Boolean)])],
    entityId: entity.entityId || "", entityType: entity.entityType || "", entityCode: entity.entityCode || "",
    actionUrl: entity.actionUrl || "",
    sentBy: node.actorName || "Go Catering",
    isArchived: Boolean(node.isArchived),
    status: node.isArchived ? "ARCHIVED" : node.isRead ? "READ" : "UNREAD",
    statusLabel: node.isArchived ? "Archived" : node.isRead ? "Read" : "Unread",
    readAt: node.readAt || "", readAtDisplay: formatDisplayDate(node.readAt),
    priority: String(node.priority || "NORMAL").toLowerCase(),
    metadata: node.metadata || {}, rawMetadata: node.metadata ? JSON.stringify(node.metadata, null, 2) : "",
  };
}
const currentNotifications = createCurrentNotificationClient(executeProtectedGraphqlRequest, normalizeCurrentNotification);
export const getMyNotificationsRequest = currentNotifications.list;
export const getMyNotificationUnreadCountRequest = currentNotifications.unreadCount;
export const getNotificationBellRequest = currentNotifications.bell;
export const markNotificationReadRequest = currentNotifications.markRead;
export const markAllNotificationsReadRequest = currentNotifications.markAllRead;
export async function getNotificationCountsRequest() {
  const result = await currentNotifications.list({ pageSize: 1 });
  return { ...result.counts, unread: result.pageInfo.unreadCount };
}

export const archiveNotificationRequest = currentNotifications.archive;

export const unarchiveNotificationRequest = currentNotifications.unarchive;

export async function getFinanceNotificationDetailRequest(id) {
  const data = await executeProtectedGraphqlRequest(FINANCE_NOTIFICATION_DETAIL_QUERY, { id });
  return normalizeNotification(data?.financeNotification);
}
