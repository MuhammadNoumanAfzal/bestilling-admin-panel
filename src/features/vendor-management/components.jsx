import { vendorClasses } from "./vendorStyles.js";
import { useContext, useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle, ImagePlus, Info, LoaderCircle, Plus, Save, Trash2, X } from "lucide-react";
import { uploadTaxonomyIcon } from "../vendor-settings/api/vendorSettingsUploadApi.js";
import { DAYS, imageUrl } from "./model.js";
import { confirmDiscardChanges, showManagementError } from "./alerts.js";
import { ManagementDirtyContext } from "./dirtyContext.js";

export function Notice({ children, error = false, onDismiss }) {
  const { t } = useTranslation("adminVendorManagement");
  const Icon = error ? AlertCircle : Info;
  return <div className={vendorClasses("vm-notice" + (error ? " vm-error" : ""))} role={error ? "alert" : "status"}>
    <Icon size={17} aria-hidden="true" /><div className={vendorClasses("vm-notice-content")}>{children}</div>
    {onDismiss ? <button type="button" className={vendorClasses("vm-notice-close")} onClick={onDismiss} aria-label={t("Close")}><X size={15} /></button> : null}
  </div>;
}
export function Field({ label, name, value, onChange, type = "text", options, required, min, max, step, disabled, hint, placeholder }) {
  const id = useId();
  const { t } = useTranslation("adminVendorManagement");
  return <label className={vendorClasses("vm-field" + (type === "textarea" ? " vm-wide" : type === "checkbox" ? " vm-toggle-row" : ""))} htmlFor={id}>
    <span>{t(label)}{required ? " *" : ""}</span>
    {type === "checkbox" ? <input id={id} name={name} type="checkbox" role="switch" aria-checked={Boolean(value)} checked={Boolean(value)} disabled={disabled} onChange={event => onChange(event.target.checked)} /> :
      options ? <select id={id} name={name} value={value ?? ""} disabled={disabled} required={required} onChange={event => onChange(event.target.value)}>
        <option value="">{t("Select an option")}</option>
        {options.map(option => <option key={option.value} value={option.value}>{t(option.label)}</option>)}
      </select> :
      type === "textarea" ? <textarea id={id} name={name} rows={4} placeholder={placeholder} value={value ?? ""} required={required} disabled={disabled} onChange={event => onChange(event.target.value)} /> :
        <input id={id} name={name} type={type} placeholder={placeholder} value={value ?? ""} required={required} min={min} max={max} step={step} disabled={disabled} onChange={event => onChange(event.target.value)} />}
    {hint ? <small>{t(hint)}</small> : null}
  </label>;
}
export function ImageField({ label, value, onChange, disabled, onBusy, dropzone = false }) {
  const { t } = useTranslation("adminVendorManagement");
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const uploadGeneration = useRef(0);
  useEffect(() => () => { uploadGeneration.current++; }, []);
  async function upload(event) {
    const file = event.dataTransfer?.files?.[0] || event.target.files?.[0];
    if (event.target.type === "file") event.target.value = "";
    if (!file || disabled || uploading) return;
    const generation = ++uploadGeneration.current;
    setError(""); setUploading(true); onBusy?.(true);
    try {
      const url = await uploadTaxonomyIcon(file);
      if (uploadGeneration.current === generation) onChange(imageUrl(url));
    } catch (err) {
      if (uploadGeneration.current === generation) { setError(err.message); void showManagementError(t, err, "Image upload failed"); }
    } finally {
      if (uploadGeneration.current === generation) { setUploading(false); onBusy?.(false); }
    }
  }
  return <div className={vendorClasses("vm-image-field" + (dropzone ? " vm-dropzone-field" : ""))}>
    <Field label={label} type="url" value={value} disabled={disabled || uploading} onChange={onChange} hint="Use an HTTPS image URL or upload a JPEG, PNG or WebP up to 2 MB." />
    {value && /^https:\/\//.test(value) ? <img alt={t(label)} src={value} referrerPolicy="no-referrer" /> : null}
    <label onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); upload(event); }} className={vendorClasses("vm-button vm-secondary vm-upload" + (disabled || uploading ? " vm-disabled" : ""))}>
      <ImagePlus size={16} />{t(uploading ? "Uploading…" : dropzone ? "Click or drag to upload" : "Upload image")}
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled || uploading} onChange={upload} />
    </label>
    {error ? <Notice error>{error}</Notice> : null}
  </div>;
}
export function SettingsForm({ fields, initial, disabled, busy, onSave, label = "Save changes", children, className = "", onCancel, isNew = false }) {
  const { t } = useTranslation("adminVendorManagement");
  const [form, setForm] = useState(initial);
  const [uploading, setUploading] = useState(0);
  const registerDirty = useContext(ManagementDirtyContext);
  const formId = useId();
  const changed = JSON.stringify(form) !== JSON.stringify(initial) || (isNew && Boolean(initial.title));
  useEffect(() => {
    registerDirty?.(formId, changed);
    return () => registerDirty?.(formId, false);
  }, [changed, formId, registerDirty]);
  useEffect(() => {
    function preventExit(event) { if (changed) { event.preventDefault(); event.returnValue = ""; } }
    window.addEventListener("beforeunload", preventExit);
    return () => window.removeEventListener("beforeunload", preventExit);
  }, [changed]);
  function update(name, value) { setForm(current => ({ ...current, [name]: value })); }
  return <form className={vendorClasses(className)} data-dirty={changed} aria-busy={Boolean(busy || uploading)} onSubmit={event => { event.preventDefault(); if (!disabled && !busy && !uploading) onSave(form); }}>
    <fieldset disabled={disabled || busy} className={vendorClasses("vm-fields")}>
      {fields.map(field => field.type === "image" ?
        <ImageField key={field.name} label={field.label} value={form[field.name]} onChange={value => update(field.name, value)} disabled={disabled || busy} onBusy={value => setUploading(count => Math.max(0, count + (value ? 1 : -1)))} /> :
        <Field key={field.name} {...field} value={form[field.name]} onChange={value => update(field.name, value)} />)}
      {children?.(form, update, value => setUploading(count => Math.max(0, count + (value ? 1 : -1))))}
    </fieldset>
    <div className={vendorClasses("vm-form-footer")}><button className={vendorClasses("vm-button")} disabled={disabled || busy || uploading || (!changed && !isNew)}>{busy ? <LoaderCircle size={15} className={vendorClasses("vm-saving-spinner")} aria-hidden="true" /> : <Save size={15} aria-hidden="true" />}{t(busy ? "Saving…" : label)}</button>
      <button type="button" className={vendorClasses("vm-button vm-secondary")} disabled={busy || uploading || (!onCancel && !changed)} onClick={async () => { if (onCancel) await onCancel(); else if (await confirmDiscardChanges(t)) setForm(initial); }}>{t(onCancel ? "Cancel" : "Discard changes")}</button>
    </div>
  </form>;
}
export function WeekDays({ value = [], onChange, disabled }) {
  const { t } = useTranslation("adminVendorManagement");
  return <div className={vendorClasses("vm-days")}>{DAYS.map(day => <label key={day}><input type="checkbox" disabled={disabled} checked={value.includes(day)} onChange={event => onChange(event.target.checked ? [...value, day] : value.filter(item => item !== day))} />{t(day)}</label>)}</div>;
}
export function TimeSlots({ value = [], onChange, disabled }) {
  const { t } = useTranslation("adminVendorManagement");
  return <div className={vendorClasses("vm-wide vm-stack")}>
    {value.map((slot, index) => <div className={vendorClasses("vm-slot")} key={index}>
      <Field label="Day" value={slot.day} options={DAYS.map(day => ({ value: day, label: day }))} disabled={disabled} onChange={day => onChange(value.map((item, i) => i === index ? { ...item, day } : item))} />
      <Field label="Start time" type="time" required value={slot.start} disabled={disabled} onChange={start => onChange(value.map((item, i) => i === index ? { ...item, start } : item))} />
      <Field label="End time" type="time" required value={slot.end} disabled={disabled} onChange={end => onChange(value.map((item, i) => i === index ? { ...item, end } : item))} />
      <button className={vendorClasses("vm-icon")} type="button" disabled={disabled} aria-label={t("Remove time slot")} onClick={() => onChange(value.filter((_, i) => i !== index))}><Trash2 size={18} /></button>
    </div>)}
    <button className={vendorClasses("vm-button vm-secondary")} type="button" disabled={disabled} onClick={() => onChange([...value, { day: "monday", start: "09:00", end: "17:00" }])}><Plus size={16} />{t("Add time slot")}</button>
  </div>;
}
export function Pagination({ page, info, busy, onPrevious, onNext }) {
  const { t } = useTranslation("adminVendorManagement");
  return <div className={vendorClasses("vm-pagination")}><span>{t("Page")} {page}{info?.totalPages ? " / " + info.totalPages : ""}</span>
    <button className={vendorClasses("vm-button vm-secondary")} disabled={busy || page <= 1} onClick={onPrevious}>{t("Previous")}</button>
    <button className={vendorClasses("vm-button vm-secondary")} disabled={busy || !info?.hasNextPage} onClick={onNext}>{t("Next")}</button>
  </div>;
}
export function Modal({ title, onClose, children, busy }) {
  const ref = useRef(null);
  const headingId = useId();
  const { t } = useTranslation("adminVendorManagement");
  useEffect(() => {
    const previous = document.activeElement;
    const dialog = ref.current;
    dialog.showModal();
    return () => { dialog.close(); previous?.focus?.(); };
  }, []);
  return <dialog ref={ref} className={vendorClasses("vm-modal")} aria-labelledby={headingId} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <div className={vendorClasses("vm-modal-header")}><h2 id={headingId}>{title}</h2><button className={vendorClasses("vm-icon")} disabled={busy} onClick={onClose} aria-label={t("Close")}><X /></button></div>
    {children}
  </dialog>;
}
