import { vendorClasses } from "./vendorStyles.js";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown, Languages } from "lucide-react";
import { managementApi as api, profileApi } from "./api.js";
import { Field, Notice, SettingsForm } from "./components.jsx";
import { integer, validateDateRange } from "./model.js";
function Card({ title, description, children }) {
  const { t } = useTranslation("adminVendorManagement");
  return <section className={vendorClasses("vm-settings-card")}><header><h3>{t(title)}</h3>{description ? <p>{t(description)}</p> : null}</header>{children}</section>;
}
const NOTIFICATIONS = [
  ["newOrder","New order","Receive instant alert when a new order comes in."],
  ["orderUpdates","Order updates","Know when the status of orders changes."],
  ["reviewsRatings","Reviews and ratings","Get notified when a customer leaves feedback."],
  ["emailNotifications","Email notifications","Receive important updates in your email inbox."],
  ["pushNotifications","Push notifications","Receive push alerts on supported devices."],
  ["smsNotifications","SMS notifications","Receive notifications by text message."],
  ["promosTips","Promotions and tips","Receive platform news and useful tips."],
];
function PayoutCard({ vendorId, allowed, busy, perform }) {
  const { t } = useTranslation("adminVendorManagement");
  const [state,setState]=useState({loading:true,profile:null,error:""});
  useEffect(()=>{let active=true;profileApi.payout(vendorId).then(profile=>{if(active)setState({loading:false,profile,error:""});}).catch(error=>{if(active)setState({loading:false,profile:null,error:error.message});});return()=>{active=false;};},[vendorId]);
  return <Card title="Payout bank details" description="Add the bank details the platform should use when sending your manual payouts.">
    {state.error?<Notice error>{state.error}</Notice>:null}{state.loading?<p role="status">{t("Loading…")}</p>:<SettingsForm key={state.profile?.id || "new"} className={vendorClasses("vm-settings-form vm-bank-form")} fields={[
      {name:"accountHolderName",label:"Account holder name",required:true},{name:"bankName",label:"Bank name"},{name:"accountNumber",label:"Account number",required:!state.profile?.iban},
    ]} initial={{accountHolderName:state.profile?.accountHolderName||"",bankName:state.profile?.bankName||"",accountNumber:state.profile?.accountNumber||""}} disabled={!allowed || Boolean(state.error)} busy={busy} label="Save Bank Details" onSave={values=>perform(()=>profileApi.savePayout(vendorId,values,state.profile))}>
      {()=> <div className={vendorClasses("vm-bank-review vm-wide")}><span>{t("Payout review")}: <strong>{state.profile?.verificationStatus || t("Not submitted")}</strong><small>{state.profile?.verificationNote || (state.profile?.bankDetailsVerified?t("Bank details confirmed"):t("Bank changes may require review before payouts."))}</small></span></div>}
    </SettingsForm>}
  </Card>;
}
function ClosuresCard({ snapshot, options, features, allowed, busy, perform, revision }) {
  const {t}=useTranslation("adminVendorManagement");
  const supported=features.mutations.upsertVendorSpecialClosure?.includes("vendorId");
  const closures=snapshot?.businessSettings?.specialClosures||[];
  const types=options.vendorSettingsBootstrap?.closureTypes||[];
  return <Card title="Special closures and exceptions" description="Block delivery and pickup on specific dates or date ranges. Customers will not be able to schedule orders on closed dates.">
    <SettingsForm key={"closures-"+revision} className={vendorClasses("vm-settings-form vm-closures-form")} fields={[
      ...(types.length?[{name:"type",label:"Closure type",options:types.map(row=>({value:row.id,label:row.name}))}]:[]),
      {name:"startDate",label:"Start date",type:"date",required:true},{name:"endDate",label:"End date",type:"date",required:true},{name:"reason",label:"Reason (optional)"},
    ]} initial={{type:"",startDate:"",endDate:"",reason:""}} disabled={!allowed || !snapshot || !supported} busy={busy} label="Add closure" onSave={values=>perform(reason=>{validateDateRange(values.startDate,values.endDate);return api.targeted("closure",snapshot.id,{...values,type:values.type||null},features,reason);},null,true)} />
    <div className={vendorClasses("vm-upcoming-closures")}><h4>{t("Upcoming closure dates")}</h4>{!closures.length?<p className={vendorClasses("vm-settings-empty")}>{t("No upcoming closures configured.")}</p>:closures.map(row=><div className={vendorClasses("vm-settings-closure")} key={row.id}><div><strong>{row.type?.name || t("Unavailable dates")}</strong><span>{row.startDate} – {row.endDate}</span>{row.reason?<small>{row.reason}</small>:null}</div><button className={vendorClasses("vm-button vm-secondary")} disabled={!allowed || busy || !features.mutations.deleteVendorSpecialClosure?.includes("vendorId")} onClick={()=>perform(reason=>api.removeClosure(row.id,snapshot.id,features,reason),t("Remove this unavailable date range?"),true)}>{t("Remove")}</button></div>)}</div>
  </Card>;
}
export default function VendorProfileSettings({vendorId,snapshot,features,options,can,busy,perform,revision,confirmLeave,onManageAccount}) {
  const {t}=useTranslation("adminVendorManagement");
  const [tab,setTab]=useState("business");
  const settings=snapshot?.businessSettings||{};
  const profile=settings.businessProfile||{};
  const bootstrap=options.vendorSettingsBootstrap||{};
  const supports=name=>features.mutations[name]?.includes("vendorId");
  const writable=can("profile")&&Boolean(snapshot);
  const initial={name:snapshot?.name||"",email:snapshot?.email||"",contact:snapshot?.contact||"",postCode:snapshot?.postCode==null?"":String(snapshot.postCode).padStart(4,"0"),businessAddress:profile.businessAddress||settings.businessAddress||"",businessDescription:profile.businessDescription||settings.businessDescription||"",taxId:profile.taxId||settings.organizationNumber||""};
  const cuisines=(bootstrap.cuisineTypes||[]).filter(row=>row.isActive!==false);
  const businesses=(bootstrap.businessTypes||[]).filter(row=>row.isActive!==false);
  return <div className={vendorClasses("vm-vendor-settings vm-stack")}><header className={vendorClasses("vm-catalog-header")}><h2>{t("Settings")}</h2><p>{t("Manage your business, account and preferences.")}</p></header>
    <nav className={vendorClasses("vm-settings-tabs")} aria-label={t("Vendor settings sections")}>{[["business","Business profile"],["security","Account and security"]].map(([key,label])=><button key={key} className={vendorClasses(key===tab?"vm-selected":"")} aria-pressed={key===tab} disabled={busy} onClick={async()=>{if(key!==tab&&await confirmLeave())setTab(key);}}>{t(label)}</button>)}</nav>
    {tab==="business"?<div className={vendorClasses("vm-settings-columns")}><div className={vendorClasses("vm-stack")}>
      <Card title="Business information" description="Update how your brand and customers see your business."><SettingsForm key={"business-"+revision} className={vendorClasses("vm-settings-form")} fields={[
        {name:"name",label:"Business name",required:true},{name:"email",label:"Business email",type:"email",required:true},{name:"contact",label:"Phone number",type:"tel",required:true},{name:"businessAddress",label:"Business address",required:true},
        {name:"taxId",label:"Company ID number"},{name:"postCode",label:"Postal code",required:true},{name:"businessDescription",label:"Business description",type:"textarea"},
      ]} initial={initial} disabled={!writable || !supports("updateVendorBusinessProfile")} busy={busy} onSave={values=>perform(reason=>profileApi.business(snapshot.id,values,initial,features,reason),null,true)} /></Card>
      <Card title="Operating information" description="Set up your business operating details."><SettingsForm key={"operating-"+revision} className={vendorClasses("vm-settings-form")} fields={[
        {name:"businessType",label:"Business type",options:businesses.map(row=>({value:row.id,label:row.name}))},{name:"establishedYear",label:"Established year (optional)",type:"number",min:1000,max:new Date().getFullYear(),step:1},
      ]} initial={{businessType:profile.businessType?.id||businesses.find(row=>row.name===settings.businessType)?.id||"",establishedYear:profile.establishedYear??settings.establishedYear??"",cuisineTypeIds:profile.cuisineTypes?.map(row=>row.id)||(profile.cuisineType?[profile.cuisineType.id]:[]),customCuisineType:profile.customCuisineType||settings.customCuisineType||"",customBusinessType:profile.customBusinessType||settings.customBusinessType||""}} disabled={!writable || !supports("updateVendorBusinessProfile")} busy={busy} onSave={values=>perform(reason=>{
        const year=values.establishedYear===""?null:integer(values.establishedYear,t("Established year (optional)"),1000);
        if(year>new Date().getFullYear())throw new Error(t("Established year cannot be in the future."));
        return api.targeted("business",snapshot.id,{...values,businessType:values.businessType||null,establishedYear:year},features,reason);
      },null,true)}>
        {(values,update)=><><div className={vendorClasses("vm-settings-cuisines")}><span>{t("Cuisine type")}</span><details><summary>{cuisines.filter(row=>values.cuisineTypeIds.includes(row.id)).map(row=>row.name).join(", ")||t("Select an option")}<ChevronDown size={14}/></summary><div>{cuisines.map(row=><label key={row.id}><input type="checkbox" checked={values.cuisineTypeIds.includes(row.id)} onChange={event=>update("cuisineTypeIds",event.target.checked?[...values.cuisineTypeIds,row.id]:values.cuisineTypeIds.filter(id=>id!==row.id))}/>{row.name}</label>)}</div></details></div>{values.customCuisineType?<Field label="Custom cuisine type" value={values.customCuisineType} onChange={value=>update("customCuisineType",value)}/>:null}{values.customBusinessType?<Field label="Custom business type" value={values.customBusinessType} onChange={value=>update("customBusinessType",value)}/>:null}</>}
      </SettingsForm></Card>
      <PayoutCard vendorId={vendorId} allowed={writable} busy={busy} perform={perform}/>
      <ClosuresCard snapshot={snapshot} options={options} features={features} allowed={can("availability")} busy={busy} perform={perform} revision={revision}/>
    </div><aside className={vendorClasses("vm-stack")}>
      <Card title="Language and region" description="Choose the language used in the vendor portal."><SettingsForm key={"language-"+revision} className={vendorClasses("vm-settings-form vm-language-form")} fields={[
        {name:"language",label:"Display language",options:(bootstrap.languages||[]).filter(row=>row.isActive!==false).map(row=>({value:row.code,label:row.label}))},
      ]} initial={{language:settings.regionalPreferences?.language?.code||settings.language||""}} disabled={!writable || !supports("vendorSettingsMutation") || !bootstrap.languages?.length} busy={busy} onSave={values=>perform(reason=>api.targeted("page",snapshot.id,values,features,reason),null,true)}>{()=> <Languages size={22} className={vendorClasses("vm-language-icon")}/>}</SettingsForm><p className={vendorClasses("vm-settings-note")}>{t("This preference belongs to the selected vendor.")}</p></Card>
      <Card title="Notification preferences" description="Choose which alerts and updates you want to receive."><SettingsForm key={"profile-notifications-"+revision} className={vendorClasses("vm-settings-form vm-settings-notifications")} fields={[]} initial={Object.fromEntries(NOTIFICATIONS.map(([key])=>[key,Boolean(settings.notifications?.[key])]))} disabled={!can("notifications")||!settings.notifications||!supports("updateVendorNotificationPreferences")} busy={busy} onSave={values=>perform(reason=>api.targeted("notifications",snapshot.id,values,features,reason),null,true)}>
        {(values,update)=><div className={vendorClasses("vm-wide")}>{NOTIFICATIONS.map(([key,label,help])=><div className={vendorClasses("vm-notification-setting")} key={key}><div><strong>{t(label)}</strong><p>{t(help)}</p></div><Field label={label} type="checkbox" value={values[key]} onChange={value=>update(key,value)}/></div>)}</div>}
      </SettingsForm></Card>
      <Card title="Account management"><p className={vendorClasses("vm-settings-account-note")}>{t("Manage this vendor's activation, suspension and deactivation from Vendor account.")}</p><button type="button" className={vendorClasses("vm-button vm-secondary")} disabled={busy} onClick={onManageAccount}>{t("Manage vendor account")}</button></Card>
    </aside></div>:<div className={vendorClasses("vm-settings-columns")}><Card title="Account and security" description="Account details for the selected vendor."><dl className={vendorClasses("vm-profile-account")}>{[["Name",settings.account?.fullName],["Email",settings.account?.emailAddress],["Phone",settings.account?.phoneNumber],["Account ID",settings.account?.accountId],["Role",settings.account?.role]].map(([label,value])=><div key={label}><dt>{t(label)}</dt><dd>{value||t("Not available")}</dd></div>)}</dl><Notice>{t("Password and sign-in changes must use the account recovery and security flow for this vendor.")}</Notice><button type="button" className={vendorClasses("vm-button vm-secondary")} onClick={onManageAccount}>{t("Manage vendor account")}</button></Card><Card title="Brand images" description="Manage the logo and cover image shown to customers."><SettingsForm key={"brand-"+revision} className={vendorClasses("vm-settings-form")} fields={[{name:"logoUrl",label:"Logo",type:"image"},{name:"coverPhotoUrl",label:"Cover image",type:"image"}]} initial={{logoUrl:snapshot?.logoUrl||"",coverPhotoUrl:snapshot?.coverPhotoUrl||""}} disabled={!writable} busy={busy} onSave={values=>perform(()=>profileApi.images(snapshot.id,values,features))}/></Card></div>}
  </div>;
}