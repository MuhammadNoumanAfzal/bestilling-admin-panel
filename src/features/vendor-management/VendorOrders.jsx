import { vendorClasses } from "./vendorStyles.js";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { BadgeCheck, CalendarDays, CheckCheck, ChevronLeft, ChevronRight, ClipboardList, ShoppingCart, Users } from "lucide-react";
import { managementApi, orderManagementApi } from "./api.js";
import { orderDate } from "./orderFormat.js";
import { filterOrders, orderStatusLabel } from "./orderClient.js";
import { confirmDiscardChanges } from "./alerts.js";
import { Notice } from "./components.jsx";
import { OrderAdjustment, OrderDetails } from "./OrderScreens.jsx";
export default function VendorOrders({vendorId,allowed,revision,busy,perform,timeZone="Europe/Oslo"}) {
  const {t,i18n}=useTranslation("adminVendorManagement");
  const [retry,setRetry]=useState(0);
  const [state,setState]=useState({loading:true,rows:[],error:""});
  const [tab,setTab]=useState("All");
  const [preset,setPreset]=useState("all");
  const [page,setPage]=useState(1);
  const [selected,setSelected]=useState([]);
  const [order,setOrder]=useState(null);
  const [adjusting,setAdjusting]=useState(false);
  const [opening,setOpening]=useState(false);
  const sequence=useRef(0);
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  useEffect(()=>{
    let active=true;
    orderManagementApi.list(vendorId, {
      timeZone,
      isCancelled:()=>!active,
      onProgress:(rows,progress)=>{if(active)setState({loading:progress.loading,rows,error:""});},
    }).then(rows=>{if(active)setState({loading:false,rows,error:""});})
      .catch(error=>{if(active)setState(current=>({...current,loading:false,error:error.message}));});
    return()=>{active=false;};
  },[vendorId,revision,retry,timeZone]);
  async function open(row) {
    const current=++sequence.current;
    setOpening(true);setState(state=>({...state,error:""}));
    try {const detail=await orderManagementApi.detail(row.id,vendorId);if(mounted.current&&current===sequence.current){setOrder(detail);setAdjusting(false);}}
    catch(error){if(mounted.current&&current===sequence.current)setState(state=>({...state,error:error.message}));}
    finally{if(mounted.current&&current===sequence.current)setOpening(false);}
  }
  async function action(row,status) {
    await perform(reason=>managementApi.orderStatus(row.id,vendorId,status,reason),t("Update this order and notify the customer and vendor?"),true);
  }
  async function backToDetails(){if(!busy && await confirmDiscardChanges(t) && mounted.current)setAdjusting(false);}
  if(order) return adjusting?<OrderAdjustment order={order} vendorId={vendorId} allowed={allowed} busy={busy} perform={perform} onBack={backToDetails} onSaved={()=>{setOrder(null);setAdjusting(false);}}/>:<OrderDetails order={order} allowed={allowed} busy={busy} onBack={()=>setOrder(null)} onAction={action} onAdjust={()=>setAdjusting(true)}/>;
  const rows=filterOrders(state.rows,tab,preset).sort((a,b)=>String(b.deliveryDate||"").localeCompare(String(a.deliveryDate||""))||String(b.deliveryTime||"").localeCompare(String(a.deliveryTime||"")));
  const totalPages=Math.max(1,Math.ceil(rows.length/10));
  const safePage=Math.min(page,totalPages);
  const visible=rows.slice((safePage-1)*10,safePage*10);
  const metrics=[
    ["Total orders",state.rows.length,"All Orders",ClipboardList],
    ["New orders",state.rows.filter(row=>orderStatusLabel(row)==="New").length,"Awaiting review",ShoppingCart],
    ["Accepted",state.rows.filter(row=>orderStatusLabel(row)==="Accepted").length,"Confirmed",CheckCheck],
    ["Delivered",state.rows.filter(row=>orderStatusLabel(row)==="Delivered").length,"Completed",BadgeCheck],
  ];
  const pending=busy||opening||(state.loading&&!state.rows.length);
  return <div className={vendorClasses("vm-orders-page vm-stack")}><header className={vendorClasses("vm-catalog-header")}><h2>{t("Orders")}</h2><p>{t("Manage all your catering orders and track production status.")}</p></header>
    <div className={vendorClasses("vm-order-metrics")}>{metrics.map(([label,value,caption,Icon])=><article className={vendorClasses("vm-order-metric")} key={label}><span className={vendorClasses("vm-metric-icon")}><Icon size={26}/></span><h3>{t(label)}</h3><strong>{state.loading||state.error?"—":value}</strong><p>{t(caption)}</p></article>)}</div>
    <div className={vendorClasses("vm-catalog-toolbar")}><div className={vendorClasses("vm-filter-tabs")} role="group" aria-label={t("Order status")}>{["All","New","Modified","Delivered","Pending","Accepted","Canceled"].map(status=><button key={status} className={vendorClasses(tab===status?"vm-selected":"")} aria-pressed={tab===status} onClick={()=>{setTab(status);setPage(1);}}>{t(status)}</button>)}</div><label className={vendorClasses("vm-order-date-filter")}><CalendarDays size={16}/><select aria-label={t("Date range")} value={preset} onChange={event=>{setPreset(event.target.value);setPage(1);}}>{[["all","All time"],["today","Today"],["week","Next 7 days"],["month","Last 30 days"]].map(([value,label])=><option key={value} value={value}>{t(label)}</option>)}</select></label></div>
    {state.error?<Notice error><div className={vendorClasses("vm-order-load-error")}><span>{state.error}</span><button className={vendorClasses("vm-button vm-secondary")} onClick={()=>{setState({loading:true,rows:[],error:""});setPage(1);setSelected([]);setRetry(value=>value+1);}}>{t("Try again")}</button></div></Notice>:null}
    {state.loading?<p role="status">{t(state.rows.length?"Loading remaining orders…":"Loading orders…")}</p>:opening?<p role="status">{t("Opening order…")}</p>:null}
    {selected.length?<div className={vendorClasses("vm-selection-count")}>{selected.length} {t("orders selected")}<button className={vendorClasses("vm-icon")} onClick={()=>setSelected([])}>{t("Clear all")}</button></div>:null}
    <div className={vendorClasses("vm-order-table")}><table><thead><tr><th><input type="checkbox" aria-label={t("Select all visible orders")} disabled={!visible.length||pending} checked={Boolean(visible.length)&&visible.every(row=>selected.includes(row.id))} onChange={event=>setSelected(event.target.checked?[...new Set([...selected,...visible.map(row=>row.id)])]:selected.filter(id=>!visible.some(row=>row.id===id)))}/></th>{["Order ID","Customer","Event","Guests","Delivery Date","Status","Actions"].map(label=><th key={label}>{t(label)}</th>)}</tr></thead><tbody>{state.loading&&!state.rows.length?Array.from({length:5},(_,index)=><tr className={vendorClasses("vm-order-skeleton")} key={"loading-"+index} aria-hidden="true"><td colSpan={8}><span/></td></tr>):null}{visible.map(row=>{
      const label=orderStatusLabel(row);
      return <tr key={row.id} className={vendorClasses(label==="New"?"vm-new-order":"")}><td><input type="checkbox" aria-label={t("Select order")+" "+(row.orderNumber||row.id)} checked={selected.includes(row.id)} onChange={event=>setSelected(event.target.checked?[...selected,row.id]:selected.filter(id=>id!==row.id))}/></td><td><button className={vendorClasses("vm-order-reference")} disabled={pending} onClick={()=>open(row)}>{row.orderNumber||row.id}</button></td><td><strong>{row.customerName||"—"}</strong></td><td>{row.event||"—"}</td><td><span className={vendorClasses("vm-order-guests")}><Users size={14}/>{row.guests??"—"}</span></td><td>{orderDate(row.deliveryDate,i18n.language)}<small>{row.deliveryTime||"—"}</small></td><td><span className={vendorClasses("vm-order-status")} data-status={label==="Modified"?"MODIFIED":row.status}>{t(label)}</span></td><td><div className={vendorClasses("vm-order-row-actions")}>{row.status==="PENDING"&&label==="New"&&allowed?<><button className={vendorClasses("vm-order-accept")} disabled={pending} onClick={()=>action(row,"ACCEPTED")}>{t("Accept")}</button>{row.actions?.canCancel?<button className={vendorClasses("vm-order-reject")} disabled={pending} onClick={()=>action(row,"CANCELED")}>{t("Reject")}</button>:null}</>:<button className={vendorClasses(row.status==="ACCEPTED"?"vm-order-accepted":"vm-order-view")} disabled={pending} onClick={()=>open(row)}>{t(row.status==="ACCEPTED"?"Accepted":"View Details")}{row.status==="ACCEPTED"?<ChevronRight size={13}/>:null}</button>}<button className={vendorClasses("sr-only")} onClick={()=>open(row)}>{t("View Details")}</button></div></td></tr>;
    })}</tbody></table>{!state.loading&&!rows.length&&!state.error?<p className={vendorClasses("vm-empty")}>{t("No orders found.")}</p>:null}</div>
    {(!state.loading&&!state.error || state.rows.length>0) ? <footer className={vendorClasses("vm-orders-pagination")}><p>{t("Showing")} {rows.length?(safePage-1)*10+1:0}–{Math.min(safePage*10,rows.length)} {t("of")} {rows.length} {t("Orders")}</p><div><button aria-label={t("Previous")} disabled={pending||safePage<=1} onClick={()=>setPage(safePage-1)}><ChevronLeft size={15}/></button>{Array.from({length:totalPages},(_,i)=>i+1).filter(number=>number===1||number===totalPages||Math.abs(number-safePage)<3).map(number=><button key={number} className={vendorClasses(safePage===number?"vm-current-page":"")} aria-current={safePage===number?"page":undefined} disabled={pending} onClick={()=>setPage(number)}>{number}</button>)}<button aria-label={t("Next")} disabled={pending||safePage>=totalPages} onClick={()=>setPage(safePage+1)}><ChevronRight size={15}/></button></div></footer>:null}
  </div>;
}