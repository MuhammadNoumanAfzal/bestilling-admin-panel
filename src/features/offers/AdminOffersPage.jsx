import { useEffect, useState } from "react";
import { Search, Tag, RefreshCw, X } from "lucide-react";
import { executeProtectedGraphqlRequest } from "../../app/api/protectedGraphqlClient";

const ADMIN_OFFER_REQUESTS_QUERY = `
  query AdminOfferRequests($status: OfferRequestStatus, $search: String, $page: Int, $pageSize: Int) {
    adminOfferRequests(status: $status, search: $search, page: $page, pageSize: $pageSize) {
      totalCount
      pageCount
      items {
        id
        status
        createdAt
        deliveryDate
        deliveryTime
        personCount
        menuName
        customerDisplayName
        normalTotal
        targetTotal
        agreedTotal
        discountAmount
        vendor {
          id
          name
        }
      }
    }
  }
`;

const ADMIN_OFFER_REQUEST_DETAIL_QUERY = `
  query AdminOfferRequest($id: ID!) {
    adminOfferRequest(id: $id) {
      id
      status
      createdAt
      deliveryDate
      deliveryTime
      personCount
      postalCode
      menuName
      customerDisplayName
      normalTotal
      targetTotal
      agreedTotal
      discountAmount
      vendorMinimumOfferAmount
      vendor {
        id
        name
      }
      requestedItems {
        productId
        name
        quantity
        personCount
        unitPrice
        lineTotal
      }
      quote {
        revision
        totalPrice
        discountAmount
        expiresAt
      }
    }
  }
`;

const STATUS_LABELS = {
  ALL: "Alle",
  WAITING_FOR_VENDOR: "Venter på svar",
  OFFERED: "Tilbud mottatt",
  ACCEPTED: "Godtatt",
  DECLINED: "Avslått",
  CLOSED: "Lukket",
  EXPIRED: "Utløpt",
  WITHDRAWN: "Trukket tilbake",
  ORDERED: "Bestilt",
};

function formatNok(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return "—";
  return `${Math.round(num).toLocaleString("nb-NO")} kr`;
}

