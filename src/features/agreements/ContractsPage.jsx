import { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import Swal from "sweetalert2";
import {
  FileCheck2,
  Search,

  RefreshCw,
  Clock,

  CheckCircle2,
  XCircle,

  ChevronLeft,
  ChevronRight,
  Send,


} from "lucide-react";

import { ag, useAgreementLanguage, agreementDate } from "./agreementTranslations.js";
import useAgreementData from "./useAgreementData";
import { agreementRequest } from "./agreementApi";
import { statuses } from "./agreementModel";
import {
  StatusBadge,
  ServiceNotice,
  ErrorNotice,

} from "./AgreementUi";

export default function ContractsPage() {
  useAgreementLanguage();
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmReminders, setConfirmReminders] = useState(false);
  const [selectedAgreementIds, setSelectedAgreementIds] = useState([]);

  const pending = useRef(false);
  const reminderAttempt = useRef(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1);
      setSearch(draft.trim());
    }, 350);
    return () => window.clearTimeout(timer);
  }, [draft]);

  const {
    data,
    loading,
    error: loadError,
    refresh,
    enabled,
  } = useAgreementData("list", {
    search: search || null,
    status: status || null,
    page,
  });

  async function remind() {
    if (pending.current || (!confirmReminders && selectedAgreementIds.length === 0)) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const scope = confirmReminders ? { allPending: true } : { allPending: false, agreementIds: selectedAgreementIds };
      const scopeKey = JSON.stringify(scope);
      if (reminderAttempt.current?.scopeKey !== scopeKey) {
        reminderAttempt.current = { scopeKey, idempotencyKey: crypto.randomUUID() };
      }
      const result = await agreementRequest("reminder", {
        input: { ...scope, idempotencyKey: reminderAttempt.current.idempotencyKey },
      });
      const message = `${ag("Reminders queued")}: ${result.queuedCount}. ${ag("Skipped")}: ${result.skippedCount}.`;
      setNotice(message);
      void Swal.fire({ toast: true, position: "top-end", icon: result.queuedCount > 0 ? "success" : "info", title: message, showConfirmButton: false, timer: 5000 });
      reminderAttempt.current = null;
      setConfirmReminders(false);
      setSelectedAgreementIds([]);
      refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const statItems = [
    {
      key: "pendingSignature",
      statusValue: "PENDING_SIGNATURE",
      label: ag("Pending signature"),
      icon: Clock,
      subtext: "Awaiting vendor sign",
    },
    {
      key: "pendingApproval",
      statusValue: "PENDING_APPROVAL",
      label: ag("Ready for review"),
      icon: FileCheck2,
      subtext: "Ready for review",
    },
    {
      key: "active",
      statusValue: "ACTIVE",
      label: ag("Fully approved"),
      icon: CheckCircle2,
      subtext: "Fully approved",
    },
    {
      key: "rejected",
      statusValue: "REJECTED",
      label: ag("Needs re-signing"),
      icon: XCircle,
      subtext: "Needs re-signing",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5 pb-10">
      {/* Executive Compact Header in Warm Orange Theme */}
      <header className="relative overflow-hidden rounded-[20px] border border-[#ecdacb] bg-gradient-to-br from-white via-[#fffdfa] to-[#fff6ee] p-5 sm:p-6 shadow-[0_10px_32px_rgba(53,34,20,0.06)]">

        <div className="flex flex-col gap-3.5">
          <div className="inline-flex items-center gap-1.5 self-start rounded-full border border-[#efc5b1] bg-[#fff4ec] px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#cf6e38]">

            <span>{ag("Vendor onboarding")}</span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-[24px] sm:text-[30px] font-semibold tracking-[-0.035em] text-[#18120f]">
                {ag("Vendor contracts")}
              </h1>
              <p className="mt-1 text-[13px] sm:text-[14px] leading-relaxed text-[#6f645d]">
                {ag("Review signatures, verify authority and manage agreement versions.")}
              </p>
            </div>
          </div>
        </div>
      </header>

      {!enabled ? (
        <ServiceNotice />
      ) : (
        <>
          {error && <ErrorNotice message={error} />}
          {notice && (
            <div
              role="status"
              className="flex items-center gap-2.5 rounded-[14px] border border-[#dbe9df] bg-[#eef8f1] p-4 text-[13px] font-bold text-[#287946] shadow-xs"
            >
              <CheckCircle2 size={18} className="shrink-0 text-[#287946]" />
              <p>{ag(notice)}</p>
            </div>
          )}

          {/* 4 Compact Orange Shade Stat Cards according to theme */}
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            {statItems.map(({ key, statusValue, label, icon: StatIcon, subtext }) => {
              const count = loading || !data ? "--" : data.counts?.[key] ?? 0;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={status === statusValue}
                  onClick={() => { setStatus(status === statusValue ? "" : statusValue); setPage(1); }}
                  className="group text-left flex flex-col justify-between gap-3 rounded-[16px] border border-[#eddcd0] bg-gradient-to-b from-[#fffaf6] to-white p-4 shadow-[0_4px_14px_rgba(55,31,13,0.04)] transition hover:-translate-y-0.5 hover:border-[#cf6e38]/60 hover:shadow-[0_10px_22px_rgba(55,31,13,0.08)]"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#fff0e7] text-[#cf6e38] border border-[#efc5b1] shadow-xs">
                      <StatIcon size={18} strokeWidth={2.3} />
                    </div>
                    <span className="text-[11px] font-bold text-[#a76642]">
                      {ag(subtext)}
                    </span>
                  </div>

                  <div>
                    <p className="text-[12px] font-bold text-[#786c63]">{label}</p>
                    <p className="mt-1 text-[26px] sm:text-[28px] font-black leading-none text-[#18120f]">
                      {count}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Compact Toolbar: Search, Filters & Refresh */}
          <div className="flex flex-wrap items-center justify-between gap-3.5 rounded-[16px] border border-[#ecdacb] bg-white p-4 shadow-[0_4px_14px_rgba(55,31,13,0.03)]">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPage(1);
                setSearch(draft.trim());
              }}
              className="flex flex-wrap items-center gap-3 flex-1"
            >
              <div className="relative min-w-[220px] flex-1">
                <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a4988f]"
                />
                <input
                  className="w-full rounded-[10px] border border-[#ded5cb] bg-white py-2 pl-10 pr-3.5 text-[13px] text-[#231913] outline-none transition placeholder:text-[#a89d93] focus:border-[#cf6e38] focus:ring-3 focus:ring-[#cf6e38]/15"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={ag("Company or organisation number")}
                />
              </div>

              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
                className="rounded-[10px] border border-[#ded5cb] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#54463c] outline-none transition focus:border-[#cf6e38] cursor-pointer"
              >
                <option value="">{ag("All statuses")}</option>
                {Object.entries(statuses).map(([value, label]) => (
                  <option key={value} value={value}>
                    {ag(label)}
                  </option>
                ))}
              </select>

              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-gradient-to-r from-[#cf6e38] to-[#d96834] hover:from-[#b85a29] hover:to-[#c25827] px-4 py-2 text-[13px] font-bold text-white shadow-xs transition cursor-pointer"
              >
                <Search size={14} />
                <span>{ag("Search")}</span>
              </button>
            </form>

            <button
              type="button"
              onClick={refresh}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#ecdacb] bg-white px-3.5 py-2 text-[12px] font-bold text-[#cf6e38] shadow-xs transition hover:border-[#cf6e38] hover:bg-[#fff9f5] cursor-pointer"
            >
              <RefreshCw size={13} />
              <span>{ag("Refresh")}</span>
            </button>
          </div>

          {/* Compact Reminders Action Bar in Warm Orange Theme */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[#efc5b1] bg-gradient-to-r from-[#fff9f5] via-[#fffbf7] to-white p-3.5 shadow-2xs">
            <label className="flex items-center gap-2.5 text-[12px] font-medium text-[#54463c] cursor-pointer">
              <input
                type="checkbox"
                checked={confirmReminders}
                onChange={(e) => {
                  setConfirmReminders(e.target.checked);
                  if (e.target.checked) setSelectedAgreementIds([]);
                }}
                disabled={busy}
                className="h-4 w-4 rounded accent-[#cf6e38] cursor-pointer"
              />
              <span>{ag("Send reminders to all vendors pending signature, across all filters.")}</span>
            </label>
            <button
              type="button"
              onClick={remind}
              disabled={busy || (!confirmReminders && selectedAgreementIds.length === 0)}
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-gradient-to-r from-[#cf6e38] to-[#d96834] hover:from-[#b85a29] hover:to-[#c25827] px-3.5 py-1.5 text-[12px] font-bold text-white shadow-xs transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <Send size={13} />
              <span>{confirmReminders ? ag("Send reminders to all pending") : `${ag("Send reminder")} (${selectedAgreementIds.length} ${ag("selected")})`}</span>
            </button>
          </div>

          {/* Contracts Table */}
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-[18px] border border-[#ecdacb] bg-white p-12 text-center shadow-xs">
              <RefreshCw size={28} className="animate-spin text-[#cf6e38]" />
              <p className="text-[13px] font-bold text-[#6f645d]">{ag("Loading contracts...")}</p>
            </div>
          ) : loadError ? (
            <ErrorNotice message={loadError} retry={refresh} />
          ) : (
            data && (
              <>
                <div className="overflow-x-auto rounded-[18px] border border-[#ecdacb] bg-white shadow-[0_6px_20px_rgba(55,31,13,0.04)]">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#faf6f2] text-[12px] font-bold uppercase tracking-wider text-[#786c63] border-b border-[#eee5dc]">
                      <tr>
                        <th scope="col" className="px-4 py-3.5 font-extrabold">{ag("Select")}</th>
                        {[
                          ag("Vendor"),
                          ag("Org. no."),
                          ag("Signed by"),
                          ag("Version"),
                          ag("Status"),
                          ag("Date"),
                          ag("Action"),
                        ].map((h) => (
                          <th className="px-4 py-3.5 font-extrabold" key={h}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#f0e4da]">
                      {data.items.map((a) => (
                        <tr key={a.id} className="transition hover:bg-[#fff9f5]">
                          <td className="px-4 py-3.5">
                            {a.status === "PENDING_SIGNATURE" && (
                              <input
                                type="checkbox"
                                aria-label={`${ag("Select reminder for")} ${a.companyName}`}
                                checked={selectedAgreementIds.includes(a.id)}
                                disabled={busy}
                                onChange={(event) => {
                                  const checked = event.target.checked;
                                  setConfirmReminders(false);
                                  setSelectedAgreementIds((ids) => checked ? [...ids, a.id] : ids.filter((id) => id !== a.id));
                                }}
                                className="h-4 w-4 accent-[#cf6e38]"
                              />
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-bold text-[#18120f]">
                            {a.companyName}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-[13px] text-[#54463c]">
                            {a.organisationNumber || ag("Not provided")}
                          </td>
                          <td className="px-4 py-3.5 text-[#54463c]">
                            {a.signer?.fullName || ag("Not signed")}
                          </td>
                          <td className="px-4 py-3.5 font-semibold text-[#786c63]">
                            v{a.version}
                          </td>
                          <td className="px-4 py-3.5">
                            <StatusBadge status={a.status} />
                          </td>
                          <td className="px-4 py-3.5 text-[12px] text-[#786c63]">
                            {agreementDate(a.signedAt || a.sentAt)}
                          </td>
                          <td className="px-4 py-3.5">
                            <Link
                              className="inline-flex items-center gap-1 rounded-[10px] border border-[#efc5b1] bg-[#fff4ec] px-3.5 py-1.5 text-[12px] font-bold text-[#cf6e38] shadow-2xs transition hover:bg-[#cf6e38] hover:text-white cursor-pointer"
                              to={"/contracts/" + encodeURIComponent(a.id)}
                            >
                              <span>{ag("Review")}</span>
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {data.items.length === 0 && (
                    <div className="p-10 text-center text-sm font-semibold text-[#8d7764]">
                      {ag("No contracts match these filters.")}
                    </div>
                  )}
                </div>

                {/* Compact Pagination */}
                <footer className="flex flex-wrap items-center justify-between gap-3 text-sm text-[#786c63]">
                  <span className="font-semibold">
                    {data.totalCount} {ag("agreements")}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                      className="inline-flex items-center gap-1 rounded-[8px] border border-[#ecdacb] bg-white px-3 py-1.5 text-[12px] font-bold text-[#54463c] transition hover:border-[#cf6e38] hover:bg-[#fff9f5] hover:text-[#cf6e38] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <ChevronLeft size={14} />
                      <span>{ag("Previous")}</span>
                    </button>
                    <span className="rounded-lg bg-[#fff4ec] px-3 py-1 text-xs font-bold text-[#cf6e38]">
                      {ag("Page")} {page} {ag("of")} {Math.max(1, data.pageCount)}
                    </span>
                    <button
                      disabled={page >= data.pageCount}
                      onClick={() => setPage((p) => p + 1)}
                      className="inline-flex items-center gap-1 rounded-[8px] border border-[#ecdacb] bg-white px-3 py-1.5 text-[12px] font-bold text-[#54463c] transition hover:border-[#cf6e38] hover:bg-[#fff9f5] hover:text-[#cf6e38] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <span>{ag("Next")}</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </footer>
              </>
            )
          )}
        </>
      )}
    </div>
  );
}
