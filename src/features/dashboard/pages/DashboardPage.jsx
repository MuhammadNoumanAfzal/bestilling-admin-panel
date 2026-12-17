import ProfileChangeReviewModal from "../components/ProfileChangeReviewModal.jsx";
import { getApprovalDetailPath } from "../api/approvalRoutes.js";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useOutletContext } from "react-router-dom";
import Swal from "sweetalert2";
import {
  DollarSign,
  Calendar,
  Store,
  Users,
  Clock,
  Headphones,
} from "lucide-react";

import StatCard from "../components/StatCard.jsx";
import RevenueAnalyticsChart from "../components/RevenueAnalyticsChart.jsx";
import VendorBreakdownCard from "../components/VendorBreakdownCard.jsx";
import TopPerformingVendors from "../components/TopPerformingVendors.jsx";
import PendingVendorApprovalsTable from "../components/PendingVendorApprovalsTable.jsx";
import QuickActionsGrid from "../components/QuickActionsGrid.jsx";
import DateFilterDropdown from "../components/DateFilterDropdown.jsx";
import { getDateRangeForFilter } from "../data/dashboardData.js";
import {
  getAdminDashboardOverviewRequest,
  updateVendorApprovalStatusRequest,
} from "../api/dashboardApi.js";
import {
  approveVendorApplicationRequest,
  rejectVendorApplicationRequest,
} from "../../vendors/api/vendorsApi.js";

const statIcons = {
  REVENUE: DollarSign,
  ORDERS: Calendar,
  ACTIVE_VENDORS: Store,
  CUSTOMERS: Users,
  PENDING_APPROVALS: Clock,
  OPEN_SUPPORT: Headphones,
};

