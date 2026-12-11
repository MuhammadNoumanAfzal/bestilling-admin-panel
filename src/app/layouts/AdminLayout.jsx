import { getAdminSupportUnreadCountRequest } from "../../features/support/api/supportApi.js";
import { selectNotificationAlert } from "../../features/notifications/utils/notificationAlert.js";
import { extractAttachmentsFromMessage } from "../../features/notifications/utils/messageAttachments.js";
import { useTranslation } from "react-i18next";
import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import {
  Bell,
  ChevronRight,
  FileText,
  Grid2x2,
  HandCoins,
  Home,
  LifeBuoy,
  LogOut,
  MailQuestion,
  Menu,
  Search,
  Settings as SettingsIcon,
  SlidersHorizontal,
  ShoppingBag,
  Store,
  Truck,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { executeProtectedGraphqlRequest } from "../api/protectedGraphqlClient.js";
import { getAdminDisplayName, getAdminRoleLabel } from "../../features/auth/authConfig.js";
import {
  getNotificationBellRequest,
  markNotificationReadRequest,
  resolveAdminNotificationTarget,
} from "../../features/notifications/api/notificationsApi.js";
import { useAuth } from "../../features/auth/hooks/useAuth.js";
import NotificationPopover from "./NotificationPopover";

const GLOBAL_ORDER_SEARCH_QUERY = `
  query AdminLayoutOrderSearch($search: String, $page: Int!, $pageSize: Int!) {
    adminOrders(
      input: {
        search: $search
        page: $page
        limit: $pageSize
        sortField: PLACED_AT
        sortDirection: DESC
      }
    ) {
      items {
        id
        orderNumber
        status
        customer {
          fullName
        }
        vendor {
          businessName
        }
      }
    }
  }
`;

const GLOBAL_CUSTOMER_SEARCH_QUERY = `
  query AdminLayoutCustomerSearch(
    $search: String
    $page: Int!
    $pageSize: Int!
  ) {
    adminCustomers(
      search: $search
      page: $page
      pageSize: $pageSize
      sortBy: "JOINED_AT"
      sortOrder: "DESC"
    ) {
      items {
        id
        fullName
        email
        city
      }
    }
  }
`;

const GLOBAL_VENDOR_SEARCH_QUERY = `
  query AdminLayoutVendorSearch(
    $search: String
    $page: Int!
    $pageSize: Int!
  ) {
    adminVendors(
      filters: {
        search: $search
      }
      pagination: {
        page: $page
        pageSize: $pageSize
      }
      sort: {
        field: JOINED_AT
        order: DESC
      }
    ) {
      items {
        id
        name
        businessType
        city
      }
    }
  }
`;

const navigation = [
  {
    label: "Dashboard",
    to: "/dashboard",
    icon: Grid2x2,
    description: "Overview of platform health, approvals, and activity.",
    keywords: ["overview", "home", "analytics", "stats"],
    matchPaths: ["/dashboard"],
  },
  {
    label: "Vendors",
    to: "/vendors",
    icon: Store,
    description: "Manage onboarding, approvals, and vendor operations.",
    keywords: ["stores", "restaurants", "applications", "onboarding"],
    matchPaths: ["/vendors", "/Vendors"],
  },
  { label: "Contracts", to: "/contracts", icon: FileText, description: "Review vendor agreements and signing authority.", keywords: ["agreement", "signature", "contract"], matchPaths: ["/contracts", "/admin/agreements"] },
  {
    label: "Orders",
    to: "/orders",
    icon: ShoppingBag,
    description: "Monitor order flow, exceptions, and details.",
    keywords: ["purchases", "deliveries", "fulfillment"],
    matchPaths: ["/orders"],
  },
  {
    label: "Customers",
    to: "/customers",
    icon: Users,
    description: "Review customer activity, history, and retention.",
    keywords: ["users", "accounts", "buyers"],
    matchPaths: ["/customers"],
  },
  {
    label: "Payments",
    to: "/payouts",
    icon: Wallet,
    description: "Track payouts, settlements, and payment details.",
    keywords: ["payouts", "finance", "billing", "money"],
    matchPaths: ["/payouts"],
  },
  {
    label: "Commission",
    to: "/payouts/commission-settings",
    icon: HandCoins,
    description: "Configure platform commission rates.",
    keywords: ["rates", "fees", "percentages"],
    matchPaths: ["/payouts/commission-settings"],
  },
  {
    label: "Delivery",
    to: "/delivery",
    icon: Truck,
    description: "Manage delivery zones and coverage.",
    keywords: ["areas", "postal", "shipping", "coverage"],
    matchPaths: ["/delivery"],
  },
  {
    label: "Reports",
    to: "/reports",
    icon: FileText,
    description: "Review performance, analytics, and exports.",
    keywords: ["insights", "exports", "performance"],
    matchPaths: ["/reports"],
  },
  {
    label: "Support",
    to: "/support",
    icon: LifeBuoy,
    description: "Handle support tickets and escalations.",
    keywords: ["tickets", "help", "issues", "complaints"],
    matchPaths: ["/support"],
  },
  {
    label: "Contact Responses",
    to: "/contact-responses",
    icon: MailQuestion,
    description: "Review client contact form submissions.",
    keywords: ["contact", "inquiries", "responses", "leads", "messages"],
    matchPaths: ["/contact-responses"],
  },
  {
    label: "Notifications",
    to: "/notifications",
    icon: Bell,
    description: "Manage announcements and platform alerts.",
    keywords: ["alerts", "messages", "broadcasts"],
    matchPaths: ["/notifications"],
  },
  {
    label: "Home Curation",
    to: "/home-curation",
    icon: Home,
    description: "Curate homepage popular vendors, featured vendors, and products.",
    keywords: ["homepage", "featured", "popular", "products", "vendors"],
    matchPaths: ["/home-curation"],
  },
  {
    label: "Vendor Settings",
    to: "/vendors/settings",
    icon: SlidersHorizontal,
    description: "Control vendor-side categories, food types, occasions, and allergens.",
    keywords: ["taxonomy", "menu settings", "vendor setup", "allergens", "occasions"],
    matchPaths: ["/vendors/settings"],
  },
  {
    label: "Settings",
    to: "/settings",
    icon: SettingsIcon,
    description: "Update profile, preferences, and platform defaults.",
    keywords: ["preferences", "profile", "configuration"],
    matchPaths: ["/settings"],
  },
];

const pageMeta = {
  "/dashboard": {
    title: "Admin Dashboard",
    subtitle: "A clean overview of admin activity, vendor movement, and platform health.",
  },
  "/vendors": {
    title: "Vendors",
    subtitle: "Track onboarding, approvals, and store readiness in one place.",
  },
  "/orders": {
    title: "Orders",
    subtitle: "Monitor order flow, exceptions, and service level performance.",
  },
  "/customers": {
    title: "Customers",
    subtitle: "Understand account volume, activity, and retention patterns.",
  },
  "/payouts": {
    title: "Payouts",
    subtitle: "Review settlement batches, release timing, and payment states.",
  },
  "/delivery": {
    title: "Delivery",
    subtitle: "Manage delivery zones, timings, and service coverage.",
  },
  "/reports": {
    title: "Reports",
    subtitle: "Summaries, exports, and operational visibility for the team.",
  },
  "/notifications": {
    title: "Notifications",
    subtitle: "Review platform alerts, announcements, and admin visibility.",
  },
  "/notifications/create": {
    title: "Create Notification",
    subtitle: "Draft, target, and schedule a new platform notification.",
  },
  "/support": {
    title: "Support",
    subtitle: "Handle tickets, escalations, and operational follow-up.",
  },
  "/contact-responses": {
    title: "Contact Responses",
    subtitle: "Review client contact form submissions and route follow-up.",
  },
  "/home-curation": {
    title: "Home Curation",
    subtitle: "Manage homepage featured shelves for the client experience.",
  },
  "/vendors/settings": {
    title: "Vendor Settings",
    subtitle: "Manage the shared taxonomies that appear in the vendor menu builder.",
  },
  "/settings": {
    title: "Settings",
    subtitle: "Update platform defaults, permissions, and admin preferences.",
  },
};

function isNavItemActive(item, pathname) {
  if (item.to === "/vendors" && pathname.startsWith("/vendors/settings")) {
    return false;
  }

  if (item.to === "/payouts" && pathname.startsWith("/payouts/commission-settings")) {
    return false;
  }

  return item.matchPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

function getCurrentMeta(pathname) {
  if (/^\/vendors\/[^/]+\/manage\/?$/.test(pathname)) return {hidePageHeader:true};
  if (pathname.startsWith("/support/")) {
    return {
      title: "Support Details",
      subtitle: "Review the ticket conversation, user profile, and next actions.",
    };
  }

  if (pathname.startsWith("/delivery/")) {
    return {
      title: "Delivery Area Details",
      subtitle: "Manage postal coverage, service controls, and local configuration.",
    };
  }

  if (pathname.startsWith("/payouts/commission-settings")) {
    return {
      title: "Commission Settings",
      subtitle: "Manage platform commission rates for all vendors.",
    };
  }

  if (pathname.startsWith("/payouts/") && pathname !== "/payouts/commission-settings") {
    return {
      title: "Payment Details",
      subtitle: "Track customer payment and vendor payout for this order.",
    };
  }

  if (pathname.startsWith("/vendors/") && pathname.endsWith("/review")) {
    return {
      title: "Vendor Application Review",
      subtitle:
        "Review submitted documents, storefront details, and operational readiness before approval.",
    };
  }

  if (pathname.startsWith("/vendors/settings")) {
    return {
      title: "Vendor Settings",
      subtitle: "Manage categories, food types, occasions, and allergens for vendors.",
    };
  }

  if (pathname.startsWith("/home-curation")) {
    return {
      title: "Home Curation",
      subtitle: "Manage homepage featured shelves for popular vendors, featured vendors, and products.",
    };
  }

  if (pathname.startsWith("/vendors/") && pathname !== "/vendors") {
    return {
      title: "Vendor Details",
      subtitle: "Review menus, financials, and vendor operations in one place.",
    };
  }

  if (pathname.startsWith("/orders/") && pathname !== "/orders") {
    return {
      title: "Order Details",
      subtitle: "Review order details, items invoice, customer & vendor profiles.",
      hidePageHeader: true,
    };
  }

  if (pathname.startsWith("/customers/") && pathname !== "/customers") {
    return {
      title: "Customer Details",
      subtitle: "Review the customer profile, order history, ratings, and active interactions.",
    };
  }

  return pageMeta[pathname] || pageMeta["/dashboard"];
}

function NavItem({ item, pathname, onNavigate, badgeCount = 0 }) {
  const { t } = useTranslation("adminShell");
  const tr = (text, options) => t(text, { keySeparator: false, ...options });
  const Icon = item.icon;
  const active = isNavItemActive(item, pathname);
  const shouldShowBadge = badgeCount > 0;

  return (
    <NavLink
      className={() =>
        [
          "group flex cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2.5 text-[13px] font-semibold transition",
          active ? "bg-[#fff3ec] text-[#c75f2e]" : "text-white hover:bg-white/8",
        ].join(" ")
      }
      onClick={onNavigate}
      to={item.to}
    >
      <span className="inline-flex h-5 w-5 items-center justify-center rounded-[6px] transition">
        <Icon size={14} />
      </span>
      <span className="min-w-0 flex-1 truncate">{tr(item.label)}</span>
      {shouldShowBadge ? (
        <span
          className={[
            "inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none",
            active ? "bg-[#c75f2e] text-white" : "bg-white/18 text-white",
          ].join(" ")}
        >
          {badgeCount}
        </span>
      ) : null}
    </NavLink>
  );
}

function SearchResults({ results, isLoading, onSelect, query }) {
  const { t } = useTranslation("adminShell");
  const tr = (text, options) => t(text, { keySeparator: false, ...options });
  if (!query.trim()) {
    return null;
  }

  return (
    <div className="absolute left-0 right-0 top-[calc(100%+10px)] z-40 overflow-hidden rounded-[18px] border border-[#e8dfd8] bg-white shadow-[0_24px_60px_rgba(45,28,16,0.14)]">
      {isLoading ? (
        <div className="px-4 py-5 text-[12px] text-[#8c7f75]">
          {tr("Searching orders, customers, and vendors...")}
        </div>
      ) : results.length ? (
        <div className="max-h-[320px] overflow-y-auto p-2">
          {results.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.to}
                className="flex w-full items-center gap-3 rounded-[12px] px-3 py-3 text-left transition hover:bg-[#faf4ee]"
                onClick={() => onSelect(item)}
                type="button"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#fff1e8] text-[#cf6e38]">
                  <Icon size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-bold text-[#231913]">
                    {tr(item.label)}
                  </span>
                  <span className="block truncate text-[12px] text-[#7b6f66]">
                    {tr(item.description)}
                  </span>
                </span>
                <ChevronRight className="shrink-0 text-[#b4a79d]" size={16} />
              </button>
            );
          })}
        </div>
      ) : (
        <div className="px-4 py-5 text-[12px] text-[#8c7f75]">
          {tr('No matching resources found for "{{query}}".', { query: query.trim() })}
        </div>
      )}
    </div>
  );
}

