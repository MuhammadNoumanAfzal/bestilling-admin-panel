import { useState } from "react";
import { useTranslation } from "react-i18next";
import { executeProtectedGraphqlRequest } from "../../../../app/api/protectedGraphqlClient.js";
import { canonicalId } from "../../../vendor-management/model.js";

const fields = `id vendorId bankDetailsVerified verificationStatus dinteroAccountId dinteroOnboardingStatus dinteroOnboardingStatusLabel dinteroOnboardingStatusLabelEn dinteroOnboardingUrl dinteroApprovalCaseId dinteroOnboardingError dinteroApprovedAt dinteroLastSyncedAt dinteroFormEmailSentAt dinteroIsApproved`;
const initiate = `mutation InitiateDinteroOnboarding($vendorId: ID, $resendEmail: Boolean = true, $force: Boolean = false) { initiateDinteroOnboarding(vendorId: $vendorId, resendEmail: $resendEmail, force: $force) { success message status contractUrl emailSent payoutProfile { ${fields} } } }`;
const refresh = `mutation RefreshDinteroOnboardingStatus($vendorId: ID) { refreshDinteroOnboardingStatus(vendorId: $vendorId) { success message status contractUrl payoutProfile { ${fields} } } }`;
const colors = { NOT_STARTED: "bg-slate-100 text-slate-700", WAITING_FOR_FORM: "bg-amber-100 text-amber-900", BEING_CHECKED: "bg-blue-100 text-blue-900", APPROVED: "bg-green-100 text-green-800", REJECTED: "bg-red-100 text-red-800" };
function safeUrl(value) { try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password ? url.href : ""; } catch { return ""; } }
export default function DinteroAdminVerification({ vendorId, profile }) {
  const { i18n } = useTranslation();
  const nb = /^(nb|no|nn)/i.test(i18n.resolvedLanguage || i18n.language || "");
  const text = (en, no) => nb ? no : en;
  const [updated, setUpdated] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const current = updated?.source === profile ? updated.value : profile;
  const status = current?.dinteroOnboardingStatus;
  const url = safeUrl(current?.dinteroOnboardingUrl);
  async function perform(action) {
    if (busy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const data = await executeProtectedGraphqlRequest(action === "refresh" ? refresh : initiate, action === "refresh" ? { vendorId } : { vendorId, resendEmail: true, force: false });
      const result = action === "refresh" ? data.refreshDinteroOnboardingStatus : data.initiateDinteroOnboarding;
      if (!result?.success || !result.payoutProfile || canonicalId(result.payoutProfile.vendorId) !== canonicalId(vendorId)) throw new Error(result?.message || text("Unable to confirm the vendor's verification status.", "Kunne ikke bekrefte leverandørens verifiseringsstatus."));
      setUpdated({ source: profile, value: result.payoutProfile }); setMessage(result.message || text("Status updated.", "Status oppdatert."));
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  const formatDate = value => { if (!value) return "—"; const date = new Date(value); return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString(nb ? "nb-NO" : "en-GB", { timeZone: "Europe/Oslo" }); };
  return <section className="mt-4 rounded-[18px] border border-[#e8dbd1] bg-white p-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-bold">{text("Dintero payout verification", "Dintero utbetalingsverifisering")}</h2>{status && <span className={`rounded-full px-3 py-1 text-xs font-bold ${colors[status] || colors.NOT_STARTED}`}>{(nb ? current.dinteroOnboardingStatusLabel : current.dinteroOnboardingStatusLabelEn) || status}</span>}</div>
    {!current ? <p className="mt-3 text-sm text-[#77685d]">{text("Payout profile is not available yet.", "Utbetalingsprofilen er ikke tilgjengelig ennå.")}</p> : <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">{[[text("Payout destination ID", "Utbetalingsdestinasjon"),current.dinteroAccountId || "—"],[text("Approved", "Godkjent"),formatDate(current.dinteroApprovedAt)],[text("Last synced", "Sist synkronisert"),formatDate(current.dinteroLastSyncedAt)],[text("Form emailed", "Skjema sendt på e-post"),formatDate(current.dinteroFormEmailSentAt)]].map(([label,value])=><div key={label} className="min-w-0 rounded-lg bg-[#faf7f4] p-3"><span className="block text-xs text-[#806f63]">{label}</span><span className="mt-1 block break-all font-semibold">{value}</span></div>)}</div>}
    {current?.dinteroOnboardingError && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">{current.dinteroOnboardingError}</p>}
    {url && <div className="mt-3 flex flex-wrap items-center gap-3 text-sm"><a className="break-all font-semibold text-[#b85a2c] underline" href={url} target="_blank" rel="noopener noreferrer">{text("Open Dintero form", "Åpne Dintero-skjema")}</a><button type="button" onClick={async()=>{try { await navigator.clipboard.writeText(url); setMessage(text("Link copied.", "Lenken er kopiert.")); } catch { setError(text("Could not copy link.", "Kunne ikke kopiere lenken.")); }}} className="rounded border px-3 py-1">{text("Copy link", "Kopier lenke")}</button></div>}
    {message && <p role="status" className="mt-3 text-sm text-green-800">{message}</p>}{error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
    <div className="mt-4 flex flex-wrap gap-2"><button type="button" disabled={busy || !current} onClick={()=>perform("refresh")} className="rounded-lg border border-[#dfc8b8] px-4 py-2 text-sm font-semibold disabled:opacity-50">{text("Sync Dintero status", "Synkroniser Dintero-status")}</button><button type="button" disabled={busy || !current || status === "APPROVED"} onClick={()=>perform("start")} className="rounded-lg bg-[#ce6735] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{text("Send Dintero form", "Send Dintero-skjema")}</button></div>
  </section>;
}
