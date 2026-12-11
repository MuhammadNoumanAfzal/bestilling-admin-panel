import { useState } from "react";
import { ag, useAgreementLanguage, agreementDate } from "./agreementTranslations.js";
import AgreementTables from "./AgreementTables";
import {

  Download,
  RefreshCw,
  Copy,
  Check,
  ShieldCheck,
  FileText,
  Clock,
  AlertTriangle,
  Building2,

} from "lucide-react";
import { statusLabel } from "./agreementModel";

export const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-[12px] bg-gradient-to-r from-[#cf6e38] to-[#d96834] hover:from-[#b85a29] hover:to-[#c25827] px-4 py-2.5 text-[13px] font-bold text-white shadow-[0_4px_14px_rgba(207,110,56,0.25)] transition hover:shadow-[0_6px_20px_rgba(207,110,56,0.35)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer";

export const inputClass =
  "mt-1 w-full rounded-[12px] border border-[#e5dcd3] bg-white px-3.5 py-2.5 text-[13px] text-[#231913] outline-none transition placeholder:text-[#a89d93] focus:border-[#cf6e38] focus:ring-3 focus:ring-[#cf6e38]/15";

export function StatusBadge({ status, className = "" }) {
  useAgreementLanguage();
  const label = statusLabel(status);
  const config = {
    ACTIVE: {
      bg: "border-[#dbe9df] bg-[#eef8f1] text-[#287946]",
      dot: "bg-[#287946]",
    },
    PENDING_APPROVAL: {
      bg: "border-[#f0d8c4] bg-[#fff4ec] text-[#c75f2e]",
      dot: "bg-[#cf6e38] animate-pulse",
    },
    PENDING_SIGNATURE: {
      bg: "border-[#f0d8c4] bg-[#fff4ec] text-[#c75f2e]",
      dot: "bg-[#cf6e38] animate-pulse",
    },
    REJECTED: {
      bg: "border-[#f0c9c4] bg-[#fff3f1] text-[#bf4335]",
      dot: "bg-[#bf4335]",
    },
    REVOKED: {
      bg: "border-[#f0c9c4] bg-[#fff3f1] text-[#bf4335]",
      dot: "bg-[#bf4335]",
    },
    SUPERSEDED: {
      bg: "border-[#e5ded6] bg-[#f7f4f1] text-[#786c63]",
      dot: "bg-[#786c63]",
    },
  };
  const current = config[status] || {
    bg: "border-[#ecdacb] bg-white text-[#786c63]",
    dot: "bg-[#786c63]",
  };

  return (
    <span
      className={`inline-flex w-max shrink-0 items-center whitespace-nowrap gap-1.5 rounded-full border px-3.5 py-1 text-[12px] font-bold ${current.bg} ${className}`}
    >
      <span className={`h-2 w-2 shrink-0 rounded-full ${current.dot}`} />
      {ag(label)}
    </span>
  );
}

export function ServiceNotice() {
  useAgreementLanguage();
  return (
    <div className="rounded-[18px] border border-[#f0d8c4] bg-[#fff8f3] p-6 shadow-xs">
      <div className="flex items-start gap-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#fff0e7] text-[#cf6e38] border border-[#efc5b1]">
          <AlertTriangle size={22} />
        </div>
        <div className="space-y-1">
          <h2 className="text-[15px] font-semibold text-[#1f1711]">
            {ag("Vendor Agreement is not available yet")}
          </h2>
          <p className="text-[13px] leading-relaxed text-[#6f645d]">
            {ag(
              "GoCatering is setting up the agreement service. Your contract, signing link and approval status will appear here when it is ready. No agreement has been signed through this page."
            )}
          </p>
          <a
            className="inline-flex items-center gap-1 pt-2 text-[13px] font-bold text-[#cf6e38] hover:underline cursor-pointer"
            href="mailto:support@gocatering.no"
          >
            {ag("Contact GoCatering")} &rarr;
          </a>
        </div>
      </div>
    </div>
  );
}

export function ErrorNotice({ message, retry }) {
  useAgreementLanguage();
  return (
    <div
      role="alert"
      className="rounded-[16px] border border-[#f0c9c4] bg-[#fff5f3] p-4 text-[13px] text-[#bf4335] shadow-xs"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[#bf4335]" />
          <p className="font-semibold leading-relaxed">{ag(message)}</p>
        </div>
        {retry && (
          <button
            type="button"
            onClick={retry}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-[10px] bg-white px-3 py-1.5 text-[12px] font-bold text-[#bf4335] shadow-xs border border-[#f0c9c4] hover:bg-[#ffece8] transition cursor-pointer"
          >
            <RefreshCw size={12} />
            {ag("Try again")}
          </button>
        )}
      </div>
    </div>
  );
}

export function AgreementHeader({ agreement, title = ag("Vendor Agreement") }) {
  useAgreementLanguage();
  const [copiedOrg, setCopiedOrg] = useState(false);

  const handleCopyOrg = async () => {
    if (!agreement?.organisationNumber) return;
    try {
      await navigator.clipboard.writeText(agreement.organisationNumber.replace(/\s/g, ""));
      setCopiedOrg(true);
      setTimeout(() => setCopiedOrg(false), 2000);
    } catch {
      // fallback
    }
  };

  return (
    <header className="relative overflow-hidden rounded-[20px] border border-[#ecdacb] bg-gradient-to-br from-white via-[#fffdfa] to-[#fff6ee] p-6 sm:p-7 shadow-[0_10px_32px_rgba(53,34,20,0.06)]">

      <div className="flex flex-col gap-4">
        {/* Top Badges & Status */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#efc5b1] bg-[#fff4ec] px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#cf6e38]">

            <span>{ag("GoCatering agreements")}</span>
          </div>
          {agreement && <StatusBadge status={agreement.status} />}
        </div>

        {/* Title & Description */}
        <div className="space-y-1.5">
          <h1 className="text-[26px] sm:text-[34px] font-semibold tracking-[-0.035em] text-[#18120f]">
            {title}
          </h1>
          <p className="text-[14px] leading-relaxed text-[#6f645d]">
            {ag("Read, sign and keep track of your agreement in one place.")}
          </p>
        </div>

        {/* Metadata Chips in Orange Contrast Theme */}
        {agreement && (
          <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-[#f0e4da]">
            {agreement.organisationNumber && (
              <button
                type="button"
                onClick={handleCopyOrg}
                title={ag("Copy organisation number")}
                className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#ecdacb] bg-white px-3 py-1.5 text-[12px] font-bold text-[#54463c] shadow-xs transition hover:border-[#cf6e38] hover:bg-[#fff9f5] hover:text-[#cf6e38] cursor-pointer"
              >
                <Building2 size={13} className="text-[#cf6e38]" />
                <span>{ag("Org. no.")}: {agreement.organisationNumber}</span>
                {copiedOrg ? (
                  <Check size={13} className="text-[#287946]" />
                ) : (
                  <Copy size={13} className="text-[#a4988f]" />
                )}
              </button>
            )}

            {agreement.version && (
              <span className="inline-flex items-center gap-1 rounded-[10px] border border-[#efc5b1] bg-[#fff4ec] px-3 py-1.5 text-[12px] font-bold text-[#cf6e38]">
                <FileText size={13} />
                <span>{ag("Version")} {agreement.version}</span>
              </span>
            )}

            {agreement.revision != null && (
              <span className="inline-flex items-center gap-1 rounded-[10px] border border-[#ecdacb] bg-white px-3 py-1.5 text-[12px] font-bold text-[#786c63]">
                <span>Rev #{agreement.revision}</span>
              </span>
            )}

            {agreement.sentAt && (
              <span className="inline-flex items-center gap-1 rounded-[10px] border border-[#ecdacb] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#786c63]">
                <Clock size={13} className="text-[#a4988f]" />
                <span>{agreementDate(agreement.sentAt)}</span>
              </span>
            )}
          </div>
        )}
      </div>
    </header>
  );
}

export function DocumentButton({
  children = ag("Download PDF"),
  onClick,
  disabled,
  filled = false,
}) {
  useAgreementLanguage();

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex w-full items-center justify-center gap-2 rounded-[12px] px-4 py-2.5 text-[13px] font-bold transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${
        filled
          ? "bg-gradient-to-r from-[#cf6e38] to-[#d96834] text-white hover:from-[#b85a29] hover:to-[#c25827] shadow-[0_4px_12px_rgba(207,110,56,0.22)]"
          : "border border-[#ecdacb] bg-white text-[#cf6e38] hover:border-[#cf6e38] hover:bg-[#fff9f5] shadow-xs"
      }`}
    >
      <Download size={15} />
      <span>{children}</span>
    </button>
  );
}

export function AgreementText({ agreement }) {
  useAgreementLanguage();
  return (
    <article className="overflow-hidden rounded-[20px] border border-[#ecdacb] bg-white shadow-[0_8px_24px_rgba(55,31,13,0.04)]">
      {/* Contract Reader Document Header Banner in Orange Theme */}
      <div className="border-b border-[#f0e4da] bg-gradient-to-r from-[#fff7f0] via-[#fffbf8] to-[#fff5ed] px-6 py-5 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#fff0e7] text-[#cf6e38] border border-[#efc5b1]">
              <FileText size={20} />
            </span>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#cf6e38]">
                {ag("Vendor Onboarding Service Agreement")}
              </p>
              <h2 className="text-[18px] sm:text-[21px] font-semibold tracking-[-0.03em] text-[#18120f]">
                {agreement.title || ag("Vendor Agreement")}
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-[#efc5b1] bg-[#fff4ec] px-3 py-1 text-[11px] font-bold text-[#cf6e38]">
              {ag("Version")} {agreement.version}
            </span>
            {agreement.bodySections?.length ? (
              <span className="rounded-full border border-[#ecdacb] bg-white px-3 py-1 text-[11px] font-bold text-[#786c63]">
                {agreement.bodySections.length} {ag("Clauses")}
              </span>
            ) : null}
          </div>
        </div>

        <p className="mt-2 text-[13px] text-[#6f645d]">
          <span className="font-bold text-[#18120f]">{agreement.companyName}</span>
          {" " + ag("/ Org. no.") + " "}
          <span className="font-mono font-bold text-[#cf6e38]">{agreement.organisationNumber}</span>
        </p>
      </div>

      {/* Clauses Body */}
      <div className="p-6 sm:p-8 space-y-4">
        {agreement.bodySections?.length ? (
          agreement.bodySections.map((section, i) => (
            <section
              key={i}
              className="group rounded-[16px] border border-[#eee5dc] bg-white p-5 shadow-xs transition duration-150 hover:border-[#cf6e38]/50 hover:bg-[#fffdfa]"
            >
              <div className="flex items-start gap-3.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#cf6e38] to-[#d96834] text-[13px] font-black text-white shadow-xs">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[15px] font-semibold leading-tight text-[#18120f]">
                    {section.heading}
                  </h3>
                  <div className="mt-3 space-y-3">
                    {section.paragraphs.map((text, j) => (
                      <p
                        key={j}
                        className="whitespace-pre-line break-words text-sm leading-7 text-[#75685d]"
                      >
                        {formatClauseParagraph(text)}
                      </p>
                    ))}
                    <AgreementTables tables={section.tables} />
                  </div>
                </div>
              </div>
            </section>
          ))
        ) : (
          <div className="rounded-[14px] border border-[#f0c9c4] bg-[#fff5f3] p-5 text-[13px] font-semibold text-[#bf4335]">
            {ag("Contract text is unavailable. Download the PDF to review it before signing.")}
          </div>
        )}

        {/* Legal Regulatory Notice Seal in Warm Orange/Cream Theme */}
        <div className="mt-8 flex items-center gap-3 rounded-[16px] border border-[#ecdacb] bg-[#fff9f5] p-4 text-[12px] text-[#786c63]">
          <ShieldCheck size={22} className="shrink-0 text-[#cf6e38]" />
          <p className="font-medium leading-relaxed">
            Governed under Norwegian Law (Lov om elektroniske tillitstjenester). Signed documents are verified with cryptographic SHA-256 hash proofs and platform audit trail logging.
          </p>
        </div>
      </div>
    </article>
  );
}

function formatClauseParagraph(text) {
  if (typeof text !== "string") return text;
  const match = text.match(/^(\d+\.\d+\s+(?:[A-ZÆØÅ][^.:\n]{2,65}\.)?|\d+\.\d+|\([a-z]\)(?=\s)|[A-E]\.\s+[^\n.]+|“[^”]+”)\s*/);
  if (!match) return text;
  return <><strong className="font-semibold text-[#2d241e]">{match[1]}</strong>{text.slice(match[1].length)}</>;
}

export function AgreementTimeline({ agreement }) {
  useAgreementLanguage();
  const events = agreement.events || [];

  return (
    <section className="overflow-hidden rounded-[20px] border border-[#ecdacb] bg-white p-6 shadow-[0_8px_24px_rgba(55,31,13,0.04)]">
      <div className="flex items-center gap-3 pb-4 border-b border-[#f0e4da]">
        <div className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-[#fff0e7] text-[#cf6e38] border border-[#efc5b1]">
          <Clock size={18} />
        </div>
        <div>
          <h2 className="text-[16px] font-semibold text-[#18120f]">
            {ag("Agreement progress")}
          </h2>
          <p className="text-[12px] font-semibold text-[#cf6e38]">
            {ag("Audit Trail & History")}
          </p>
        </div>
      </div>

      {events.length ? (
        <div className="relative mt-6 pl-7 before:absolute before:left-3.5 before:top-3 before:bottom-3 before:w-[2px] before:bg-[#ecdacb]">
          <ol className="space-y-4">
            {events.map((event, idx) => (
              <li
                key={event.id}
                className="relative flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-[#f0e4da] bg-[#fffbf8] p-3.5 transition hover:bg-white hover:border-[#cf6e38]/50"
              >
                {/* Node icon */}
                <span className="absolute -left-[30px] top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-[#cf6e38] to-[#d96834] text-white text-[10px] font-bold shadow-xs">
                  {idx + 1}
                </span>
                <div className="pr-4">
                  <span className="text-[13px] font-bold text-[#18120f]">
                    {event.label}
                  </span>
                </div>
                <time className="shrink-0 rounded-md border border-[#ecdacb] bg-white px-2.5 py-1 text-[11px] font-bold text-[#786c63]">
                  {agreementDate(event.createdAt)}
                </time>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <p className="mt-4 text-[13px] text-[#786c63] font-medium">
          No audit events recorded yet.
        </p>
      )}
    </section>
  );
}
