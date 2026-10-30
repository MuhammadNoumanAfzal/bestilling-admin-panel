import { vendorClasses } from "./vendorStyles.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Bell, ClipboardList, History, RefreshCw, ShieldCheck, Store, Truck, UtensilsCrossed, CircleCheck, PauseCircle, Power, ArrowRight } from "lucide-react";
import { confirmDiscardChanges, confirmManagementAction, managementErrorMessage, showManagementError, showManagementSuccess } from "./alerts.js";
import { useAuth } from "../auth/hooks/useAuth.js";
import { getAdminVendorDetailBySlugRequest, updateVendorStatusRequest } from "../vendors/api/vendorsApi.js";
import { getVendorDetailPath } from "../vendors/utils/vendorRoutes.js";
import { managementApi as api } from "./api.js";
import { DAYS, dayName, dayCode, decimal, hasPermission, integer, parseArray, validateDateRange, validateSlots } from "./model.js";
import { Field, Notice, SettingsForm } from "./components.jsx";
import Catalog from "./Catalog.jsx";
import VendorProfileSettings from "./VendorProfileSettings.jsx";
import DeliveryFields from "./DeliveryFields.jsx";
import { ActivityLog } from "./Operations.jsx";
import VendorOrders from "./VendorOrders.jsx";
import { ManagementDirtyContext } from "./dirtyContext.js";

