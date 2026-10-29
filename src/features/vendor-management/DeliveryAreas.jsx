import { vendorClasses } from "./vendorStyles.js";
import {useState} from "react";
import {useTranslation} from "react-i18next";
import {Field} from "./components.jsx";
export default function DeliveryAreas({areas,selectedIds,onChange}) {
  const {t}=useTranslation("adminVendorManagement");
  const [search,setSearch]=useState("");
  const [group,setGroup]=useState("");
  const [page,setPage]=useState(1);
  const selected=new Set(selectedIds.map(String));
  const query=search.trim().toLocaleLowerCase();
  const matches=area=>[area.name,area.city,area.region,area.postCode].filter(Boolean).join(" ").toLocaleLowerCase().includes(query);
  const chosen=areas.filter(area=>selected.has(String(area.id)));
  const groups=new Map();
  for(const area of chosen.filter(matches)) {const name=area.city||area.region||area.name||t("Other");if(!groups.has(name))groups.set(name,[]);groups.get(name).push(area);}
  const names=[...groups.keys()].sort((a,b)=>a.localeCompare(b));
  const active=groups.has(group)?group:names[0];
  const rows=groups.get(active)||[];
  const pages=Math.max(1,Math.ceil(rows.length/6));
  const current=Math.min(page,pages);
  const remove=id=>onChange(selectedIds.filter(value=>String(value)!==String(id)));
  const options=areas.filter(area=>matches(area)&&!selected.has(String(area.id))&&area.isActive!==false);
  return <div className={vendorClasses("vm-delivery-areas")}>
    <Field label="Search service area" placeholder={t("Search by city, region, or postcode")} value={search} onChange={value=>{setSearch(value);setPage(1);}}/>
    {query?<div className={vendorClasses("vm-area-search-results")}>{options.length?options.slice(0,20).map(area=><button type="button" key={area.id} onClick={()=>onChange([...selectedIds,area.id])}><span><strong>{area.name}</strong><small>{t("Postal code")} {area.postCode}</small></span><span>{t("Add")}</span></button>):<p>{t("No matching unselected areas.")}</p>}</div>:null}
    <div className={vendorClasses("vm-area-selected-heading")}><div><strong>{t("Selected service areas")}</strong><p>{t("Manage the locations available for delivery.")}</p></div><span>{chosen.length} {t("selected")}</span></div>
    {names.length?<><div className={vendorClasses("vm-area-city-tabs")} role="group" aria-label={t("Selected service areas")}>{names.map(name=><button key={name} type="button" aria-pressed={active===name} onClick={()=>{setGroup(name);setPage(1);}}>{name}<small>{groups.get(name).length}</small></button>)}</div>
    <div className={vendorClasses("vm-area-card-grid")}>{rows.slice((current-1)*6,current*6).map(area=><article key={area.id} className={vendorClasses("vm-area-postcode-card")}><div><strong>{area.name}</strong><span className={vendorClasses("vm-area-postcode")}>{t("Postal code")} {area.postCode}</span>{typeof area.isActive==="boolean"?<span className={vendorClasses("vm-area-state")} data-active={area.isActive}>{t(area.isActive?"Active":"Inactive")}</span>:null}</div><button type="button" aria-label={t("Remove")+" "+area.name+" "+area.postCode} onClick={()=>remove(area.id)}>{t("Remove")}</button></article>)}</div>
    {pages>1?<div className={vendorClasses("vm-area-pager")}><button type="button" disabled={current===1} onClick={()=>setPage(current-1)}>{t("Previous")}</button><span>{current} / {pages}</span><button type="button" disabled={current===pages} onClick={()=>setPage(current+1)}>{t("Next")}</button></div>:null}</>:<p className={vendorClasses("vm-empty")}>{t(query?"No selected areas match your search.":"No delivery areas selected yet.")}</p>}
  </div>;
}
