import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { executeProtectedGraphqlRequest } from "../../../../app/api/protectedGraphqlClient.js";
import { formatNorwegianDate, formatOsloTimestamp, parseNorwegianDate } from "./commissionDates.js";

const LIST = `query AdminCommissionChangeCampaigns { adminCommissionChangeCampaigns { id oldRate newRate effectiveDate label reason status appliedAt pendingCount acceptedCount rejectedCount autoAcceptedCount exemptCount notices { id vendorId vendorName status respondedAt respondedById respondedByName respondedByEmail responseIp responseUserAgent accountClosesOn specialPeriodEndsAt } } }`;
const SCHEDULE = `mutation ScheduleGlobalCommissionChange($input: ScheduleGlobalCommissionChangeInput!) { scheduleGlobalCommissionChange(input: $input) { success message errors { field code message } campaign { id oldRate newRate effectiveDate status pendingCount acceptedCount rejectedCount autoAcceptedCount exemptCount } } }`;
const CANCEL = `mutation CancelGlobalCommissionChange($campaignId: ID!) { cancelGlobalCommissionChange(campaignId: $campaignId) { success message campaign { id status } } }`;

function statusLabel(status, text) {
  const labels = { SCHEDULED: ["Scheduled", "Planlagt"], APPLIED: ["Applied", "Aktivert"], CANCELED: ["Cancelled", "Kansellert"], CANCELLED: ["Cancelled", "Kansellert"], PENDING: ["Pending", "Venter"], ACCEPTED: ["Accepted", "Godtatt"], REJECTED: ["Rejected", "Avsl\u00e5tt"], AUTO_ACCEPTED: ["Automatically accepted", "Automatisk godtatt"], EXEMPT_SPECIAL_PERIOD: ["Exempt during special period", "Unntatt"] };
  return labels[status] ? text(...labels[status]) : text("Unknown status", "Ukjent status");
}

function osloDatePlus(days) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Oslo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = (name) => Number(parts.find((part) => part.type === name).value);
  const date = new Date(Date.UTC(get("year"), get("month") - 1, get("day") + days));
  return date.toISOString().slice(0, 10);
}

