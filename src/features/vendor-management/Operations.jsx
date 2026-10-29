import { vendorClasses } from "./vendorStyles.js";
import { useEffect, useState } from "react";
import {History,Search,UserRound,Clock3,FilePenLine,Trash2} from "lucide-react";
import { useTranslation } from "react-i18next";
import { managementApi as api } from "./api.js";
import { Notice, Pagination } from "./components.jsx";
const ACTION_LABELS={VENDOR_MENU_UPDATED:"Menu updated",VENDOR_MENU_CREATED:"Menu created",VENDOR_ADD_ON_UPDATED:"Add-on updated",VENDOR_ADD_ON_CREATED:"Add-on created",VENDOR_PRODUCT_DELETED:"Product deleted",VENDOR_PRODUCT_UPDATED:"Product updated",VENDOR_PRODUCT_CREATED:"Product created",VENDOR_PROFILE_UPDATED:"Vendor profile updated",VENDOR_SETTINGS_UPDATED:"Vendor settings updated",VENDOR_DELIVERY_SETTINGS_UPDATED:"Delivery settings updated",VENDOR_NOTIFICATION_PREFERENCES_UPDATED:"Notification preferences updated",VENDOR_STATUS_UPDATED:"Account status updated",VENDOR_PRICING_UPDATED:"Pricing updated",VENDOR_BUSINESS_HOURS_UPDATED:"Business hours updated",VENDOR_KITCHEN_STATUS_UPDATED:"Order availability updated",VENDOR_SPECIAL_CLOSURE_CREATED:"Closure added",VENDOR_SPECIAL_CLOSURE_UPDATED:"Closure updated",VENDOR_SPECIAL_CLOSURE_DELETED:"Closure removed",ORDER_STATUS_UPDATED:"Order status updated"};
function actionLabel(action,t){const raw=String(action||"");return ACTION_LABELS[raw]?t(ACTION_LABELS[raw]):raw.toLowerCase().replaceAll("_"," ").replace(/^./,c=>c.toUpperCase())||t("Activity");}
export function ActivityLog({vendorId,revision,allowed}) {
  const {t,i18n}=useTranslation("adminVendorManagement");
  const [state,setState]=useState({loading:true,data:[],error:""});
  const [search,setSearch]=useState("");
  const [page,setPage]=useState(1);
  useEffect(()=>{let active=true;if(allowed)api.activity(vendorId).then(data=>{if(active)setState({data,loading:false,error:""});}).catch(error=>{if(active)setState({data:[],loading:false,error:error.message});});return()=>{active=false;};},[vendorId,revision,allowed]);
  if(!allowed)return <Notice>{t("You do not have access to vendor activity.")}</Notice>;
  const rows=[...state.data].sort((a,b)=>(Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0)).filter(row=>[row.action,actionLabel(row.action,t),row.note,row.actor?.fullName,row.status].some(value=>String(value||"").toLocaleLowerCase().includes(search.toLocaleLowerCase())));
  const safePage=Math.min(page,Math.max(1,Math.ceil(rows.length/20)));
  return <div className={vendorClasses("vm-stack vm-audit-page")}>
    <header className={vendorClasses("vm-catalog-header")}><h2>{t("Activity log")}</h2><p>{t("Changes and administrator details recorded by the server.")}</p></header>
    <section className={vendorClasses("vm-audit-card")}>
      <div className={vendorClasses("vm-audit-toolbar")}><div className={vendorClasses("vm-audit-toolbar-title")}><span><History size={19}/></span><div><h3>{t("Recent activity")}</h3><small>{state.loading?t("Loading…"):rows.length+" "+t("records")}</small></div></div><label className={vendorClasses("vm-audit-search")}><Search size={17}/><span className={vendorClasses("sr-only")}>{t("Search activity")}</span><input type="search" placeholder={t("Search actions, administrators or notes")} value={search} onChange={event=>{setSearch(event.target.value);setPage(1);}}/></label></div>
      {state.loading?<p className={vendorClasses("vm-empty")} role="status">{t("Loading…")}</p>:null}
      {state.error?<Notice error>{state.error}</Notice>:null}
      {!state.loading&&!state.error&&!rows.length?<div className={vendorClasses("vm-audit-empty")}><History size={30}/><h3>{t(search?"No matching activity.":"No activity recorded.")}</h3></div>:null}
      <ol className={vendorClasses("vm-audit-list")}>{rows.slice((safePage-1)*20,safePage*20).map(row=>{const date=new Date(row.createdAt);const removed=/DELET|REMOV/.test(String(row.action));const Icon=removed?Trash2:FilePenLine;return <li key={row.id}><span className={vendorClasses("vm-audit-event-icon"+(removed?" vm-audit-removed":""))}><Icon size={18}/></span><div className={vendorClasses("vm-audit-event-content")}><div className={vendorClasses("vm-audit-event-heading")}><strong>{actionLabel(row.action,t)}</strong>{row.status?<span className={vendorClasses("vm-badge")}>{t(row.status)}</span>:null}</div>{row.note?<p>{row.note}</p>:null}<div className={vendorClasses("vm-audit-event-meta")}><span><UserRound size={13}/>{row.actor?.fullName||t("System")}</span><span><Clock3 size={13}/><time dateTime={Number.isNaN(date.getTime())?undefined:row.createdAt}>{Number.isNaN(date.getTime())?"—":date.toLocaleString(i18n.language==="nb"?"nb-NO":"en-GB",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"})}</time></span></div></div></li>;})}</ol>
      {!state.loading&&!state.error&&rows.length>20?<div className={vendorClasses("vm-audit-footer")}><Pagination page={safePage} info={{totalPages:Math.max(1,Math.ceil(rows.length/20)),hasNextPage:safePage*20<rows.length}} busy={state.loading} onPrevious={()=>setPage(safePage-1)} onNext={()=>setPage(safePage+1)}/></div>:null}
    </section>
  </div>;
}
