import { PROFILE_CHANGE_TAB, loadProfileChangeRequests, attachProfileChangeRequests } from "../api/profileChangeRequests.js";
import { executeProtectedGraphqlRequest } from "../../../app/api/protectedGraphqlClient.js";
import ProfileChangeReviewModal from "../../dashboard/components/ProfileChangeReviewModal.jsx";
import { updateVendorApprovalStatusRequest } from "../../dashboard/api/dashboardApi.js";
import { vt, useVendorLanguage, vendorError, vendorMessage } from "../utils/vendorTranslation.js";
import { useEffect, useMemo, useState } from "react";
import { loadCompleteList, paginateFilteredRows } from "../../shared/completeList.js";
import { useOutletContext, useSearchParams } from "react-router-dom";
import Swal from "sweetalert2";
import { Users, Wifi, Clock, AlertTriangle, CircleAlert, DollarSign } from "lucide-react";
import StatCard from "../../dashboard/components/StatCard.jsx";
import DateFilterDropdown from "../../dashboard/components/DateFilterDropdown.jsx";
import { getDateRangeForFilter } from "../../dashboard/data/dashboardData.js";
import {
  getAdminVendorsRequest,
  updateVendorStatusRequest,
} from "../api/vendorsApi.js";
import TopPerformingVendorsCard from "../components/TopPerformingVendorsCard.jsx";
import VendorsTable from "../components/VendorsTable.jsx";
import VendorsToolbar from "../components/VendorsToolbar.jsx";
import VendorStatusOverviewCard from "../components/VendorStatusOverviewCard.jsx";
import AdminLoadingState from "../../shared/components/AdminLoadingState.jsx";

const PAGE_SIZE = 10;
const VENDOR_CACHE_TTL_MS = 60_000;
const vendorListCache = new Map();

const iconMap = {
  total: Users,
  active: Wifi,
  pending: Clock,
  suspended: AlertTriangle,
  revenue: DollarSign,
};

const DEFAULT_DATE_FILTER = "All time";

function hasVendorPerformance(row) {
  return Number(row?.revenueValue || 0) > 0 || Number(row?.ordersCount || 0) > 0;
}

function matchesTab(row, tab) {
  if (tab === PROFILE_CHANGE_TAB) return Boolean(row.profileChangeRequests?.length);
  if (tab === "All" || tab === "Top Performing") {
    return true;
  }

  return row.status === tab;
}

function sortRows(rows, activeTab) {
  const items = [...rows];

  if (activeTab === "Top Performing") {
    return items.sort((left, right) => right.revenueValue - left.revenueValue);
  }

  return items.sort((left, right) => {
    const leftTime = new Date(left.joinDateValue || 0).getTime();
    const rightTime = new Date(right.joinDateValue || 0).getTime();
    return rightTime - leftTime;
  });
}

function withinDateRange(value, dateRange) {
  if (!dateRange?.start && !dateRange?.end) {
    return true;
  }

  const timestamp = new Date(value || "").getTime();
  if (Number.isNaN(timestamp)) {
    return false;
  }

  const start = dateRange?.start ? new Date(dateRange.start).getTime() : null;
  const end = dateRange?.end ? new Date(dateRange.end).getTime() : null;

  if (start != null && timestamp < start) {
    return false;
  }

  if (end != null && timestamp > end) {
    return false;
  }

  return true;
}

function ratingBucket(value) {
  const rating = Number(value);
  return Number.isFinite(rating) ? Math.max(0, Math.min(5, Math.round(rating))) : 0;
}

function buildFilterOptions(rows) {
  return {
    cities: [...new Set(rows.map((row) => row.city).filter(Boolean))].sort((left, right) =>
      left.localeCompare(right),
    ),
    statuses: [...new Set(rows.map((row) => row.status).filter(Boolean))],
    ratings: [...new Set(rows.map((row) => ratingBucket(row.ratingValue)))].sort((left, right) => right - left),
  };
}

