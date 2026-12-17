import { mergeApprovalQueues } from "./approvalQueue.js";
import i18n from "../../../i18n";
import { executeProtectedGraphqlRequest } from "../../../app/api/protectedGraphqlClient.js";
import { formatMoney } from "../../../utils/formatMoney.js";
import {
  ADMIN_DASHBOARD_OVERVIEW_QUERY,
  ADMIN_UPDATE_VENDOR_APPROVAL_STATUS_MUTATION,
} from "./dashboardQueries.js";

function tr(key, options) {
  return i18n.t(`adminDashboard.${key}`, options);
}

function toInitials(value) {
  return `${value ?? ""}`
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

function normalizeTrend(trend) {
  if (!trend) {
    return null;
  }

  return {
    direction: `${trend.direction ?? ""}`.trim().toUpperCase() || "NEUTRAL",
    percentage: Number(trend.percentage ?? 0),
    label: trend.label || "",
  };
}

function normalizeApprovalStatus(value) {
  const normalized = `${value ?? ""}`.trim().toUpperCase();

  switch (normalized) {
    case "REVIEWING":
      return "Reviewing";
    case "APPROVED":
      return "Approved";
    case "REJECTED":
      return "Rejected";
    default:
      return "Pending";
  }
}

function normalizeQuickActionRoute(route) {
  const rawRoute = `${route ?? ""}`.trim();
  if (!rawRoute) {
    return "";
  }

  const stripped = rawRoute.replace(/^\/admin/i, "") || rawRoute;

  switch (stripped) {
    case "/payouts":
    case "/payments":
      return "/payouts";
    default:
      return stripped.startsWith("/") ? stripped : `/${stripped}`;
  }
}

function buildOverviewInput(filters) {
  if (!filters?.dateRange?.startDate || !filters?.dateRange?.endDate) {
    return {};
  }

  return {
    dateRange: {
      startDate: filters.dateRange.startDate,
      endDate: filters.dateRange.endDate,
    },
    timezone: filters.timezone || "Europe/Oslo",
  };
}

export async function getAdminDashboardOverviewRequest(filters) {
  const data = await executeProtectedGraphqlRequest(ADMIN_DASHBOARD_OVERVIEW_QUERY, {
    input: buildOverviewInput(filters),
  });

  const overview = data?.adminDashboardOverview;
  if (!overview) {
    throw new Error(tr("api.loadOverviewError"));
  }

  const approvalQueue = mergeApprovalQueues(data.pendingQueue, data.reviewingQueue);
  const topPerformingVendors = Array.isArray(overview?.topPerformingVendors) ? overview.topPerformingVendors : [];

  return {
    stats: Array.isArray(overview.stats)
      ? overview.stats.map((item) => ({
          id: `${item?.id ?? ""}`.trim().toUpperCase(),
          title: item?.title || tr("common.metric"),
          value: String(item?.id || "").toUpperCase() === "PENDING_APPROVALS" ? String(approvalQueue.total) : item?.currency || `${item?.id ?? ""}`.toUpperCase() === "REVENUE"
            ? formatMoney(item?.rawValue ?? item?.value)
            : item?.value || "0",
          rawValue: String(item?.id || "").toUpperCase() === "PENDING_APPROVALS" ? approvalQueue.total : Number(item?.rawValue ?? 0),
          currency: item?.currency || "",
          note: item?.note || "",
          trend: normalizeTrend(item?.trend),
        }))
      : [],
    chart: {
      metricOptions: Array.isArray(overview?.chart?.metricOptions) ? overview.chart.metricOptions : ["REVENUE", "ORDERS"],
      defaultMetric: `${overview?.chart?.defaultMetric ?? "REVENUE"}`.trim().toUpperCase(),
      points: Array.isArray(overview?.chart?.points)
        ? overview.chart.points.map((point) => ({
            label: point?.label || "",
            startDate: point?.startDate || "",
            endDate: point?.endDate || "",
            revenue: Number(point?.revenue ?? 0),
            orders: Number(point?.orders ?? 0),
          }))
        : [],
    },
    vendorBreakdown: {
      active: Number(overview?.vendorBreakdown?.active ?? 0),
      pending: Number(overview?.vendorBreakdown?.pending ?? 0),
      outOfStock: Number(overview?.vendorBreakdown?.outOfStock ?? 0),
      topRated: Number(overview?.vendorBreakdown?.topRated ?? 0),
    },
    topPerformingVendors: topPerformingVendors.map((vendor) => ({
      id: vendor?.id || "",
      name: vendor?.name || tr("api.unknownVendor"),
      rating: Number(vendor?.rating ?? 0),
      avatar: toInitials(vendor?.name),
      avatarUrl: vendor?.avatarUrl || "",
      totalOrders: Number(vendor?.totalOrders ?? 0),
      totalRevenue: Number(vendor?.totalRevenue ?? 0),
      completionRate: Number(vendor?.completionRate ?? 0),
    })),
    approvals: Array.isArray(approvalQueue.items)
      ? approvalQueue.items.map((approval) => ({
          id: approval?.id || "",
          queueRecord: Boolean(approval?.queueRecord),
          vendorId: approval?.vendorId || "",
          vendorName: approval?.vendorName || tr("api.unknownVendor"),
          avatarUrl: approval?.avatarUrl || "",
          avatar: approval?.avatarInitials || toInitials(approval?.vendorName),
          type: approval?.type || tr("common.vendor"),
          location: approval?.location || tr("common.unknown"),
          submittedAt: approval?.submittedAt || "",
          submitted: approval?.submittedLabel || tr("common.notAvailable"),
          status: normalizeApprovalStatus(approval?.status),
          rawStatus: `${approval?.status ?? ""}`.trim().toUpperCase(),
          priority: approval?.priority || tr("common.normal"),
          canApprove: Boolean(approval?.canApprove),
          canReject: Boolean(approval?.canReject),
          canMarkReviewing: Boolean(approval?.canMarkReviewing),
          canMarkPending: Boolean(approval?.canMarkPending),
        }))
      : [],
    quickActions: Array.isArray(overview?.quickActions)
      ? overview.quickActions.map((action) => ({
          key: action?.key || "",
          label: action?.label || tr("common.action"),
          route: normalizeQuickActionRoute(action?.route),
          enabled: Boolean(action?.enabled),
          requiredPermission: action?.requiredPermission || "",
        }))
      : [],
  };
}

export async function updateVendorApprovalStatusRequest(input) {
  let data;
  try {
    data = await executeProtectedGraphqlRequest(ADMIN_UPDATE_VENDOR_APPROVAL_STATUS_MUTATION, { input });
  } catch (error) {
    if (/EnumMeta.*(?:not JSON serializable|not JSON serialisable)/i.test(String(error?.message || ""))) {
      const norwegian = /^(nb|no|nn)/i.test(i18n.resolvedLanguage || i18n.language || "");
      error.message = norwegian
        ? "Godkjenningen kunne ikke bekreftes på grunn av en feil i tjenesten. Oppdater siden og kontroller statusen før du prøver igjen. Kontakt kundestøtte hvis feilen fortsetter."
        : "The approval could not be confirmed because of a service error. Refresh the page and check its status before trying again. Contact support if the issue continues.";
      error.approvalStatusUnknown = true;
    }
    throw error;
  }

  const result = data?.adminUpdateVendorApprovalStatus;
  if (!result?.success || !result?.approval?.id) {
    throw new Error(result?.message || tr("api.updateApprovalError"));
  }

  return {
    message: result.message || tr("api.updated"),
    approval: {
      id: result.approval.id,
      status: normalizeApprovalStatus(result.approval.status),
      rawStatus: `${result.approval.status ?? ""}`.trim().toUpperCase(),
      updatedAt: result.approval.updatedAt || "",
    },
  };
}
