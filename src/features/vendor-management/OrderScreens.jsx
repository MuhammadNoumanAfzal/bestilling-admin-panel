import { vendorClasses } from "./vendorStyles.js";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, ArrowLeft, Mail, Phone, Printer, Search, UserRound, X } from "lucide-react";
import { Link } from "react-router-dom";
import { showManagementError } from "./alerts.js";
import { Field, Notice, SettingsForm } from "./components.jsx";
import { adjustmentAllowed, orderStatusLabel } from "./orderClient.js";
import { money, orderDate } from "./orderFormat.js";
import { orderActions } from "./model.js";
import { orderManagementApi as ordersApi } from "./api.js";
function Panel({ title, children }) { return <section className={vendorClasses("vm-order-card")}><h3>{title}</h3>{children}</section>; }
export function FinancialSummary({ order, adjustment = false }) {
  const { t } = useTranslation("adminVendorManagement");
  const amount = order.amount || {};
  return <Panel title={t(adjustment ? "Order Summary" : "Financial Summary")}>
    {adjustment ? <dl className={vendorClasses("vm-summary-list")}><div><dt>{t("Order ID")}</dt><dd>{order.orderNumber || order.id}</dd></div><div><dt>{t("Customer")}</dt><dd>{order.customer?.fullName || "—"}</dd></div><div><dt>{t("Guests")}</dt><dd>{order.guestCount ?? "—"}</dd></div><div><dt>{t("Delivery Date")}</dt><dd>{orderDate(order.eventDate)} {order.eventTime}</dd></div></dl> : null}
    <dl className={vendorClasses("vm-financial-list")}>{[["Subtotal", amount.subtotal], ["VAT (included)", amount.tax], ["Delivery fee", amount.deliveryFee], ["Service fee", amount.serviceFee], ["Tip", amount.tip], ["Discount", amount.discount]].filter(([label,value]) => value != null && (["Subtotal","VAT (included)"].includes(label) || Number(value) !== 0)).map(([label,value]) => <div key={label}><dt>{t(label)}{label === "Subtotal" ? " (" + (order.guestCount ?? "—") + " " + t("Guests") + ")" : ""}</dt><dd>{money(value,amount.currency)}</dd></div>)}<div className={vendorClasses("vm-total")}><dt>{t(adjustment ? "Old Total Amount" : "Total")}</dt><dd>{money(amount.total,amount.currency)}</dd></div></dl>
    {adjustment ? <p className={vendorClasses("vm-price-impact")}>{t("Price Impact")}<strong>{t("Calculated by the server after submission")}</strong></p> : null}
  </Panel>;
}
export function OrderDetails({ order, allowed, busy, onBack, onAction, onAdjust }) {
  const { t, i18n } = useTranslation("adminVendorManagement");
  const address = order.delivery?.address || order.customer?.defaultAddress || {};
  const addressLabel = [address.line1,address.line2,address.city,address.postalCode].filter(Boolean).join(", ");
  const [expanded, setExpanded] = useState(null);
  return <div className={vendorClasses("vm-order-detail")}><button className={vendorClasses("vm-order-back")} disabled={busy} onClick={onBack}><ArrowLeft size={15} />{t("Back to Orders")}</button>
    <header className={vendorClasses("vm-order-heading")}><h2>{t("Order")} {order.orderNumber || order.id}</h2><span>{orderDate(order.eventDate,i18n.language)} | {order.eventTime || "—"}</span><button className={vendorClasses("vm-button vm-secondary")} onClick={() => window.print()}><Printer size={16} />{t("Print Order")}</button></header>
    <div className={vendorClasses("vm-order-columns")}><div className={vendorClasses("vm-stack")}><Panel title={<><UserRound size={22} />{t("Customer & Contact")}</>}>
      <dl className={vendorClasses("vm-customer-grid")}><div><dt>{t("Name")}</dt><dd>{order.customer?.fullName || "—"}</dd></div><div><dt>{t("Postal code")}</dt><dd>{address.postalCode || "—"}</dd></div><div><dt>{t("City")}</dt><dd>{address.city || "—"}</dd></div></dl>
      <div className={vendorClasses("vm-customer-contact")}><div><span><Mail size={15} />{t("Email")}</span><strong>{order.customer?.email || "—"}</strong></div><div><span><Phone size={15} />{t("Phone")}</span><strong>{order.customer?.phone || "—"}</strong></div></div>
      {order.customer?.id ? <div className={vendorClasses("vm-customer-history")}><span>{t("View this customer's previous order history.")}</span><Link to={"/customers/" + encodeURIComponent(order.customer.id)}>{t("View Order history")}</Link></div> : null}
    </Panel><Panel title={t("Delivery Location")}><div className={vendorClasses("vm-logistics")}><div><span>{t("Delivery Address")}</span><strong>{addressLabel || "—"}</strong>{addressLabel ? <a className={vendorClasses("vm-map-link")} href={"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(addressLabel)} target="_blank" rel="noopener noreferrer">{t("View on Google Maps")}</a> : null}</div><div><span>{t("Event Type")}</span><strong>{order.eventType || "—"}</strong></div></div></Panel>
      <Panel title={t("Menu Items")}><div className={vendorClasses("vm-stack")}>{(order.items || []).map(item => <article className={vendorClasses("vm-order-item")} key={item.id}><div className={vendorClasses("vm-order-item-heading")}>{item.imageUrl ? <img src={item.imageUrl} alt="" loading="lazy" /> : null}<div><h4>{item.name}</h4><p>{t("Quantity")}: {item.quantity}</p></div></div>{item.notes ? <p>{item.notes}</p> : null}<button className={vendorClasses("vm-button vm-secondary")} aria-expanded={expanded === item.id} onClick={() => setExpanded(expanded === item.id ? null : item.id)}>{t("View Details")}</button>{expanded === item.id ? <div className={vendorClasses("vm-item-breakdown")}><p>{t("Unit price")}: {money(item.unitPrice,order.amount?.currency)}</p><p>{t("Total")}: {money(item.totalPrice,order.amount?.currency)}</p>{item.addons?.map(addon => <p key={addon.id}>{addon.name} × {addon.quantity}: {money(addon.totalPrice,order.amount?.currency)}</p>)}</div> : null}</article>)}{!order.items?.length ? <p>{t("No items found.")}</p> : null}</div></Panel>
    </div><aside className={vendorClasses("vm-stack")}><Panel title={t("Order Lifecycle")}><div className={vendorClasses("vm-lifecycle-actions")}><button className={vendorClasses("vm-button vm-secondary")} disabled={!allowed || busy || !adjustmentAllowed(order)} onClick={onAdjust}>{t("Request Changes")}</button><button className={vendorClasses("vm-button vm-secondary")} disabled={!allowed || busy || !adjustmentAllowed(order)} onClick={onAdjust}>{t("Order Adjustment")}</button><label>{t("Update order status")}<select disabled={!allowed || busy || !orderActions(order).length} value="" onChange={event => { if(event.target.value) onAction(order,event.target.value); }}><option value="">{t(orderStatusLabel(order))}</option>{orderActions(order).map(action => <option key={action.value} value={action.value}>{t(action.label)}</option>)}</select></label></div>{order.hasPendingVendorAdjustment || order.hasPendingModificationRequest ? <Notice>{t("This order has a pending change request.")}</Notice> : null}</Panel><FinancialSummary order={order} /></aside></div>
  </div>;
}
export function OrderAdjustment({ order, vendorId, allowed, busy, perform, onBack, onSaved }) {
  const { t } = useTranslation("adminVendorManagement");
  const [state, setState] = useState({ loading:true, source:null, menus:[], error:"" });
  const [search,setSearch] = useState("");
  const [focus,setFocus] = useState("");
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  useEffect(() => {
    let active = true;
    Promise.all([ordersApi.source(order.id,vendorId),ordersApi.replacementMenus(vendorId)]).then(([source,menus]) => { if(active) setState({loading:false,source,menus,error:""}); }).catch(error => {if(active) setState({loading:false,source:null,menus:[],error:error.message});});
    return () => {active=false;};
  },[order.id,vendorId]);
  const results = state.menus.flatMap(menu => (menu.menuItems || []).filter(dish => (menu.title+" "+dish.title+" "+dish.description).toLowerCase().includes(search.toLowerCase())).map(dish => ({menu,dish}))).slice(0,20);
  return <div className={vendorClasses("vm-adjustment-page")}><button className={vendorClasses("vm-order-back")} disabled={busy} onClick={onBack}><ArrowLeft size={15} />{t("Back to Order Details")}</button><header className={vendorClasses("vm-order-heading")}><h2>{t("Order Adjustment")}</h2><span>{t("Let the customer know what needs to be changed in this order.")}</span></header>
    {state.error ? <Notice error>{state.error}</Notice> : null}{state.loading ? <p role="status">{t("Loading…")}</p> : null}
    <SettingsForm className={vendorClasses("vm-adjustment-form")} fields={[]} initial={{reason:"",details:"",changes:[]}} disabled={!allowed || state.loading || !state.source || !adjustmentAllowed(order)} busy={busy} label="Adjust Order" onCancel={onBack}
      onSave={async values => {
        if (values.changes.some(change => !change.replacementMenuItemId)) { await showManagementError(t, t("Choose a replacement dish for every selected included dish."), "Check your changes"); return; }
        if (!values.changes.length) { await showManagementError(t, t("Select at least one dish to change."), "Check your changes"); return; }
        const success = await perform(() => ordersApi.adjust(order.id,vendorId,{reason:values.reason,vendorNote:values.details,idempotencyKey,includedDishReplacements:values.changes.map(change => ({orderItemId:change.orderItemId,removedMenuItemId:change.removedMenuItemId,replacementMenuId:change.replacementMenuId,replacementMenuItemId:change.replacementMenuItemId,quantity:1}))}),t("Send this change request to the customer?"));
        if(success) onSaved();
      }}>
      {(values,update) => <div className={vendorClasses("vm-adjustment-columns vm-wide")}><div className={vendorClasses("vm-stack")}><div className={vendorClasses("vm-adjustment-warning")}><AlertTriangle size={18} /><span>{t("Important: Please call the customer and confirm the changes with them before adjusting the order.")}</span></div>
        <section className={vendorClasses("vm-adjust-section")}><h3>{t("1. Reason for Change")}</h3><p>{t("Please select the main reason for requesting changes.")}</p><Field label="Reason" required options={[{value:"ITEM_UNAVAILABLE",label:"Item unavailable"},{value:"OTHER",label:"Need item replacement"}]} value={values.reason} onChange={value => update("reason",value)} /></section>
        <section className={vendorClasses("vm-adjust-section")}><h3>{t("2. Items to Modify")}</h3><p>{t("Select an included dish, then choose a replacement from one of your menus.")}</p>{state.source?.items?.map(item => <div className={vendorClasses("vm-adjust-menu")} key={item.id}><div className={vendorClasses("vm-order-item-heading")}><div><h4>{item.product?.name || item.productName}</h4><p>{t("Ordered quantity")}: {item.quantity}</p><p>{item.product?.description}</p></div></div><h5>{t("Included dishes")}</h5><div className={vendorClasses("vm-dish-grid")}>{(item.product?.menuItems?.edges || []).map(({node:dish},index) => {
          const key=item.id+":"+dish.id;
          return <div className={vendorClasses("vm-dish"+(focus===key?" vm-dish-selected":""))} key={dish.id}><div><strong>{index+1}. {dish.title}</strong><p>{dish.description}</p></div><button type="button" className={vendorClasses("vm-button vm-secondary")} onClick={() => {setFocus(key);if(!values.changes.some(change=>change.key===key)) update("changes",[...values.changes,{key,orderItemId:item.id,removedMenuItemId:dish.id,title:dish.title}]);}}>{t("Request change")}</button></div>;
        })}</div>{!item.product?.menuItems?.edges?.length ? <p>{t("No included dishes are available for this item.")}</p> : null}</div>)}</section>
        <section className={vendorClasses("vm-adjust-section")}><h3>{t("3. Suggestion (Optional)")}</h3><p>{t("Search a replacement from your menus for the customer to review.")}</p><div className={vendorClasses("vm-replacement-search")}><Search size={16} /><Field label="Search your menu items" value={search} onChange={setSearch} /></div>{!focus ? <Notice>{t("First select an included dish using Request change, then choose its replacement here.")}</Notice> : <div className={vendorClasses("vm-replacement-results")}>{results.map(({menu,dish}) => <button type="button" key={menu.id+":"+dish.id} onClick={() => update("changes",values.changes.map(change=>change.key===focus?{...change,replacementMenuId:menu.id,replacementMenuItemId:dish.id,replacementTitle:dish.title}:change))}><strong>{dish.title}</strong><span>{menu.title || menu.name}</span></button>)}{!results.length ? <p>{t("No items found.")}</p> : null}</div>}</section>
        <section className={vendorClasses("vm-adjust-section")}><h3>{t("Adjusted Items")}</h3>{!values.changes.length ? <p className={vendorClasses("vm-adjust-empty")}>{t("No items modified or added yet. Select order items above to make adjustments.")}</p> : values.changes.map(change=><div className={vendorClasses("vm-adjusted-row")} key={change.key}><span>{change.title} → {change.replacementTitle || t("Choose a replacement")}</span><button type="button" className={vendorClasses("vm-icon")} aria-label={t("Remove")} onClick={()=>{update("changes",values.changes.filter(row=>row.key!==change.key));if(focus===change.key)setFocus("");}}><X size={16}/></button></div>)}</section>
        <Field label="Additional Details" type="textarea" value={values.details} onChange={value=>update("details",value)} /><Notice>{t("Event date, time, guest count and delivery address remain locked on this screen.")}</Notice>
      </div><aside className={vendorClasses("vm-adjustment-summary")}><FinancialSummary order={order} adjustment /></aside></div>}
    </SettingsForm>
  </div>;
}