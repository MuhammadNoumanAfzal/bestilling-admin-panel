import "./VendorsTable.css";
import { vt, useVendorLanguage, vendorDate, vendorNumber } from "../utils/vendorTranslation.js";
import { useEffect, useRef, useState } from "react";
import { formatMoney } from "../../../utils/formatMoney.js";
import { ChevronLeft, ChevronRight, ClipboardCheck, Eye, MoreVertical, Settings2, Star } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getVendorDetailPath, getVendorManagementPath } from "../utils/vendorRoutes.js";

const statusClasses = {
  Active: "bg-[#eaf7ef] text-[#17623b]",
  "Pending Approval": "bg-[#fff5d9] text-[#855d08]",
  "Changes Requested": "bg-[#fff0df] text-[#974711]",
  Suspended: "bg-[#fff0ef] text-[#b42e34]",
  Rejected: "bg-[#f2eeeb] text-[#62534a]",
  Deactivated: "bg-[#d7dde5] text-[#24303d]",
  Deleted: "bg-[#e7eaef] text-[#3f4a59]",
  Unknown: "bg-[#f7f4f2] text-[#6f645d]",
};

function PersonCell({ name, src, subtitle, avatar }) {
  useVendorLanguage();
  return (
    <div className="flex items-center gap-2.5">
      {src ? (
        <img alt={name} className="h-9 w-9 shrink-0 rounded-full object-cover border border-[#eee4dd]" src={src} />
      ) : (
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f6eee8] text-[10px] font-bold text-[#2f241d]">
          {avatar}
        </span>
      )}
      <div className="min-w-0">
        <p className="truncate text-[15px] font-bold leading-5 text-[#18120f]">{name}</p>
        <p className="truncate text-[11px] text-[#5a4d46]">{subtitle}</p>
      </div>
    </div>
  );
}

function getVendorNavigationPath(row) {
  const cleanId = encodeURIComponent(row.id);
  return ["Pending Approval", "Changes Requested"].includes(row.status)
    ? `/vendors/${cleanId}/review`
    : getVendorDetailPath(row);
}

function getReviewActionLabel(row) {
  if (row.status === "Pending Approval") {
    return row.canApprove ? "Review & Approve" : "Review Requirements";
  }

  if (row.status === "Changes Requested") {
    return "Review Updates";
  }

  return "View Details";
}

