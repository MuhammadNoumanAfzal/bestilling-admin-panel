import { executeProtectedGraphqlRequest } from "../../../app/api/protectedGraphqlClient.js";
import {
  ADMIN_ADD_ORDER_NOTE_MUTATION,
  ADMIN_ASSIGN_ORDER_RIDER_MUTATION,
  ADMIN_CANCEL_ORDER_MUTATION,
  ADMIN_ORDER_DETAIL_ENRICHED_QUERY,
  ADMIN_EXPORT_ORDERS_MUTATION,
  ADMIN_ORDER_ALLOWED_ACTIONS_QUERY,
  ADMIN_ORDER_AUDIT_LOGS_QUERY,
  ADMIN_ORDER_CATEGORY_BREAKDOWN_QUERY,
  COMMISSION_PREVIEW_FOR_ORDER_QUERY,
  ADMIN_ORDER_DETAIL_QUERY,
  ADMIN_ORDER_INVOICE_QUERY,
  ADMIN_ORDER_PAYMENT_RECONCILIATION_QUERY,
  ADMIN_ORDER_STATUS_FALLBACK_QUERY,
  ADMIN_ORDERS_ENRICHED_QUERY,
  ADMIN_ORDERS_QUERY,
  ADMIN_REFUND_ORDER_MUTATION,
  ADMIN_UPDATE_DELIVERY_STATUS_MUTATION,
  ADMIN_UPDATE_ORDER_STATUS_MUTATION,
  ADMIN_UPDATE_PAYMENT_STATUS_MUTATION,
} from "./ordersQueries.js";
import { formatMoney } from "../../../utils/formatMoney.js";

function getErrorMessage(result, fallbackMessage) {
  const firstError = result?.errors?.find((item) => item?.message)?.message;
  return firstError || result?.message || fallbackMessage;
}

function isSchemaFieldMissingError(error) {
  const message = `${error?.message ?? ""}`.trim().toLowerCase();
  return message.includes("cannot query field");
}

async function executePreferredOrdersQuery(query, variables) {
  try {
    return await executeProtectedGraphqlRequest(query, variables);
  } catch (error) {
    if (!isSchemaFieldMissingError(error)) {
      throw error;
    }

    return null;
  }
}

let enrichedOrderListQuerySupported;

function toInitials(value) {
  return `${value ?? ""}`
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function formatDateLabel(value, options = {}) {
  if (!value) {
    return "Not available";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return `${value}`;
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...options,
  }).format(date);
}

