import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { managementApi as api } from "./api.js";
import { Field, Notice, Pagination } from "./components.jsx";

export function ActivityLog({ vendorId, revision, allowed }) {
  const { t, i18n } = useTranslation("adminVendorManagement");
  const [state, setState] = useState({ loading: true, data: [], error: "" });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    let active = true;
    if (allowed) api.activity(vendorId).then(data => { if (active) setState({ data, loading: false, error: "" }); })
      .catch(error => { if (active) setState({ data: [], loading: false, error: error.message }); });
    return () => { active = false; };
  }, [vendorId, revision, allowed]);
  if (!allowed) return <Notice>{t("You do not have access to vendor activity.")}</Notice>;
  const rows = [...state.data].sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))
    .filter(row => [row.action, row.note, row.actor?.fullName].some(value => String(value || "").toLowerCase().includes(search.toLowerCase())));
  const safePage = Math.min(page, Math.max(1, Math.ceil(rows.length / 20)));
  return <div className="vm-stack"><h2>{t("Activity log")}</h2>
    <p>{t("Changes and administrator details recorded by the server.")}</p>
    <Field label="Search activity" value={search} onChange={value => { setSearch(value); setPage(1); }} />
    {state.loading ? <p role="status">{t("Loading…")}</p> : null}
    {state.error ? <Notice error>{state.error}</Notice> : null}
    {!state.loading && !state.error && !rows.length ? <p className="vm-empty">{t("No activity recorded.")}</p> : null}
    <ol className="vm-activity">{rows.slice((safePage - 1) * 20, safePage * 20).map(row => {
      const date = new Date(row.createdAt);
      return <li key={row.id}><div><strong>{t(row.action)}</strong><span>{row.actor?.fullName || t("System")}</span></div>
        <time dateTime={row.createdAt}>{Number.isNaN(date.getTime()) ? "—" : date.toLocaleString(i18n.language === "nb" ? "nb-NO" : "en-GB")}</time>
        {row.note ? <p>{row.note}</p> : null}{row.status ? <span className="vm-badge">{t(row.status)}</span> : null}
      </li>;
    })}</ol>
    <Pagination page={safePage} info={{ totalPages: Math.max(1, Math.ceil(rows.length / 20)), hasNextPage: safePage * 20 < rows.length }} busy={state.loading} onPrevious={() => setPage(safePage - 1)} onNext={() => setPage(safePage + 1)} />
  </div>;
}