export default function CommissionCampaigns({ currentRate, onApplied }) {
  const { i18n } = useTranslation();
  const no = !String(i18n.resolvedLanguage || i18n.language).startsWith("en");
  const text = (en, nb) => no ? nb : en;
  const [campaigns, setCampaigns] = useState([]), [rate, setRate] = useState(""), [date, setDate] = useState(""), [label, setLabel] = useState(""), [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false), [loading, setLoading] = useState(true), [error, setError] = useState(""), [message, setMessage] = useState(""), [cancelId, setCancelId] = useState("");
  const generation = useRef(0), pending = useRef(false);
  const load = useCallback(async () => {
    const request = ++generation.current;
    try { const data = await executeProtectedGraphqlRequest(LIST, {}); if (request === generation.current) { setCampaigns(data.adminCommissionChangeCampaigns || []); setError(""); } }
    catch (err) { if (request === generation.current) setError(err.message); }
    finally { if (request === generation.current) setLoading(false); }
  }, []);
  useEffect(() => { void load(); return () => { generation.current += 1; }; }, [load, no]);
  const oldRate = currentRate == null || String(currentRate).trim() === "" ? NaN : Number(currentRate), newRate = Number(rate);
  const increase = !Number.isFinite(oldRate) || (rate !== "" && newRate > oldRate);
  const minDate = osloDatePlus(increase ? 30 : 0);
  async function submit(event) {
    event.preventDefault();
    const isoDate = parseNorwegianDate(date);
    if (pending.current || !rate || !Number.isFinite(newRate) || newRate < 0 || newRate > 100) return;
    if (!isoDate || isoDate < minDate) {
      setError(!isoDate ? text("Enter a valid date in dd.mm.yyyy format.", "Skriv inn en gyldig dato i formatet dd.mm.yyyy.") : text("The earliest effective date is " + formatNorwegianDate(minDate) + ".", "Tidligste ikrafttredelsesdato er " + formatNorwegianDate(minDate) + "."));
      return;
    }
    pending.current = true; setBusy(true); setError(""); setMessage("");
    try {
      const data = await executeProtectedGraphqlRequest(SCHEDULE, { input: { newRate: rate, effectiveDate: isoDate, label: label.trim() || null, reason: reason.trim() || null } });
      const result = data?.scheduleGlobalCommissionChange;
      if (!result?.success) throw new Error(result?.errors?.map((item) => item.message).filter(Boolean).join(" ") || result?.message || "Unable to schedule change.");
      setMessage(result.message ? result.message.replace(/\b1 vendors notified\b/gi, "1 vendor notified") : text("Commission change scheduled.", "Provisjonsendringen er planlagt.")); setRate(""); setDate(""); setLabel(""); setReason("");
      await load(); onApplied?.();
    } catch (err) { setError(err.message); }
    finally { pending.current = false; setBusy(false); }
  }
  async function cancel() {
    if (!cancelId || pending.current) return;
    pending.current = true; setBusy(true); setError("");
    try { const data = await executeProtectedGraphqlRequest(CANCEL, { campaignId: cancelId }); const result = data?.cancelGlobalCommissionChange; if (!result?.success) throw new Error(result?.message || "Unable to cancel change."); setCancelId(""); setMessage(result.message || text("Campaign cancelled.", "Endringen er avbrutt.")); await load(); onApplied?.(); }
    catch (err) { setError(err.message); }
    finally { pending.current = false; setBusy(false); }
  }
  const inputClass = "mt-1 block w-full rounded-lg border border-[#d8ccc2] bg-white p-2 text-sm";
  return <section id="commission-campaigns" className="rounded-2xl border border-[#e8ddd6] bg-white p-5">
    <h2 className="text-lg font-bold">{text("Schedule a global commission change", "Planlegg en global provisjonsendring")}</h2><p className="mt-1 text-sm text-[#786a5d]">{text("Rate increases require at least 30 days’ notice.", "Økning krever minst 30 dagers varsel.")}</p>
    <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-sm">{text("New rate (%)", "Ny sats (%)")}<input className={inputClass} required type="number" min="0" max="100" step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} /></label><label className="text-sm">{text("Effective date", "Ikrafttredelsesdato")}<input className={inputClass} required type="text" inputMode="numeric" placeholder="dd.mm.yyyy" maxLength={10} value={date} onChange={(e) => setDate(e.target.value)} /></label><label className="text-sm">{text("Label", "Navn")}<input className={inputClass} value={label} onChange={(e) => setLabel(e.target.value)} /></label><label className="text-sm">{text("Reason", "Begrunnelse")}<input className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} /></label><button type="submit" disabled={busy} className="rounded-lg bg-[#cf6e38] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{text("Schedule change", "Planlegg endring")}</button></form>
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}{message && <p role="status" className="mt-3 text-sm text-green-700">{message}</p>}
    <div className="mt-6 flex items-center justify-between"><h3 className="font-semibold">{text("Commission changes", "Provisjonsendringer")}</h3><button type="button" onClick={load} className="text-sm underline">{text("Refresh", "Oppdater")}</button></div>
    {loading ? <p className="mt-3 text-sm">{text("Loading…", "Laster…")}</p> : !campaigns.length ? <p className="mt-3 text-sm text-[#786a5d]">{text("No changes found.", "Ingen endringer funnet.")}</p> : <div className="mt-3 space-y-3">{campaigns.map((item) => <article key={item.id} className="rounded-xl border border-[#e8ddd6] p-4 text-sm"><div className="flex flex-wrap justify-between gap-2"><strong>{item.oldRate}% → {item.newRate}% · {formatNorwegianDate(item.effectiveDate)}</strong><span>{statusLabel(item.status, text)}</span></div>{item.label && <p className="mt-1">{item.label}</p>}{item.reason && <p className="mt-1">{item.reason}</p>}<p className="mt-2 text-[#786a5d]">{text("Pending", "Venter")}: {item.pendingCount} · {text("Accepted", "Godtatt")}: {item.acceptedCount} · {text("Rejected", "Avslått")}: {item.rejectedCount} · {text("Auto-accepted", "Automatisk godtatt")}: {item.autoAcceptedCount} · {text("Exempt", "Unntatt")}: {item.exemptCount}</p><details className="mt-2"><summary className="cursor-pointer font-semibold">{text("Vendor responses", "Leverandørsvar")}</summary><div className="mt-2 space-y-1">{(item.notices || []).map((notice) => <p key={notice.id}>{notice.vendorName || notice.vendorId}: {statusLabel(notice.status, text)}{notice.respondedAt ? ` \u00b7 ${text("Responded", "Svart")}: ${formatOsloTimestamp(notice.respondedAt)} (Europe/Oslo)` : ""}{notice.respondedByName || notice.respondedByEmail || notice.respondedById ? ` \u00b7 ${text("Responded by", "Svart av")}: ${[notice.respondedByName || (!notice.respondedByEmail ? notice.respondedById : ""), notice.respondedByEmail].filter(Boolean).join(" \u00b7 ")}` : ""}{notice.responseIp ? ` \u00b7 IP: ${notice.responseIp}` : ""}{notice.accountClosesOn ? ` \u00b7 ${text("Closes", "Stenges")}: ${formatNorwegianDate(notice.accountClosesOn)}` : ""}{notice.specialPeriodEndsAt ? ` \u00b7 ${text("Special period ends", "Spesialperioden slutter")}: ${formatNorwegianDate(notice.specialPeriodEndsAt)}` : ""}</p>)}</div></details>{item.status === "SCHEDULED" && (cancelId === item.id ? <div className="mt-3 flex flex-wrap items-center gap-2"><span>{text("Cancel this scheduled change?", "Avbryt denne planlagte endringen?")}</span><button disabled={busy} onClick={cancel} type="button" className="rounded bg-red-700 px-3 py-1 text-white">{text("Confirm", "Bekreft")}</button><button disabled={busy} onClick={() => setCancelId("")} type="button" className="underline">{text("Keep", "Behold")}</button></div> : <button type="button" disabled={busy} onClick={() => setCancelId(item.id)} className="mt-3 text-red-700 underline">{text("Cancel scheduled change", "Avbryt planlagt endring")}</button>)}</article>)}</div>}
  </section>;
}