function filterVendorRows(rows, { search, city, rating, activeTab, dateRange }) {
  const normalizedSearch = `${search ?? ""}`.trim().toLowerCase();
  const normalizedCity = `${city ?? ""}`.trim().toLowerCase();

  return sortRows(
    (rows || []).filter((row) => {
      if (!matchesTab(row, activeTab)) {
        return false;
      }

      if (activeTab === "Top Performing" && (row.status !== "Active" || !hasVendorPerformance(row))) {
        return false;
      }

      if (normalizedSearch) {
        const searchable = [row.id, row.name, row.businessType, row.city, ...(row.profileChangeRequests || []).map(request => request.vendorName)]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        if (!searchable.includes(normalizedSearch)) {
          return false;
        }
      }

      if (normalizedCity && !`${row.city ?? ""}`.toLowerCase().includes(normalizedCity)) {
        return false;
      }

      if (rating != null && rating !== "" && ratingBucket(row.ratingValue) !== Number(rating)) {
        return false;
      }

      return withinDateRange(row.joinDateValue, dateRange);
    }),
    activeTab,
  );
}

function readVendorCache(cacheKey) {
  const memoryEntry = vendorListCache.get(cacheKey);
  if (memoryEntry && Date.now() - memoryEntry.savedAt < VENDOR_CACHE_TTL_MS) {
    return memoryEntry.data;
  }

  try {
    const rawEntry = window.sessionStorage.getItem(`admin-vendors:${cacheKey}`);
    const sessionEntry = rawEntry ? JSON.parse(rawEntry) : null;
    if (sessionEntry && Date.now() - sessionEntry.savedAt < VENDOR_CACHE_TTL_MS) {
      vendorListCache.set(cacheKey, sessionEntry);
      return sessionEntry.data;
    }
  } catch {
    // Caching is an enhancement; the request remains the source of truth.
  }

  return null;
}

function writeVendorCache(cacheKey, data) {
  const entry = { data, savedAt: Date.now() };
  vendorListCache.set(cacheKey, entry);

  try {
    window.sessionStorage.setItem(`admin-vendors:${cacheKey}`, JSON.stringify(entry));
  } catch {
    // Ignore unavailable or full session storage.
  }
}

function clearVendorCache() {
  vendorListCache.clear();

  try {
    Object.keys(window.sessionStorage)
      .filter((key) => key.startsWith("admin-vendors:"))
      .forEach((key) => window.sessionStorage.removeItem(key));
  } catch {
    // The in-memory cache has already been cleared.
  }
}

