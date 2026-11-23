import { hasNotificationFeedMismatch } from "../api/currentNotificationClient.js";
import { safeInternalPath } from "../../../utils/safeInternalPath.js";
import { nt, useNotificationLanguage, notificationError, notificationDialog } from "../notificationTranslation.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import Swal from "sweetalert2";
import {
  archiveNotificationRequest,
  unarchiveNotificationRequest,
  getMyNotificationsRequest,
  markAllNotificationsReadRequest,
  markNotificationReadRequest,
  resolveAdminNotificationTarget,
} from "../api/notificationsApi.js";
import NotificationDetailsModal from "../components/NotificationDetailsModal.jsx";
import NotificationOverviewCard from "../components/NotificationOverviewCard.jsx";
import NotificationsTable from "../components/NotificationsTable.jsx";
import NotificationsToolbar from "../components/NotificationsToolbar.jsx";
import AdminLoadingState from "../../shared/components/AdminLoadingState.jsx";

const PAGE_SIZE = 10;
const NOTIFICATION_CACHE_PREFIX = "admin-notifications-v4:";
const NOTIFICATION_CACHE_TTL_MS = 30 * 1000;
const notificationPageCache = new Map();

function getNotificationCacheKey({ page, status, search = "", type = "" }) {
  return JSON.stringify([page, status || "ALL", search, type]);
}

function readNotificationCache(filters) {
  const key = getNotificationCacheKey(filters);
  const now = Date.now();
  const inMemory = notificationPageCache.get(key);

  if (inMemory?.expiresAt > now) {
    return inMemory.result;
  }

  if (typeof window === "undefined") {
    return null;
  }

  try {
    const stored = JSON.parse(
      window.sessionStorage.getItem(`${NOTIFICATION_CACHE_PREFIX}${key}`) || "null",
    );

    if (stored?.expiresAt > now && stored?.result) {
      notificationPageCache.set(key, stored);
      return stored.result;
    }

    window.sessionStorage.removeItem(`${NOTIFICATION_CACHE_PREFIX}${key}`);
  } catch {
    // Continue without a persistent cache when browser storage is unavailable.
  }

  return null;
}

function writeNotificationCache(filters, result) {
  const key = getNotificationCacheKey(filters);
  const cached = {
    result,
    expiresAt: Date.now() + NOTIFICATION_CACHE_TTL_MS,
  };

  notificationPageCache.set(key, cached);

  try {
    window.sessionStorage.setItem(`${NOTIFICATION_CACHE_PREFIX}${key}`, JSON.stringify(cached));
  } catch {
    // In-memory cache remains available for route-to-route navigation.
  }
}

function invalidateNotificationCache() {
  notificationPageCache.clear();

  if (typeof window === "undefined") {
    return;
  }

  try {
    for (let index = window.sessionStorage.length - 1; index >= 0; index -= 1) {
      const key = window.sessionStorage.key(index);

      if (key?.startsWith(NOTIFICATION_CACHE_PREFIX)) {
        window.sessionStorage.removeItem(key);
      }
    }
  } catch {
    // Storage may be disabled without affecting the live notification feed.
  }
}

function buildSummary(pageInfo) {
  return [
    {
      id: "sent",
      label: "Unread Notifications",
      value: String(pageInfo.unreadCount || 0),
      accent: "warm",
    },
  ];
}