export default function DashboardPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { setPageHeaderAction } = useOutletContext();
  function getApprovalFailureText(error) {
    if (error?.isAuthenticationError) {
      return t("adminDashboard.alerts.sessionExpired");
    }
    if (/EnumMeta.*(?:not JSON serializable|not JSON serialisable)/i.test(String(error?.message || ""))) {
      return /^(nb|no|nn)/i.test(i18n.resolvedLanguage || i18n.language || "")
        ? "Godkjenningen kunne ikke bekreftes på grunn av en feil i tjenesten. Oppdater siden og kontroller statusen før du prøver igjen. Kontakt kundestøtte hvis feilen fortsetter."
        : "The approval could not be confirmed because of a service error. Refresh the page and check its status before trying again. Contact support if the issue continues.";
    }

    const validationErrors = Array.isArray(error?.validationErrors) ? error.validationErrors : [];
    const messages = validationErrors
      .map((item) => {
        const key = `${item?.code || item?.field || ""}`.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_");
        return key
          ? t(`adminDashboard.approvalBlockers.${key}`, { defaultValue: item?.message || "" })
          : item?.message;
      })
      .filter(Boolean);

    return messages[0] || error?.message || t("adminDashboard.alerts.updateFallback");
  }
  const [timeframe, setTimeframe] = useState("Last 7 days");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [dashboardData, setDashboardData] = useState({
    stats: [],
    chart: { metricOptions: ["REVENUE", "ORDERS"], defaultMetric: "REVENUE", points: [] },
    vendorBreakdown: { active: 0, pending: 0, outOfStock: 0, topRated: 0 },
    topPerformingVendors: [],
    approvals: [],
    quickActions: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [approvalActionId, setApprovalActionId] = useState("");
  const [profileApproval, setProfileApproval] = useState(null);

  const dateRange = useMemo(
    () => getDateRangeForFilter(timeframe, customStart, customEnd),
    [customEnd, customStart, timeframe],
  );

  const dashboardFilters = useMemo(
    () => ({
      dateRange: dateRange
        ? {
            startDate: dateRange.start.toISOString(),
            endDate: dateRange.end.toISOString(),
          }
        : null,
      timezone: "Europe/Oslo",
    }),
    [dateRange],
  );

  useEffect(() => {
    let isMounted = true;

    async function loadDashboard() {
      setIsLoading(true);
      setLoadError("");

      try {
        const response = await getAdminDashboardOverviewRequest(dashboardFilters);

        if (!isMounted) {
          return;
        }

        setDashboardData(response);
      } catch (error) {
        if (isMounted) {
          setLoadError(t(error?.isAuthenticationError ? "adminDashboard.alerts.sessionExpired" : "adminDashboard.alerts.loadFallback"));
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadDashboard();

    return () => {
      isMounted = false;
    };
  }, [dashboardFilters, t]);

  function handleCustomDateChange(start, end) {
    setCustomStart(start);
    setCustomEnd(end);
  }

  function handleStatCardNavigate(statId) {
    switch (statId) {
      case "REVENUE":
        navigate("/reports");
        break;
      case "ORDERS":
        navigate("/orders");
        break;
      case "ACTIVE_VENDORS":
        navigate("/vendors?tab=Active");
        break;
      case "CUSTOMERS":
        navigate("/customers");
        break;
      case "PENDING_APPROVALS":
        document.getElementById("pending-approvals")?.scrollIntoView({ behavior: "smooth", block: "start" });
        break;
      case "OPEN_SUPPORT":
        navigate("/support");
        break;
      default:
        navigate("/dashboard");
        break;
    }
  }

  async function handleUpdateStatus(approval, nextStatus) {
    let rejectionReason = "";

    if (nextStatus === "REJECTED") {
      const rejectionPrompt = await Swal.fire({
        title: t("adminDashboard.alerts.rejectTitle"),
        input: "textarea",
        inputLabel: t("adminDashboard.alerts.reasonLabel"),
        inputPlaceholder: t("adminDashboard.alerts.reasonPlaceholder"),
        showCancelButton: true,
        cancelButtonText: t("adminDashboard.common.cancel"),
        confirmButtonText: t("adminDashboard.alerts.rejectConfirm"),
        confirmButtonColor: "#d83f3f",
        cancelButtonColor: "#c8b9aa",
        inputValidator: (value) => (!value?.trim() ? t("adminDashboard.alerts.reasonRequired") : undefined),
      });

      if (!rejectionPrompt.isConfirmed) {
        return;
      }

      rejectionReason = rejectionPrompt.value || "";
    }

    try {
      setApprovalActionId(approval.id);

      let response;
      if (approval.queueRecord) {
        response = await updateVendorApprovalStatusRequest({ approvalId: approval.id, status: String(nextStatus).toUpperCase(), ...(rejectionReason ? { reason: rejectionReason } : {}) });
      } else if (nextStatus === "APPROVED") {
        response = await approveVendorApplicationRequest(approval.id, {});
      } else if (nextStatus === "REJECTED") {
        response = await rejectVendorApplicationRequest(approval.id, {
          reason: rejectionReason,
          note: rejectionReason,
        });
      } else {
        response = await updateVendorApprovalStatusRequest({
          approvalId: approval.id,
          status: String(nextStatus || "").trim().toUpperCase(),
        });
      }

      setDashboardData((current) => ({
        ...current,
        approvals: current.approvals.map((item) =>
          item.id === approval.id
            ? {
                ...item,
                status:
                  nextStatus === "APPROVED"
                    ? "Approved"
                    : nextStatus === "REJECTED"
                      ? "Rejected"
                      : response.approval.status,
                rawStatus:
                  nextStatus === "APPROVED"
                    ? "APPROVED"
                    : nextStatus === "REJECTED"
                      ? "REJECTED"
                      : response.approval.rawStatus,
                canApprove:
                  nextStatus === "APPROVED" || nextStatus === "REJECTED"
                    ? false
                    : response.approval.rawStatus === "PENDING" || response.approval.rawStatus === "REVIEWING",
                canReject:
                  nextStatus === "APPROVED" || nextStatus === "REJECTED"
                    ? false
                    : response.approval.rawStatus === "PENDING" || response.approval.rawStatus === "REVIEWING",
              }
            : item,
        ),
      }));

      setDashboardData(await getAdminDashboardOverviewRequest(dashboardFilters));
      setProfileApproval(null);

      await Swal.fire({
        icon: "success",
        title: t("adminDashboard.alerts.approvalUpdated"),
        text: t("adminDashboard.api.updated"),
        confirmButtonText: t("adminDashboard.common.ok"),
        confirmButtonColor: "#cf6e38",
      });
    } catch (error) {
      await Swal.fire({
        icon: "error",
        title: error?.approvalStatusUnknown || /EnumMeta.*(?:not JSON serializable|not JSON serialisable)/i.test(String(error?.message || "")) ? (/^(nb|no|nn)/i.test(i18n.resolvedLanguage || i18n.language || "") ? "Status ikke bekreftet" : "Approval status not confirmed") : t(error?.isAuthenticationError ? "adminDashboard.alerts.sessionExpired" : "adminDashboard.alerts.approvalBlocked"),
        text: getApprovalFailureText(error),
        confirmButtonText: t("adminDashboard.common.ok"),
        confirmButtonColor: "#cf6e38",
      });
    } finally {
      setApprovalActionId("");
    }
  }

  useEffect(() => {
    setPageHeaderAction(
      <DateFilterDropdown
        selectedFilter={timeframe}
        onChangeFilter={setTimeframe}
        startDate={customStart}
        endDate={customEnd}
        onCustomDateChange={handleCustomDateChange}
      />,
    );

    return () => setPageHeaderAction(null);
  }, [customEnd, customStart, setPageHeaderAction, timeframe]);

  return (
    <div className="space-y-6">
      <section className="flex justify-end lg:hidden">
        <DateFilterDropdown
          selectedFilter={timeframe}
          onChangeFilter={setTimeframe}
          startDate={customStart}
          endDate={customEnd}
          onCustomDateChange={handleCustomDateChange}
        />
      </section>

      {loadError ? (
        <div className="rounded-[16px] border border-[#efd7cc] bg-white px-5 py-8 text-center text-[15px] font-medium text-[#9f4d33]">
          {loadError}
        </div>
      ) : null}

      <section className="grid gap-3 grid-cols-2 sm:grid-cols-3 xl:grid-cols-6">
        {dashboardData.stats.map((stat) => (
          <StatCard
            key={stat.id}
            title={t(`adminDashboard.stats.${stat.id}.title`, { defaultValue: stat.title })}
            value={stat.value}
            note={stat.note}
            trend={stat.trend}
            icon={statIcons[stat.id]}
            onClick={() => handleStatCardNavigate(stat.id)}
          />
        ))}
      </section>

      <section className="grid items-stretch gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <RevenueAnalyticsChart
            chart={dashboardData.chart}
            isLoading={isLoading}
            timeframe={timeframe}
          />
        </div>
        <div className="flex h-full flex-col gap-4 lg:col-span-4">
          <VendorBreakdownCard breakdown={dashboardData.vendorBreakdown} />
          <TopPerformingVendors vendors={dashboardData.topPerformingVendors} />
        </div>
      </section>

      <section>
        <div id="pending-approvals" />
        {profileApproval ? <ProfileChangeReviewModal approval={profileApproval} onClose={() => setProfileApproval(null)} onDecide={handleUpdateStatus} busy={Boolean(approvalActionId)} /> : null}
        <PendingVendorApprovalsTable
          onViewDetails={approval => { if (String(approval.id).startsWith("change_") || approval.type === "Profile change") setProfileApproval(approval); else navigate(getApprovalDetailPath(approval)); }}
          approvalActionId={approvalActionId}
          approvals={dashboardData.approvals}
          onUpdateStatus={handleUpdateStatus}
        />
      </section>

      <section>
        <QuickActionsGrid actions={dashboardData.quickActions} />
      </section>
    </div>
  );
}