export default function VendorsPage() {
  useVendorLanguage();
  const { setPageHeaderAction } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const [profileApproval, setProfileApproval] = useState(null);
  const [approvalBusy, setApprovalBusy] = useState(false);
  const [refreshRevision, setRefreshRevision] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");
  const [cityFilter, setCityFilter] = useState("");
  const [ratingFilter, setRatingFilter] = useState("");
  const [activeTab, setActiveTab] = useState(searchParams.get("tab") || "All");
  const [currentPage, setCurrentPage] = useState(1);
  const [timeframe, setTimeframe] = useState(DEFAULT_DATE_FILTER);
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [stats, setStats] = useState([]);
  const [rows, setRows] = useState([]);
  const [pageInfo, setPageInfo] = useState({ page: 1, pageSize: PAGE_SIZE, totalItems: 0, totalPages: 1 });
  const [filterOptions, setFilterOptions] = useState({
    cities: [],
    statuses: [],
    ratings: [],
  });
  const [sidePanels, setSidePanels] = useState({
    topPerformers: [],
    recentRequests: [],
    statusBreakdown: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isUpdatingStatusId, setIsUpdatingStatusId] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, 250);

    return () => window.clearTimeout(timeoutId);
  }, [searchTerm]);

  const dateRange = useMemo(
    () => getDateRangeForFilter(timeframe, customStart, customEnd),
    [customEnd, customStart, timeframe],
  );

  const normalizedFilters = useMemo(
    () => ({
      search: activeTab === PROFILE_CHANGE_TAB ? null : debouncedSearchTerm,
      city: cityFilter || null,
      // The API status enum differs from its display values, so the normalized UI filters below are reliable.
      status: null,
      joinedFrom: dateRange?.start || null,
      joinedTo: dateRange?.end || null,
      page: currentPage,
      pageSize: PAGE_SIZE,
      sortBy: "JOINED_AT",
      sortOrder: "DESC",
    }),
    [activeTab, cityFilter, currentPage, dateRange, debouncedSearchTerm],
  );
  const vendorCacheKey = useMemo(
    () => JSON.stringify({ ...normalizedFilters, activeTab }),
    [activeTab, normalizedFilters],
  );

  function applyActiveFilters(response) {
    const visibleRows = filterVendorRows(response.rows, {
      search: searchTerm,
      city: cityFilter,
      rating: ratingFilter,
      activeTab,
      dateRange,
    });

    return {
      ...response,
      ...paginateFilteredRows(visibleRows, currentPage, PAGE_SIZE),
    };
  }

  function getActiveSidePanels(response) {
    const activeVendorById = new Map(
      response.rows
        .filter((row) => row.status === "Active")
        .map((row) => [String(row.id), row]),
    );

    return {
      ...response.sidePanels,
      topPerformers: response.sidePanels.topPerformers
        .filter((vendor) => activeVendorById.has(String(vendor.id)))
        .map((vendor) => ({
          ...vendor,
          status: activeVendorById.get(String(vendor.id))?.status || "Active",
        })),
    };
  }

  useEffect(() => {
    const tabFromUrl = searchParams.get("tab") || "All";
    setActiveTab(tabFromUrl);
  }, [searchParams]);

  useEffect(() => {
    let isMounted = true;
    const cachedResponse = readVendorCache(vendorCacheKey);

    if (cachedResponse) {
      const filteredResponse = applyActiveFilters(cachedResponse);
      setRows(filteredResponse.rows);
      setPageInfo(filteredResponse.pageInfo);
      setStats(cachedResponse.stats);
      setFilterOptions(buildFilterOptions(cachedResponse.rows));
      setSidePanels(getActiveSidePanels(cachedResponse));
      setIsLoading(false);
    }

    async function loadVendors() {
      if (!cachedResponse) {
        setRows([]);
        setIsLoading(true);
      }
      setLoadError("");

      try {
        let response = await loadCompleteList(getAdminVendorsRequest, normalizedFilters);
        if (activeTab === PROFILE_CHANGE_TAB) {
          const requests = await loadProfileChangeRequests(executeProtectedGraphqlRequest);
          response = { ...response, rows: attachProfileChangeRequests(response.rows, requests) };
        }

        if (!isMounted) {
          return;
        }
        const filteredResponse = applyActiveFilters(response);

        setRows(filteredResponse.rows);
        setPageInfo(filteredResponse.pageInfo);
        setStats(response.stats);
        setFilterOptions(buildFilterOptions(response.rows));
        setSidePanels(getActiveSidePanels(response));
        writeVendorCache(vendorCacheKey, response);
      } catch (error) {
        if (isMounted) {
          setLoadError(error instanceof Error ? error.message : "Unable to load vendors.");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadVendors();

    return () => {
      isMounted = false;
    };
  }, [activeTab, normalizedFilters, vendorCacheKey, refreshRevision]);

  useEffect(() => {
    const cachedResponse = readVendorCache(vendorCacheKey);
    if (!cachedResponse) {
      return;
    }

    const filteredResponse = applyActiveFilters(cachedResponse);
    setRows(filteredResponse.rows);
    setPageInfo(filteredResponse.pageInfo);
  }, [activeTab, cityFilter, dateRange, ratingFilter, searchTerm, vendorCacheKey]);

  function handleTimeframeChange(value) {
    setTimeframe(value);
    setCurrentPage(1);
  }

  function handleCustomDateChange(start, end) {
    setCustomStart(start);
    setCustomEnd(end);
    setCurrentPage(1);
  }

  function handleTabChange(value) {
    setActiveTab(value);
    setSearchParams((currentParams) => {
      const nextParams = new URLSearchParams(currentParams);
      if (value === "All") {
        nextParams.delete("tab");
      } else {
        nextParams.set("tab", value);
      }
      return nextParams;
    });
    setCurrentPage(1);
  }

  function handleStatCardClick(cardId) {
    switch (cardId) {
      case "total":
        handleTabChange("All");
        break;
      case "active":
        handleTabChange("Active");
        break;
      case "pending":
        handleTabChange("Pending Approval");
        break;
      case "suspended":
        handleTabChange("Suspended");
        break;
      case "revenue":
        handleTabChange("Top Performing");
        break;
      default:
        break;
    }
  }

  function handleResetFilters() {
    setSearchTerm("");
    setCityFilter("");
    setActiveTab("All");
    setSearchParams((currentParams) => {
      const nextParams = new URLSearchParams(currentParams);
      nextParams.delete("tab");
      return nextParams;
    });
    setTimeframe(DEFAULT_DATE_FILTER);
    setCustomStart("");
    setCustomEnd("");
    setCurrentPage(1);
  }

  async function handleProfileDecision(approval, status) {
    let reason;
    if (status === "REJECTED") {
      const result = await Swal.fire({title: vt("Reason"), input: "text", showCancelButton: true, confirmButtonText: vt("Reject"), cancelButtonText: vt("Cancel")});
      if (!result.isConfirmed) return;
      reason = result.value || undefined;
    }
    setApprovalBusy(true);
    try {
      await updateVendorApprovalStatusRequest({approvalId: approval.id, status, ...(reason ? {reason} : {})});
      setProfileApproval(null);
      clearVendorCache();
      setRefreshRevision(value => value + 1);
    } catch (error) {
      await Swal.fire({icon: "error", text: vendorError(error), confirmButtonText: vt("OK")});
    } finally { setApprovalBusy(false); }
  }

  async function handleToggleStatus(row) {
    const isReactivating = row.status === "Suspended" || row.status === "Deactivated";

    const reasonResult = await Swal.fire({
      title: isReactivating ? vt("Reactivate vendor?") : vt("Suspend vendor?"),
      text: isReactivating
        ? vt("Restore {{value0}} to active marketplace status?", { value0: row.name })
        : vt("{{value0}} will stop receiving new orders while suspended.", { value0: row.name }),
      input: "text",
      inputLabel: vt("Reason"),
      inputPlaceholder: isReactivating ? vt("Issue resolved") : vt("Compliance issue"),
      showCancelButton: true,
      confirmButtonText: isReactivating ? vt("Reactivate vendor") : vt("Suspend vendor"),
      cancelButtonText: vt("Cancel"),
      confirmButtonColor: isReactivating ? "#2b9e62" : "#d83f3f",
      cancelButtonColor: "#c8b9aa",
    });

    if (!reasonResult.isConfirmed) {
      return;
    }

    try {
      setIsUpdatingStatusId(row.id);
      const result = isReactivating
        ? await updateVendorStatusRequest(row.id, "ACTIVE", reasonResult.value || "")
        : await updateVendorStatusRequest(row.id, "SUSPENDED", reasonResult.value || "");

      setRows((current) =>
        current.map((item) =>
          item.id === row.id
            ? {
                ...item,
                status: result.status,
                rawStatus: result.rawStatus,
              }
            : item,
        ),
      );
      clearVendorCache();

      await Swal.fire({
      confirmButtonText: vt("OK"),
        icon: "success",
        title: isReactivating ? vt("Vendor reactivated") : vt("Vendor suspended"),
        text: vendorMessage(result.message),
        confirmButtonColor: "#cf6e38",
      });
    } catch (error) {
      await Swal.fire({
      confirmButtonText: vt("OK"),
        icon: "error",
        title: isReactivating ? vt("Unable to reactivate vendor") : vt("Unable to suspend vendor"),
        text: vendorError(error),
        confirmButtonColor: "#cf6e38",
      });
    } finally {
      setIsUpdatingStatusId("");
    }
  }

  useEffect(() => {
    setPageHeaderAction(
      <DateFilterDropdown selectedFilter={timeframe} onChangeFilter={handleTimeframeChange} startDate={customStart} endDate={customEnd} onCustomDateChange={handleCustomDateChange} clearFilterValue={DEFAULT_DATE_FILTER} />,
    );
    return () => setPageHeaderAction(null);
  }, [customEnd, customStart, setPageHeaderAction, timeframe]);

  return (
    <div className="space-y-6">
      {profileApproval ? <ProfileChangeReviewModal approval={profileApproval} busy={approvalBusy} onClose={() => { if (!approvalBusy) setProfileApproval(null); }} onDecide={handleProfileDecision} /> : null}
      <section className="flex justify-end lg:hidden">
        <DateFilterDropdown selectedFilter={timeframe} onChangeFilter={handleTimeframeChange} startDate={customStart} endDate={customEnd} onCustomDateChange={handleCustomDateChange} clearFilterValue={DEFAULT_DATE_FILTER} />
      </section>
      {loadError ? (
        <div className="rounded-[16px] border border-[#efd7cc] bg-white px-5 py-8 text-center text-[15px] font-medium text-[#9f4d33]">
          {vendorError(loadError)}
        </div>
      ) : null}

      <section className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((stat) => (
          <StatCard
            key={stat.id}
            title={vt(stat.title)}
            value={stat.value}
            icon={iconMap[stat.id] || CircleAlert}
            onClick={() => handleStatCardClick(stat.id)}
          />
        ))}
      </section>

      <section className="rounded-[14px] border border-[#ddd6cf] bg-white shadow-[0_6px_16px_rgba(53,34,20,0.05)] overflow-hidden">
        <VendorsToolbar
          searchTerm={searchTerm}
          onSearchChange={(value) => { setSearchTerm(value); setCurrentPage(1); }}
          cityFilter={cityFilter}
          onCityFilterChange={(value) => { setCityFilter(value); setCurrentPage(1); }}
          ratingFilter={ratingFilter}
          onRatingFilterChange={(value) => { setRatingFilter(value); setCurrentPage(1); }}
          ratings={filterOptions.ratings}
          activeTab={activeTab}
          onTabChange={handleTabChange}
          onResetFilters={handleResetFilters}
          cities={filterOptions.cities}
        />

        <div className="px-4 pb-4">
          {isLoading && rows.length === 0 ? (
            <AdminLoadingState columns={6} title={vt("Loading vendor records")} description={vt("Synchronizing vendor profiles, reviews, and approval status.")} />
          ) : (
            <VendorsTable
              currentPage={pageInfo.page}
              isUpdatingStatusId={isUpdatingStatusId}
              onPageChange={setCurrentPage}
              onToggleStatus={handleToggleStatus}
              pageSize={pageInfo.pageSize}
              totalItems={pageInfo.totalItems}
              onReviewProfileChange={setProfileApproval}
              vendors={rows}
            />
          )}
        </div>
      </section>

      <section className="grid gap-6 grid-cols-1 xl:grid-cols-[minmax(0,1.4fr)_360px]">
        <TopPerformingVendorsCard
          onViewAll={() => { handleTabChange("Top Performing"); window.scrollTo({ top: 0, behavior: "smooth" }); }}
          vendors={sidePanels.topPerformers}
        />
        <VendorStatusOverviewCard breakdown={sidePanels.statusBreakdown} vendors={rows} />
      </section>
    </div>
  );
}
