import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Swal from "sweetalert2";
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Percent,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { executeProtectedGraphqlRequest } from "../../../../app/api/protectedGraphqlClient.js";
import {
  formatNorwegianDate,
  formatOsloTimestamp,
  parseNorwegianDate,
} from "./commissionDates.js";

const LIST = `query AdminCommissionChangeCampaigns { adminCommissionChangeCampaigns { id oldRate newRate effectiveDate label reason status appliedAt pendingCount acceptedCount rejectedCount autoAcceptedCount exemptCount notices { id vendorId vendorName status respondedAt respondedById respondedByName respondedByEmail responseIp responseUserAgent accountClosesOn specialPeriodEndsAt } } }`;
const SCHEDULE = `mutation ScheduleGlobalCommissionChange($input: ScheduleGlobalCommissionChangeInput!) { scheduleGlobalCommissionChange(input: $input) { success message errors { field code message } campaign { id oldRate newRate effectiveDate status pendingCount acceptedCount rejectedCount autoAcceptedCount exemptCount } } }`;
const CANCEL = `mutation CancelGlobalCommissionChange($campaignId: ID!) { cancelGlobalCommissionChange(campaignId: $campaignId) { success message campaign { id status } } }`;
const DELETE = `mutation DeleteGlobalCommissionChange($campaignId: ID!) { deleteGlobalCommissionChange(campaignId: $campaignId) { success message deletedCampaignId errors { field code message } } }`;

const PAGE_SIZE = 10;

function statusLabel(status, text) {
  const labels = {
    SCHEDULED: ["Scheduled", "Planlagt"],
    APPLIED: ["Applied", "Aktivert"],
    CANCELED: ["Cancelled", "Kansellert"],
    CANCELLED: ["Cancelled", "Kansellert"],
    PENDING: ["Pending", "Venter"],
    ACCEPTED: ["Accepted", "Godtatt"],
    REJECTED: ["Rejected", "Avslått"],
    AUTO_ACCEPTED: ["Auto-accepted", "Automatisk godtatt"],
    EXEMPT_SPECIAL_PERIOD: ["Exempt", "Unntatt"],
  };
  return labels[status]
    ? text(...labels[status])
    : text("Unknown status", "Ukjent status");
}

function statusPillClass(status) {
  switch (status) {
    case "ACCEPTED":
    case "APPLIED":
      return "border-[#d4e8da] bg-[#eef8f1] text-[#23703f]";
    case "AUTO_ACCEPTED":
      return "border-[#d9e5f5] bg-[#f2f7fd] text-[#285d99]";
    case "REJECTED":
    case "CANCELED":
    case "CANCELLED":
      return "border-[#f0c9c4] bg-[#fff3f1] text-[#bf4335]";
    case "EXEMPT_SPECIAL_PERIOD":
      return "border-[#e3dcd6] bg-[#f6f3f0] text-[#6d6159]";
    case "SCHEDULED":
    case "PENDING":
    default:
      return "border-[#f0d8c4] bg-[#fff4ec] text-[#c75f2e]";
  }
}

function osloDatePlus(days) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Oslo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (name) => Number(parts.find((part) => part.type === name).value);
  const date = new Date(
    Date.UTC(get("year"), get("month") - 1, get("day") + days)
  );
  return date.toISOString().slice(0, 10);
}