export default function VendorsTable({
  vendors,
  onReviewProfileChange,
  currentPage,
  pageSize,
  totalItems,
  onPageChange,
  onToggleStatus,
  isUpdatingStatusId = "",
}) {
  useVendorLanguage();
  const navigate = useNavigate();
  const [selectedIds, setSelectedIds] = useState([]);
  const [activeMenuId, setActiveMenuId] = useState(null);
  const tableRef = useRef(null);

  useEffect(() => {
    function handlePointerDown(event) {
      if (tableRef.current && !tableRef.current.contains(event.target)) {
        setActiveMenuId(null);
      }
    }

    function handleWindowScroll() {
      setActiveMenuId(null);
    }

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("scroll", handleWindowScroll, true);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("scroll", handleWindowScroll, true);
    };
  }, []);

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const end = Math.min(currentPage * pageSize, totalItems);

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(vendors.map((v) => v.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const buildPaginationItems = () => {
    const items = [];
    // If totalPages is small, show all
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) items.push(i);
    } else {
      // Show 1, 2, 3, ..., totalPages
      if (currentPage <= 3) {
        items.push(1, 2, 3, "...", totalPages);
      } else if (currentPage >= totalPages - 2) {
        items.push(1, "...", totalPages - 2, totalPages - 1, totalPages);
      } else {
        items.push(1, "...", currentPage, "...", totalPages);
      }
    }
    return items;
  };

  const paginationItems = buildPaginationItems();

  return (
    <div
      ref={tableRef}
      className="mt-4 overflow-hidden rounded-[14px] border border-[#d9cdc4] bg-white shadow-[0_10px_22px_rgba(56,33,17,0.04)]"
    >
      <div className="w-full overflow-x-auto">
        <table className="admin-vendors-table w-full border-collapse">
          <thead className="border-b border-[#eee4dd] bg-[#fcfbfa]">
            <tr className="text-left">
              <th className="w-10 px-2 py-4 text-center">
                <input
                  type="checkbox"
                  aria-label={vt("Select all vendors")}
                  checked={vendors.length > 0 && selectedIds.length === vendors.length}
                  onChange={handleSelectAll}
                  className="h-4 w-4 rounded border-[#d8ccc2] text-[#d96834] focus:ring-[#cf6e38] cursor-pointer"
                />
              </th>
              <th className="px-2 py-4 text-[13px] font-bold text-[#9b8f86] w-48">{vt("Vendor")}</th>
              <th className="hidden px-2 py-4 text-[13px] font-bold text-[#9b8f86] 2xl:table-cell">{vt("Business Type")}</th>
              <th className="px-2 py-4 text-[13px] font-bold text-[#9b8f86]">{vt("City")}</th>
              <th className="hidden px-2 py-4 text-center text-[13px] font-bold text-[#9b8f86] 2xl:table-cell">{vt("Order")}</th>
              <th className="hidden px-2 py-4 text-[13px] font-bold text-[#9b8f86] 2xl:table-cell">{vt("Revenue")}</th>
              <th className="px-2 py-4 text-[13px] font-bold text-[#9b8f86]">{vt("Rating")}</th>
              <th className="hidden px-2 py-4 text-[13px] font-bold text-[#9b8f86] 2xl:table-cell">{vt("Join Date")}</th>
              <th className="px-2 py-4 text-[13px] font-bold text-[#9b8f86]">{vt("Status")}</th>
              <th className="w-36 px-2 py-4 text-center text-[13px] font-bold text-[#9b8f86] 2xl:w-44">{vt("Actions")}</th>
            </tr>
          </thead>

          <tbody>
            {vendors.length === 0 ? (
              <tr>
                <td className="px-4 py-10 text-center text-[15px] font-medium text-[#6f645d]" colSpan={10}>{vt("No vendors match the current filters.")}</td>
              </tr>
            ) : (
              vendors.map((row) => {
                const isSelected = selectedIds.includes(row.id);
                const isMenuOpen = activeMenuId === row.id;
                const needsReview = ["Pending Approval", "Changes Requested"].includes(row.status);

                return (
                  <tr
                    key={row.id}
                    className={`border-b border-[#f1e9e2] last:border-b-0 transition hover:bg-[#faf9f8] ${
                      isSelected ? "bg-[#fffcf8]" : ""
                    }`}
                  >
                    <td className="px-3 py-4 text-center align-middle">
                      <input
                        type="checkbox"
                        aria-label={vt("Select vendor") + ": " + row.name}
                        checked={isSelected}
                        onChange={() => handleSelectRow(row.id)}
                        className="h-4 w-4 rounded border-[#d8ccc2] text-[#d96834] focus:ring-[#cf6e38] cursor-pointer"
                      />
                    </td>
                    <td className="px-2 py-4 align-middle">
                      <button
                        className="w-full text-left"
                        onClick={() => navigate(getVendorNavigationPath(row))}
                        type="button"
                      >
                        <PersonCell
                          avatar={row.avatar}
                          name={row.name}
                          src={row.avatarUrl}
                          subtitle={row.city}
                        />
                        {row.acceptsOfferRequests ? (
                          <span className="mt-1 inline-flex items-center rounded-full border border-[#f2d6c4] bg-[#fff3eb] px-2 py-0.5 text-[10.5px] font-semibold text-[#c45f2b]">
                            {row.minimumOfferAmount
                              ? `Tilbud ON · min. ${Number(row.minimumOfferAmount).toLocaleString("nb-NO")} kr`
                              : "Tilbud ON"}
                          </span>
                        ) : null}
                      </button>
                    </td>
                    <td className="hidden px-2 py-4 text-[15px] font-semibold text-[#18120f] align-middle 2xl:table-cell">
                      {vt(row.businessType)}
                    </td>
                    <td className="px-2 py-4 text-[15px] text-[#5a4d46] align-middle">
                      {row.city}
                    </td>
                    <td className="hidden px-2 py-4 text-center text-[15px] font-semibold text-[#18120f] align-middle 2xl:table-cell">
                      {vendorNumber(row.ordersCount)}
                    </td>
                    <td className="hidden px-2 py-4 text-[15px] font-bold text-[#18120f] align-middle 2xl:table-cell">
                      {formatMoney(row.revenueValue ?? row.revenue)}
                    </td>
                    <td className="px-2 py-4 text-[15px] font-semibold text-[#18120f] align-middle">
                      <span className="inline-flex items-center gap-1">
                        <Star size={13} fill="#ffc107" stroke="none" />
                        {vendorNumber(row.ratingValue, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                      </span>
                    </td>
                    <td className="hidden px-2 py-4 text-[15px] text-[#5a4d46] align-middle 2xl:table-cell">
                      {vendorDate(row.joinDateValue || row.joinDate)}
                    </td>
                    <td className="px-2 py-4 align-middle">
                      <button
                        className={`inline-flex w-[138px] cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-bold leading-none ${
                          statusClasses[row.status] || "bg-[#fcfbfa] text-[#6f655e]"
                        }`}
                        onClick={() => navigate(getVendorNavigationPath(row))}
                        type="button"
                      >
                        {vt(row.status)}
                      </button>
                    </td>
                    <td className="relative px-2 py-4 text-center align-middle">
                      <div className="vendor-row-actions">
                        {(row.profileChangeRequests || []).map(request => <button key={request.id} type="button" onClick={() => onReviewProfileChange?.(request)} className="inline-flex h-8 cursor-pointer items-center justify-center whitespace-nowrap rounded-[8px] border border-orange-200 bg-orange-50 px-2.5 text-[12px] font-semibold text-[#b6532b] transition hover:border-[#dc7743] hover:bg-[#ffeadf]">{vt("Review changes")}{row.profileChangeRequests.length > 1 ? ` (${request.id})` : ""}</button>)}
                        <button
                          aria-label={vt(getReviewActionLabel(row))}
                          className={`inline-flex h-8 min-w-[84px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[8px] border px-2.5 text-[12px] font-semibold transition ${
                            needsReview
                              ? "border-[#f0c9b2] bg-[#fff5ef] text-[#b65428] hover:border-[#dc7743] hover:bg-[#ffeadf]"
                              : "border-[#e4d5cb] bg-white text-[#6f5145] hover:border-[#d96834] hover:bg-[#fff8f4] hover:text-[#c75f2e]"
                          }`}
                          onClick={() => navigate(getVendorNavigationPath(row))}
                          title={vt(getReviewActionLabel(row))}
                          type="button"
                        >
                          {needsReview ? <ClipboardCheck size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
                          <span>{needsReview ? vt("Review") : vt("View")}</span>
                        </button>
                        {row.status !== "Deleted" && (
                          <button
                            aria-label={vt("Manage records for {{value0}}", { value0: row.name })}
                            title={vt("Manage records")}
                            onClick={() => navigate(getVendorManagementPath(row))}
                            className="inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#e5c7b3] bg-[#fff5ed] px-2.5 text-xs font-semibold text-[#b6532b] transition hover:border-[#cf6e38] hover:bg-[#ffeadc] focus-visible:outline-2 focus-visible:outline-[#cf6e38]"
                            type="button"
                          ><Settings2 size={14} aria-hidden="true" /><span>{vt("Manage records")}</span></button>
                        )}
                        {!needsReview ? (
                          <button
                            aria-label={vt("More actions for {{value0}}", { value0: row.name })}
                            onClick={() => setActiveMenuId(activeMenuId === row.id ? null : row.id)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#6f655e] transition hover:bg-[#f1e9e2] hover:text-[#1f1711] cursor-pointer"
                            type="button"
                          >
                            <MoreVertical size={14} />
                          </button>
                        ) : (
                          <span aria-hidden="true" className="inline-block h-7 w-7 shrink-0" />
                        )}
                      </div>

                      {isMenuOpen && (
                        <div className="absolute bottom-10 right-4 z-30 w-36 rounded-[8px] border border-[#d8ccc2] bg-white py-1 shadow-[0_6px_16px_rgba(53,34,20,0.1)] text-left">
                          {!needsReview ? (
                            <button
                              onClick={() => {
                                onToggleStatus?.(row);
                                setActiveMenuId(null);
                              }}
                              disabled={isUpdatingStatusId === row.id}
                              className="block w-full px-3 py-1.5 text-[12px] font-semibold text-[#6f655e] hover:bg-[#faf5f1] hover:text-[#cf6e38] cursor-pointer"
                              type="button"
                            >
                              {isUpdatingStatusId === row.id
                                ? vt("Updating...")
                                : row.status === "Suspended" || row.status === "Deactivated"
                                  ? vt("Activate Vendor")
                                  : vt("Suspend Vendor")}
                            </button>
                          ) : null}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination controls */}
      <footer className="flex flex-col items-center justify-between gap-4 border-t border-[#eee4dd] bg-[#fcfbfa] px-6 py-4 sm:flex-row">
        <p className="text-[13px] font-semibold text-[#6f645d]">{vt("Showing {{start}} - {{end}} of {{total}} Vendors", { start: vendorNumber(start), end: vendorNumber(end), total: vendorNumber(totalItems) })}</p>

        <div className="flex items-center gap-1">
          <button
            aria-label={vt("Previous page")}
            disabled={currentPage === 1}
            onClick={() => onPageChange(currentPage - 1)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#d8ccc2] bg-white text-[#4d423b] transition hover:bg-[#faf5f1] disabled:opacity-40 disabled:hover:bg-white cursor-pointer"
            type="button"
          >
            <ChevronLeft size={14} />
          </button>

          {paginationItems.map((item, idx) => {
            const isCurrent = item === currentPage;
            if (item === "...") {
              return (
                <span key={idx} className="px-1 text-[13px] text-[#9b8f86]">
                  ...
                </span>
              );
            }
            return (
              <button
                key={idx}
                onClick={() => onPageChange(item)}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[13px] font-bold transition cursor-pointer ${
                  isCurrent
                    ? "bg-[#d96834] text-white"
                    : "border border-[#d8ccc2] bg-white text-[#4d423b] hover:bg-[#faf5f1]"
                }`}
                type="button"
              >
                {item}
              </button>
            );
          })}

          <button
            aria-label={vt("Next page")}
            disabled={currentPage === totalPages}
            onClick={() => onPageChange(currentPage + 1)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#d8ccc2] bg-white text-[#4d423b] transition hover:bg-[#faf5f1] disabled:opacity-40 disabled:hover:bg-white cursor-pointer"
            type="button"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </footer>
    </div>
  );
}