export default function AdminOffersPage() {
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ totalCount: 0, pageCount: 1, items: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  async function loadList(nextPage = page, nextStatus = status, nextSearch = search) {
    setLoading(true);
    setError("");
    try {
      const res = await executeProtectedGraphqlRequest({
        query: ADMIN_OFFER_REQUESTS_QUERY,
        variables: {
          status: nextStatus === "ALL" ? null : nextStatus,
          search: nextSearch.trim() || null,
          page: nextPage,
          pageSize: 20,
        },
      });
      setData(res?.adminOfferRequests || { totalCount: 0, pageCount: 1, items: [] });
    } catch (err) {
      setError(err?.message || "Could not load offer requests.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadList(page, status, search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, status]);

  async function openDetail(id) {
    setDetailLoading(true);
    try {
      const res = await executeProtectedGraphqlRequest({
        query: ADMIN_OFFER_REQUEST_DETAIL_QUERY,
        variables: { id },
      });
      setSelected(res?.adminOfferRequest || null);
    } catch {
      setSelected(null);
    } finally {
      setDetailLoading(false);
    }
  }

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-[12px] border border-[#f2d6c4] bg-[#fff3eb] text-[#cf6e38]">
            <Tag size={18} />
          </span>
          <div>
            <h1 className="text-[24px] font-bold text-[#14100d]">Offer Requests</h1>
            <p className="text-[13px] text-[#3a3029]">
              Monitor all customer-vendor offer requests ({data.totalCount} total)
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => loadList(page, status, search)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-[12px] bg-[#cf6e38] px-4 py-2.5 text-[13px] font-bold text-white transition hover:bg-[#b95d2b]"
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </header>

      <div className="flex flex-wrap items-center gap-3 rounded-[18px] border border-[#e6dad0] bg-white p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6b5d53]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                setPage(1);
                loadList(1, status, search);
              }
            }}
            placeholder="Search vendor, customer, or menu..."
            className="w-full rounded-[10px] border border-[#dfd4cb] py-2 pl-9 pr-3 text-[13.5px] text-[#14100d] outline-none focus:border-[#cf6e38]"
          />
        </div>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="cursor-pointer rounded-[10px] border border-[#dfd4cb] bg-white px-3 py-2 text-[13.5px] font-semibold text-[#14100d] outline-none focus:border-[#cf6e38]"
        >
          {Object.entries(STATUS_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            setPage(1);
            loadList(1, status, search);
          }}
          className="cursor-pointer rounded-[10px] border border-[#e6dad0] bg-[#faf7f4] px-4 py-2 text-[13px] font-bold text-[#14100d] transition hover:border-[#cf6e38] hover:text-[#cf6e38]"
        >
          Search
        </button>
      </div>

      {error ? (
        <div className="rounded-[14px] border border-[#f2cccc] bg-[#fff2f2] px-4 py-3 text-[13.5px] font-medium text-[#b83636]">
          {error}
        </div>
      ) : null}

      <div className="overflow-hidden rounded-[18px] border border-[#e6dad0] bg-white shadow-[0_8px_22px_rgba(55,31,13,0.04)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13.5px]">
            <thead className="border-b border-[#efe6de] bg-[#fffaf6] text-[11px] font-bold uppercase tracking-[0.1em] text-[#2f2722]">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Delivery</th>
                <th className="px-4 py-3">Normal / Target / Agreed</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2ebe5]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#5c5047]">
                    Loading offer requests...
                  </td>
                </tr>
              ) : data.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#5c5047]">
                    No offer requests found.
                  </td>
                </tr>
              ) : (
                data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-[#fffaf6]">
                    <td className="px-4 py-3 font-bold text-[#14100d]">#{item.id}</td>
                    <td className="px-4 py-3 font-semibold text-[#14100d]">{item.vendor?.name || "—"}</td>
                    <td className="px-4 py-3 text-[#2f2722]">{item.customerDisplayName || "—"}</td>
                    <td className="px-4 py-3 text-[#2f2722]">
                      {item.deliveryDate || "—"} {item.deliveryTime || ""}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[#14100d]">
                      {formatNok(item.normalTotal)} / {formatNok(item.targetTotal)} /{" "}
                      <strong className="text-[#cf6e38]">{formatNok(item.agreedTotal)}</strong>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full border border-[#f2d6c4] bg-[#fff3eb] px-2.5 py-0.5 text-[11.5px] font-bold text-[#b85a2a]">
                        {STATUS_LABELS[item.status] || item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openDetail(item.id)}
                        className="cursor-pointer rounded-[8px] border border-[#e6dad0] bg-white px-3 py-1.5 text-[12px] font-bold text-[#cf6e38] transition hover:bg-[#fff3eb]"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected || detailLoading ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 py-6">
          <div className="relative max-h-[85vh] w-full max-w-[580px] overflow-y-auto rounded-[20px] border border-[#eadfd6] bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="absolute right-4 top-4 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#ebe0d6] bg-[#faf7f4] text-[#14100d] hover:text-[#cf6e38]"
            >
              <X size={16} />
            </button>
            {detailLoading ? (
              <p className="py-8 text-center text-[#3a3029]">Loading details...</p>
            ) : (
              <div className="space-y-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#cf6e38]">
                    Offer Request #{selected.id}
                  </p>
                  <h2 className="mt-1 text-[20px] font-bold text-[#14100d]">
                    {selected.vendor?.name} — {selected.customerDisplayName}
                  </h2>
                </div>
                <div className="grid grid-cols-3 gap-3 rounded-[14px] border border-[#efe6de] bg-[#faf7f4] p-3.5 text-[13px]">
                  <div>
                    <p className="text-[11px] font-bold uppercase text-[#3a3029]">Normal Total</p>
                    <p className="mt-1 font-bold text-[#14100d]">{formatNok(selected.normalTotal)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase text-[#3a3029]">Target Total</p>
                    <p className="mt-1 font-bold text-[#14100d]">{formatNok(selected.targetTotal)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase text-[#3a3029]">Agreed / Quote</p>
                    <p className="mt-1 font-bold text-[#cf6e38]">
                      {formatNok(selected.agreedTotal || selected.quote?.totalPrice)}
                    </p>
                  </div>
                </div>
                {Array.isArray(selected.requestedItems) && selected.requestedItems.length > 0 ? (
                  <div>
                    <p className="mb-2 text-[12px] font-bold uppercase tracking-[0.1em] text-[#2f2722]">
                      Requested Menus
                    </p>
                    <ul className="divide-y divide-[#efe6de] rounded-[14px] border border-[#efe6de] bg-white px-3.5 py-1 text-[13px]">
                      {selected.requestedItems.map((ri, idx) => (
                        <li key={idx} className="flex items-center justify-between py-2">
                          <div>
                            <p className="font-semibold text-[#14100d]">{ri.name}</p>
                            <p className="text-[12px] text-[#5c5047]">
                              {ri.personCount} guests × {formatNok(ri.unitPrice)}
                            </p>
                          </div>
                          <strong className="tabular-nums text-[#14100d]">{formatNok(ri.lineTotal)}</strong>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