function formatDateTimeLabel(value) {
  if (!value) {
    return "Not scheduled";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return `${value}`;
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}



function getMoneyNumber(value) {
  if (value && typeof value === "object") {
    return Number(value.amount ?? 0);
  }

  return Number(value ?? 0);
}

function normalizeStatus(value) {
  const normalized = `${value ?? ""}`.trim().toUpperCase().replace(/[\s-]+/g, "_");

  switch (normalized) {
    case "MODIFIED":
    case "CHANGE_REQUESTED":
    case "ADJUSTMENT_REQUESTED":
    case "PENDING_CUSTOMER_APPROVAL":
      return "Modified";
    case "ACCEPTED":
    case "CONFIRMED":
      return "Accepted";
    case "PREPARING":
      return "Preparing";
    case "READY":
    case "FOOD_READY":
    case "READY_TO_DELIVER":
    case "READY_TO_DISPATCH":
      return "Ready";
    case "OUT_FOR_DELIVERY":
      return "Out for delivery";
    case "DELIVERED":
      return "Delivered";
    case "CANCELLED":
    case "CANCELED":
      return "Canceled";
    case "REFUNDED":
      return "Refunded";
    default:
      return "Pending";
  }
}

const PENDING_VENDOR_ADJUSTMENT_STATUSES = new Set([
  "PENDING",
  "PENDING_CUSTOMER_APPROVAL",
]);

const CLOSED_REJECTED_STATUSES = new Set([
  "REJECTED",
  "DECLINED",
  "CANCELED",
  "CANCELLED",
]);

function hasPendingClientModification(order) {
  if (typeof order?.hasPendingModificationRequest === "boolean") {
    return order.hasPendingModificationRequest;
  }

  return `${order?.pendingModificationRequest?.status ?? ""}`.trim().toUpperCase() === "PENDING";
}

function hasPendingVendorAdjustment(order) {
  const pendingStatus = `${order?.pendingVendorAdjustment?.status ?? ""}`.trim().toUpperCase();
  return PENDING_VENDOR_ADJUSTMENT_STATUSES.has(pendingStatus);
}

function hasRejectedLatestChange(order) {
  const vendorAdjustmentStatus = `${order?.latestVendorAdjustment?.status ?? ""}`.trim().toUpperCase();
  return CLOSED_REJECTED_STATUSES.has(vendorAdjustmentStatus);
}

function resolveAdminDisplayStatus(order) {
  if (hasPendingClientModification(order) || hasPendingVendorAdjustment(order)) {
    return "Modified";
  }

  if (hasRejectedLatestChange(order)) {
    return "Canceled";
  }

  return normalizeStatus(resolveLifecycleRawStatus(order));
}

function normalizePaymentStatus(value) {
  const normalized = `${value ?? ""}`.trim().toUpperCase();

  switch (normalized) {
    case "PAID":
      return "Paid";
    case "PAYMENT_REPORTED":
      return "Reported";
    case "FAILED":
      return "Failed";
    case "REFUNDED":
      return "Refunded";
    case "PARTIALLY_REFUNDED":
      return "Partially refunded";
    case "REFUND_PENDING":
      return "Refund pending";
    case "CANCELLED":
    case "CANCELED":
      return "Cancelled";
    default:
      return "Pending";
  }
}

function normalizeLifecycleStatusCode(value) {
  const normalized = `${value ?? ""}`.trim().toUpperCase().replace(/[\s-]+/g, "_");

  switch (normalized) {
    case "CONFIRMED":
      return "ACCEPTED";
    case "FOOD_READY":
    case "READY":
    case "READY_TO_DELIVER":
    case "READY_TO_DISPATCH":
      return "READY";
    case "IN_TRANSIT":
      return "OUT_FOR_DELIVERY";
    case "COMPLETED":
      return "DELIVERED";
    case "CANCELLED":
      return "CANCELED";
    default:
      return normalized;
  }
}

function getLifecycleStatusRank(value) {
  switch (normalizeLifecycleStatusCode(value)) {
    case "PENDING":
    case "PLACED":
      return 0;
    case "ACCEPTED":
      return 1;
    case "PREPARING":
      return 2;
    case "READY":
      return 2.5;
    case "OUT_FOR_DELIVERY":
      return 3;
    case "DELIVERED":
      return 4;
    case "CANCELED":
      return 5;
    default:
      return -1;
  }
}

function resolveMostAdvancedLifecycleStatus(...values) {
  return values.reduce((best, candidate) => {
    const candidateRank = getLifecycleStatusRank(candidate);
    const bestRank = getLifecycleStatusRank(best);
    return candidateRank > bestRank ? normalizeLifecycleStatusCode(candidate) : best;
  }, "");
}

function deriveAdminOrderPaymentStatus(order) {
  const rawPaymentStatus = `${order?.paymentStatus ?? ""}`.trim().toUpperCase();
  const capturedAt = order?.payment?.capturedAt || "";
  const refundedAt = order?.payment?.refundedAt || "";

  if (refundedAt || rawPaymentStatus === "REFUNDED") {
    return "Refunded";
  }

  if (rawPaymentStatus === "PARTIALLY_REFUNDED") {
    return "Partially refunded";
  }

  if (resolveLifecycleRawStatus(order) === "CANCELLED") {
    return rawPaymentStatus === "PAID" || capturedAt ? "Refund pending" : "Cancelled";
  }

  if (rawPaymentStatus === "PAID") {
    return "Paid";
  }

  if (capturedAt) {
    return "Paid";
  }

  if (rawPaymentStatus === "PAYMENT_REPORTED") {
    return "Reported";
  }

  if (rawPaymentStatus === "FAILED") {
    return "Failed";
  }

  return "Pending";
}

function canMarkOrderPaid(order) {
  const paymentStatus = deriveAdminOrderPaymentStatus(order);

  if (
    resolveLifecycleRawStatus(order) === "CANCELLED" ||
    paymentStatus === "Paid" ||
    paymentStatus === "Refunded" ||
    paymentStatus === "Partially refunded"
  ) {
    return false;
  }

  return Boolean(order?.flags?.canUpdatePaymentStatus);
}

function resolveLifecycleRawStatus(order) {
  const status = normalizeLifecycleStatusCode(order?.status);
  const fulfillmentStatus = `${order?.fulfillmentStatus ?? ""}`.trim().toUpperCase();
  const deliveryStatus = `${order?.delivery?.status ?? ""}`.trim().toUpperCase();

  if (order?.canceledAt || status === "CANCELLED" || status === "CANCELED") {
    return "CANCELLED";
  }

  if (order?.deliveredAt || order?.delivery?.deliveredAt || status === "DELIVERED") {
    return "DELIVERED";
  }

  // The current order stage takes precedence over a stale delivery subrecord.
  if (status === "READY") return "READY";

  if (order?.outForDeliveryAt || status === "OUT_FOR_DELIVERY" || deliveryStatus === "OUT_FOR_DELIVERY") {
    return "OUT_FOR_DELIVERY";
  }

  if (normalizeLifecycleStatusCode(fulfillmentStatus) === "READY") return "READY";

  if (order?.preparedAt || status === "PREPARING") {
    return "PREPARING";
  }

  if (order?.acceptedAt || status === "ACCEPTED" || status === "CONFIRMED") {
    return "ACCEPTED";
  }

  return `${fulfillmentStatus || deliveryStatus || status}`.trim().toUpperCase();
}

function normalizeTimelineStatus(value) {
  const normalized = `${value ?? ""}`.trim().toUpperCase();

  switch (normalized) {
    case "COMPLETED":
      return "completed";
    case "CURRENT":
      return "current";
    case "FAILED":
      return "failed";
    default:
      return "pending";
  }
}

function createTimelineStep(step) {
  return {
    key: step.key,
    label: step.label,
    status: step.status,
    happenedAt: step.happenedAt || "",
    happenedAtLabel: formatDateTimeLabel(step.happenedAt),
    description: step.description,
    actor: step.actor || "",
  };
}

function buildProductionTimeline(order) {
  const rawStatus = resolveLifecycleRawStatus(order);
  const rawPaymentStatus = `${order?.paymentStatus ?? ""}`.trim().toUpperCase();

  const placedAt = order?.placedAt || "";
  const acceptedAt = order?.acceptedAt || "";
  const preparedAt = order?.preparedAt || "";
  const outForDeliveryAt = order?.outForDeliveryAt || "";
  const deliveredAt = order?.deliveredAt || "";
  const canceledAt = order?.canceledAt || "";
  const refundedAt = order?.payment?.refundedAt || "";

  const currentStage =
    canceledAt || rawStatus === "CANCELLED" || rawStatus === "CANCELED"
      ? "canceled"
      : rawStatus === "REFUNDED" || rawPaymentStatus === "REFUNDED" || rawPaymentStatus === "PARTIALLY_REFUNDED"
      ? "refunded"
      : deliveredAt || rawStatus === "DELIVERED" || rawStatus === "COMPLETED"
      ? "delivered"
      : outForDeliveryAt || rawStatus === "OUT_FOR_DELIVERY" || rawStatus === "IN_TRANSIT"
      ? "out_for_delivery"
      : preparedAt || rawStatus === "PREPARING" || rawStatus === "FOOD_READY" || rawStatus === "READY"
      ? "preparing"
      : acceptedAt || rawStatus === "ACCEPTED" || rawStatus === "CONFIRMED"
      ? "accepted"
      : "placed";

  const steps = [
    createTimelineStep({
      key: "placed",
      label: "Placed",
      status: "completed",
      happenedAt: placedAt,
      description: "Customer placed the order.",
    }),
    createTimelineStep({
      key: "accepted",
      label: "Accepted",
      status:
        currentStage === "placed"
          ? "pending"
          : ["accepted", "preparing", "out_for_delivery", "delivered", "refunded"].includes(currentStage)
          ? "completed"
          : "failed",
      happenedAt: acceptedAt,
      description: "Vendor accepted and confirmed the order.",
    }),
    createTimelineStep({
      key: "preparing",
      label: "Preparing",
      status:
        currentStage === "preparing"
          ? "current"
          : ["out_for_delivery", "delivered", "refunded"].includes(currentStage)
          ? "completed"
          : currentStage === "canceled"
          ? "failed"
          : "pending",
      happenedAt: preparedAt,
      description: "Kitchen or vendor is preparing the order.",
    }),
    createTimelineStep({
      key: "out_for_delivery",
      label: "Out for delivery",
      status:
        currentStage === "out_for_delivery"
          ? "current"
          : ["delivered", "refunded"].includes(currentStage)
          ? "completed"
          : currentStage === "canceled"
          ? "failed"
          : "pending",
      happenedAt: outForDeliveryAt,
      description: "Order left the vendor and is on the way.",
    }),
    createTimelineStep({
      key: "delivered",
      label: "Delivered",
      status:
        currentStage === "delivered" || currentStage === "refunded"
          ? "completed"
          : currentStage === "canceled"
          ? "failed"
          : "pending",
      happenedAt: deliveredAt,
      description: "Order was delivered successfully.",
    }),
  ];

  if (currentStage === "canceled") {
    steps.push(
      createTimelineStep({
        key: "canceled",
        label: "Canceled",
        status: "failed",
        happenedAt: canceledAt,
        description: order?.cancellationReason
          ? `Order was canceled. Reason: ${order.cancellationReason}`
          : "Order was canceled before completion.",
      }),
    );
  }

  if (currentStage === "refunded") {
    steps.push(
      createTimelineStep({
        key: "refunded",
        label: rawPaymentStatus === "PARTIALLY_REFUNDED" ? "Partially refunded" : "Refunded",
        status: "completed",
        happenedAt: refundedAt,
        description:
          rawPaymentStatus === "PARTIALLY_REFUNDED"
            ? "A partial refund was processed for this order."
            : "The order payment was refunded.",
      }),
    );
  }

  return steps;
}

function buildAddressLabel(address) {
  if (!address) {
    return "Not provided";
  }

  if (typeof address === "string") {
    return address.trim() || "Not provided";
  }

  return [
    address.address,
    address.line1,
    address.line2,
    address.city,
    address.postCode,
    address.postalCode,
    address.country,
  ]
    .filter(Boolean)
    .join(", ") || "Not provided";
}

function fallbackValue(value, fallback = "Not available") {
  const normalized = `${value ?? ""}`.trim();
  return normalized || fallback;
}

function toIsoOrNull(value) {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function buildOrdersInput(filters = {}) {
  const startDate = toIsoOrNull(filters.dateFrom);
  const endDate = toIsoOrNull(filters.dateTo);

  return {
    search: filters.search || null,
    vendorId: filters.vendorId || null,
    status: filters.status || null,
    paymentStatus: filters.paymentStatus || null,
    eventType: filters.eventType || null,
    dateRange: {
      startDate,
      endDate,
    },
    page: Number(filters.page ?? 1),
    limit: Number(filters.limit ?? 10),
    sort: {
      field: filters.sortField || "PLACED_AT",
      direction: filters.sortDirection || "DESC",
    },
  };
}

function buildCategoryBreakdownInput(filters = {}) {
  const startDate = toIsoOrNull(filters.dateFrom);
  const endDate = toIsoOrNull(filters.dateTo);

  return {
    vendorId: filters.vendorId || null,
    dateRange: {
      startDate,
      endDate,
    },
  };
}

function normalizeOrderRow(item) {
  const customerName = item?.customer?.fullName || "Unknown customer";
  const vendorName = item?.vendor?.businessName || "Unknown vendor";
  const currency = item?.amount?.currency || "NOK";
  const paymentStatus = deriveAdminOrderPaymentStatus(item);
  const canMarkPaid = canMarkOrderPaid(item);
  const eventLabel =
    `${item?.eventName ?? item?.eventType ?? item?.delivery?.type ?? ""}`.trim() ||
    "Not specified";
  const guestCount =
    item?.guestCount === 0 || item?.guestCount
      ? Number(item.guestCount)
      : 0;

  return {
    id: item?.id || "",
    orderNumber: item?.orderNumber || item?.id || "Not available",
    customer: customerName,
    customerId: item?.customer?.id || "",
    customerEmail: item?.customer?.email || "",
    customerAvatar: toInitials(customerName),
    customerAvatarUrl: item?.customer?.avatarUrl || "",
    vendor: vendorName,
    vendorId: item?.vendor?.id || "",
    vendorCity: item?.vendor?.city || item?.delivery?.city || "",
    vendorAvatar: toInitials(vendorName),
    vendorAvatarUrl: item?.vendor?.avatarUrl || "",
    eventType: eventLabel,
    guestCount,
    placedAt: item?.placedAt || "",
    dateTime: formatDateTimeLabel(item?.placedAt),
    amount: formatMoney(item?.amount?.total, currency),
    amountValue: getMoneyNumber(item?.amount?.total),
    status: resolveAdminDisplayStatus(item),
    rawStatus: resolveLifecycleRawStatus(item),
    paymentStatus,
    rawPaymentStatus: `${item?.paymentStatus ?? ""}`.trim().toUpperCase(),
    fulfillmentStatus: normalizeStatus(item?.fulfillmentStatus || item?.status),
    rawFulfillmentStatus: `${item?.fulfillmentStatus ?? item?.status ?? ""}`.trim().toUpperCase(),
    deliveryType: "",
    deliveryStatus: normalizeStatus(item?.delivery?.status || item?.fulfillmentStatus || item?.status),
    rawDeliveryStatus: `${item?.delivery?.status ?? item?.fulfillmentStatus ?? item?.status ?? ""}`.trim().toUpperCase(),
    scheduledAt: item?.placedAt || "",
    deliveredAt: item?.delivery?.deliveredAt || item?.deliveredAt || "",
    invoiceUrl: item?.payment?.invoiceUrl || "",
    receiptUrl: item?.payment?.receiptUrl || "",
    flags: {
      canMarkDelivered: Boolean(item?.flags?.canMarkDelivered),
      canCancel: Boolean(item?.flags?.canCancel),
      canRefund: Boolean(item?.flags?.canRefund),
      canUpdatePaymentStatus: canMarkPaid,
    },
    actions: {
      canCancel: Boolean(item?.flags?.canCancel),
      canRefund: Boolean(item?.flags?.canRefund),
      canMarkPaid,
      canMarkDelivered: Boolean(item?.flags?.canMarkDelivered),
      canAssignVendor: false,
      canDownloadInvoice: Boolean(item?.payment?.invoiceUrl || item?.payment?.receiptUrl),
    },
  };
}

function buildSummaryFromRows(rows, fallbackRevenueValue) {
  const totalOrders = rows.length;
  const paidOrders = rows.filter((row) => row.paymentStatus === "Paid").length;
  const pendingOrders = rows.filter(
    (row) => row.status === "Pending" && row.paymentStatus !== "Paid",
  ).length;
  const refundOrReviewOrders = rows.filter((row) =>
    ["Refunded", "Partially refunded"].includes(row.paymentStatus),
  ).length;
  const deliveredOrders = rows.filter((row) => row.status === "Delivered").length;

  return [
    {
      id: "total",
      title: "Total Orders",
      value: `${totalOrders}`,
    },
    {
      id: "paid",
      title: "Paid Orders",
      value: `${paidOrders}`,
    },
    {
      id: "pending",
      title: "Pending Orders",
      value: `${pendingOrders}`,
    },
    {
      id: "review",
      title: "Refund / Review",
      value: `${refundOrReviewOrders}`,
    },
    {
      id: "delivered",
      title: "Delivered Orders",
      value: `${deliveredOrders}`,
    },
    {
      id: "revenue",
      title: "Revenue",
      value: fallbackRevenueValue,
    },
  ];
}

function normalizeSummary(summary, rows, pageInfo) {
  const totalItems = Number(pageInfo?.totalItems ?? 0);

  if (Array.isArray(rows) && rows.length > 0 && totalItems === rows.length) {
    return buildSummaryFromRows(
      rows,
      formatMoney(summary?.totalRevenue, summary?.currency || "NOK"),
    );
  }

  return [
    {
      id: "total",
      title: "Total Orders",
      value: `${Number(summary?.totalOrders ?? 0)}`,
    },
    {
      id: "paid",
      title: "Paid Orders",
      value: `${Number(summary?.paidOrders ?? 0)}`,
    },
    {
      id: "pending",
      title: "Pending Orders",
      value: `${Number(summary?.pendingOrders ?? 0)}`,
    },
    {
      id: "review",
      title: "Refund / Review",
      value: `${Number(summary?.refundOrReviewOrders ?? 0)}`,
    },
    {
      id: "delivered",
      title: "Delivered Orders",
      value: `${Number(summary?.deliveredOrders ?? 0)}`,
    },
    {
      id: "revenue",
      title: "Revenue",
      value: formatMoney(summary?.totalRevenue, summary?.currency || "NOK"),
    },
  ];
}

function normalizeCategoryBreakdown(items) {
  return Array.isArray(items)
    ? items.map((item) => ({
        label: item?.label || "Uncategorized",
        orderCount: Number(item?.orderCount ?? 0),
        percentage: Number(item?.percentage ?? 0),
        revenue: formatMoney(item?.revenue, "NOK"),
      }))
    : [];
}

function normalizeOrderDetail(order) {
  if (!order?.id) {
    return null;
  }

  const currency = order?.amount?.currency || "NOK";
  const customerName = order?.customer?.fullName || "Unknown customer";
  const vendorName = order?.vendor?.businessName || "Unknown vendor";
  const paymentStatus = deriveAdminOrderPaymentStatus(order);
  const canMarkPaid = canMarkOrderPaid(order);
  const itemCount = Array.isArray(order?.items)
    ? order.items.reduce((sum, item) => sum + Number(item?.quantity ?? 0), 0)
    : 0;
  const guestCount =
    order?.guestCount === 0 || order?.guestCount
      ? Number(order.guestCount)
      : itemCount;

  return {
    id: order.id,
    orderNumber: order.orderNumber || order.id,
    status: resolveAdminDisplayStatus(order),
    rawStatus: resolveLifecycleRawStatus(order),
    paymentStatus,
    rawPaymentStatus: `${order.paymentStatus ?? ""}`.trim().toUpperCase(),
    fulfillmentStatus: normalizeStatus(resolveLifecycleRawStatus(order)),
    placedAt: order.placedAt || "",
    placedAtLabel: formatDateTimeLabel(order.placedAt),
    acceptedAtLabel: formatDateTimeLabel(order.acceptedAt),
    preparedAtLabel: formatDateTimeLabel(order.preparedAt),
    outForDeliveryAtLabel: formatDateTimeLabel(order.outForDeliveryAt),
    deliveredAtLabel: formatDateTimeLabel(order.deliveredAt),
    canceledAtLabel: formatDateTimeLabel(order.canceledAt),
    cancellationReason: order.cancellationReason || "",
    eventType: order.delivery?.type || "Not specified",
    eventDateValue: order.eventDate || "",
    eventDate: order.eventDate ? formatDateLabel(order.eventDate) : "Not scheduled",
    eventTime: order.eventTime || "Not specified",
    guestCount,
    source: order?.source || "Not specified",
    specialInstructions:
      order?.specialInstructions ||
      order?.orderNotes ||
      "No special instructions added.",
    amount: {
      subtotal: formatMoney(order?.amount?.subtotal, currency),
      tax: formatMoney(order?.amount?.tax, currency),
      deliveryFee: formatMoney(order?.amount?.deliveryFee, currency),
      serviceFee: formatMoney(order?.amount?.serviceFee, currency),
      tip: formatMoney(order?.amount?.tip, currency),
      discount: formatMoney(order?.amount?.discount, currency),
      refundAmount: formatMoney(
        order?.amount?.refunded ?? order?.amount?.refundAmount,
        currency,
      ),
      total:
        formatMoney(order?.amount?.total ?? order?.amount?.formattedTotal),
      balanceDue: formatMoney(
        Number(order?.amount?.total ?? 0) -
          Number(order?.amount?.refunded ?? order?.amount?.refundAmount ?? 0),
        currency,
      ),
    },
    customer: {
      id: order?.customer?.id || "",
      fullName: customerName,
      email: fallbackValue(order?.customer?.email),
      phone: fallbackValue(order?.customer?.phone),
      avatar: toInitials(customerName),
      avatarUrl: order?.customer?.avatarUrl || "",
      totalOrders:
        order?.customer?.totalOrders === 0 || order?.customer?.totalOrders
          ? Number(order.customer.totalOrders)
          : null,
      totalSpent: order?.customer?.totalSpent
        ? formatMoney(order.customer.totalSpent, order.customer.totalSpent.currency || currency)
        : "",
      address:
        buildAddressLabel(order?.customer?.defaultAddress) !== "Not provided"
          ? buildAddressLabel(order?.customer?.defaultAddress)
          : buildAddressLabel(order?.delivery?.address) !== "Not provided"
            ? buildAddressLabel(order?.delivery?.address)
            : fallbackValue(order?.delivery?.city, "Not provided"),
    },
    vendor: {
      id: order?.vendor?.id || "",
      businessName: vendorName,
      email: fallbackValue(order?.vendor?.email),
      phone: fallbackValue(order?.vendor?.phone),
      avatar: toInitials(vendorName),
      avatarUrl: order?.vendor?.avatarUrl || "",
      city:
        order?.vendor?.address?.city ||
        order?.vendor?.city ||
        "Not available",
      address: buildAddressLabel(order?.vendor?.address),
      postalCode: fallbackValue(order?.vendor?.postalCode, ""),
      totalOrders:
        order?.vendor?.totalOrders === 0 || order?.vendor?.totalOrders
          ? Number(order.vendor.totalOrders)
          : null,
      rating:
        typeof order?.vendor?.rating === "number"
          ? order.vendor.rating
          : order?.vendor?.rating !== null && order?.vendor?.rating !== undefined && `${order.vendor.rating}`.trim() !== ""
            ? Number(order.vendor.rating)
            : null,
    },
    delivery: {
      type: order?.delivery?.type || "DELIVERY",
      status: normalizeStatus(order?.delivery?.status || order?.fulfillmentStatus || order?.status),
      scheduledAt: formatDateTimeLabel(order?.delivery?.scheduledAt),
      deliveredAt: formatDateTimeLabel(order?.delivery?.deliveredAt),
      recipientName: order?.delivery?.recipientName || customerName,
      recipientPhone: order?.delivery?.recipientPhone || order?.customer?.phone || "Not provided",
      city: order?.delivery?.city || order?.delivery?.address?.city || "",
      address: buildAddressLabel(order?.delivery?.address),
      riderName: order?.delivery?.rider?.fullName || "Not assigned",
      riderPhone: order?.delivery?.rider?.phone || "Not provided",
      riderId: order?.delivery?.rider?.id || "",
    },
    items: Array.isArray(order?.items)
      ? order.items.map((item) => ({
          id: item?.id || "",
          menuId: item?.menuItemId || "",
          name: item?.name || "Unnamed item",
          imageUrl: item?.imageUrl || "",
          quantity: Number(item?.quantity ?? 0),
          unitPrice: formatMoney(item?.unitPrice, currency),
          totalPrice: formatMoney(item?.totalPrice, currency),
          notes: item?.notes || "",
          options: Array.isArray(item?.options)
            ? item.options
                .map((option) =>
                  option?.name && option?.value
                    ? `${option.name}: ${option.value}`
                    : "",
                )
                .filter(Boolean)
            : [],
          addons: Array.isArray(item?.addons)
            ? item.addons.map((addon) => ({
                id: addon?.id || "",
                name: addon?.name || "Add-on",
                quantity: Number(addon?.quantity ?? 0),
                unitPrice: formatMoney(addon?.unitPrice, currency),
                totalPrice: formatMoney(addon?.totalPrice, currency),
              }))
            : [],
        }))
      : [],
    timeline: buildProductionTimeline(order),
    payment: {
      method: order?.payment?.method || "Not specified",
      transactionId: order?.payment?.transactionId || "Not available",
      provider: order?.payment?.provider || "Not specified",
      providerReference: order?.payment?.providerReference || "Not available",
      capturedAt: formatDateTimeLabel(order?.payment?.capturedAt),
      refundedAt: formatDateTimeLabel(order?.payment?.refundedAt),
      invoiceUrl: order?.payment?.invoiceUrl || "",
      receiptUrl: order?.payment?.receiptUrl || "",
    },
    notes: [],
    flags: {
      canCancel: Boolean(order?.flags?.canCancel),
      canRefund: Boolean(order?.flags?.canRefund),
      canMarkPaid,
      canMarkDelivered: Boolean(order?.flags?.canMarkDelivered),
      canAssignRider: Boolean(order?.flags?.canAssignRider),
      canReschedule: Boolean(order?.flags?.canReschedule),
    },
    actions: {
      canCancel: Boolean(order?.flags?.canCancel),
      canRefund: Boolean(order?.flags?.canRefund),
      canMarkPaid,
      canMarkDelivered: Boolean(order?.flags?.canMarkDelivered),
      canAssignVendor: Boolean(order?.flags?.canAssignRider),
      canDownloadInvoice: Boolean(order?.payment?.invoiceUrl || order?.payment?.receiptUrl),
    },
    updatedAtValue: order?.deliveredAt || order?.outForDeliveryAt || order?.preparedAt || order?.acceptedAt || order?.canceledAt || order?.placedAt || "",
    updatedAtLabel: formatDateTimeLabel(
      order?.deliveredAt ||
      order?.outForDeliveryAt ||
      order?.preparedAt ||
      order?.acceptedAt ||
      order?.canceledAt ||
      order?.placedAt,
    ),
  };
}

function normalizeCommissionPreview(preview) {
  if (!preview?.orderId) {
    return null;
  }

  return {
    orderId: preview.orderId || "",
    appliedRuleType: preview.appliedRuleType || "Not available",
    appliedRuleSource: preview.appliedRuleSource || preview.appliedRuleType || "Not available",
    appliedRuleId: preview.appliedRuleId || "",
    appliedRuleLabel: preview.appliedRuleLabel || "Not available",
    commissionModel: preview.commissionModel || "Not available",
    ratePercent:
      preview.ratePercent === 0 || preview.ratePercent
        ? `${preview.ratePercent}%`
        : "Not available",
    grossOrderAmount: formatMoney(preview.grossOrderAmount),
    grossCommission: formatMoney(preview.grossCommission),
    fixedFee: formatMoney(preview.fixedFee),
    vatOnCommission: formatMoney(preview.vatOnCommission),
    totalCommission: formatMoney(preview.totalCommission),
    vendorPayable: formatMoney(preview.vendorPayable),
  };
}

function findFallbackPaymentOrderStatus(fallbackItems, orderId) {
  if (!Array.isArray(fallbackItems) || !orderId) {
    return "";
  }

  const normalizedOrderId = `${orderId}`.trim();
  const directMatch = fallbackItems.find(
    (item) => `${item?.order?.id ?? ""}`.trim() === normalizedOrderId,
  );

  return directMatch?.order?.status || "";
}

function mergeAdminOrderChangeState(baseOrder, detailOrder) {
  if (!detailOrder) {
    return baseOrder;
  }

  return {
    ...baseOrder,
    pendingVendorAdjustment:
      detailOrder?.pendingVendorAdjustment ?? baseOrder?.pendingVendorAdjustment ?? null,
    latestVendorAdjustment:
      detailOrder?.latestVendorAdjustment ?? baseOrder?.latestVendorAdjustment ?? null,
    pendingModificationRequest:
      detailOrder?.pendingModificationRequest ?? baseOrder?.pendingModificationRequest ?? null,
    latestModificationRequest:
      detailOrder?.latestModificationRequest ?? baseOrder?.latestModificationRequest ?? null,
    canceledAt: detailOrder?.canceledAt || baseOrder?.canceledAt || "",
    cancellationReason: detailOrder?.cancellationReason || baseOrder?.cancellationReason || "",
    status: detailOrder?.status || baseOrder?.status,
    fulfillmentStatus: detailOrder?.fulfillmentStatus || baseOrder?.fulfillmentStatus,
    delivery: detailOrder?.delivery || baseOrder?.delivery,
  };
}

export async function getAdminOrdersRequest(filters) {
  const variables = {
    input: buildOrdersInput(filters),
  };
  let data = null;

  if (enrichedOrderListQuerySupported !== false) {
    data = await executePreferredOrdersQuery(ADMIN_ORDERS_ENRICHED_QUERY, variables);
    enrichedOrderListQuerySupported = Boolean(data);
  }

  if (!data) {
    data = await executeProtectedGraphqlRequest(ADMIN_ORDERS_QUERY, variables);
  }
  const response = data?.adminOrders;

  if (!response) {
    throw new Error("Unable to load orders.");
  }

  const responseItems = Array.isArray(response.items) ? response.items : [];
  // The list query already contains the fields required by the table. Fetching a
  // full detail record and payment fallback for every row made one page load 20+ requests.
  const normalizedRows = responseItems.map(normalizeOrderRow);
  const page = Math.max(1, Number(filters?.page) || 1);
  const pageSize = Math.max(1, Number(filters?.limit) || 10);
  // The list schema exposes the matching count in summary, even when it
  // does not expose pageInfo. A page's row count is not the total count.
  const totalItems = Math.max(0, Number(response?.pageInfo?.totalItems ?? response?.summary?.totalOrders ?? responseItems.length) || 0);
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const normalizedPageInfo = {
    page,
    pageSize,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };

  return {
    rows: normalizedRows,
    summaryCards: normalizeSummary(
      response.summary,
      normalizedRows,
      normalizedPageInfo,
    ),
    pageInfo: normalizedPageInfo,
    filterOptions: {
      vendors: Array.isArray(response?.filterOptions?.vendors) ? response.filterOptions.vendors : [],
      statuses: Array.isArray(response?.filterOptions?.statuses)
        ? response.filterOptions.statuses.map(normalizeStatus)
        : [],
      paymentStatuses: Array.isArray(response?.filterOptions?.paymentStatuses)
        ? response.filterOptions.paymentStatuses.map(normalizePaymentStatus)
        : [],
      eventTypes: Array.isArray(response?.filterOptions?.eventTypes)
        ? response.filterOptions.eventTypes
        : [],
    },
  };
}

export async function getAdminOrderCategoryBreakdownRequest(filters) {
  const data = await executeProtectedGraphqlRequest(ADMIN_ORDER_CATEGORY_BREAKDOWN_QUERY, {
    input: buildCategoryBreakdownInput(filters),
  });

  return normalizeCategoryBreakdown(data?.adminOrderCategoryBreakdown?.items);
}

export async function getAdminOrderDetailRequest(orderId) {
  const [data, fallbackData] = await Promise.all([
    executePreferredOrdersQuery(ADMIN_ORDER_DETAIL_ENRICHED_QUERY, {
      id: orderId,
    }).then((result) => result || executeProtectedGraphqlRequest(ADMIN_ORDER_DETAIL_QUERY, {
      id: orderId,
    })),
    executeProtectedGraphqlRequest(ADMIN_ORDER_STATUS_FALLBACK_QUERY, {
      search: `${orderId}`,
      page: 1,
      pageSize: 20,
    }).catch(() => null),
  ]);

  const rawOrder = data?.adminOrder || null;
  const fallbackStatus = findFallbackPaymentOrderStatus(
    fallbackData?.adminPayments?.items,
    rawOrder?.id || orderId,
  );
  const resolvedStatus = resolveMostAdvancedLifecycleStatus(
    rawOrder?.status,
    rawOrder?.fulfillmentStatus,
    rawOrder?.delivery?.status,
    fallbackStatus,
  );

  const enrichedOrder =
    rawOrder && resolvedStatus
      ? {
          ...rawOrder,
          status: resolvedStatus,
          fulfillmentStatus: resolveMostAdvancedLifecycleStatus(
            rawOrder.fulfillmentStatus,
            rawOrder.delivery?.status,
            rawOrder.status,
            fallbackStatus,
          ) || resolvedStatus,
          delivery: rawOrder.delivery
            ? {
                ...rawOrder.delivery,
                status:
                  resolveMostAdvancedLifecycleStatus(
                    rawOrder.delivery.status,
                    rawOrder.fulfillmentStatus,
                    rawOrder.status,
                    fallbackStatus,
                  ) || resolvedStatus,
              }
            : rawOrder.delivery,
        }
      : rawOrder;

  const detail = normalizeOrderDetail(enrichedOrder);

  if (!detail) {
    throw new Error("Unable to load order details.");
  }

  return detail;
}

export async function getCommissionPreviewForOrderRequest(orderId) {
  const data = await executeProtectedGraphqlRequest(COMMISSION_PREVIEW_FOR_ORDER_QUERY, {
    orderId,
  });

  return normalizeCommissionPreview(data?.commissionPreviewForOrder);
}

export async function getAdminOrderAllowedActionsRequest(orderId) {
  const data = await executeProtectedGraphqlRequest(ADMIN_ORDER_ALLOWED_ACTIONS_QUERY, { orderId });
  return data?.adminOrderAllowedActions || null;
}

export async function getAdminOrderAuditLogsRequest(orderId) {
  const data = await executeProtectedGraphqlRequest(ADMIN_ORDER_AUDIT_LOGS_QUERY, { orderId });
  return Array.isArray(data?.adminOrderAuditLogs) ? data.adminOrderAuditLogs : [];
}

export async function getAdminOrderPaymentReconciliationRequest(orderId) {
  const data = await executeProtectedGraphqlRequest(ADMIN_ORDER_PAYMENT_RECONCILIATION_QUERY, { orderId });
  return data?.adminOrderPaymentReconciliation || null;
}

export async function updateOrderStatusRequest(input) {
  const data = await executeProtectedGraphqlRequest(ADMIN_UPDATE_ORDER_STATUS_MUTATION, {
    input,
  });
  const result = data?.adminUpdateOrderStatus;

  if (!result?.success) {
    throw new Error(getErrorMessage(result, "Unable to update order status."));
  }

  return result;
}

export async function updateOrderPaymentStatusRequest(input) {
  const data = await executeProtectedGraphqlRequest(ADMIN_UPDATE_PAYMENT_STATUS_MUTATION, {
    input,
  });
  const result = data?.adminUpdatePaymentStatus;

  if (!result?.success) {
    throw new Error(getErrorMessage(result, "Unable to update payment status."));
  }

  return result;
}

export async function cancelOrderRequest(input) {
  const data = await executeProtectedGraphqlRequest(ADMIN_CANCEL_ORDER_MUTATION, {
    input,
  });
  const result = data?.cancelOrder;

  if (!result?.success) {
    throw new Error(getErrorMessage(result, "Unable to cancel order."));
  }

  return result;
}

export async function refundOrderRequest(input) {
  const data = await executeProtectedGraphqlRequest(ADMIN_REFUND_ORDER_MUTATION, {
    input,
  });
  const result = data?.refundOrder;

  if (!result?.success) {
    throw new Error(getErrorMessage(result, "Unable to refund order."));
  }

  return result;
}

export async function assignOrderRiderRequest(input) {
  const data = await executeProtectedGraphqlRequest(ADMIN_ASSIGN_ORDER_RIDER_MUTATION, {
    input,
  });
  const result = data?.adminAssignOrderRider;

  if (!result?.success) {
    throw new Error(getErrorMessage(result, "Unable to assign rider."));
  }

  return result;
}

export async function updateDeliveryStatusRequest(input) {
  const data = await executeProtectedGraphqlRequest(ADMIN_UPDATE_DELIVERY_STATUS_MUTATION, {
    input,
  });
  const result = data?.adminUpdateDeliveryStatus;

  if (!result?.success) {
    throw new Error(getErrorMessage(result, "Unable to update delivery status."));
  }

  return result;
}

export async function addOrderNoteRequest(input) {
  const data = await executeProtectedGraphqlRequest(ADMIN_ADD_ORDER_NOTE_MUTATION, {
    input,
  });
  const result = data?.adminAddOrderNote;

  if (!result?.success || !result?.note) {
    throw new Error(getErrorMessage(result, "Unable to add order note."));
  }

  return {
    message: result.message || "Note added.",
    note: {
      id: result.note.id || "",
      message: result.note.message || "",
      createdAt: result.note.createdAt || "",
      createdAtLabel: formatDateTimeLabel(result.note.createdAt),
      createdBy: result.note.createdBy?.name || "Admin",
    },
  };
}

export async function getAdminOrderInvoiceRequest(orderId) {
  const data = await executeProtectedGraphqlRequest(ADMIN_ORDER_INVOICE_QUERY, { orderId });
  const invoice = data?.adminOrderInvoice;

  if (!invoice) {
    throw new Error("Unable to fetch order invoice.");
  }

  return invoice;
}

export async function exportAdminOrdersRequest(input) {
  const data = await executeProtectedGraphqlRequest(ADMIN_EXPORT_ORDERS_MUTATION, {
    input,
  });
  const result = data?.adminExportOrders;

  if (!result?.success || !result?.fileUrl) {
    throw new Error(getErrorMessage(result, "Unable to export orders."));
  }

  return result;
}