const TABS = [
  ["profile", "Vendor profile", Store], ["menus", "Menus", UtensilsCrossed],
  ["delivery", "Delivery settings", Truck],
  ["orders", "Orders", ClipboardList], ["account", "Vendor account", ShieldCheck],
  ["notifications", "Notifications", Bell], ["activity", "Activity log", History],
];
function choices(value, fallback) {
  try { const rows = typeof value === "string" ? JSON.parse(value) : value; return rows?.length ? rows.map(item => ({ value: item.key, label: item.display })) : fallback; }
  catch { return fallback; }
}
function Availability({ snapshot, features, allowed, busy, perform, revision }) {
  const { t } = useTranslation("adminVendorManagement");
  const settings = snapshot?.businessSettings || {};
  const hoursSupported = features.mutations.updateVendorBusinessHours?.includes("vendorId");
  const kitchenSupported = features.mutations.vendorKitchenStatusUpdate?.includes("vendorId");
  const closureSupported = features.mutations.upsertVendorSpecialClosure?.includes("vendorId");
  const initialHours = DAYS.map(day => {
    const existing = settings.businessHours?.find(row => dayName(row.day) === day);
    return { day, enabled: Boolean(existing?.enabled), openTime: existing?.openTime?.slice(0, 5) || "09:00", closeTime: existing?.closeTime?.slice(0, 5) || "17:00" };
  });
  return <div className={vendorClasses("vm-stack")}>
    <h2>{t("Availability")}</h2>
    <section className={vendorClasses("vm-subcard vm-section-header")}><div><h3>{t("Accepting orders")}</h3><p>{snapshot?.isKitchenActive === true ? t("Orders are enabled") : snapshot?.isKitchenActive === false ? t("Orders are paused") : t("Not available")}</p></div>
      <button className={vendorClasses("vm-button")} disabled={!allowed || !snapshot || !kitchenSupported || busy} onClick={() => perform(reason => api.kitchen(snapshot.id, !snapshot.isKitchenActive, features, reason), t(snapshot.isKitchenActive ? "Pause new orders for this vendor?" : "Resume new orders for this vendor?"), true)}>{t(snapshot?.isKitchenActive ? "Pause orders" : "Resume orders")}</button>
    </section>
    {(!hoursSupported || !kitchenSupported || !closureSupported) ? <Unavailable /> : null}
    <h3>{t("Business hours")}</h3>
    <SettingsForm key={"hours-" + revision} initial={{ hours: initialHours }} fields={[]} disabled={!allowed || !snapshot || !hoursSupported} busy={busy}
      onSave={form => perform(reason => {
        for (const row of form.hours.filter(row => row.enabled)) validateSlots([{ day: row.day, start: row.openTime, end: row.closeTime }]);
        return api.targeted("hours", snapshot.id, form.hours.map(row => ({ ...row, openTime: row.enabled ? row.openTime : null, closeTime: row.enabled ? row.closeTime : null })), features, reason);
      }, null, true)}>
      {(form, update) => <div className={vendorClasses("vm-wide vm-stack")}>{form.hours.map((row, index) => <div className={vendorClasses("vm-slot")} key={row.day}>
        <Field label={row.day} type="checkbox" value={row.enabled} onChange={enabled => update("hours", form.hours.map((item, i) => i === index ? { ...item, enabled } : item))} />
        <Field label="Opening time" type="time" value={row.openTime} disabled={!row.enabled} onChange={openTime => update("hours", form.hours.map((item, i) => i === index ? { ...item, openTime } : item))} />
        <Field label="Closing time" type="time" value={row.closeTime} disabled={!row.enabled} onChange={closeTime => update("hours", form.hours.map((item, i) => i === index ? { ...item, closeTime } : item))} />
      </div>)}</div>}
    </SettingsForm>
    <h3>{t("Unavailable dates")}</h3>
    {(settings.specialClosures || []).map(row => <div className={vendorClasses("vm-subcard vm-section-header")} key={row.id}><div><strong>{row.startDate} — {row.endDate}</strong><p>{row.reason}</p></div>
      <button className={vendorClasses("vm-button vm-danger")} disabled={busy || !allowed || !features.mutations.deleteVendorSpecialClosure?.includes("vendorId")}
        onClick={() => perform(reason => api.removeClosure(row.id, snapshot.id, features, reason), t("Remove this unavailable date range?"), true)}>{t("Remove")}</button></div>)}
    <SettingsForm key={"closure-" + revision} fields={[
      { name: "startDate", label: "Start date", type: "date", required: true }, { name: "endDate", label: "End date", type: "date", required: true },
      { name: "reason", label: "Closure reason", type: "textarea", required: true },
    ]} initial={{ startDate: "", endDate: "", reason: "" }} disabled={!allowed || !snapshot || !closureSupported} busy={busy} label="Add unavailable dates"
      onSave={form => perform(reason => { validateDateRange(form.startDate, form.endDate); return api.targeted("closure", snapshot.id, form, features, reason); }, null, true)} />
  </div>;
}
function Unavailable() {
  const { t } = useTranslation("adminVendorManagement");
  return <Notice>{t("Editing this setting is not available yet. Existing information is shown where available.")}</Notice>;
}
function Workspace({ vendor }) {
  const navigate = useNavigate();
  const { t } = useTranslation("adminVendorManagement");
  const { user } = useAuth();
  const [tab, setTab] = useState("profile");
  const [revision, setRevision] = useState(0);
  const [boot, setBoot] = useState({ pending: true, snapshot: null, features: { mutations: {}, permissions: [], queryNames: [] }, options: {}, pricing: null, errors: [] });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [accountStatus, setAccountStatus] = useState(vendor.status);
  const locked = useRef(false);
  const dirtyForms = useRef(new Set());
  const registerDirty = useCallback((id, dirty) => { if (dirty) dirtyForms.current.add(id); else dirtyForms.current.delete(id); }, []);
  async function discardDrafts() { return !dirtyForms.current.size || await confirmDiscardChanges(t); }
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => { if (active) setBoot(current => ({ ...current, pending: true })); }, 0);
    Promise.allSettled([api.features(vendor.id), api.snapshot(vendor.id), api.options()]).then(async results => {
      const features = results[0].status === "fulfilled" ? results[0].value : { mutations: {}, permissions: [], queryNames: [] };
      const snapshot = results[1].status === "fulfilled" ? results[1].value : null;
      const options = results[2].status === "fulfilled" ? results[2].value : {};
      const errors = results.filter(result => result.status === "rejected").map(result => result.reason.message);
      if (features.error) errors.push(features.error);
      let pricing = null;
      try { pricing = await api.pricing(vendor.id, features); } catch (error) { errors.push(error.message); }
      clearTimeout(timer);
      if (active) setBoot({ pending: false, snapshot, features, options, pricing, errors });
    });
    return () => { active = false; clearTimeout(timer); };
  }, [vendor.id, revision]);
  const busy = saving || boot.pending;
  const snapshot = boot.snapshot;
  const features = boot.features;
  const can = section => !boot.pending && hasPermission(user, section, features.permissions);
  const supports = key => features.mutations[key]?.includes("vendorId");
  const options = {
    ...boot.options,
    pricing: choices(boot.options.pricingTypeChoices, [{ value: "per-person", label: "Per person" }, { value: "fixed", label: "Fixed" }, { value: "tray-based", label: "Per tray" }]),
    statuses: choices(boot.options.menuStatusChoices, [{ value: "draft", label: "Draft" }, { value: "active", label: "Published" }, { value: "paused", label: "Paused" }]),
  };
  async function perform(action, confirmation, needsReason = false) {
    if (locked.current || busy) return false;
    locked.current = true;
    try {
      let reason = "";
      if (confirmation || needsReason) {
        const result = await confirmManagementAction(t, {
          title: confirmation || t("Save changes for this vendor?"),
          text: vendor.name,
          reason: needsReason,
          danger: /delete|remove|suspend|deactiv|reject|cancel|slett|fjern|deaktiv|avvis|kansell/i.test(confirmation || ""),
        });
        if (!result.confirmed) return false;
        reason = result.reason;
      }
      if (!alive.current) return false;
      setSaving(true); setMessage(null);
      const payload = await action(reason);
      if (alive.current) {
        void showManagementSuccess(t, payload?.message || t("Changes saved successfully."));
        setBoot(current => ({ ...current, pending: true }));
        setRevision(value => value + 1);
      }
      return true;
    } catch (error) {
      if (alive.current) {
        setMessage({ error: true, text: managementErrorMessage(error, t) });
        await showManagementError(t, error);
      }
      return false;
    } finally {
      locked.current = false;
      if (alive.current) setSaving(false);
    }
  }
  const settings = snapshot?.businessSettings || {};
  const notificationFields = [
    ["newOrder", "New orders"], ["orderUpdates", "Order updates"], ["reviewsRatings", "Reviews and ratings"],
    ["promosTips", "Promotions and tips"], ["emailNotifications", "Email notifications"], ["pushNotifications", "Push notifications"], ["smsNotifications", "SMS notifications"],
  ];
  let content;
  if (tab === "profile") content = <VendorProfileSettings vendorId={vendor.id} snapshot={snapshot} features={features} options={options} can={can} busy={busy} perform={perform} revision={revision} confirmLeave={discardDrafts} onManageAccount={async()=>{if(await discardDrafts())setTab("account");}} />;
  if (tab === "menus") content = <Catalog key={tab} vendorId={snapshot?.id || vendor.id} kind="menus" allowed={can("menus") && Boolean(snapshot)} productsAllowed={can("products") && Boolean(snapshot)} features={features} options={options} revision={revision} busy={busy} perform={perform} />;
  const pricingContent = <div className={vendorClasses("vm-stack")}>
    <h3>{t("Vendor-wide minimums and extra charges")}</h3>
    {!boot.pricing || !supports("adminUpdateVendorPricing") ? <Unavailable /> : null}
    <SettingsForm key={"pricing-" + revision} fields={[
      { name: "currency", label: "Currency", required: true }, { name: "minimumOrderValue", label: "Minimum order value", type: "number", min: 0, step: "0.01", required: true },
      { name: "minimumGuests", label: "Minimum guests", type: "number", min: 1, step: 1, required: true },
    ]} initial={{ currency: boot.pricing?.currency || "NOK", minimumOrderValue: boot.pricing?.minimumOrderValue ?? "", minimumGuests: boot.pricing?.minimumGuests ?? 1, extraCharges: boot.pricing?.extraCharges || [] }}
      disabled={!can("pricing") || !boot.pricing || !supports("adminUpdateVendorPricing")} busy={busy}
      onSave={input => perform(reason => {
        if (!/^[A-Z]{3}$/.test(input.currency)) throw new Error(t("Enter a three-letter currency code."));
        return api.savePricing(vendor.id, { ...input, minimumOrderValue: decimal(input.minimumOrderValue, t("Minimum order value")), minimumGuests: integer(input.minimumGuests, t("Minimum guests"), 1),
          extraCharges: input.extraCharges.map(charge => { if (!charge.name.trim()) throw new Error(t("Each extra charge needs a name.")); return { name: charge.name.trim(), amount: decimal(charge.amount, t("Extra charge")) }; }) }, features, reason);
      }, null, true)}>
      {(values, update) => <div className={vendorClasses("vm-stack vm-wide")}><h3>{t("Extra charges")}</h3>{values.extraCharges.map((charge, index) => <div key={index} className={vendorClasses("vm-slot")}>
        <Field label="Charge name" required value={charge.name} onChange={name => update("extraCharges", values.extraCharges.map((row, i) => i === index ? { ...row, name } : row))} />
        <Field label="Amount" required type="number" min={0} step="0.01" value={charge.amount} onChange={amount => update("extraCharges", values.extraCharges.map((row, i) => i === index ? { ...row, amount } : row))} />
        <button className={vendorClasses("vm-button vm-secondary")} type="button" onClick={() => update("extraCharges", values.extraCharges.filter((_, i) => i !== index))}>{t("Remove")}</button>
      </div>)}<button className={vendorClasses("vm-button vm-secondary")} type="button" onClick={() => update("extraCharges", [...values.extraCharges, { name: "", amount: "" }])}>{t("Add extra charge")}</button></div>}
    </SettingsForm>
  </div>;
  if (tab === "delivery") {
    const delivery = snapshot?.deliverySettings || {};
    content = <div className={vendorClasses("vm-stack")}><header className={vendorClasses("vm-catalog-header")}><h2>{t("Delivery settings")}</h2><p>{t("Configure how your orders are delivered to customers.")}</p></header>{!supports("updateVendorDeliverySettings") ? <Unavailable /> : null}
      <SettingsForm key={"delivery-" + revision} className={vendorClasses("vm-delivery-form")} fields={[]} initial={{
        deliveryAvailable: Boolean(delivery.deliveryAvailable), pickupAvailable: Boolean(delivery.pickupAvailable),
        baseDeliveryFee: delivery.baseDeliveryFee ?? "", freeDeliveryOver: delivery.freeDeliveryOver ?? "", sameFeeAllDistances: Boolean(delivery.sameFeeAllDistances),
        pickupAddress: delivery.pickupAddress || "", pickupInstructions: delivery.pickupInstructions || "", minimumOrderNoticeHours: delivery.minimumOrderNoticeHours ?? 0,
        maxDeliveriesPerDay: delivery.maxDeliveriesPerDay ?? 1, maxOrdersPerTimeSlot: delivery.maxOrdersPerTimeSlot ?? 1,
        deliveryDays: parseArray(delivery.deliveryDays).map(dayName).filter(Boolean),
        deliveryTimeSlots: (delivery.deliveryTimeSlots || []).map(slot => ({ day: dayName(slot.day), start: slot.start.slice(0, 5), end: slot.end.slice(0, 5) })),
        validAreaIds: (snapshot?.serviceAreas || []).map(area => area.id),
      }} disabled={!can("delivery") || !snapshot?.deliverySettings || !supports("updateVendorDeliverySettings")} busy={busy}
        onSave={input => perform(reason => {
          if (!input.deliveryAvailable && !input.pickupAvailable) throw new Error(t("Enable delivery or pickup."));
          if (input.pickupAvailable && !input.pickupAddress.trim()) throw new Error(t("Enter a pickup address."));
          if (input.deliveryAvailable && (!input.deliveryDays.length || !input.validAreaIds.length)) throw new Error(t("Select delivery days and at least one delivery area."));
          return api.targeted("delivery", snapshot.id, { ...input,
            deliveryMode: input.deliveryAvailable && input.pickupAvailable ? "both" : input.deliveryAvailable ? "delivery" : "pickup",
            baseDeliveryFee: decimal(input.baseDeliveryFee, t("Delivery fee")), freeDeliveryOver: decimal(input.freeDeliveryOver, t("Free delivery threshold"), { required: false }),
            minimumOrderNoticeHours: integer(input.minimumOrderNoticeHours, t("Minimum notice (hours)")),
            maxDeliveriesPerDay: integer(input.maxDeliveriesPerDay, t("Maximum deliveries per day"), 1),
            maxOrdersPerTimeSlot: integer(input.maxOrdersPerTimeSlot, t("Maximum orders per time slot"), 1), deliveryDays: input.deliveryDays.map(dayCode), deliveryTimeSlots: validateSlots(input.deliveryTimeSlots).map(slot => ({ ...slot, day: dayCode(slot.day) })),
          }, features, reason);
        }, null, true)}>
        {(values, update) => <DeliveryFields values={values} update={update} snapshot={snapshot} />}
      </SettingsForm>
      <details className={vendorClasses("vm-delivery-extra")}><summary>{t("Vendor-wide minimums and extra charges")}</summary>{pricingContent}</details>
      <details className={vendorClasses("vm-delivery-extra")}><summary>{t("Business hours and unavailable dates")}</summary><Availability snapshot={snapshot} features={features} allowed={can("availability")} busy={busy} perform={perform} revision={revision} /></details>
    </div>;
  }
  if (tab === "notifications") content = <div className={vendorClasses("vm-stack")}><h2>{t("Notification preferences")}</h2>{!supports("updateVendorNotificationPreferences") ? <Unavailable /> : null}
    <SettingsForm key={"notifications-" + revision} busy={busy} disabled={!can("notifications") || !settings.notifications || !supports("updateVendorNotificationPreferences")}
      fields={notificationFields.map(([name, label]) => ({ name, label, type: "checkbox" }))}
      initial={Object.fromEntries(notificationFields.map(([name]) => [name, Boolean(settings.notifications?.[name])]))}
      onSave={input => perform(reason => api.targeted("notifications", snapshot.id, input, features, reason), null, true)} />
  </div>;
  if (tab === "orders") content = <VendorOrders vendorId={vendor.id} timeZone={snapshot?.businessSettings?.regionalPreferences?.timeZone?.value || "Europe/Oslo"} allowed={can("orders")} revision={revision} busy={busy} perform={perform} />;
  if (tab === "account") content = <div className={vendorClasses("vm-stack vm-account-page")}>
    <header className={vendorClasses("vm-catalog-header")}><h2>{t("Vendor account")}</h2><p>{t("Manage account access and whether this vendor can receive new orders.")}</p></header>
    <section className={vendorClasses("vm-account-summary")}><span className={vendorClasses("vm-account-summary-icon")}><ShieldCheck size={25}/></span><div><span className={vendorClasses("vm-account-eyebrow")}>{t("Account status")}</span><h3>{vendor.name}</h3><p>{t("Status changes require a reason and are recorded in the activity log.")}</p></div><span className={vendorClasses("vm-account-badge")} data-status={accountStatus.toUpperCase()}><span/>{t(accountStatus)}</span></section>
    <div className={vendorClasses("vm-account-actions")}>{[
      ["ACTIVE", "Activate vendor", "Accept new orders and make the vendor available for business.", CircleCheck],
      ["SUSPENDED", "Suspend vendor", "Temporarily pause new business. Activate the account again when ready.", PauseCircle],
      ["DEACTIVATED", "Deactivate vendor", "Stop new business for this account while retaining its records.", Power],
    ].map(([status,label,description,Icon])=>{
      const current=accountStatus.toUpperCase()===status;
      return <article className={vendorClasses("vm-account-action-card")} data-action={status} key={status}><span className={vendorClasses("vm-account-action-icon")}><Icon size={23}/></span><h3>{t(label)}</h3><p>{t(description)}</p><button className={vendorClasses("vm-account-action-button")} disabled={!can("account")||busy||current||["Pending Approval","Rejected","Changes Requested"].includes(vendor.applicationStatus)} onClick={()=>perform(async reason=>{
        const payload=await updateVendorStatusRequest(vendor.id,status,reason);
        if(payload.rawStatus!==status)throw new Error(t("The server did not confirm the requested account status."));
        if(alive.current)setAccountStatus(payload.status);
        return payload;
      },t(label)+"?",true)}>{current?<><CircleCheck size={15}/>{t("Current status")}</>:<>{t(label)}<ArrowRight size={15}/></>}</button></article>;
    })}</div>
    <Notice>{t("Suspension and deactivation prevent new business. Existing orders, invoices and payment history must be preserved.")}</Notice>
  </div>;
  if (tab === "activity") content = <ActivityLog vendorId={vendor.id} allowed={can("activity")} revision={revision} />;
  return <ManagementDirtyContext.Provider value={registerDirty}><div className={vendorClasses("vm-workspace")}>
    <Link className={vendorClasses("vm-back")} to={getVendorDetailPath(vendor)} onClick={async event => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); if (!saving && await discardDrafts()) navigate(getVendorDetailPath(vendor)); }}><ArrowLeft size={16} />{t("Back to vendor overview")}</Link>
    <header className={vendorClasses("vm-header vm-management-header")}><div><h1>{vendor.name}</h1></div>
      <button className={vendorClasses("vm-button vm-secondary")} disabled={busy} onClick={async () => { if (await discardDrafts()) { setMessage(null); setRevision(value => value + 1); } }}><RefreshCw size={16} />{t("Refresh")}</button>
    </header>
    {message ? <Notice error={message.error} onDismiss={() => setMessage(null)}>{message.text}</Notice> : null}
    {["SUSPENDED", "INACTIVE", "DEACTIVATED", "REJECTED", "PENDING APPROVAL", "CHANGES REQUESTED"].includes(String(accountStatus).toUpperCase()) && <Notice>{t("You can manage this vendor's records without activating the account. Marketplace visibility and account status are controlled separately.")}</Notice>}
    {boot.errors.map((error, index) => <Notice error key={index}>{error}</Notice>)}
    <div className={vendorClasses("vm-layout")}><nav className={vendorClasses("vm-tabs")} aria-label={t("Vendor management sections")}>{TABS.map(([key, label, Icon]) =>
      <button key={key} className={vendorClasses(tab === key ? "vm-tab vm-active" : "vm-tab")} aria-current={tab === key ? "page" : undefined}
        disabled={saving} onClick={async () => { if (key !== tab && await discardDrafts()) { setTab(key); setMessage(null); } }}><Icon size={18} />{t(label)}</button>)}</nav>
      <section className={vendorClasses("vm-panel")} aria-busy={busy} key={tab}>
        {boot.pending ? <p role="status">{t("Loading vendor settings…")}</p> : content}
        {!boot.pending && !can(tab) && tab !== "activity" ? <Notice>{t("You have read-only access to this section.")}</Notice> : null}
      </section>
    </div>
  </div></ManagementDirtyContext.Provider>;
}
export default function VendorManagementPage() {
  const { vendorId } = useParams();
  const { t } = useTranslation("adminVendorManagement");
  const [state, setState] = useState({ key: vendorId, loading: true, vendor: null, error: "" });
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => { if (active) setState({ key: vendorId, loading: true, vendor: null, error: "" }); }, 0);
    getAdminVendorDetailBySlugRequest(vendorId).then(vendor => { clearTimeout(timer); if (active) setState({ key: vendorId, loading: false, vendor, error: "" }); })
      .catch(error => { clearTimeout(timer); if (active) setState({ key: vendorId, loading: false, vendor: null, error: error.message }); });
    return () => { active = false; clearTimeout(timer); };
  }, [vendorId]);
  if (state.key !== vendorId || state.loading) return <p role="status">{t("Loading vendor settings…")}</p>;
  if (!state.vendor) return <div><Notice error>{state.error || t("Vendor not found.")}</Notice><Link to="/vendors">{t("Back to vendors")}</Link></div>;
  return <Workspace key={state.vendor.id} vendor={state.vendor} />;
}