function CampaignCard({ item, text, busy, onCancel, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);

  const notices = useMemo(() => item.notices || [], [item.notices]);

  const filteredNotices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notices.filter((n) => {
      if (statusFilter !== "ALL" && n.status !== statusFilter) return false;
      if (!q) return true;
      const hay = [
        n.vendorName,
        n.vendorId,
        n.respondedByName,
        n.respondedByEmail,
        n.responseIp,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [notices, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredNotices.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageNotices = filteredNotices.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const statPills = [
    {
      key: "PENDING",
      label: text("Pending", "Venter"),
      count: item.pendingCount ?? 0,
    },
    {
      key: "ACCEPTED",
      label: text("Accepted", "Godtatt"),
      count: item.acceptedCount ?? 0,
    },
    {
      key: "REJECTED",
      label: text("Rejected", "Avslått"),
      count: item.rejectedCount ?? 0,
    },
    {
      key: "AUTO_ACCEPTED",
      label: text("Auto-accepted", "Automatisk godtatt"),
      count: item.autoAcceptedCount ?? 0,
    },
    {
      key: "EXEMPT_SPECIAL_PERIOD",
      label: text("Exempt", "Unntatt"),
      count: item.exemptCount ?? 0,
    },
  ];

  function handleStatClick(key) {
    setExpanded(true);
    setStatusFilter((prev) => (prev === key ? "ALL" : key));
    setPage(1);
  }

  return (
    <article className="overflow-hidden rounded-[16px] border border-[#eadcd2] bg-white shadow-[0_4px_14px_rgba(55,31,13,0.03)] transition hover:border-[#dfc7b6]">
      {/* Card Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f2e8e0] bg-[#fffbf8] px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 rounded-[10px] border border-[#efc5b1] bg-[#fff2e8] px-3 py-1 text-[14px] font-extrabold text-[#1f1711]">
            <span className="text-[#786c63]">{item.oldRate}%</span>
            <ArrowRight size={14} className="text-[#cf6e38]" />
            <span className="text-[#cf6e38]">{item.newRate}%</span>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#eadcd2] bg-white px-3 py-1 text-[12px] font-bold text-[#54463c]">
            <Calendar size={13} className="text-[#cf6e38]" />
            <span>{formatNorwegianDate(item.effectiveDate)}</span>
          </span>

          <span
            className={`inline-flex items-center rounded-full border px-3 py-0.5 text-[11px] font-bold ${statusPillClass(
              item.status
            )}`}
          >
            {statusLabel(item.status, text)}
          </span>
        </div>

        {item.status === "SCHEDULED" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onCancel(item)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#f0c9c4] bg-[#fff5f3] px-3 py-1.5 text-[12px] font-bold text-[#bf4335] transition hover:bg-[#ffebe8] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 size={13} />
            <span>{text("Cancel scheduled change", "Avbryt planlagt endring")}</span>
          </button>
        )}
        {(item.status === "CANCELLED" || item.status === "CANCELED") && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onDelete(item)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#f0c9c4] bg-white px-3 py-1.5 text-[12px] font-bold text-[#bf4335] transition hover:border-[#bf4335] hover:bg-[#fff5f3] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 size={13} />
            <span>{text("Delete", "Slett")}</span>
          </button>
        )}
      </div>

      {/* Card Body */}
      <div className="space-y-4 p-5">
        {(item.label || item.reason) && (
          <div className="grid gap-3 rounded-[12px] border border-[#f2e8e0] bg-[#fcfaf8] px-4 py-3 sm:grid-cols-2">
            {item.label && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#1f1711]">
                  {text("Label", "Navn")}
                </p>
                <p className="mt-0.5 text-[13px] font-semibold text-[#1f1711]">
                  {item.label}
                </p>
              </div>
            )}
            {item.reason && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#1f1711]">
                  {text("Reason", "Begrunnelse")}
                </p>
                <p className="mt-0.5 text-[13px] text-[#1f1711]">
                  {item.reason}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Clickable Summary Stat Chips */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {statPills.map((s) => {
            const active = expanded && statusFilter === s.key;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => handleStatClick(s.key)}
                className={`flex cursor-pointer items-center justify-between rounded-[10px] border px-3 py-2 text-left transition ${
                  active
                    ? "border-[#cf6e38] bg-[#fff4ec] shadow-2xs"
                    : "border-[#eee4dc] bg-[#faf7f4] hover:border-[#dfc5b4] hover:bg-[#fffaf6]"
                }`}
              >
                <span className="truncate text-[11px] font-bold text-[#1f1711]">
                  {s.label}
                </span>
                <span className="ml-2 text-[14px] font-extrabold text-[#1f1711]">
                  {s.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Collapsible Scalable Vendor Responses Section */}
        <div className="overflow-hidden rounded-[14px] border border-[#eae0d7] bg-white">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="flex w-full cursor-pointer items-center justify-between gap-3 bg-[#faf7f4] px-4 py-3 text-left text-[13px] font-bold text-[#1f1711] transition hover:bg-[#fff4ec]"
          >
            <span className="flex items-center gap-2">
              <Users size={15} className="text-[#cf6e38]" />
              <span>{text("Vendor responses", "Leverandørsvar")}</span>
              <span className="rounded-full bg-[#fff0e5] px-2 py-0.5 text-[11px] font-extrabold text-[#cf6e38]">
                {notices.length}
              </span>
            </span>
            <ChevronDown
              size={16}
              className={`text-[#786c63] transition-transform duration-200 ${
                expanded ? "rotate-180 text-[#cf6e38]" : ""
              }`}
            />
          </button>

          {expanded && (
            <div className="border-t border-[#eae0d7] p-4 space-y-3">
              {/* Search & Status Filter Toolbar (scales cleanly for 100+ vendors) */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="relative min-w-[200px] flex-1 max-w-[320px]">
                  <Search
                    size={14}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9c8f85]"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder={text(
                      "Search vendor, responder or email…",
                      "Søk leverandør, navn eller e-post…"
                    )}
                    className="w-full rounded-[10px] border border-[#e2d7ce] bg-white py-1.5 pl-8.5 pr-3 text-[12px] text-[#1f1711] outline-none transition placeholder:text-[#a89d93] focus:border-[#cf6e38] focus:ring-2 focus:ring-[#cf6e38]/15"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter("ALL");
                      setPage(1);
                    }}
                    className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                      statusFilter === "ALL"
                        ? "bg-[#cf6e38] text-white"
                        : "bg-[#f5f0eb] text-[#1f1711] hover:bg-[#ffefe4] hover:text-[#cf6e38]"
                    }`}
                  >
                    {text("All", "Alle")} ({notices.length})
                  </button>
                  {statPills
                    .filter((s) => s.count > 0)
                    .map((s) => (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => {
                          setStatusFilter(s.key);
                          setPage(1);
                        }}
                        className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                          statusFilter === s.key
                            ? "bg-[#cf6e38] text-white"
                            : "bg-[#f5f0eb] text-[#1f1711] hover:bg-[#ffefe4] hover:text-[#cf6e38]"
                        }`}
                      >
                        {s.label} ({s.count})
                      </button>
                    ))}
                </div>
              </div>

              {/* Clean Aligned Data Table */}
              {filteredNotices.length === 0 ? (
                <p className="py-6 text-center text-[12px] font-medium text-[#8c7f75]">
                  {text(
                    "No matching vendor responses.",
                    "Ingen samsvarende leverandørsvar."
                  )}
                </p>
              ) : (
                <>
                  <div className="overflow-x-auto rounded-[12px] border border-[#eee5dd]">
                    <table className="w-full min-w-[680px] border-collapse text-left text-[12px]">
                      <thead className="bg-[#faf6f2] text-[11px] font-extrabold uppercase tracking-wider text-[#1f1711] border-b border-[#eee5dd]">
                        <tr>
                          <th className="px-3.5 py-2.5">
                            {text("Vendor", "Leverandør")}
                          </th>
                          <th className="px-3.5 py-2.5">
                            {text("Status", "Status")}
                          </th>
                          <th className="px-3.5 py-2.5">
                            {text("Responded by", "Svart av")}
                          </th>
                          <th className="px-3.5 py-2.5">
                            {text("Responded at", "Svart tidspunkt")}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#f2e8e0]">
                        {pageNotices.map((notice) => {
                          const responderName =
                            notice.respondedByName ||
                            (!notice.respondedByEmail
                              ? notice.respondedById
                              : "");
                          return (
                            <tr
                              key={notice.id}
                              className="transition hover:bg-[#fffaf6]"
                            >
                              <td className="px-3.5 py-2.5">
                                <p className="font-bold text-[#1f1711]">
                                  {notice.vendorName || notice.vendorId}
                                </p>
                                {notice.accountClosesOn && (
                                  <p className="mt-0.5 text-[11px] text-[#bf4335]">
                                    {text("Closes", "Stenges")}:{" "}
                                    {formatNorwegianDate(notice.accountClosesOn)}
                                  </p>
                                )}
                                {notice.specialPeriodEndsAt && (
                                  <p className="mt-0.5 text-[11px] text-[#786c63]">
                                    {text(
                                      "Special period ends",
                                      "Spesialperioden slutter"
                                    )}
                                    :{" "}
                                    {formatNorwegianDate(
                                      notice.specialPeriodEndsAt
                                    )}
                                  </p>
                                )}
                              </td>
                              <td className="px-3.5 py-2.5">
                                <span
                                  className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusPillClass(
                                    notice.status
                                  )}`}
                                >
                                  {statusLabel(notice.status, text)}
                                </span>
                              </td>
                              <td className="px-3.5 py-2.5">
                                {responderName || notice.respondedByEmail ? (
                                  <div>
                                    {responderName && (
                                      <p className="font-semibold text-[#1f1711]">
                                        {responderName}
                                      </p>
                                    )}
                                    {notice.respondedByEmail && (
                                      <p className="text-[11px] text-[#786c63]">
                                        {notice.respondedByEmail}
                                      </p>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-[#a89d93]">—</span>
                                )}
                              </td>
                              <td className="px-3.5 py-2.5 whitespace-nowrap text-[#54463c]">
                                {notice.respondedAt ? (
                                  <span>
                                    {formatOsloTimestamp(notice.respondedAt)}{" "}
                                    <span className="text-[11px] text-[#8c7f75]">
                                      (Oslo)
                                    </span>
                                  </span>
                                ) : (
                                  <span className="text-[#a89d93]">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination Footer */}
                  {totalPages > 1 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[12px] text-[#786c63]">
                      <span>
                        {text("Showing", "Viser")}{" "}
                        <strong>{(safePage - 1) * PAGE_SIZE + 1}</strong>–
                        <strong>
                          {Math.min(
                            safePage * PAGE_SIZE,
                            filteredNotices.length
                          )}
                        </strong>{" "}
                        {text("of", "av")}{" "}
                        <strong>{filteredNotices.length}</strong>
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={safePage <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-[8px] border border-[#e2d7ce] bg-white px-2.5 py-1 text-[11px] font-bold text-[#54463c] transition hover:border-[#cf6e38] hover:text-[#cf6e38] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <ChevronLeft size={13} />
                          {text("Prev", "Forrige")}
                        </button>
                        <span className="rounded-md bg-[#fff4ec] px-2.5 py-1 text-[11px] font-bold text-[#cf6e38]">
                          {safePage} / {totalPages}
                        </span>
                        <button
                          type="button"
                          disabled={safePage >= totalPages}
                          onClick={() =>
                            setPage((p) => Math.min(totalPages, p + 1))
                          }
                          className="inline-flex cursor-pointer items-center gap-1 rounded-[8px] border border-[#e2d7ce] bg-white px-2.5 py-1 text-[11px] font-bold text-[#54463c] transition hover:border-[#cf6e38] hover:text-[#cf6e38] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {text("Next", "Neste")}
                          <ChevronRight size={13} />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export default function CommissionCampaigns({ currentRate, onApplied }) {
  const { i18n } = useTranslation();
  const no = !String(i18n.resolvedLanguage || i18n.language).startsWith("en");
  const text = useCallback((en, nb) => (no ? nb : en), [no]);

  const [campaigns, setCampaigns] = useState([]);
  const [rate, setRate] = useState("");
  const [date, setDate] = useState("");
  const [label, setLabel] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const generation = useRef(0);
  const pending = useRef(false);

  const load = useCallback(async () => {
    const request = ++generation.current;
    try {
      const data = await executeProtectedGraphqlRequest(LIST, {});
      if (request === generation.current) {
        setCampaigns(data.adminCommissionChangeCampaigns || []);
        setError("");
      }
    } catch (err) {
      if (request === generation.current) setError(err.message);
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => {
      generation.current += 1;
    };
  }, [load, no]);

  const oldRate =
    currentRate == null || String(currentRate).trim() === ""
      ? NaN
      : Number(currentRate);
  const newRate = Number(rate);
  const increase =
    !Number.isFinite(oldRate) || (rate !== "" && newRate > oldRate);
  const minDate = osloDatePlus(increase ? 30 : 0);

  async function submit(event) {
    event.preventDefault();
    const isoDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? date
      : parseNorwegianDate(date);

    if (
      pending.current ||
      !rate ||
      !Number.isFinite(newRate) ||
      newRate < 0 ||
      newRate > 100
    ) {
      void Swal.fire({
        icon: "warning",
        title: text("Invalid rate", "Ugyldig sats"),
        text: text(
          "Enter a valid commission rate between 0% and 100%.",
          "Skriv inn en gyldig provisjonssats mellom 0 % og 100 %."
        ),
        confirmButtonColor: "#cf6e38",
      });
      return;
    }

    if (!isoDate || isoDate < minDate) {
      const dateErr = !isoDate
        ? text(
            "Please select a valid effective date.",
            "Velg en gyldig ikrafttredelsesdato."
          )
        : text(
            "The earliest effective date is " +
              formatNorwegianDate(minDate) +
              ".",
            "Tidligste ikrafttredelsesdato er " +
              formatNorwegianDate(minDate) +
              "."
          );
      void Swal.fire({
        icon: "warning",
        title: text("Invalid effective date", "Ugyldig ikrafttredelsesdato"),
        text: dateErr,
        confirmButtonColor: "#cf6e38",
      });
      return;
    }

    let replaceExisting = false;
    const scheduledCampaigns = campaigns.filter(
      (c) => c.status === "SCHEDULED"
    );

    if (scheduledCampaigns.length > 0) {
      const choice = await Swal.fire({
        icon: "question",
        title: text(
          "Existing scheduled change found",
          "Eksisterende planlagt endring funnet"
        ),
        text: text(
          `There ${
            scheduledCampaigns.length === 1
              ? "is already 1 scheduled commission change"
              : `are already ${scheduledCampaigns.length} scheduled commission changes`
          }. Would you like to replace existing scheduled change(s) or add this as an additional scheduled change?`,
          `Det finnes allerede ${scheduledCampaigns.length} planlagt(e) provisjonsendring(er). Vil du erstatte eksisterende eller legge til en ny planlagt endring?`
        ),
        showConfirmButton: true,
        showDenyButton: true,
        showCancelButton: true,
        confirmButtonText: text(
          "Replace / Reschedule existing",
          "Erstatt eksisterende"
        ),
        denyButtonText: text(
          "Add as additional change",
          "Legg til som ny endring"
        ),
        cancelButtonText: text("Cancel", "Avbryt"),
        confirmButtonColor: "#cf6e38",
        denyButtonColor: "#54463c",
        cancelButtonColor: "#8c7f75",
      });

      if (choice.isConfirmed) {
        replaceExisting = true;
      } else if (choice.isDenied) {
        replaceExisting = false;
      } else {
        return;
      }
    }

    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const data = await executeProtectedGraphqlRequest(SCHEDULE, {
        input: {
          newRate: rate,
          effectiveDate: isoDate,
          label: label.trim() || null,
          reason: reason.trim() || null,
          replaceExisting,
        },
      });
      const result = data?.scheduleGlobalCommissionChange;
      if (!result?.success) {
        const duplicateErr = result?.errors?.find(
          (item) => item.code === "DUPLICATE_EFFECTIVE_DATE"
        );
        const errMsg =
          result?.errors
            ?.map((item) => item.message)
            .filter(Boolean)
            .join(" ") ||
          result?.message ||
          "Unable to schedule change.";
        const err = new Error(errMsg);
        if (duplicateErr) err.code = "DUPLICATE_EFFECTIVE_DATE";
        throw err;
      }

      const successMsg = result.message
        ? result.message.replace(/\b1 vendors notified\b/gi, "1 vendor notified")
        : text(
            "Commission change scheduled.",
            "Provisjonsendringen er planlagt."
          );

      setRate("");
      setDate("");
      setLabel("");
      setReason("");
      await load();
      onApplied?.();

      void Swal.fire({
        icon: "success",
        title: text("Commission change scheduled", "Provisjonsendring planlagt"),
        text: successMsg,
        confirmButtonColor: "#cf6e38",
        confirmButtonText: text("OK", "OK"),
      });
    } catch (err) {
      const isDuplicate = err.code === "DUPLICATE_EFFECTIVE_DATE";
      void Swal.fire({
        icon: isDuplicate ? "warning" : "error",
        title: isDuplicate
          ? text("Duplicate effective date", "Duplisert ikrafttredelsesdato")
          : text("Could not schedule change", "Kunne ikke planlegge endring"),
        text: err.message,
        confirmButtonColor: "#cf6e38",
      });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function handleCancelCampaign(item) {
    if (pending.current) return;
    const confirmation = await Swal.fire({
      icon: "warning",
      title: text("Cancel scheduled change?", "Avbryt planlagt endring?"),
      text: text(
        `This will cancel the scheduled change from ${item.oldRate}% to ${item.newRate}% effective ${formatNorwegianDate(
          item.effectiveDate
        )}.`,
        `Dette avbryter den planlagte endringen fra ${item.oldRate}% til ${item.newRate}% fra ${formatNorwegianDate(
          item.effectiveDate
        )}.`
      ),
      showCancelButton: true,
      confirmButtonText: text("Yes, cancel change", "Ja, avbryt endring"),
      cancelButtonText: text("Keep", "Behold"),
      confirmButtonColor: "#bf4335",
      cancelButtonColor: "#8c7f75",
    });

    if (!confirmation.isConfirmed) return;

    pending.current = true;
    setBusy(true);
    try {
      const data = await executeProtectedGraphqlRequest(CANCEL, {
        campaignId: item.id,
      });
      const result = data?.cancelGlobalCommissionChange;
      if (!result?.success) {
        throw new Error(result?.message || "Unable to cancel change.");
      }
      await load();
      onApplied?.();
      void Swal.fire({
        icon: "success",
        title: text("Change cancelled", "Endring avbrutt"),
        text:
          result.message ||
          text("Campaign cancelled.", "Endringen er avbrutt."),
        confirmButtonColor: "#cf6e38",
      });
    } catch (err) {
      void Swal.fire({
        icon: "error",
        title: text("Could not cancel change", "Kunne ikke avbryte endring"),
        text: err.message,
        confirmButtonColor: "#cf6e38",
      });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function handleDeleteCampaign(item) {
    if (pending.current) return;
    const confirmation = await Swal.fire({
      icon: "warning",
      title: text("Delete cancelled change?", "Slett kansellert endring?"),
      text: text(
        "Delete this cancelled commission change from the list?",
        "Vil du slette denne kansellerte provisjonsendringen fra listen?"
      ),
      showCancelButton: true,
      confirmButtonText: text("Yes, delete", "Ja, slett"),
      cancelButtonText: text("Cancel", "Avbryt"),
      confirmButtonColor: "#bf4335",
      cancelButtonColor: "#8c7f75",
    });

    if (!confirmation.isConfirmed) return;

    pending.current = true;
    setBusy(true);
    try {
      const data = await executeProtectedGraphqlRequest(DELETE, {
        campaignId: item.id,
      });
      const result = data?.deleteGlobalCommissionChange;
      if (!result?.success) {
        const errMsg =
          result?.errors
            ?.map((e) => e.message)
            .filter(Boolean)
            .join(" ") ||
          result?.message ||
          text("Unable to delete change.", "Kunne ikke slette endringen.");
        throw new Error(errMsg);
      }
      setCampaigns((prev) => prev.filter((c) => c.id !== item.id));
      await load();
      void Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: text("Commission change deleted", "Provisjonsendring slettet"),
        text:
          result.message ||
          text(
            "The cancelled change was permanently removed.",
            "Den kansellerte endringen er permanent slettet."
          ),
        showConfirmButton: false,
        showCloseButton: true,
        timer: 4000,
        timerProgressBar: true,
      });
    } catch (err) {
      void Swal.fire({
        icon: "error",
        title: text("Could not delete change", "Kunne ikke slette endring"),
        text: err.message,
        confirmButtonColor: "#cf6e38",
      });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const inputClass =
    "mt-1.5 block w-full rounded-[11px] border border-[#dfd4ca] bg-white px-3.5 py-2.5 text-[13px] text-[#1f1711] outline-none transition placeholder:text-[#a89d93] focus:border-[#cf6e38] focus:ring-3 focus:ring-[#cf6e38]/15";

  return (
    <section
      id="commission-campaigns"
      className="overflow-hidden rounded-[20px] border border-[#eadcd2] bg-white shadow-[0_8px_24px_rgba(55,31,13,0.04)]"
    >
      {/* Top Orange Accent Bar */}
      <div className="h-1 w-full bg-gradient-to-r from-[#cf6e38] via-[#df763c] to-[#f4ad7c]" />

      {/* Section Header */}
      <div className="border-b border-[#f0e4da] bg-gradient-to-r from-[#fffaf6] to-white px-6 py-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#fff0e5] text-[#cf6e38] border border-[#efc5b1]">
            <Percent size={18} />
          </span>
          <div>
            <h2 className="text-[18px] font-extrabold tracking-[-0.02em] text-[#1f1711]">
              {text(
                "Schedule a global commission change",
                "Planlegg en global provisjonsendring"
              )}
            </h2>
            <p className="mt-0.5 text-[13px] text-[#786a5d]">
              {text(
                "Rate increases require at least 30 days’ notice.",
                "Økning krever minst 30 dagers varsel."
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Form */}
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-[13px] font-bold text-[#3d3129]">
              {text("New rate (%)", "Ny sats (%)")}
              <input
                className={inputClass}
                required
                type="number"
                min="0"
                max="100"
                step="0.01"
                placeholder="e.g. 15.00"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
              />
            </label>

            <label className="block text-[13px] font-bold text-[#3d3129]">
              <span className="flex items-center justify-between">
                <span>{text("Effective date", "Ikrafttredelsesdato")}</span>
                <span className="text-[11px] font-medium text-[#8c7f75]">
                  {text("Min", "Min")}: {formatNorwegianDate(minDate)}
                </span>
              </span>
              <input
                className={`${inputClass} cursor-pointer`}
                required
                type="date"
                min={minDate}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>

            <label className="block text-[13px] font-bold text-[#3d3129]">
              {text("Label", "Navn")}
              <input
                className={inputClass}
                placeholder={text(
                  "Short title for this change",
                  "Kort tittel for endringen"
                )}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
            </label>

            <label className="block text-[13px] font-bold text-[#3d3129]">
              {text("Reason", "Begrunnelse")}
              <input
                className={inputClass}
                placeholder={text(
                  "Explain why the rate is changing",
                  "Forklar hvorfor satsen endres"
                )}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
          </div>

          <div className="flex items-center justify-end pt-1">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[11px] bg-gradient-to-r from-[#cf6e38] to-[#df7338] px-6 py-2.5 text-[13px] font-bold text-white shadow-[0_6px_16px_rgba(207,110,56,0.24)] transition hover:from-[#bc5d2a] hover:to-[#c96028] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy && <LoaderCircle size={15} className="animate-spin" />}
              <span>{text("Schedule change", "Planlegg endring")}</span>
            </button>
          </div>
        </form>

        {error && (
          <p
            role="alert"
            className="rounded-[12px] border border-[#f0c9c4] bg-[#fff5f3] px-4 py-3 text-[13px] font-medium text-[#bf4335]"
          >
            {error}
          </p>
        )}

        {/* Commission Changes List */}
        <div className="border-t border-[#f0e4da] pt-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h3 className="text-[16px] font-extrabold text-[#1f1711]">
                {text("Commission changes", "Provisjonsendringer")}
              </h3>
              <span className="rounded-full bg-[#fff0e5] px-2.5 py-0.5 text-[11px] font-extrabold text-[#cf6e38]">
                {campaigns.length}
              </span>
            </div>

            <button
              type="button"
              onClick={load}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#eadcd2] bg-white px-3 py-1.5 text-[12px] font-bold text-[#cf6e38] transition hover:border-[#cf6e38] hover:bg-[#fff9f5]"
            >
              <RefreshCw size={13} />
              <span>{text("Refresh", "Oppdater")}</span>
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-[13px] font-semibold text-[#786a5d]">
              <LoaderCircle size={18} className="animate-spin text-[#cf6e38]" />
              <span>{text("Loading…", "Laster…")}</span>
            </div>
          ) : !campaigns.length ? (
            <div className="rounded-[14px] border border-dashed border-[#e2d6cc] bg-[#fcfaf8] py-8 text-center text-[13px] font-medium text-[#8c7f75]">
              {text("No changes found.", "Ingen endringer funnet.")}
            </div>
          ) : (
            <div className="space-y-4">
              {campaigns.map((item) => (
                <CampaignCard
                  key={item.id}
                  item={item}
                  text={text}
                  busy={busy}
                  onCancel={handleCancelCampaign}
                  onDelete={handleDeleteCampaign}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
