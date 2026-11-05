import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { executeProtectedGraphqlRequest } from "../../../app/api/protectedGraphqlClient.js";
import { APPROVAL_DETAIL_QUERY, normalizeProfileChangeDetail } from "../api/approvalDiff.js";
export default function ProfileChangeReviewModal({approval,onClose,onDecide,busy}) {
 const {t}=useTranslation();const dialog=useRef(null);const [detail,setDetail]=useState(null),[error,setError]=useState(false);
 useEffect(()=>{const node=dialog.current;node.showModal();return()=>node.close();},[]);
 useEffect(()=>{let active=true;setDetail(null);setError(false);executeProtectedGraphqlRequest(APPROVAL_DETAIL_QUERY,{approvalId:approval.id}).then(data=>{const result=normalizeProfileChangeDetail(data,approval.id);if(active)setDetail(result);}).catch(()=>{if(active)setError(true);});return()=>{active=false;};},[approval.id]);
 const text=value=>value==null || value==="" ? "\u2014" : typeof value==="object" ? JSON.stringify(value,null,2) : String(value);
 return <dialog ref={dialog} onCancel={event=>{event.preventDefault();if(!busy)onClose();}} className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-2xl border border-[#eadfd7] bg-white p-5 text-[#29211d] shadow-xl backdrop:bg-black/50">
 <header className="flex items-start justify-between gap-4"><div><h2 className="text-xl font-bold">{t("approvalDiff.title")}</h2><p className="mt-1 text-sm">{detail?.vendorName || approval.vendorName}</p></div><button disabled={busy} onClick={onClose} type="button" aria-label={t("approvalDiff.close")} className="rounded-full px-3 py-2">{"\u00d7"}</button></header>
 {error ? <p role="alert" className="my-5 text-red-700">{t("approvalDiff.error")}</p> : !detail ? <p role="status" className="my-5">{t("approvalDiff.loading")}</p> : <>
 <p className="my-4 text-sm text-[#78695d]">{t("approvalDiff.hint")}</p>
 <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th className="border-b p-3">{t("approvalDiff.field")}</th><th className="border-b p-3">{t("approvalDiff.current")}</th><th className="border-b p-3">{t("approvalDiff.requested")}</th></tr></thead><tbody>{detail.changes.map(change=><tr key={change.field}><th className="border-b p-3 align-top">{change.label || change.field.replace(/_/g," ").replace(/([a-z])([A-Z])/g,"$1 $2")}</th><td className="max-w-xs whitespace-pre-wrap break-words border-b p-3 align-top">{text(change.currentValue)}</td><td className="max-w-xs whitespace-pre-wrap break-words border-b bg-orange-50 p-3 align-top">{text(change.requestedValue)}</td></tr>)}</tbody></table></div>
 {!detail.changes.length ? <p className="my-4">{t("approvalDiff.noChanges")}</p>:null}
 {detail.reviewNote ? <p className="mt-3 whitespace-pre-wrap text-sm">{t("approvalDiff.note")}: {detail.reviewNote}</p>:null}
 {detail.rejectionReason ? <p className="mt-3 whitespace-pre-wrap text-sm">{t("approvalDiff.reason")}: {detail.rejectionReason}</p>:null}
 {["PENDING","REVIEWING"].includes(detail.status) ? <footer className="mt-5 flex flex-wrap justify-end gap-2">{detail.canReject?<button type="button" disabled={busy} onClick={()=>onDecide({...approval,...detail},"REJECTED")} className="rounded-lg border border-red-200 px-4 py-2 text-red-700 disabled:opacity-50">{t("approvalDiff.reject")}</button>:null}{detail.canApprove?<button type="button" disabled={busy} onClick={()=>onDecide({...approval,...detail},"APPROVED")} className="rounded-lg bg-[#cf6e38] px-4 py-2 text-white disabled:opacity-50">{t("approvalDiff.approve")}</button>:null}</footer>:null}
 </>}
 </dialog>;
}
