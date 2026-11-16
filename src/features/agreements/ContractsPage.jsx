import { ag, useAgreementLanguage, agreementDate } from "./agreementTranslations.js";
import "./AdminAgreements.css";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FileCheck2, Search } from "lucide-react";
import useAgreementData from "./useAgreementData";
import { agreementRequest } from "./agreementApi";
import { statuses } from "./agreementModel";
import {
  StatusBadge,
  ServiceNotice,
  ErrorNotice,
  inputClass,
  buttonClass,
} from "./AgreementUi";
import TemplateDialog from "./TemplateDialog";
export default function ContractsPage() {
  useAgreementLanguage();
  const [search, setSearch] = useState(""),
    [draft, setDraft] = useState(""),
    [status, setStatus] = useState(""),
    [page, setPage] = useState(1),
    [template, setTemplate] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [confirmReminders, setConfirmReminders] = useState(false);
  const pending = useRef(false);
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
    if (pending.current || !confirmReminders) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await agreementRequest("reminder", {
        input: { allPending: true, idempotencyKey: crypto.randomUUID() },
      });
      setNotice(
        result.queuedCount +
          ag(" reminder emails queued. Delivery will be retried server-side if needed."),
      );
      setConfirmReminders(false);
    } catch (e) {
      setError(e.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="admin-contracts-page mx-auto max-w-7xl space-y-5 pb-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#a76642]">
            <FileCheck2 size={16} />{ag("Vendor onboarding")}</p>
          <h1 className="text-3xl font-bold text-[#302923]">{ag("Vendor contracts")}</h1>
          <p className="mt-2 text-sm text-[#7d7066]">{ag("Review signatures, verify authority and manage agreement versions.")}</p>
        </div>
        <button
          disabled={!enabled || busy}
          onClick={() => setTemplate(true)}
          className={buttonClass}
        >{ag("Upload new version")}</button>
      </header>
      {!enabled ? (
        <ServiceNotice />
      ) : (
        <>
          {error && <ErrorNotice message={error} />}
          {notice && (
            <p
              role="status"
              className="rounded-xl bg-green-50 p-4 text-sm text-green-900"
            >
              {ag(notice)}
            </p>
          )}
          <div className="contract-stats grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              ["pendingSignature", ag("Pending signature")],
              ["pendingApproval", ag("Waiting for approval")],
              ["active", ag("Active")],
              ["rejected", ag("Rejected")],
            ].map(([key, label]) => (
              <div
                key={key}
                data-status={key}
                className="rounded-xl border border-[#e7dfd7] bg-white p-4"
              >
                <p className="text-xs text-[#897363]">{ag(label)}</p>
                <p className="mt-2 text-2xl font-semibold">
                  {loading || !data ? "--" : data.counts[key]}
                </p>
              </div>
            ))}
          </div>
          <div className="contracts-toolbar flex flex-wrap items-end justify-between gap-4 rounded-xl border border-[#e7dfd7] bg-white p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPage(1);
                setSearch(draft.trim());
              }}
              className="flex flex-wrap items-end gap-3"
            >
              <label className="text-xs">{ag("Search vendors")}<input
                  className={inputClass}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={ag("Company or organisation number")}
                />
              </label>
              <button className={buttonClass}>
                <Search size={15} />{ag("Search")}</button>
              <label className="text-xs">{ag("Status")}<select
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(1);
                  }}
                  className={inputClass}
                >
                  <option value="">{ag("All statuses")}</option>
                  {Object.entries(statuses).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </form>
            <button
              type="button"
              onClick={refresh}
              className="text-sm underline"
            >{ag("Refresh")}</button>
          </div>
          <div className="contracts-reminders rounded-xl border border-[#e7dfd7] bg-white p-4">
            <label className="flex items-start gap-2 text-xs leading-5">
              <input
                type="checkbox"
                checked={confirmReminders}
                onChange={(e) => setConfirmReminders(e.target.checked)}
                disabled={busy}
              />{ag("Send reminders to all vendors pending signature, across all filters.")}</label>
            <button
              type="button"
              onClick={remind}
              disabled={busy || !confirmReminders}
              className={buttonClass + " mt-3"}
            >{ag("Send reminders to pending")}</button>
          </div>
          {loading ? (
            <p role="status">{ag("Loading contracts...")}</p>
          ) : loadError ? (
            <ErrorNotice message={loadError} retry={refresh} />
          ) : (
            data && (
              <>
                <div className="overflow-x-auto rounded-2xl border border-[#e7dfd7] bg-white">
                  <table className="contracts-table w-full text-left text-sm">
                    <thead className="bg-[#faf7f3] text-xs text-[#907966]">
                      <tr>
                        {[
                          ag("Vendor"),
                          ag("Org. no."),
                          ag("Signed by"),
                          ag("Version"),
                          ag("Status"),
                          ag("Date"),
                          ag("Action"),
                        ].map((h) => (
                          <th className="px-4 py-4 font-semibold" key={h}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.items.map((a) => (
                        <tr key={a.id} className="border-t border-[#eee6de]">
                          <td className="px-4 py-4 font-semibold">
                            {a.companyName}
                          </td>
                          <td className="px-4 py-4">{a.organisationNumber || ag("Not provided")}</td>
                          <td className="px-4 py-4">
                            {a.signer?.fullName || ag("Not signed")}
                          </td>
                          <td className="px-4 py-4">{a.version}</td>
                          <td className="px-4 py-4">
                            <StatusBadge status={a.status} />
                          </td>
                          <td className="px-4 py-4 text-xs">
                            {agreementDate(a.signedAt || a.sentAt)}
                          </td>
                          <td className="px-4 py-4">
                            <Link
                              className="contract-review-link font-semibold text-[#b95d31]"
                              to={"/contracts/" + encodeURIComponent(a.id)}
                            >{ag("Review")}</Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {data.items.length === 0 && (
                    <p className="p-8 text-center text-sm text-[#8d7764]">{ag("No contracts match these filters.")}</p>
                  )}
                </div>
                <footer className="flex items-center justify-between text-sm">
                  <span>{data.totalCount}{" " + ag("agreements")}</span>
                  <div className="flex items-center gap-4">
                    <button
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                      className="disabled:opacity-40"
                    >{ag("Previous")}</button>
                    <span>{ag("Page")}{page}{" " + ag("of") + " "}{Math.max(1, data.pageCount)}
                    </span>
                    <button
                      disabled={page >= data.pageCount}
                      onClick={() => setPage((p) => p + 1)}
                      className="disabled:opacity-40"
                    >{ag("Next")}</button>
                  </div>
                </footer>
              </>
            )
          )}
        </>
      )}
      {template && (
        <TemplateDialog
          onClose={() => setTemplate(false)}
          onPublished={async () => {
            setNotice(
              ag("New agreement version published. Existing signed agreements were preserved."),
            );
            await refresh();
          }}
        />
      )}
    </div>
  );
}
