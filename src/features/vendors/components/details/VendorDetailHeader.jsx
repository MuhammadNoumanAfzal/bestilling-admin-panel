import { getVendorDetailPath } from "../../utils/vendorRoutes.js";
import { vt, useVendorLanguage, vendorDate } from "../../utils/vendorTranslation.js";
import { ArrowLeft, Calendar, Check, Copy, MapPin, UserRound, Store, Settings2, ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

function getStatusBadgeClass(status) {
  switch (`${status ?? ""}`.trim()) {
    case "Rejected":
      return "border-[#f0c9c4] bg-[#fff3f1] text-[#bf4335]";
    case "Pending Approval":
      return "border-[#f0ddbe] bg-[#fff7e9] text-[#9a5c1d]";
    case "Changes Requested":
      return "border-[#f0d8c4] bg-[#fff6ef] text-[#bf6739]";
    case "Suspended":
      return "border-[#e7d5d2] bg-[#f7f1f1] text-[#8f4d4d]";
    case "Deactivated":
      return "border-[#ddd8d4] bg-[#f5f3f1] text-[#6c625c]";
    case "Active":
      return "border-[#dbe9df] bg-[#eef8f1] text-[#287946]";
    default:
      return "border-[#eadfd6] bg-white text-[#6f645d]";
  }
}

export default function VendorDetailHeader({
  vendor,
  sections = [],
  activeSection = "overview",
  onSectionChange,
}) {
  useVendorLanguage();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const [imgError, setImgError] = useState(false);

  async function handleCopyId() {
    try {
      await navigator.clipboard.writeText(vendor.id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch { /* Clipboard access can be denied by the browser. */ }
  }

  return (
    <section className="overflow-hidden rounded-[18px] border border-[#ddd6cf] bg-gradient-to-br from-white via-[#fffdfa] to-[#fff7f0] shadow-[0_10px_32px_rgba(53,34,20,0.06)]">
      <div className="px-5 py-5 sm:px-6 sm:py-6">
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#cf6e38] transition hover:underline"
              onClick={() => navigate("/vendors")}
              type="button"
            >
              <ArrowLeft size={16} />{vt("Vendor management")}</button>

            <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
              <button className="inline-flex min-h-10 items-center justify-center rounded-[10px] border border-[#eadfd6] bg-white px-4 py-2 text-[13px] font-semibold text-[#78675c] transition hover:border-[#dfbda9] hover:bg-[#fff8f3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cf6e38]" onClick={() => navigate("/vendors")} type="button">
                {vt(vendor.supportContactLabel)}
              </button>
              <button type="button" className="group inline-flex min-h-10 items-center justify-center gap-2 rounded-[10px] border border-[#c65f2d] bg-[#cf6e38] px-4 py-2.5 text-[13px] font-bold text-white shadow-[0_4px_12px_rgba(207,110,56,0.16)] transition hover:bg-[#b85a29] hover:shadow-[0_6px_16px_rgba(207,110,56,0.22)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cf6e38]" onClick={() => navigate(getVendorDetailPath(vendor) + "/manage")}>
                <Settings2 size={16} aria-hidden="true" />{vt("Manage vendor")}<ArrowUpRight size={15} aria-hidden="true" className="opacity-80 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              {vendor.avatarUrl && !imgError ? (
                <img
                  alt={vendor.name}
                  className="h-[4.5rem] w-[4.5rem] rounded-[14px] object-cover shadow-[0_10px_24px_rgba(53,34,20,0.12)] sm:h-20 sm:w-20"
                  src={vendor.avatarUrl}
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="flex h-[4.5rem] w-[4.5rem] shrink-0 items-center justify-center rounded-[14px] border border-[#efc5b1] bg-[#fff4ec] text-[#d96834] shadow-[0_10px_24px_rgba(53,34,20,0.06)] sm:h-20 sm:w-20">
                  <Store size={36} />
                </div>
              )}

              <div className="space-y-2.5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-[30px] font-extrabold tracking-[-0.04em] text-[#18120f] sm:text-[38px]">
                      {vendor.name}
                    </h1>
                    {vendor.applicationStatus ? (
                      <span
                        className={`rounded-full border px-3 py-1 text-[11px] font-bold ${getStatusBadgeClass(vendor.applicationStatus)}`}
                      >{vt("Application:")}{" "}{vt(vendor.applicationStatus)}
                      </span>
                    ) : null}
                    {vendor.status ? (
                      <span
                        className={`rounded-full border px-3 py-1 text-[11px] font-bold ${getStatusBadgeClass(vendor.status)}`}
                      >{vt("Account:")}{" "}{vt(vendor.status)}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-[16px] leading-7 text-[#6f645d]">{vt("Review vendor operations, menus, orders, reviews, payouts, and compliance information in one place.")}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] font-semibold text-[#7b6f67] sm:text-[14px]">
                    <button
                      className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#f7f5f3] px-2.5 py-1 text-[#6f655e] transition hover:bg-[#efe9e4] hover:text-[#d96834]"
                      onClick={handleCopyId}
                      type="button"
                    >
                      <span>{vt("ID:")}{" "}{vendor.id}</span>
                      {copied ? <Check size={13} className="text-[#2b9e62]" /> : <Copy size={13} />}
                    </button>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin size={13} />
                      {vendor.location}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <UserRound size={13} />
                      {vendor.manager}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar size={13} />
                      {vendorDate(vendor.joinedAt || vendor.joinedLabel)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          <div className="space-y-2">
            <div className="rounded-[14px] border border-[#eadfd6] bg-white/90 p-4 shadow-[0_6px_18px_rgba(53,34,20,0.04)]">
              <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#8c8077]">{vt("Business Type")}</p>
              <p className="mt-1 text-[18px] font-extrabold text-[#18120f]">
                {vt(vendor.businessType)}
              </p>
              <p className="mt-2 text-[14px] leading-6 text-[#6f645d]">
                {vendor.legalName}
              </p>
            </div>
          </div>
          </div>
        </div>
      </div>

      <div className="border-t border-[#eadfd6] bg-white px-5 py-3 sm:px-6">
        <div className="flex flex-wrap gap-2">
          {sections.map((section) => {
            const isActive = activeSection === section.id;

            return (
              <button
                key={section.id}
                className={[
                  "inline-flex rounded-[10px] px-3.5 py-2 text-[13px] font-bold transition",
                  isActive
                    ? "bg-[#d96834] text-white"
                    : "text-[#6f645d] hover:bg-[#fff4ec] hover:text-[#cf6e38]",
                ].join(" ")}
                onClick={() => onSectionChange?.(section.id)}
                type="button"
              >
                {vt(section.label)}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