export default function AdminLayout() {
  const { t, i18n } = useTranslation("adminShell");
  const tr = (text, options) => t(text, { keySeparator: false, ...options });
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [globalSearchResults, setGlobalSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [notificationUnreadCount, setNotificationUnreadCount] = useState(0);
  const [notificationItems, setNotificationItems] = useState([]);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const notificationRef = useRef(null);
  const [supportUnreadCount, setSupportUnreadCount] = useState(0);
  const [pageHeaderAction, setPageHeaderAction] = useState(null);
  const profileMenuRef = useRef(null);
  const searchRef = useRef(null);
  const knownUnreadNotificationIdsRef = useRef(new Set());
  const hasPrimedNotificationsRef = useRef(false);
  const previousUnreadCountRef = useRef(0);
  const lastToastNotificationIdRef = useRef("");

  useEffect(() => {
    function handleEscape(event) { if (event.key === "Escape") setIsNotificationOpen(false); }
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, []);

  const meta = useMemo(() => getCurrentMeta(location.pathname), [location.pathname]);
  const initials = useMemo(() => {
    const source = getAdminDisplayName(user);
    return source
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("");
  }, [user]);

  const filteredNavigation = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    if (!normalizedQuery) {
      return [];
    }

    return navigation.filter((item) => {
      const haystack = [item.label, t(item.label, { keySeparator: false }), item.description, ...(item.keywords || [])]
        .join(" ")
        .toLowerCase();

      return haystack.includes(normalizedQuery);
    });
  }, [searchQuery, t]);

  const mergedSearchResults = useMemo(() => {
    const seenKeys = new Set();
    return [...globalSearchResults, ...filteredNavigation].filter((item) => {
      const key = `${item.to}|${item.label}`;
      if (seenKeys.has(key)) {
        return false;
      }
      seenKeys.add(key);
      return true;
    });
  }, [filteredNavigation, globalSearchResults]);

  const shouldShowSearchResults = isSearchFocused && searchQuery.trim().length > 0;

  async function showNotificationToast(notification) {
    if (!notification?.id || lastToastNotificationIdRef.current === notification.id) {
      return;
    }

    lastToastNotificationIdRef.current = notification.id;

    await Swal.fire({
      toast: true,
      position: "top-end",
      icon: /SUPPORT|TICKET/i.test(notification.type || notification.entityType || "") ? "info" : "success",
      title: notification.title || tr("New notification"),
      text: extractAttachmentsFromMessage(notification.message).message || tr("You have a new unread notification."),
      showConfirmButton: true,
      confirmButtonText: tr("Open"),
      timer: 6000,
      timerProgressBar: true,
      showCloseButton: true,
      closeButtonAriaLabel: tr("Close"),
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          await markNotificationReadRequest(notification.id);
          window.dispatchEvent(new Event("admin-notifications-updated"));
        } catch { /* Navigation remains available; the unread count stays unchanged. */ }
        navigate(resolveAdminNotificationTarget(notification));
      }
    });
  }

  useEffect(() => {
    document.title = `${t(meta.title, { keySeparator: false })} | Go Catering`;
  }, [meta.title, t]);

  useEffect(() => {
    let isCancelled = false;
    const normalizedQuery = searchQuery.trim();

    if (!normalizedQuery) {
      setGlobalSearchResults([]);
      setIsSearching(false);
      return undefined;
    }

    const timeoutId = window.setTimeout(async () => {
      setIsSearching(true);

      try {
        const [ordersData, customersData, vendorsData] = await Promise.all([
          executeProtectedGraphqlRequest(GLOBAL_ORDER_SEARCH_QUERY, {
            search: normalizedQuery,
            page: 1,
            pageSize: 4,
          }).catch(() => null),
          executeProtectedGraphqlRequest(GLOBAL_CUSTOMER_SEARCH_QUERY, {
            search: normalizedQuery,
            page: 1,
            pageSize: 4,
          }).catch(() => null),
          executeProtectedGraphqlRequest(GLOBAL_VENDOR_SEARCH_QUERY, {
            search: normalizedQuery,
            page: 1,
            pageSize: 4,
          }).catch(() => null),
        ]);

        if (isCancelled) {
          return;
        }

        const orderResults = Array.isArray(ordersData?.adminOrders?.items)
          ? ordersData.adminOrders.items
              .filter((item) => item?.id)
              .map((item) => ({
                to: `/orders/${encodeURIComponent(item.id)}`,
                label: item.orderNumber || `${t("Order")} ${item.id}`,
                description: [
                  t("Order"),
                  item.customer?.fullName ? `${t("Customer")}: ${item.customer.fullName}` : "",
                  item.vendor?.businessName ? `${t("Vendor")}: ${item.vendor.businessName}` : "",
                ]
                  .filter(Boolean)
                  .join(" • "),
                icon: ShoppingBag,
              }))
          : [];

        const customerResults = Array.isArray(customersData?.adminCustomers?.items)
          ? customersData.adminCustomers.items
              .filter((item) => item?.id)
              .map((item) => ({
                to: `/customers/${encodeURIComponent(item.id)}`,
                label: item.fullName || item.email || `${t("Customer")} ${item.id}`,
                description: [
                  t("Customer"),
                  item.email || "",
                  item.city || "",
                ]
                  .filter(Boolean)
                  .join(" • "),
                icon: Users,
              }))
          : [];

        const vendorResults = Array.isArray(vendorsData?.adminVendors?.items)
          ? vendorsData.adminVendors.items
              .filter((item) => item?.id)
              .map((item) => ({
                to: `/vendors/${encodeURIComponent(item.id)}`,
                label: item.name || `${t("Vendor")} ${item.id}`,
                description: [
                  t("Vendor"),
                  item.businessType || "",
                  item.city || "",
                ]
                  .filter(Boolean)
                  .join(" • "),
                icon: Store,
              }))
          : [];

        setGlobalSearchResults([...orderResults, ...customerResults, ...vendorResults]);
      } finally {
        if (!isCancelled) {
          setIsSearching(false);
        }
      }
    }, 250);

    return () => {
      isCancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [searchQuery, t]);

  useEffect(() => {
    let isMounted = true;
    let latestRequest = 0;

    async function syncNotifications({ allowToast = location.pathname !== "/notifications" } = {}) {
      const requestId = ++latestRequest;
      try {
        const { unreadCount: count, items: unreadItems } = await getNotificationBellRequest();
        if (!isMounted || requestId !== latestRequest) return;

        setNotificationUnreadCount(count);
        setNotificationItems(unreadItems.map((item) => ({ ...item, message: extractAttachmentsFromMessage(item.message).message })));

        const alert = selectNotificationAlert({
          items: unreadItems,
          knownIds: knownUnreadNotificationIdsRef.current,
          primed: hasPrimedNotificationsRef.current,
          unreadCount: count,
          previousUnreadCount: previousUnreadCountRef.current,
          allowToast,
        });
        // Commit the observed snapshot before awaiting the toast so focus/poll
        // refreshes cannot consume a new alert silently or replay the same one.
        knownUnreadNotificationIdsRef.current = new Set(unreadItems.map(item => item.id));
        hasPrimedNotificationsRef.current = true;
        previousUnreadCountRef.current = count;
        if (alert) await showNotificationToast(alert);
      } catch {
        // Preserve the last verified count during temporary network failures.
      }
    }

    function handleNotificationsUpdated() {
      syncNotifications();
    }

    syncNotifications();
    window.addEventListener("admin-notifications-updated", handleNotificationsUpdated);
    window.addEventListener("focus", handleNotificationsUpdated);
    const intervalId = window.setInterval(() => {
      syncNotifications({ allowToast: location.pathname !== "/notifications" });
    }, 15000);

    return () => {
      isMounted = false;
      window.removeEventListener("admin-notifications-updated", handleNotificationsUpdated);
      window.removeEventListener("focus", handleNotificationsUpdated);
      window.clearInterval(intervalId);
    };
  }, [location.pathname, i18n.language]);

  useEffect(() => {
    let active=true,latest=0;
    async function refresh() {
      if(document.visibilityState!=="visible")return;
      const request=++latest;
      try { const count=await getAdminSupportUnreadCountRequest(); if(active && request===latest)setSupportUnreadCount(count); }
      catch { /* Preserve the last known count on temporary failures. */ }
    }
    void refresh();
    const timer=window.setInterval(refresh,15000);
    window.addEventListener("focus",refresh);
    window.addEventListener("admin-support-tickets-updated",refresh);
    return()=>{active=false;window.clearInterval(timer);window.removeEventListener("focus",refresh);window.removeEventListener("admin-support-tickets-updated",refresh);};
  }, [location.pathname]);

  useEffect(() => {
    setIsMobileNavOpen(false);
    setIsProfileMenuOpen(false);
    setIsSearchFocused(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (!notificationRef.current?.contains(event.target)) setIsNotificationOpen(false);
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setIsProfileMenuOpen(false);
      }

      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setIsSearchFocused(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function handleLogout() {
    const result = await Swal.fire({
      title: tr("Log out?"),
      text: tr("This will clear the local admin session."),
      icon: "question",
      showCancelButton: true,
      confirmButtonText: tr("Yes, log out"),
      cancelButtonText: tr("Stay signed in"),
      confirmButtonColor: "#d96834",
      cancelButtonColor: "#c8b9aa",
    });

    if (!result.isConfirmed) {
      return;
    }

    await logout();
    await Swal.fire({
      icon: "success",
      title: tr("Signed out"),
      confirmButtonText: tr("OK"),
      text: tr("The local session has been cleared."),
      confirmButtonColor: "#d96834",
    });
    navigate("/auth/login", { replace: true });
  }

  function handleSearchSubmit(event) {
    event.preventDefault();

    if (!mergedSearchResults.length) {
      return;
    }

    const firstResult = mergedSearchResults[0];
    navigate(firstResult.to);
    setSearchQuery("");
    setGlobalSearchResults([]);
    setIsSearchFocused(false);
  }

  function handleSearchSelect(item) {
    navigate(item.to);
    setSearchQuery("");
    setGlobalSearchResults([]);
    setIsSearchFocused(false);
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#211f1f] text-[#201813]">
      <div className="min-h-screen w-full overflow-x-clip bg-[#f4f1ee] lg:grid lg:grid-cols-[236px_minmax(0,1fr)]">
        {isMobileNavOpen ? (
          <button
            aria-label={tr("Close navigation overlay")}
            className="fixed inset-0 z-40 bg-[#170f0a]/45 backdrop-blur-[2px] lg:hidden"
            onClick={() => setIsMobileNavOpen(false)}
            type="button"
          />
        ) : null}

        <aside
          className={[
            "fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col bg-[linear-gradient(180deg,#cb6432_0%,#c55b2d_100%)] text-white transition duration-300 lg:static lg:w-auto lg:translate-x-0",
            isMobileNavOpen ? "translate-x-0" : "-translate-x-full",
          ].join(" ")}
        >
          <div className="relative mx-4 mt-4 rounded-[22px] border border-white/10 bg-white/12 px-4 py-4 shadow-[0_8px_24px_rgba(0,0,0,0.08)] backdrop-blur-sm">
            <img className="block h-auto w-32 object-contain" src="/whiteLogo.png" alt="GoCatering Admin" />
            <p className="type-subpara mt-3 text-white/75">{tr("Admin dashboard")}</p>
            <button
              aria-label={tr("Close navigation")}
              className="absolute right-3 top-3 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white/90 transition hover:bg-white/10 lg:hidden"
              onClick={() => setIsMobileNavOpen(false)}
              type="button"
            >
              <X size={18} />
            </button>
          </div>

          <div className="border-b border-white/10 px-4 py-4 lg:hidden">
            <p className="text-[11px] uppercase tracking-[0.22em] text-white/70">{tr("Signed in as")}</p>
            <p className="mt-2 truncate text-[15px] font-bold text-white">{getAdminDisplayName(user)}</p>
            <p className="truncate text-[12px] text-white/75">{tr(getAdminRoleLabel(user?.role))}</p>
          </div>

          <div className="flex-1 overflow-auto px-3 py-6 hide-scrollbar">
            <nav className="space-y-2">
              {navigation.map((item) => (
                <NavItem
                  badgeCount={item.to === "/notifications" ? notificationUnreadCount : item.to === "/support" ? supportUnreadCount : 0}
                  item={item}
                  key={item.to}
                  onNavigate={() => setIsMobileNavOpen(false)}
                  pathname={location.pathname}
                />
              ))}
            </nav>
          </div>

          <div className="px-3 pb-4">
            <button
              className="flex w-full cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2.5 text-[13px] font-semibold text-white transition hover:bg-white/8"
              onClick={handleLogout}
              type="button"
            >
              <LogOut size={14} />
              <span>{tr("Logout")}</span>
            </button>
          </div>
        </aside>

        <div className="min-h-screen overflow-x-hidden bg-[#f7f5f3]">
          <header className="sticky top-0 z-30 border-b border-[#ebe4de] bg-white/92 backdrop-blur-xl lg:h-[69px]">
            <div className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6 lg:flex-nowrap lg:px-5">
              <button
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[#2f241c] transition hover:bg-[#f5f1ed] lg:hidden"
                onClick={() => setIsMobileNavOpen(true)}
                type="button"
              >
                <Menu size={18} aria-label={tr("Open navigation")} />
              </button>

              <div className="min-w-0 flex-1 lg:hidden">
                <div className="min-w-0 flex-1 lg:hidden">
                  <p className="truncate text-[22px] font-bold tracking-[-0.03em] text-[#1f1711] lg:hidden">
                    {tr(meta.title)}
                  </p>
                </div>
              </div>

              <form
                className="relative order-4 w-full lg:order-none lg:max-w-[520px] lg:flex-1"
                onSubmit={handleSearchSubmit}
                ref={searchRef}
              >
                <label className="relative block">
                  <input
                    className="h-11 w-full rounded-full border border-transparent bg-[#f1f4f8] px-4 pl-11 pr-4 text-[12px] text-[#231913] outline-none transition placeholder:text-[#a9afba] focus:border-[#ebddd1] focus:bg-white focus:shadow-[0_0_0_4px_rgba(206,105,56,0.11)]"
                    onChange={(event) => setSearchQuery(event.target.value)}
                    onFocus={() => setIsSearchFocused(true)}
                    placeholder={tr("Search orders, customers, vendors, IDs, or admin pages...")}
                    type="search"
                    value={searchQuery}
                  />
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#adb3bd]">
                    <Search size={15} />
                  </span>
                </label>

                {shouldShowSearchResults ? (
                  <SearchResults
                    isLoading={isSearching}
                    onSelect={handleSearchSelect}
                    query={searchQuery}
                    results={mergedSearchResults}
                  />
                ) : null}
              </form>

              <div ref={notificationRef} className="relative ml-auto flex items-center gap-2 border-l border-[#ebe4de] pl-3">
                <button
                  aria-label={tr("Open notifications")}
                  aria-expanded={isNotificationOpen}
                  className="relative inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[#2f241c] transition hover:bg-[#f5f1ed]"
                  onClick={() => setIsNotificationOpen((open) => !open)}
                  type="button"
                >
                  <Bell size={16} />
                  {notificationUnreadCount > 0 ? (
                    <span className="absolute right-1.5 top-1.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-[#cf6e38] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                      {notificationUnreadCount}
                    </span>
                  ) : null}
                </button>
                {isNotificationOpen ? <NotificationPopover items={notificationItems} unreadCount={notificationUnreadCount} norwegian={i18n.resolvedLanguage?.startsWith("no") || i18n.resolvedLanguage?.startsWith("nb")} onSeeAll={() => { setIsNotificationOpen(false); navigate("/notifications"); }} /> : null}
              </div>

              <div className="relative" ref={profileMenuRef}>
                <button
                  className="flex cursor-pointer items-center gap-3 rounded-[14px] bg-white pl-2 pr-2 py-1 transition hover:bg-[#faf6f2]"
                  onClick={() => setIsProfileMenuOpen((current) => !current)}
                  type="button"
                >
                  {user?.avatar?.url ? (
                    <img
                      alt={getAdminDisplayName(user)}
                      className="h-10 w-10 rounded-full object-cover"
                      src={user.avatar.url}
                    />
                  ) : (
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#fff0e7] text-[#d16737]">
                      <span className="hidden sm:inline">
                        <UserRound size={18} />
                      </span>
                      <span className="text-[13px] font-bold sm:hidden">{initials}</span>
                    </span>
                  )}
                  <div className="hidden min-w-0 text-left sm:block">
                    <p className="truncate text-[12px] font-bold text-[#1f1711]">
                      {getAdminDisplayName(user)}
                    </p>
                    <p className="truncate text-[11px] text-[#7f746d]">
                      {tr(getAdminRoleLabel(user?.role))}
                    </p>
                  </div>
                </button>

                {isProfileMenuOpen ? (
                  <div className="absolute right-0 top-[calc(100%+10px)] z-40 w-[220px] rounded-[18px] border border-[#eadfd5] bg-white p-2 shadow-[0_18px_34px_rgba(38,23,14,0.12)]">
                    <div className="flex items-center gap-3 rounded-[14px] bg-[#faf6f2] px-3 py-3">
                      {user?.avatar?.url ? (
                        <img
                          alt={getAdminDisplayName(user)}
                          className="h-11 w-11 rounded-full object-cover"
                          src={user.avatar.url}
                        />
                      ) : (
                        <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#fff0e7] text-[14px] font-bold text-[#d16737]">
                          {initials}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-extrabold text-[#211915]">
                          {getAdminDisplayName(user)}
                        </p>
                        <p className="mt-1 truncate text-[12px] font-medium text-[#8f7f73]">
                          {tr(getAdminRoleLabel(user?.role))}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-col gap-1">
                      <button
                        className="flex w-full cursor-pointer items-center gap-2 rounded-[12px] px-3 py-2.5 text-left text-[13px] font-semibold text-[#4f433c] transition hover:bg-[#faf6f2]"
                        onClick={() => {
                          setIsProfileMenuOpen(false);
                          navigate("/settings");
                        }}
                        type="button"
                      >
                        <SettingsIcon size={15} />
                        <span>{tr("Settings")}</span>
                      </button>
                      <button
                        className="flex w-full cursor-pointer items-center gap-2 rounded-[12px] px-3 py-2.5 text-left text-[13px] font-semibold text-[#c85e2f] transition hover:bg-[#fff4ee]"
                        onClick={handleLogout}
                        type="button"
                      >
                        <LogOut size={15} />
                        <span>{tr("Logout")}</span>
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </header>

          <main className="admin-workspace min-w-0 overflow-x-hidden px-3 py-4 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-5 lg:py-5 lg:pb-8">
            {!meta.hidePageHeader && !/^\/(?:contracts|admin\/agreements)(?:\/|$)/.test(location.pathname) && <div className="mb-5 hidden items-start justify-between gap-4 lg:flex">
              <div>
                <h1 className="text-[34px] font-bold tracking-[-0.04em] text-[#18120f]">{tr(meta.title)}</h1>
                <p className="mt-1 text-[15px] leading-7 text-[#6f645d]">{tr(meta.subtitle)}</p>
              </div>
              {pageHeaderAction ? <div className="shrink-0">{pageHeaderAction}</div> : null}
            </div>}
            <Outlet context={{ setPageHeaderAction, notificationUnreadCount }} />
          </main>
        </div>

        <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-white/50 bg-white/92 px-2 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-[0_-12px_30px_rgba(53,34,20,0.1)] backdrop-blur-xl lg:hidden">
          <div className="flex items-stretch gap-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {navigation.map((item) => {
              const Icon = item.icon;
              const active = isNavItemActive(item, location.pathname);
              const badgeCount = item.to === "/notifications" ? notificationUnreadCount : item.to === "/support" ? supportUnreadCount : 0;
              const shouldShowBadge = badgeCount > 0;

              return (
                <NavLink
                  key={item.to}
                  className={() =>
                    [
                      "flex min-h-[72px] w-24 shrink-0 flex-col items-center justify-start gap-1.5 rounded-[16px] px-2 py-2.5 text-center text-[11px] font-semibold leading-[14px] transition",
                      active ? "bg-[#d96834] text-white" : "text-[#6f655e] hover:bg-[#faf4ee]",
                    ].join(" ")
                  }
                  to={item.to}
                >
                  <div className="relative">
                    <Icon size={16} />
                    {shouldShowBadge ? (
                      <span className="absolute -right-3 -top-2 inline-flex min-w-[16px] items-center justify-center rounded-full bg-white px-1 py-0.5 text-[8px] font-bold leading-none text-[#d96834]">
                        {badgeCount}
                      </span>
                    ) : null}
                  </div>
                  <span className="block w-full min-w-0 whitespace-normal break-words [overflow-wrap:anywhere]">{tr(item.label)}</span>
                </NavLink>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}

