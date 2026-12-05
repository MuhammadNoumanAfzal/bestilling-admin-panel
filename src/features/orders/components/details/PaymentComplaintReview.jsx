import {useCallback,useEffect,useRef,useState} from 'react';
import {executeProtectedGraphqlRequest} from '../../../../app/api/protectedGraphqlClient';
import {VERSIONED_COMPLAINT_CAPABILITY,COMPLAINT_CAPABILITY,ADMIN_PAYMENT_COMPLAINT,RESOLVE_PAYMENT_COMPLAINT,complaintDecisionInput} from '../../api/paymentComplaint.js';
export default function PaymentComplaintReview(props){return <ReviewContent key={String(props.orderId)} {...props}/>;}
function ReviewContent({orderId}){
 const [review,setReview]=useState(null),[decision,setDecision]=useState(''),[reason,setReason]=useState(''),[confirmed,setConfirmed]=useState(false),[confirmedRevision,setConfirmedRevision]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
 const active=useRef(true),lock=useRef(false),sequence=useRef(0),keys=useRef(new Map());
 const refresh=useCallback(()=>{const seq=++sequence.current;return executeProtectedGraphqlRequest(VERSIONED_COMPLAINT_CAPABILITY).then(data=>data?.paymentCapabilities?.apiVersion ? data.paymentCapabilities.supportsAdminComplaintResolution===true : Promise.reject()).catch(()=>executeProtectedGraphqlRequest(COMPLAINT_CAPABILITY).then(schema=>Boolean(schema?.__schema?.queryType?.fields?.some(row=>row.name==='adminOrderPaymentComplaint')&&schema?.__schema?.mutationType?.fields?.some(row=>row.name==='adminResolvePaymentComplaint')))).then(async enabled=>{if(!enabled)return;const data=await executeProtectedGraphqlRequest(ADMIN_PAYMENT_COMPLAINT,{orderId});if(active.current&&seq===sequence.current){setReview(data?.adminOrderPaymentComplaint||null);setError('');}}).catch(()=>{if(active.current&&seq===sequence.current)setError('The complaint review could not be refreshed.');});},[orderId]);
 useEffect(()=>{active.current=true;void refresh();const timer=setInterval(()=>{if(document.visibilityState==='visible'&&!lock.current)void refresh();},15000);return()=>{active.current=false;clearInterval(timer);};},[refresh]);
 async function submit(event){event.preventDefault();if(lock.current||saved||!confirmed||confirmedRevision!==review?.revision||error)return;lock.current=true;setBusy(true);sequence.current++;
  try{const fingerprint=JSON.stringify({orderId,id:review.id,revision:review.revision,decision,reason:reason.trim()});if(!keys.current.has(fingerprint))keys.current.set(fingerprint,crypto.randomUUID());const variables=complaintDecisionInput(orderId,review,decision,reason,keys.current.get(fingerprint));const data=await executeProtectedGraphqlRequest(RESOLVE_PAYMENT_COMPLAINT,variables);if(!data?.adminResolvePaymentComplaint?.success)throw new Error('The decision was not confirmed.');if(active.current){setSaved(true);await refresh();}}
  catch{if(active.current)setError('Decision could not be confirmed. Refresh before retrying.');}finally{lock.current=false;if(active.current)setBusy(false);}
 }
 if(!review&&!error)return null;
 const selected=review?.allowedDecisions?.find(row=>row.id===decision);
 return <section className="rounded-xl border border-[#e4d8cb] bg-white p-5 text-[#302923]"><h2 className="text-lg font-semibold">Delivery complaint and payment review</h2>
 {error&&<p role="alert" className="mt-3 text-red-800">{error} <button type="button" disabled={busy} onClick={refresh} className="underline">Refresh</button></p>}
 {saved&&<p role="status" className="mt-3 text-green-800">Decision saved. Provider settlement must be confirmed separately.</p>}
 {review&&<><p className="mt-3 whitespace-pre-wrap">{review.message}</p><p className="mt-2 font-semibold">{review.capturePaused?'Capture is paused pending review.':'Capture pause is not confirmed.'}</p>
 {!saved&&review.allowedDecisions?.length>0&&<form onSubmit={submit} className="mt-4 space-y-3"><label className="block">Decision<select required value={decision} onChange={event=>{setDecision(event.target.value);setConfirmed(false);}} className="mt-1 block w-full rounded border p-2"><option value="">Choose an allowed action</option>{review.allowedDecisions.map(row=><option key={row.id} value={row.id}>{row.label}</option>)}</select></label>
 {selected&&<div className="rounded bg-orange-50 p-3"><p>{selected.description}</p>{selected.amount!=null&&<p>Server-calculated amount: {selected.amount} {selected.currency}</p>}</div>}
 <label className="block">Reason<textarea required minLength={10} value={reason} onChange={event=>setReason(event.target.value)} className="mt-1 block w-full rounded border p-2"/></label>
 <label className="flex items-start gap-2"><input type="checkbox" checked={confirmed&&confirmedRevision===review.revision} onChange={event=>{setConfirmed(event.target.checked);setConfirmedRevision(review.revision);}}/>I reviewed the proposed action and amount.</label>
 <button type="submit" disabled={busy||error||!confirmed||confirmedRevision!==review.revision||!selected||reason.trim().length<10} className="rounded-lg bg-[#c65320] px-4 py-2 font-semibold text-white disabled:opacity-50">{busy?'Saving…':'Confirm decision'}</button>
 </form>}</>}
 </section>;
}