export default function NotificationsPage() {
  useNotificationLanguage();
  const navigate = useNavigate();
  const { notificationUnreadCount } = useOutletContext();
  const initialResultRef = useRef(readNotificationCache({ page: 1, status: null }));
  const [currentPage, setCurrentPage] = useState(1);
  const [feedRevision, setFeedRevision] = useState(0);
  const [selectedNotification, setSelectedNotification] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [audienceFilter, setAudienceFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [rows, setRows] = useState(initialResultRef.current?.items || []);
  const [pageInfo, setPageInfo] = useState(initialResultRef.current?.pageInfo || {
    page: 1,
    pageSize: PAGE_SIZE,
    totalItems: 0,
    totalPages: 1,
    unreadCount: 0,
  });
  const [isLoading, setIsLoading] = useState(!initialResultRef.current);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    const refresh = () => { invalidateNotificationCache(); setFeedRevision((value) => value + 1); };
    window.addEventListener("admin-notifications-updated", refresh);
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 15000);
    return () => {
      window.removeEventListener("admin-notifications-updated", refresh);
      window.removeEventListener("focus", refresh);
      window.clearInterval(timer);
    };
  }, []);

  const filteredRows = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return rows.filter((row) => {
      const matchesSearch =
        normalizedSearch.length === 0 ||
        row.title.toLowerCase().includes(normalizedSearch) ||
        row.message.toLowerCase().includes(normalizedSearch) ||
        row.audience.toLowerCase().includes(normalizedSearch) ||
        row.sentBy.toLowerCase().includes(normalizedSearch) ||
        row.statusLabel.toLowerCase().includes(normalizedSearch) ||
        row.typeLabel.toLowerCase().includes(normalizedSearch);

      const matchesAudience = !audienceFilter || row.audience === audienceFilter;
      const matchesType = !typeFilter || row.type === typeFilter;
      const matchesStatus =
        !statusFilter ||
        (statusFilter === "UNREAD" && !row.isRead && !row.isArchived) ||
        (statusFilter === "READ" && row.isRead && !row.isArchived) ||
        (statusFilter === "ARCHIVED" && row.isArchived);

      return matchesSearch && matchesAudience && matchesType && matchesStatus;
    });
  }, [audienceFilter, rows, searchTerm, statusFilter, typeFilter]);

  const feedMismatch = hasNotificationFeedMismatch({ ...pageInfo, unreadCount: notificationUnreadCount }, { status: statusFilter, search: searchTerm, type: typeFilter });

  const notificationSummary = useMemo(() => buildSummary({ ...pageInfo, unreadCount: notificationUnreadCount }), [pageInfo, notificationUnreadCount]);
  const hasLocalFilters = Boolean(searchTerm.trim() || audienceFilter);
  const visibleTotalItems = hasLocalFilters ? filteredRows.length : pageInfo.totalItems;

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, audienceFilter, typeFilter, statusFilter]);

  useEffect(() => {
    let isMounted = true;

    async function loadNotifications() {
      const cacheFilters = {
        page: currentPage,
        status: statusFilter || null,
        search: searchTerm.trim(),
        type: typeFilter,
      };
      const cachedResult = readNotificationCache(cacheFilters);

      if (cachedResult) {
        setRows(cachedResult.items);
        setPageInfo(cachedResult.pageInfo);
        setIsLoading(false);
        setLoadError("");
      } else {
        setIsLoading(true);
        setLoadError("");
      }

      try {
        const result = await getMyNotificationsRequest({
          page: currentPage,
          pageSize: PAGE_SIZE,
          status: statusFilter || null,
          type: typeFilter || null,
          search: searchTerm.trim() || null,
          audience: audienceFilter || null,
        });

        if (!isMounted) {
          return;
        }

        const nextResult = {
          items: result.items,
          pageInfo: result.pageInfo,
        };
        writeNotificationCache(cacheFilters, nextResult);
        setRows(nextResult.items);
        setPageInfo(nextResult.pageInfo);
        if (currentPage > nextResult.pageInfo.totalPages) setCurrentPage(nextResult.pageInfo.totalPages);
      } catch (error) {
        if (!isMounted) {
          return;
        }

        if (!cachedResult) {
          setRows([]);
          setPageInfo({
            page: 1,
            pageSize: PAGE_SIZE,
            totalItems: 0,
            totalPages: 1,
            unreadCount: 0,
          });
        }
        setLoadError(error instanceof Error ? error.message : "Unable to load notifications.");
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadNotifications();

    return () => {
      isMounted = false;
    };
  }, [currentPage, statusFilter, typeFilter, searchTerm, feedRevision]);

  function handlePageChange(nextPage) {
    const safePage = Math.min(Math.max(nextPage, 1), pageInfo.totalPages || 1);
    setCurrentPage(safePage);
  }

  async function markRowRead(notification, { showError = true } = {}) {
    if (notification.isRead || notification.isArchived) {
      return notification;
    }

    try {
      const result = await markNotificationReadRequest(notification.id, notification);
      const nextNotification = {
        ...notification,
        ...result,
      };

      setRows((currentRows) =>
        currentRows.map((row) => (row.id === notification.id ? { ...row, ...result } : row)),
      );
      setPageInfo((currentInfo) => ({
        ...currentInfo,
        unreadCount: Math.max(0, (currentInfo.unreadCount || 0) - 1),
      }));
      invalidateNotificationCache();
      window.dispatchEvent(new Event("admin-notifications-updated"));

      return nextNotification;
    } catch (error) {
      if (showError) {
        await Swal.fire(notificationDialog({
          icon: "error",
          title: "Unable to update notification",
          text: notificationError(error),
          confirmButtonColor: "#d96834",
        }));
      }

      return notification;
    }
  }

  async function handleViewDetails(notification) {
    const nextNotification = await markRowRead(notification);
    setSelectedNotification(nextNotification);
  }

  async function handleRestore(notification) {
    try {
      await unarchiveNotificationRequest(notification.id);
      invalidateNotificationCache();
      window.dispatchEvent(new Event("admin-notifications-updated"));
      setSelectedNotification(null);
    } catch (error) {
      await Swal.fire(notificationDialog({ icon: "error", title: "Restore failed", text: notificationError(error), confirmButtonColor: "#d96834" }));
    }
  }

  async function handleArchive(notification) {
    const result = await Swal.fire(notificationDialog({
      title: "Archive notification?",
      text: "This notification will be removed from the active list.",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Archive",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#d96834",
      cancelButtonColor: "#c8b9aa",
    }));

    if (!result.isConfirmed) {
      return;
    }

    try {
      await archiveNotificationRequest(notification.id);

      setRows((currentRows) => currentRows.filter((row) => row.id !== notification.id));
      setPageInfo((currentInfo) => ({
        ...currentInfo,
        totalItems: Math.max(0, (currentInfo.totalItems || 0) - 1),
        unreadCount:
          !notification.isRead && !notification.isArchived
            ? Math.max(0, (currentInfo.unreadCount || 0) - 1)
            : currentInfo.unreadCount || 0,
      }));

      if (selectedNotification?.id === notification.id) {
        setSelectedNotification(null);
      }

      invalidateNotificationCache();
      window.dispatchEvent(new Event("admin-notifications-updated"));

      await Swal.fire(notificationDialog({
        icon: "success",
        title: "Archived",
        text: "The notification has been archived.",
        confirmButtonColor: "#d96834",
      }));
    } catch (error) {
      await Swal.fire(notificationDialog({
        icon: "error",
        title: "Archive failed",
        text: notificationError(error),
        confirmButtonColor: "#d96834",
      }));
    }
  }

  async function handleMarkAllRead() {
    try {
      await markAllNotificationsReadRequest();

      setRows((currentRows) =>
        currentRows.map((row) =>
          !row.isRead && !row.isArchived
            ? {
                ...row,
                status: "READ",
                statusLabel: "Read",
                isRead: true,
                readAtDisplay: "Just now",
              }
            : row,
        ),
      );
      setPageInfo((currentInfo) => ({
        ...currentInfo,
        unreadCount: 0,
      }));
      invalidateNotificationCache();
      window.dispatchEvent(new Event("admin-notifications-updated"));

      await Swal.fire(notificationDialog({
        icon: "success",
        title: "Notifications updated",
        text: "All notifications have been marked as read.",
        confirmButtonColor: "#d96834",
      }));
    } catch (error) {
      await Swal.fire(notificationDialog({
        icon: "error",
        title: "Update failed",
        text: notificationError(error),
        confirmButtonColor: "#d96834",
      }));
    }
  }

  async function handleOpenAction(notification) {
    const nextNotification = await markRowRead(notification, { showError: false });
    const target = safeInternalPath(resolveAdminNotificationTarget(nextNotification), window.location.origin);
    if (target) navigate(target);
  }

  function handleSummaryCardClick(cardId) {
    switch (cardId) {
      case "total":
        setSearchTerm("");
        setAudienceFilter("");
        setTypeFilter("");
        setStatusFilter("");
        setCurrentPage(1);
        break;
      case "sent":
        setStatusFilter("UNREAD");
        setCurrentPage(1);
        break;
      default:
        break;
    }
  }

  return (
    <>
      <div className="space-y-5">
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {notificationSummary.map((item) => (
            <NotificationOverviewCard key={item.id} {...item} onClick={() => handleSummaryCardClick(item.id)} />
          ))}
        </section>

        <section className="overflow-hidden rounded-[16px] border border-[#d8ccc2] bg-white">
          <NotificationsToolbar
            audienceFilter={audienceFilter}
            onAudienceFilterChange={setAudienceFilter}
            onMarkAllRead={handleMarkAllRead}
            markAllDisabled={feedMismatch || isLoading}
            onResetFilters={() => {
              setSearchTerm("");
              setAudienceFilter("");
              setTypeFilter("");
              setStatusFilter("");
            }}
            onSearchChange={setSearchTerm}
            onStatusFilterChange={setStatusFilter}
            onTypeFilterChange={setTypeFilter}
            searchTerm={searchTerm}
            statusFilter={statusFilter}
            typeFilter={typeFilter}
            unreadCount={notificationUnreadCount}
          />

          {loadError ? (
            <div className="border-t border-[#eee4dd] px-4 py-10 text-center text-[15px] font-medium text-[#9f4d33]">
              {notificationError(loadError, "Unable to load notifications.")}
            </div>
          ) : null}

          {isLoading ? (
            <AdminLoadingState columns={5} title={nt("Loading notifications")} description={nt("Synchronizing the latest platform activity.")} />
          ) : feedMismatch ? (
            <div role="status" className="px-5 py-10 text-center text-sm text-[#6f645d]">
              <p>{nt("The server reports unread notifications but returned an empty inbox. Please try again later.")}</p>
              <button type="button" className="mt-4 rounded-lg border px-4 py-2" onClick={() => { invalidateNotificationCache(); setFeedRevision((value) => value + 1); }}>{nt("Refresh")}</button>
            </div>
          ) : (
            <NotificationsTable
              currentPage={currentPage}
              onArchive={handleArchive}
              onRestore={handleRestore}
              onOpenRow={handleOpenAction}
              onPageChange={handlePageChange}
              onViewDetails={handleViewDetails}
              pageSize={pageInfo.pageSize || PAGE_SIZE}
              rows={filteredRows}
              totalItems={visibleTotalItems}
            />
          )}
        </section>
      </div>

      <NotificationDetailsModal
        notification={selectedNotification}
        onClose={() => setSelectedNotification(null)}
        onOpenAction={handleOpenAction}
      />
    </>
  );
}
