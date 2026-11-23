import { useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import {
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,

  ExternalLink,
  FileCheck2,
  FileLock2,
  FileText,
  Fingerprint,
  Gavel,

  LoaderCircle,
  Mail,
  MailCheck,
  PenTool,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  User,
  AlertTriangle,
  XCircle,
  Briefcase,
} from "lucide-react";

import { agreementCheckStatus } from "./agreementCheckStatus.js";
import { ag, useAgreementLanguage, agreementDate } from "./agreementTranslations.js";
import useAgreementData from "./useAgreementData";
import { agreementRequest, downloadAgreement } from "./agreementApi";
import { canReview, statusLabel } from "./agreementModel";
import {
  AgreementHeader,
  AgreementText,
  AgreementTimeline,
  DocumentButton,
  ErrorNotice,
  ServiceNotice,

  inputClass,
  buttonClass,
} from "./AgreementUi";

function OverviewCard({
  icon: Icon,
  label,
  value,
  subtext,
  valueClassName = "text-[#18120f]",
}) {
  return (
    <article className="flex flex-col justify-between gap-3.5 rounded-[18px] border border-[#eddcd0] bg-gradient-to-b from-[#fffaf6] to-white p-4.5 shadow-[0_8px_20px_rgba(55,31,13,0.05)] transition duration-200 hover:-translate-y-1 hover:border-[#cf6e38]/50 hover:shadow-[0_14px_28px_rgba(55,31,13,0.09)]">
      <div className="flex items-center justify-between">
        <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#fff0e7] text-[#cf6e38] border border-[#efc5b1] shadow-xs">
          <Icon size={19} strokeWidth={2.3} />
        </div>
      </div>
      <div className="space-y-1">
        <p className="text-[12px] font-bold uppercase tracking-wider text-[#786c63]">{label}</p>
        <p className={`text-[20px] sm:text-[23px] font-black leading-tight tracking-[-0.03em] ${valueClassName}`}>
          {value}
        </p>
        {subtext && <p className="truncate text-[11px] font-bold text-[#a76642]">{subtext}</p>}
      </div>
    </article>
  );
}

export default function ContractReviewPage() {
  useAgreementLanguage();
  const { agreementId } = useParams();
  return <Review key={agreementId} id={agreementId} />;
}

function Review({ id }) {
  useAgreementLanguage();
  const navigate = useNavigate();
  const {
    data: a,
    loading,
    error,
    refresh,
    enabled,
  } = useAgreementData("detail", { id });

  const [authority, setAuthority] = useState(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [activeAction, setActiveAction] = useState("");
  const [copiedSha, setCopiedSha] = useState(false);

  const pending = useRef(false);
  const keys = useRef({});

  async function action(callback, kind = "") {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setActiveAction(kind);
    setActionError("");
    try {
      await callback();
    } catch (e) {
      setActionError(e.message);
    } finally {
      pending.current = false;
      setBusy(false);
      setActiveAction("");
    }
  }

  async function decide(decision) {
    if (decision === "APPROVE" && (!canReview(a) || authority !== a.revision)) return;
    if (decision === "REJECT" && !reason.trim()) return;

    const intent = JSON.stringify([a.id, a.revision, decision, reason.trim()]);
    keys.current[intent] ||= crypto.randomUUID();

    await agreementRequest("review", {
      input: {
        agreementId: a.id,
        revision: a.revision,
        decision,
        confirmedSigningAuthority: decision === "APPROVE" && authority === a.revision,
        reason: decision === "REJECT" ? reason.trim() : null,
        idempotencyKey: keys.current[intent],
      },
    });

    void Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: decision === "APPROVE" ? ag("Vendor agreement approved") : ag("Agreement rejected"),
      text: ag("The approval was saved successfully."),
      showConfirmButton: false,
      showCloseButton: true,
      timer: 4000,
      timerProgressBar: true,
    });

    setAuthority(null);
    setReason("");
    setNotice(
      decision === "APPROVE"
        ? ag("Agreement accepted. Final PDF and notifications are recorded in the progress log.")
        : ag("Agreement rejected. The vendor will receive the reason.")
    );
    await refresh();
  }

  const handleCopySha = async () => {
    if (!a?.documentSha256) return;
    try {
      await navigator.clipboard.writeText(a.documentSha256);
      setCopiedSha(true);
      setTimeout(() => setCopiedSha(false), 2000);
    } catch {
      // fallback
    }
  };

  const isRegistryPassed = a?.checks?.companyFound === true;
  const isRegistryFailed = a?.checks?.companyFound === false && a?.checks?.checkedAt;

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-12">
      {/* Top Navigation & Breadcrumbs Bar in Orange Contrast Theme */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate("/contracts")}
            type="button"
            className="group inline-flex items-center gap-2 rounded-[12px] border border-[#ecdacb] bg-white px-4 py-2 text-[13px] font-bold text-[#54463c] shadow-xs transition hover:border-[#cf6e38] hover:bg-[#fff9f5] hover:text-[#cf6e38] cursor-pointer"
          >
            <ArrowLeft
              size={16}
              className="transition duration-150 group-hover:-translate-x-1 text-[#cf6e38]"
            />
            <span>{ag("Back to vendor contracts")}</span>
          </button>
          <span className="hidden text-xs text-[#d1c4b8] sm:inline">/</span>
          <span className="hidden rounded-lg border border-[#efc5b1] bg-[#fff4ec] px-2.5 py-1 text-xs font-bold text-[#cf6e38] sm:inline">
            Contract #{id}
          </span>
        </div>

        {a && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => action(refresh, "refresh")}
              disabled={busy}
              type="button"
              className="inline-flex items-center gap-1.5 rounded-[12px] border border-[#ecdacb] bg-white px-3.5 py-2 text-[12px] font-bold text-[#54463c] shadow-xs transition hover:border-[#cf6e38] hover:bg-[#fff9f5] hover:text-[#cf6e38] disabled:opacity-40 cursor-pointer"
              title={ag("Refresh checks")}
            >
              <RefreshCw
                size={14}
                className={activeAction === "refresh" ? "animate-spin text-[#cf6e38]" : "text-[#8c7f75]"}
              />
              <span>{ag("Refresh checks")}</span>
            </button>

            {a.organisationNumber && (
              <a
                target="_blank"
                rel="noopener noreferrer"
                href={`https://virksomhet.brreg.no/nb/oppslag/enheter/${encodeURIComponent(
                  a.organisationNumber.replace(/\s/g, "")
                )}`}
                className="inline-flex items-center gap-1.5 rounded-[12px] border border-[#efc5b1] bg-[#fff4ec] px-3.5 py-2 text-[12px] font-bold text-[#cf6e38] shadow-xs transition hover:bg-[#ffece0] hover:border-[#cf6e38] cursor-pointer"
              >
                <ExternalLink size={14} className="text-[#cf6e38]" />
                <span>Brønnøysund</span>
              </a>
            )}
          </div>
        )}
      </div>

      {/* Hero Header Card */}
      <AgreementHeader agreement={a} title={a?.companyName || ag("Review agreement")} />

      {!enabled ? (
        <ServiceNotice />
      ) : loading ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-[20px] border border-[#ecdacb] bg-white p-12 text-center shadow-xs">
          <LoaderCircle size={34} className="animate-spin text-[#cf6e38]" />
          <p className="text-[14px] font-bold text-[#6f645d]">{ag("Loading agreement...")}</p>
        </div>
      ) : error ? (
        <ErrorNotice message={error} retry={refresh} />
      ) : (
        a && (
          <>
            {actionError && <ErrorNotice message={actionError} />}
            {notice && (
              <div
                role="status"
                className="flex items-center gap-3 rounded-[16px] border border-[#dbe9df] bg-[#eef8f1] p-4 text-[13px] font-bold text-[#287946] shadow-xs"
              >
                <CheckCircle2 size={20} className="text-[#287946] shrink-0" />
                <p>{ag(notice)}</p>
              </div>
            )}

            {/* 4 Overview Metric / KPI Cards in Warm Orange Theme */}
            <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <OverviewCard
                icon={FileText}
                label={ag("Contract Status")}
                value={ag(statusLabel(a.status))}
                subtext={`Revision #${a.revision}`}
                valueClassName={
                  a.status === "REJECTED" || a.status === "REVOKED"
                    ? "text-[#bf4335]"
                    : a.status === "ACTIVE"
                    ? "text-[#287946]"
                    : "text-[#cf6e38]"
                }
              />

              <OverviewCard
                icon={PenTool}
                label={ag("Signing Signatory")}
                value={a.signer?.fullName || ag("Not signed")}
                subtext={a.signer?.role || (a.signedAt ? "Authorized" : ag("Not provided"))}
                valueClassName="text-[#18120f]"
              />

              <OverviewCard
                icon={Building2}
                label={ag("Company Registry")}
                value={
                  isRegistryPassed
                    ? ag("Passed")
                    : isRegistryFailed
                    ? ag("Failed")
                    : ag("Not verified")
                }
                subtext={a.checks?.verificationSource ? "Brønnøysundregistrene" : "Not checked"}
                valueClassName={
                  isRegistryPassed
                    ? "text-[#287946]"
                    : isRegistryFailed
                    ? "text-[#bf4335]"
                    : "text-[#cf6e38]"
                }
              />

              <OverviewCard
                icon={ShieldCheck}
                label={ag("SHA-256 Fingerprint")}
                value={ag(agreementCheckStatus(a, "originalDocumentIntegrityStatus"))}
                subtext={a.documentSha256 ? `${a.documentSha256.slice(0, 10)}...` : "Unavailable"}
                valueClassName={
                  agreementCheckStatus(a, "originalDocumentIntegrityStatus") === "Passed"
                    ? "text-[#287946]"
                    : "text-[#cf6e38]"
                }
              />
            </section>

            {/* Main Layout Grid */}
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_370px]">
              {/* Left Column: Signature Record + Agreement Text + Timeline */}
              <div className="min-w-0 space-y-6">
                {/* Signature Record Card in Warm Orange Theme */}
                <section className="overflow-hidden rounded-[20px] border border-[#ecdacb] bg-white p-6 shadow-[0_8px_24px_rgba(55,31,13,0.04)] sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f0e4da] pb-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#fff0e7] text-[#cf6e38] border border-[#efc5b1]">
                        <PenTool size={18} />
                      </div>
                      <div>
                        <h2 className="text-[16px] font-semibold text-[#18120f]">
                          {ag("Signature record")}
                        </h2>
                        <p className="text-[12px] font-semibold text-[#786c63]">
                          {ag("Digital Signature & Verification Record")}
                        </p>
                      </div>
                    </div>
                    {a.signedAt ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#dbe9df] bg-[#eef8f1] px-3.5 py-1 text-[11px] font-extrabold text-[#287946]">
                        <Check size={13} className="text-[#287946]" />
                        <span>Signed</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f0d8c4] bg-[#fff4ec] px-3.5 py-1 text-[11px] font-extrabold text-[#c75f2e]">
                        <Clock size={13} className="text-[#cf6e38]" />
                        <span>{ag("Not signed")}</span>
                      </span>
                    )}
                  </div>

                  {/* 4 Fact Tiles in Warm Orange Contrast Theme */}
                  <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
                    <div className="rounded-[14px] border border-[#f0e2d5] bg-gradient-to-br from-[#fffaf6] to-white p-4 transition hover:border-[#cf6e38]/50">
                      <div className="flex items-center gap-2 text-[12px] font-bold text-[#8c7f75]">
                        <User size={15} className="text-[#cf6e38]" />
                        <span>{ag("Signed by")}</span>
                      </div>
                      <p className="mt-1 text-[15px] font-extrabold text-[#18120f]">
                        {a.signer?.fullName || ag("Not signed")}
                      </p>
                    </div>

                    <div className="rounded-[14px] border border-[#f0e2d5] bg-gradient-to-br from-[#fffaf6] to-white p-4 transition hover:border-[#cf6e38]/50">
                      <div className="flex items-center gap-2 text-[12px] font-bold text-[#8c7f75]">
                        <Briefcase size={15} className="text-[#cf6e38]" />
                        <span>{ag("Role")}</span>
                      </div>
                      <p className="mt-1 text-[15px] font-extrabold text-[#18120f]">
                        {a.signer?.role || ag("Not provided")}
                      </p>
                    </div>

                    <div className="rounded-[14px] border border-[#f0e2d5] bg-gradient-to-br from-[#fffaf6] to-white p-4 transition hover:border-[#cf6e38]/50">
                      <div className="flex items-center gap-2 text-[12px] font-bold text-[#8c7f75]">
                        <Mail size={15} className="text-[#cf6e38]" />
                        <span>{ag("Email")}</span>
                      </div>
                      <p className="mt-1 truncate text-[15px] font-extrabold text-[#18120f]">
                        {a.signer?.email || ag("Not signed")}
                      </p>
                    </div>

                    <div className="rounded-[14px] border border-[#f0e2d5] bg-gradient-to-br from-[#fffaf6] to-white p-4 transition hover:border-[#cf6e38]/50">
                      <div className="flex items-center gap-2 text-[12px] font-bold text-[#8c7f75]">
                        <Calendar size={15} className="text-[#cf6e38]" />
                        <span>{ag("Signed at")}</span>
                      </div>
                      <p className="mt-1 text-[15px] font-extrabold text-[#18120f]">
                        {agreementDate(a.signedAt)}
                      </p>
                    </div>
                  </div>

                  {/* Cryptographic SHA-256 Fingerprint in Warm Orange Contrast Theme */}
                  {a.documentSha256 && (
                    <div className="mt-5 rounded-[16px] border border-[#ecdacb] bg-gradient-to-br from-[#fff8f2] via-[#fffbf8] to-[#fff5ed] p-4.5 shadow-xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-[12px] font-extrabold uppercase tracking-wider text-[#cf6e38]">
                          <Fingerprint size={17} className="text-[#cf6e38]" />
                          <span>{ag("Document fingerprint (SHA-256)")}</span>
                        </div>
                        <button
                          type="button"
                          onClick={handleCopySha}
                          title={ag("Copy SHA-256 hash")}
                          className="inline-flex items-center gap-1.5 rounded-[9px] border border-[#ecdacb] bg-white px-3 py-1.5 text-[11px] font-bold text-[#cf6e38] shadow-xs transition hover:border-[#cf6e38] hover:bg-[#fff9f5] active:scale-95 cursor-pointer"
                        >
                          {copiedSha ? (
                            <>
                              <Check size={13} className="text-[#287946]" />
                              <span className="text-[#287946]">{ag("Copied")}</span>
                            </>
                          ) : (
                            <>
                              <Copy size={13} className="text-[#cf6e38]" />
                              <span>{ag("Copy SHA-256 hash")}</span>
                            </>
                          )}
                        </button>
                      </div>
                      <div className="mt-3 overflow-x-auto rounded-[10px] border border-[#eddcd0] bg-white p-3 font-mono text-[12px] font-bold text-[#54463c] break-all select-all leading-relaxed shadow-xs">
                        {a.documentSha256}
                      </div>
                    </div>
                  )}

                  {/* Document Action Buttons in Orange Theme */}
                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    <DocumentButton
                      disabled={busy}
                      filled={false}
                      onClick={() =>
                        action(() => downloadAgreement(a.id, "ORIGINAL"), "download-original")
                      }
                    >
                      {activeAction === "download-original" ? (
                        <LoaderCircle size={15} className="animate-spin text-[#cf6e38]" />
                      ) : null}
                      {ag("Original contract")}
                    </DocumentButton>

                    {a.signedAt && (
                      <DocumentButton
                        disabled={busy}
                        filled={true}
                        onClick={() =>
                          action(() => downloadAgreement(a.id, "VENDOR_SIGNED"), "download-signed")
                        }
                      >
                        {activeAction === "download-signed" ? (
                          <LoaderCircle size={15} className="animate-spin text-white" />
                        ) : null}
                        {ag("Signed PDF and audit record")}
                      </DocumentButton>
                    )}

                    {a.approvedAt && (
                      <DocumentButton
                        disabled={busy}
                        filled={true}
                        onClick={() =>
                          action(() => downloadAgreement(a.id, "FINAL"), "download-final")
                        }
                      >
                        {activeAction === "download-final" ? (
                          <LoaderCircle size={15} className="animate-spin text-white" />
                        ) : null}
                        {ag("Final accepted PDF")}
                      </DocumentButton>
                    )}
                  </div>
                </section>

                {/* Agreement Terms Reader */}
                <AgreementText agreement={a} />

                {/* Agreement Audit Progress Timeline */}
                <AgreementTimeline agreement={a} />
              </div>

              {/* Right Column: Sticky Sidebar in Warm Orange Theme */}
              <aside className="sticky top-[85px] space-y-6">
                {/* Card 1: Company & Signature Checks */}
                <div className="overflow-hidden rounded-[20px] border border-[#ecdacb] bg-white p-5.5 shadow-[0_8px_24px_rgba(55,31,13,0.04)] space-y-4">
                  <div className="flex items-center gap-3 border-b border-[#f0e4da] pb-3.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-[#fff0e7] text-[#cf6e38] border border-[#efc5b1]">
                      <ShieldCheck size={18} />
                    </div>
                    <div>
                      <h2 className="text-[15px] font-semibold text-[#18120f]">
                        {ag("Company and signature checks")}
                      </h2>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#cf6e38]">
                        Compliance verification
                      </p>
                    </div>
                  </div>

                  <p className="text-[12px] leading-relaxed text-[#6f645d]">
                    {ag(
                      "Company register checks can run before the vendor opens or signs the document. Signing checks are separate."
                    )}
                  </p>

                  {/* Checklist of 5 items */}
                  <ul className="divide-y divide-[#f0e4da]">
                    {[
                      { key: "companyFound", label: ag("Company found in register"), icon: Building2 },
                      { key: "companyNameMatches", label: ag("Company name matches"), icon: FileCheck2 },
                      { key: "signingOtpStatus", label: ag("Signing email code"), icon: MailCheck },
                      { key: "originalDocumentIntegrityStatus", label: ag("Original document integrity"), icon: FileLock2 },
                      { key: "signedDocumentIntegrityStatus", label: ag("Signed document integrity"), icon: PenTool },
                    ].map(({ key, label, icon: ItemIcon }) => {
                      const statusVal = agreementCheckStatus(a, key);
                      const isPassed = statusVal === "Passed";
                      const isFailed = statusVal === "Failed";

                      return (
                        <li key={key} className="flex items-center justify-between gap-2.5 py-3 text-[12px]">
                          <div className="flex items-center gap-2.5 text-[#18120f]">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#fff0e7] text-[#cf6e38]">
                              <ItemIcon size={14} />
                            </span>
                            <span className="font-bold text-[13px]">{label}</span>
                          </div>
                          <span
                            className={`rounded-full px-3 py-0.5 text-[11px] font-extrabold whitespace-nowrap shadow-xs ${
                              isPassed
                                ? "border border-[#dbe9df] bg-[#eef8f1] text-[#287946]"
                                : isFailed
                                ? "border border-[#f0c9c4] bg-[#fff3f1] text-[#bf4335]"
                                : "border border-[#f0d8c4] bg-[#fff4ec] text-[#c75f2e]"
                            }`}
                          >
                            {ag(statusVal)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>

                  {a.checks?.signingOtpStatus === "VERIFIED" && a.checks?.signingOtpVerifiedAt && (
                    <div className="flex items-center gap-2 rounded-[12px] border border-[#dbe9df] bg-[#eef8f1] p-3 text-[11px] font-bold text-[#287946]">
                      <CheckCircle2 size={15} className="shrink-0 text-[#287946]" />
                      <span>{ag("Signing code verified at")}: {agreementDate(a.checks.signingOtpVerifiedAt)}</span>
                    </div>
                  )}

                  {/* Registry Evidence Subcard in Warm Orange Theme */}
                  <div className="rounded-[16px] border border-[#ecdacb] bg-gradient-to-br from-[#fff9f5] via-[#fffdfa] to-white p-4 space-y-3 shadow-xs">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[12px] font-semibold text-[#18120f] flex items-center gap-1.5">
                        <Building2 size={15} className="text-[#cf6e38]" />
                        {ag("Registry verification evidence")}
                      </h3>
                      <span className="rounded border border-[#efc5b1] bg-[#fff4ec] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#cf6e38]">
                        Official
                      </span>
                    </div>
                    <dl className="space-y-2 text-[12px]">
                      <div>
                        <dt className="font-bold text-[#786c63]">{ag("Source")}</dt>
                        <dd className="font-extrabold text-[#18120f]">{a.checks?.verificationSource || ag("Not provided by server")}</dd>
                      </div>
                      <div>
                        <dt className="font-bold text-[#786c63]">{ag("Checked organisation number")}</dt>
                        <dd className="font-mono text-[#cf6e38] font-extrabold">{a.checks?.checkedOrganisationNumber || ag("Not provided")}</dd>
                      </div>
                      <div>
                        <dt className="font-bold text-[#786c63]">{ag("Registered company name")}</dt>
                        <dd className="font-extrabold text-[#18120f]">{a.checks?.registryCompanyName || ag("No verified registry name")}</dd>
                      </div>
                    </dl>

                    {a.checks?.verificationMessage && (
                      <p className="border-t border-[#f0e4da] pt-2 text-[11px] font-medium leading-relaxed text-[#6f645d]">
                        {a.checks.verificationMessage}
                      </p>
                    )}
                  </div>

                  {a.checks?.checkedAt && (
                    <p className="text-[11px] font-semibold text-[#786c63]">
                      {ag("Last checked:")} {agreementDate(a.checks?.checkedAt)}
                    </p>
                  )}

                  {a.organisationNumber && (
                    <a
                      target="_blank"
                      rel="noopener noreferrer"
                      href={`https://virksomhet.brreg.no/nb/oppslag/enheter/${encodeURIComponent(
                        a.organisationNumber.replace(/\s/g, "")
                      )}`}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-[12px] border border-[#ecdacb] bg-white py-2.5 text-[12px] font-bold text-[#cf6e38] shadow-xs transition hover:border-[#cf6e38] hover:bg-[#fff9f5] cursor-pointer"
                    >
                      <ExternalLink size={14} className="text-[#cf6e38]" />
                      <span>{ag("Open company register")}</span>
                    </a>
                  )}

                  <p className="text-[11px] leading-relaxed text-[#786c63]">
                    {ag(
                      "Mailbox verification and a matching company name do not establish signing authority. Review the signer and relevant company authorisations."
                    )}
                  </p>
                </div>

                {/* Card 2: Administrative Decision Center in Orange Theme */}
                <div className="overflow-hidden rounded-[20px] border border-[#ecdacb] bg-white p-5.5 shadow-[0_8px_24px_rgba(55,31,13,0.04)] space-y-4">
                  <div className="flex items-center gap-3 border-b border-[#f0e4da] pb-3.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-[#fff0e7] text-[#cf6e38] border border-[#efc5b1]">
                      <Gavel size={18} />
                    </div>
                    <div>
                      <h2 className="text-[15px] font-semibold text-[#18120f]">
                        {ag("Administrative Decision")}
                      </h2>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#cf6e38]">
                        Review actions & approval
                      </p>
                    </div>
                  </div>

                  {a.rejectionReason && (
                    <div className="rounded-[14px] border border-[#f0c9c4] bg-[#fff5f3] p-3.5 text-[12px] text-[#bf4335]">
                      <div className="flex items-center gap-1.5 font-bold">
                        <XCircle size={15} />
                        <span>{ag("Rejection reason:")}</span>
                      </div>
                      <p className="mt-1 leading-relaxed font-semibold">{a.rejectionReason}</p>
                    </div>
                  )}

                  {a.status === "PENDING_APPROVAL" && !canReview(a) && (
                    <div
                      role="status"
                      className="rounded-[16px] border border-[#f0c9c4] bg-[#fff5f3] p-4 text-[12px] leading-relaxed text-[#bf4335] shadow-xs"
                    >
                      <div className="flex items-center gap-2 font-black text-[13px]">
                        <AlertTriangle size={17} className="text-[#bf4335] shrink-0" />
                        <span>{ag("Approval is blocked")}</span>
                      </div>
                      <p className="mt-1.5 font-medium">
                        {ag(
                          "All company, email and document checks must pass. Ask the vendor to correct their company details, or review the verification message before rejecting."
                        )}
                      </p>
                    </div>
                  )}

                  {a.status === "PENDING_APPROVAL" && (
                    <div className="space-y-4">
                      {/* Authority Checkbox Card in Warm Orange Theme */}
                      <label className="flex items-start gap-3 rounded-[14px] border-2 border-[#efc5b1] bg-gradient-to-r from-[#fff6ef] to-[#fffbf7] p-4 text-[12px] leading-relaxed text-[#18120f] cursor-pointer shadow-xs transition hover:border-[#cf6e38]">
                        <input
                          type="checkbox"
                          checked={authority === a.revision}
                          disabled={busy}
                          onChange={(e) => setAuthority(e.target.checked ? a.revision : null)}
                          className="mt-0.5 h-4.5 w-4.5 rounded accent-[#cf6e38] cursor-pointer"
                        />
                        <span className="font-medium">
                          {ag("I have checked that")}{" "}
                          <strong className="text-[#18120f] font-bold">{a.signer?.fullName || ag("the signer")}</strong>{" "}
                          {ag("is authorised to sign for")}{" "}
                          <strong className="text-[#18120f] font-bold">{a.companyName}</strong>.
                        </span>
                      </label>

                      {/* Approve Button */}
                      <button
                        type="button"
                        disabled={busy || authority !== a.revision || !canReview(a)}
                        onClick={() => action(() => decide("APPROVE"), "approve")}
                        className={`w-full ${buttonClass}`}
                        aria-busy={activeAction === "approve"}
                      >
                        {activeAction === "approve" ? (
                          <LoaderCircle className="animate-spin" size={17} />
                        ) : (
                          <CheckCircle2 size={17} />
                        )}
                        <span>{ag(activeAction === "approve" ? "Approving..." : "Approve agreement")}</span>
                      </button>

                      {/* Reject Section */}
                      <div className="border-t border-[#f0e4da] pt-4 space-y-2.5">
                        <label className="block text-[12px] font-bold text-[#54463c]">
                          {ag("Reason for rejecting (sent to vendor)")}
                          <textarea
                            maxLength={2000}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            disabled={busy}
                            placeholder="Provide reason for rejection..."
                            className={inputClass}
                            rows={3}
                          />
                        </label>
                        <button
                          type="button"
                          disabled={busy || !reason.trim()}
                          onClick={() => action(() => decide("REJECT"), "reject")}
                          className="w-full rounded-[12px] border border-[#f0c9c4] bg-[#fff5f3] px-4 py-2.5 text-[13px] font-bold text-[#bf4335] transition hover:bg-[#ffece8] active:scale-98 disabled:opacity-40 cursor-pointer"
                          aria-busy={activeAction === "reject"}
                        >
                          {activeAction === "reject" ? (
                            <LoaderCircle className="animate-spin inline mr-2" size={16} />
                          ) : (
                            <XCircle size={16} className="inline mr-2" />
                          )}
                          <span>{ag(activeAction === "reject" ? "Rejecting..." : "Reject agreement")}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {a.status === "REJECTED" && (
                    <button
                      type="button"
                      className={`w-full ${buttonClass}`}
                      disabled={busy}
                      onClick={() =>
                        action(async () => {
                          const result = await agreementRequest("reissue", {
                            input: {
                              agreementId: a.id,
                              revision: a.revision,
                              idempotencyKey: crypto.randomUUID(),
                            },
                          });
                          void Swal.fire({
                            toast: true,
                            position: "top-end",
                            icon: "success",
                            title: ag("New signing attempt issued"),
                            showConfirmButton: false,
                            showCloseButton: true,
                            timer: 4000,
                            timerProgressBar: true,
                          });
                          navigate("/contracts/" + encodeURIComponent(result.agreement.id));
                        }, "reissue")
                      }
                      aria-busy={activeAction === "reissue"}
                    >
                      {activeAction === "reissue" ? (
                        <LoaderCircle className="animate-spin" size={16} />
                      ) : (
                        <RotateCcw size={16} />
                      )}
                      <span>
                        {ag(
                          activeAction === "reissue"
                            ? "Creating signing attempt..."
                            : "Issue new signing attempt"
                        )}
                      </span>
                    </button>
                  )}

                  {a.status === "ACTIVE" && (
                    <div className="flex items-center gap-3 rounded-[14px] border border-[#dbe9df] bg-[#eef8f1] p-4 text-[13px] font-black text-[#287946] shadow-xs">
                      <CheckCircle2 size={20} className="text-[#287946] shrink-0" />
                      <span>{ag("Contract Active & Approved")}</span>
                    </div>
                  )}

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => action(refresh, "refresh")}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#cf6e38] transition hover:underline cursor-pointer"
                    >
                      <RefreshCw size={13} className={activeAction === "refresh" ? "animate-spin" : ""} />
                      <span>{ag("Refresh checks")}</span>
                    </button>
                  </div>
                </div>
              </aside>
            </div>
          </>
        )
      )}
    </div>
  );
}
