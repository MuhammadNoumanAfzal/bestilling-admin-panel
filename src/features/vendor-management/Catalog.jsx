import { vendorClasses } from "./vendorStyles.js";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Copy, ImageIcon, Pencil, Plus, Trash2 } from "lucide-react";
import { managementApi as api } from "./api.js";
import { catalogInput, catalogSections, imageUrl } from "./model.js";
import { Notice } from "./components.jsx";
import { confirmDiscardChanges, showManagementError } from "./alerts.js";
import CatalogEditor from "./CatalogEditor.jsx";

export default function Catalog({ vendorId, kind, allowed, productsAllowed = allowed, features, options, revision, busy, perform }) {
  const { t } = useTranslation("adminVendorManagement");
  const [result, setResult] = useState(null);
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("latest");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const sequence = useRef(0);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    let active = true;
    const current = ++sequence.current;
    const timer = setTimeout(() => { if (active) { setLoading(true); setError(""); } }, 0);
    (async () => {
      const items = [];
      let page = 1, after = null, more = true;
      const seen = new Set();
      while (more && active) {
        const data = kind === "menus" ? await api.menus(vendorId, page) : await api.products(vendorId, after);
        items.push(...data.items);
        more = Boolean(data.pageInfo?.hasNextPage);
        if (kind === "products" && more) {
          const cursor = data.pageInfo.endCursor;
          if (!cursor || seen.has(cursor)) throw new Error("Product pagination did not advance.");
          seen.add(cursor); after = cursor;
        }
        page++;
      }
      if (kind === "menus" && active) {
        let cursor = null, moreProducts = true;
        const seenProducts = new Set();
        while (moreProducts && active) {
          const data = await api.products(vendorId, cursor);
          items.push(...data.items);
          moreProducts = Boolean(data.pageInfo?.hasNextPage);
          if (moreProducts) {
            if (!data.pageInfo.endCursor || seenProducts.has(data.pageInfo.endCursor)) throw new Error("Product pagination did not advance.");
            cursor = data.pageInfo.endCursor; seenProducts.add(cursor);
          }
        }
      }
      return { items };
    })()
      .then(data => { if (active && current === sequence.current) setResult(data); })
      .catch(err => { if (active) setError(err.message); })
      .finally(() => { clearTimeout(timer); if (active) setLoading(false); });
    return () => { active = false; clearTimeout(timer); };
  }, [vendorId, kind, revision]);
  async function edit(row, duplicate = false) {
    setError(""); setLoading(true);
    try { const item = await api.detail(row.id, vendorId); if (alive.current) setEditing(duplicate ? { ...item, id: undefined, title: item.title + " (copy)", menuStatus: "draft", menuItems: (item.menuItems || []).map(dish => ({ ...dish, id: undefined })) } : item); }
    catch (err) { if (alive.current) { setError(err.message); void showManagementError(t, err, "Unable to load item"); } }
    finally { if (alive.current) setLoading(false); }
  }
  async function save(form) {
    const success = await perform(async reason => {
      const editKind = editing.productType === "add-on" ? "products" : kind;
      const input = catalogInput(form, vendorId, editKind);
      let attachments;
      if (form.coverUrl !== (editing.coverImage?.fileUrl || "") || (!editing.id && form.coverUrl)) {
        const gallery = (editing.attachments?.edges || []).map(edge => edge.node).filter(asset => !asset.isCover);
        attachments = [...gallery, ...(form.coverUrl ? [{ fileUrl: imageUrl(form.coverUrl), isCover: true }] : [])];
      }
      if (editKind === "menus" && features.mutations.vendorMenuMutation?.includes("vendorId")) {
        const dishes = form.menuItems.map((dish, index) => ({
          ...(dish.id ? { id: dish.id } : {}), title: dish.title.trim(), description: dish.description || "",
          allergens: (dish.allergens || []).map(value => typeof value === "object" ? value.name : value), order: index + 1,
          ...(dish.imageUrl ? { imageUrl: imageUrl(dish.imageUrl), fileId: dish.fileId } : {}),
        }));
        if (dishes.some(dish => !dish.title)) throw new Error(t("Every dish needs a title."));
        return api.saveMenu(input, attachments, dishes, features, reason);
      }
      return api.saveProduct(input, attachments, features, reason);
    }, null, true);
    if (success && alive.current) setEditing(null);
  }
  async function publish(row) {
    await perform(async reason => {
      const item = await api.detail(row.id, vendorId);
      return api.saveProduct({ id: item.id, vendor: vendorId, menuStatus: item.menuStatus === "active" ? "paused" : "active" }, undefined, features, reason);
    }, t(String(row.status || row.menuStatus).toLowerCase() === "active" ? "Pause this item?" : "Publish this item?"), true);
  }
  const fullMenu = Boolean(features.mutations.vendorMenuMutation?.includes("vendorId"));
  async function closeEditor() { if (!busy && await confirmDiscardChanges(t) && alive.current) setEditing(null); }
  const editKind = editing?.productType === "add-on" ? "products" : kind;
  if (editing) return <CatalogEditor key={editing.id || editing.addOnType || "new"} item={editing} kind={editKind} options={options} disabled={!(editKind === "products" ? productsAllowed : allowed)} fullMenu={fullMenu} busy={busy} onSave={save} onClose={closeEditor} />;
  const rows = [...(result?.items || [])];
  if (sort === "title") rows.sort((a, b) => String(a.title || a.name).localeCompare(String(b.title || b.name)));
  if (sort === "price") rows.sort((a, b) => Number(a.price?.amount ?? a.priceWithTax ?? 0) - Number(b.price?.amount ?? b.priceWithTax ?? 0));
  if (sort === "oldest") rows.reverse();
  const sections = catalogSections(rows, kind, filter);
  const statusLabel = ({active:"Active",draft:"Draft",paused:"Paused"})[filter];
  return <div className={vendorClasses("vm-stack")}>
    <div className={vendorClasses("vm-section-header vm-catalog-header")}><div><h2>{t(kind === "menus" ? "Menu Management" : "Products")}</h2><p>{t("Manage your catering packages and seasonal offerings.")}</p></div>
      <div className={vendorClasses("vm-actions")}><button className={vendorClasses("vm-button vm-outline-accent")} disabled={!productsAllowed || busy || loading} onClick={() => setEditing({ productType: "add-on", addOnType: "INDEPENDENT" })}>{t("Create Single Product")}</button><button className={vendorClasses("vm-button vm-outline-accent")} disabled={!productsAllowed || busy || loading} onClick={() => setEditing({ productType: "add-on", addOnType: "DEPENDENT" })}><Plus size={16} />{t("Create Add-ons")}</button>{kind === "menus" ? <button className={vendorClasses("vm-button")} disabled={!allowed || busy || loading} onClick={() => setEditing({})}><Plus size={16} />{t("Create new menu")}</button> : null}</div>
    </div>
    <div className={vendorClasses("vm-catalog-toolbar")}><div className={vendorClasses("vm-filter-tabs")} role="group" aria-label={t("Publication status")}>{[["all", "All"], ["active", "Active"], ["draft", "Draft"], ["paused", "Paused"], ["addons", "Add-ons"], ["single", "Single Products"]].map(([key, label]) => <button key={key} className={vendorClasses(filter === key ? "vm-selected" : "")} aria-pressed={filter === key} onClick={() => setFilter(key)}>{t(label)}</button>)}</div><select aria-label={t("Sort items")} value={sort} onChange={event => setSort(event.target.value)}>{[["latest", "Latest"], ["oldest", "Oldest"], ["title", "Name"], ["price", "Price"]].map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}</select></div>
    {!allowed ? <Notice>{t("You have read-only access to this section.")}</Notice> : null}
    {error ? <Notice error>{error}</Notice> : null}
    {loading ? <p role="status">{t("Loading…")}</p> : null}
    {!error && !loading ? sections.map(section => <section className={vendorClasses("vm-catalog-section vm-stack")} key={section.key}>
      <h3>{statusLabel ? t(statusLabel) + " ? " : ""}{t(section.label)}</h3>
      <div className={vendorClasses("vm-catalog-grid")}>{section.items.map(row => {
      const status = String(row.status || row.menuStatus || "draft").toLowerCase();
      const rowAllowed = row.productType === "add-on" ? productsAllowed : allowed;
      return <article className={vendorClasses("vm-offering-card")} key={row.id}>
        <div className={vendorClasses("vm-offering-image")}>
          {(row.imageUrl || row.coverImage?.fileUrl) ? <img src={row.imageUrl || row.coverImage?.fileUrl} alt={row.title || row.name} loading="lazy" referrerPolicy="no-referrer" /> : <div className={vendorClasses("vm-no-image")}><ImageIcon size={20} /><span>{t("No image")}</span></div>}
          <span className={vendorClasses("vm-badge")} data-status={status}>{t(status)}</span><span className={vendorClasses("vm-badge vm-kind-badge")}>{t(row.productType !== "add-on" && kind === "menus" ? "Menus" : row.addOnType === "INDEPENDENT" ? "Standalone product" : "Menu add-on")}</span>
        </div>
        <div className={vendorClasses("vm-offering-body")}><h3>{row.title || row.name}</h3><p>{row.description}</p>
          <strong className={vendorClasses("vm-price")}>{row.price?.formatted || row.price?.amount || row.priceWithTax || "—"}{row.pricingType === "per-person" ? " " + t("Per person") : ""}</strong>
          {row.minimumGuests ? <span className={vendorClasses("vm-guest-label")}>{t("Minimum guests")}: {row.minimumGuests}</span> : null}
          <div className={vendorClasses("vm-card-actions")}><div className={vendorClasses("vm-actions")}>
            <button className={vendorClasses("vm-card-icon")} disabled={busy || loading} onClick={() => edit(row)}><Pencil size={18} /><span>{t(rowAllowed ? "Edit" : "View")}</span></button>
            <button className={vendorClasses("vm-card-icon")} disabled={!rowAllowed || busy || loading} onClick={() => edit(row, true)}><Copy size={18} /><span>{t("Duplicate")}</span></button>
            <button className={vendorClasses("vm-card-icon vm-danger")} disabled={!rowAllowed || busy || loading}
              onClick={() => perform(reason => api.removeProduct(row.id, vendorId, features, reason), t("Delete this item? Existing orders and invoices must be preserved."), true)}><Trash2 size={18} /><span>{t("Delete item")}</span></button>
          </div>
          <button className={vendorClasses("vm-publish-toggle")} data-active={status === "active"} role="switch" aria-checked={status === "active"} aria-label={t(status === "active" ? "Pause this item?" : "Publish this item?")} disabled={!rowAllowed || busy || loading} onClick={() => publish(row)}>{t(status === "active" ? "active" : "Pause")}</button>
          </div>
        </div>
      </article>;
    })}
      {(section.key === "menus" ? allowed : productsAllowed) ? <button type="button" className={vendorClasses("vm-create-card" + (!section.items.length ? " vm-create-card-empty" : ""))} disabled={busy || loading} onClick={() => setEditing(section.create)}><span><Plus size={22} /></span><strong>{t(section.key === "menus" ? "Create new menu" : section.key === "addons" ? "Create Add-ons" : "Create Single Product")}</strong></button> : !section.items.length ? <p className={vendorClasses("vm-empty")}>{t("No items found.")}</p> : null}
      </div>
    </section>) : null}
  </div>;
}
