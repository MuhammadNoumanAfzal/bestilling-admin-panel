import { vendorClasses } from "./vendorStyles.js";
import { ArrowLeft, ImageIcon, Leaf, Package, Users, Wheat } from "lucide-react";
import { useTranslation } from "react-i18next";
import { taxonomySelection } from "./model.js";
import { Field, ImageField, Notice, SettingsForm } from "./components.jsx";

function CheckOptions({ label, options = [], value = [], onChange }) {
  return <div className={vendorClasses("vm-check-options")} role="group" aria-label={label}>{options.map(option => <label key={option.id}><input type="checkbox" checked={value.includes(option.id)} onChange={event => onChange(event.target.checked ? [...value, option.id] : value.filter(id => id !== option.id))} />{option.name}</label>)}</div>;
}
export default function CatalogEditor({ item, kind, options, busy, disabled, fullMenu, onSave, onClose }) {
  const { t } = useTranslation("adminVendorManagement");
  const initial = {
    id: item.id, title: item.title || item.name || "", description: item.description || "",
    category: item.category?.id || "", priceWithTax: item.priceWithTax ?? "", taxPercent: item.taxPercent ?? 0,
    pricingType: item.pricingType || "per-person", minimumGuests: item.minimumGuests ?? 1,
    minimumQuantity: item.minimumQuantity ?? 1, addOnType: item.addOnType || "DEPENDENT",
    menuStatus: item.menuStatus || "draft", minLeadTimeHours: item.minLeadTimeHours ?? 0,
    coverUrl: item.coverImage?.fileUrl || "", isAvailabilityWindowEnabled: Boolean(item.isAvailabilityWindowEnabled),
    availableFrom: item.availableFrom || "", availableUntil: item.availableUntil || "", menuItems: item.menuItems || [],
    allergens: taxonomySelection(item.allergens, options.allergens), foodTypes: taxonomySelection(item.foodTypes, options.foodTypes),
    dietaryTags: taxonomySelection(item.dietaryTags, options.dietaryTags),
  };
  const title = item.id ? "Edit item" : kind === "menus" ? "Create menu" : initial.addOnType === "INDEPENDENT" ? "Create Single Product" : "Add New Add-on";
  return <div className={vendorClasses("vm-editor-page")}>
    <button type="button" className={vendorClasses("vm-editor-back")} disabled={busy} onClick={onClose}><ArrowLeft size={16} />{t("Menu management")}</button>
    <h2 className={vendorClasses("vm-editor-title")}>{t(title)}</h2>
    <SettingsForm className={vendorClasses("vm-catalog-form")} isNew={!item.id} fields={[]} initial={initial} disabled={disabled} busy={busy} onSave={onSave} onCancel={onClose} label="Save">
      {(form, update, uploadBusy) => <>
        {(kind === "menus" || form.addOnType === "INDEPENDENT") ? <section className={vendorClasses("vm-editor-section vm-wide")}>
          <h3><Users size={17} />{t("Minimum guests")}</h3><div className={vendorClasses("vm-minimum-guests")}><Field label="Minimum guests" type="number" required min={1} value={form.minimumGuests} onChange={value => update("minimumGuests", value)} /></div>
          {kind === "products" ? <><h3><Wheat size={17} />{t("Allergens")}</h3><CheckOptions label={t("Allergens")} options={options.allergens} value={form.allergens} onChange={value => update("allergens", value)} /></> : null}
        </section> : null}
        <section className={vendorClasses("vm-editor-section vm-editor-details vm-wide")}><div className={vendorClasses("vm-stack")}>
          <h3><Package size={18} />{t(kind === "menus" ? "Menu details" : "Add-on Details")}</h3>
          <Field label={kind === "menus" ? "Title" : "Add-on Name"} placeholder={t("Enter add-on name")} required value={form.title} onChange={value => update("title", value)} />
          <Field label="Description" type="textarea" placeholder={t("Describe this item and how it complements your menus...")} value={form.description} onChange={value => update("description", value)} />
          <div className={vendorClasses("vm-fields")}><Field label="Price including tax" type="number" required min={0} step="0.01" value={form.priceWithTax} onChange={value => update("priceWithTax", value)} />
            <div><span className={vendorClasses("vm-group-label")}>{t("Meal Types")}</span><details className={vendorClasses("vm-meal-select")}><summary>{form.foodTypes.length ? (options.foodTypes || []).filter(row => form.foodTypes.includes(row.id)).map(row => row.name).join(", ") : t("Select one or more meal types")}</summary><CheckOptions label={t("Meal Types")} options={options.foodTypes} value={form.foodTypes} onChange={value => update("foodTypes", value)} /></details></div></div>
        </div><aside className={vendorClasses("vm-editor-image")}><h3><ImageIcon size={18} />{t("Product Image")}</h3><ImageField label="Product Image" value={form.coverUrl} onChange={value => update("coverUrl", value)} onBusy={uploadBusy} disabled={disabled || busy} dropzone /></aside></section>
        <section className={vendorClasses("vm-editor-section vm-wide")}><h3><Leaf size={18} />{t("Availability & Tags")}</h3>
          <div className={vendorClasses("vm-editor-details")}><div><span className={vendorClasses("vm-group-label")}>{t("Dietary Tags")}</span><CheckOptions label={t("Dietary Tags")} options={(options.dietaryTags || []).filter(row => row.isActive !== false)} value={form.dietaryTags} onChange={value => update("dietaryTags", value)} /></div>
            <div className={vendorClasses("vm-editor-available")}><Field label="Available immediately" type="checkbox" value={form.menuStatus === "active"} onChange={active => update("menuStatus", active ? "active" : "draft")} /></div></div>
        </section>
        <details className={vendorClasses("vm-editor-section vm-wide")}><summary>{t("Pricing and scheduling options")}</summary><div className={vendorClasses("vm-fields")}>
          <Field label="Category" value={form.category} options={(options.categories?.edges || []).map(({ node }) => ({ value: node.id, label: node.name }))} onChange={value => update("category", value)} />
          <Field label="Tax percentage" type="number" required min={0} max={100} step="0.01" value={form.taxPercent} onChange={value => update("taxPercent", value)} />
          <Field label="Pricing type" options={options.pricing} required value={form.pricingType} onChange={value => update("pricingType", value)} />
          <Field label="Publication status" options={options.statuses} required value={form.menuStatus} onChange={value => update("menuStatus", value)} />
          <Field label="Minimum notice (hours)" type="number" required min={0} value={form.minLeadTimeHours} onChange={value => update("minLeadTimeHours", value)} />
          {kind === "products" ? <Field label="Minimum quantity" type="number" required min={1} value={form.minimumQuantity} onChange={value => update("minimumQuantity", value)} /> : null}
          <Field label="Limit availability to a date range" type="checkbox" value={form.isAvailabilityWindowEnabled} onChange={value => update("isAvailabilityWindowEnabled", value)} />
          {form.isAvailabilityWindowEnabled ? <><Field label="Available from" type="date" required value={form.availableFrom} onChange={value => update("availableFrom", value)} /><Field label="Available until" type="date" required value={form.availableUntil} onChange={value => update("availableUntil", value)} /></> : null}
        </div></details>
        {kind === "menus" ? <section className={vendorClasses("vm-editor-section vm-wide")}><h3>{t("Included dishes")}</h3>
          {!fullMenu ? <Notice>{t("Dish editing is not available for this vendor yet. Other menu details can be saved.")}</Notice> : null}
          <div className={vendorClasses("vm-stack")}>{form.menuItems.map((dish, index) => <div className={vendorClasses("vm-subcard vm-fields")} key={dish.id || index}>
            <Field label="Dish title" required disabled={!fullMenu} value={dish.title} onChange={title => update("menuItems", form.menuItems.map((row, i) => i === index ? { ...row, title } : row))} />
            <Field label="Dish description" type="textarea" disabled={!fullMenu} value={dish.description} onChange={description => update("menuItems", form.menuItems.map((row, i) => i === index ? { ...row, description } : row))} />
            <button type="button" className={vendorClasses("vm-button vm-secondary")} disabled={!fullMenu} onClick={() => update("menuItems", form.menuItems.filter((_, i) => i !== index))}>{t("Remove dish")}</button>
          </div>)}<button type="button" className={vendorClasses("vm-button vm-secondary")} disabled={!fullMenu} onClick={() => update("menuItems", [...form.menuItems, { title: "", description: "", allergens: [] }])}>{t("Add dish")}</button></div>
        </section> : null}
      </>}
    </SettingsForm>
  </div>;
}