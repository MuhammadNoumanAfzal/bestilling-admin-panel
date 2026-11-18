import { agreementCheckStatus } from './agreementCheckStatus.js';
import { ag, useAgreementLanguage, agreementDate } from "./agreementTranslations.js";
import Swal from "sweetalert2";
import "./AdminAgreements.css";
import { useRef, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import useAgreementData from "./useAgreementData";
import { agreementRequest, downloadAgreement } from "./agreementApi";
import { canReview} from "./agreementModel";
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
  const [authority, setAuthority] = useState(null),
    [reason, setReason] = useState(""),
    [busy, setBusy] = useState(false),
    [actionError, setActionError] = useState(""),
    [notice, setNotice] = useState("");
  const pending = useRef(false);
  const keys = useRef({});
  async function action(callback) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setActionError("");
    try {
      await callback();
    } catch (e) {
      setActionError(e.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function decide(decision) {
    if (decision === "APPROVE" && (!canReview(a) || authority !== a.revision))
      return;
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
    if (decision === "APPROVE") {
      void Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: ag("Vendor agreement approved"),
        text: ag("The approval was saved successfully."),
        showConfirmButton: false,
        showCloseButton: true,
        timer: 4000,
        timerProgressBar: true,
      });
    }
    setAuthority(null);
    setReason("");
    setNotice(
      decision === "APPROVE"
        ? ag("Agreement accepted. Final PDF and notifications are recorded in the progress log.")
        : ag("Agreement rejected. The vendor will receive the reason."),
    );
    await refresh();
  }
  return (
    <div className="admin-contract-review mx-auto max-w-6xl space-y-5 pb-8">
      <Link to="/contracts" className="text-sm text-[#a25c36] underline">{ag("Back to vendor contracts")}</Link>
      <AgreementHeader
        agreement={a}
        title={a?.companyName || ag("Review agreement")}
      />
      {!enabled ? (
        <ServiceNotice />
      ) : loading ? (
        <p role="status">{ag("Loading agreement...")}</p>
      ) : error ? (
        <ErrorNotice message={error} retry={refresh} />
      ) : (
        a && (
          <>
            {actionError && <ErrorNotice message={actionError} />}
            {notice && (
              <p
                role="status"
                className="rounded-xl bg-green-50 p-4 text-sm text-green-900"
              >
                {ag(notice)}
              </p>
            )}
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
              <div className="min-w-0 space-y-5">
                <section className="rounded-2xl border border-[#e7dfd7] bg-white p-6">
                  <h2 className="font-semibold">{ag("Signature record")}</h2>
                  <table className="contract-signature-facts"><caption className="sr-only">{ag("Signature record")}</caption><tbody>
<tr><th scope="row">{ag("Signed by")}</th><td>{a.signer?.fullName || ag("Not signed")}</td></tr>
<tr><th scope="row">{ag("Role")}</th><td>{a.signer?.role || ag("Not provided")}</td></tr>
<tr><th scope="row">{ag("Email")}</th><td>{a.signer?.email || ag("Not signed")}</td></tr>
<tr><th scope="row">{ag("Signed at")}</th><td>{agreementDate(a.signedAt)}</td></tr>
</tbody></table><details className="contract-fingerprint"><summary>{ag("Document fingerprint (SHA-256)")}</summary><code>{a.documentSha256}</code></details>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <DocumentButton
                      disabled={busy}
                      onClick={() =>
                        action(() => downloadAgreement(a.id, "ORIGINAL"))
                      }
                    >{ag("Original contract")}</DocumentButton>
                    {a.signedAt && (
                      <DocumentButton
                        disabled={busy}
                        onClick={() =>
                          action(() => downloadAgreement(a.id, "VENDOR_SIGNED"))
                        }
                      >{ag("Signed PDF and audit record")}</DocumentButton>
                    )}
                    {a.approvedAt && (
                      <DocumentButton
                        disabled={busy}
                        onClick={() =>
                          action(() => downloadAgreement(a.id, "FINAL"))
                        }
                      >{ag("Final accepted PDF")}</DocumentButton>
                    )}
                  </div>
                </section>
                <AgreementText agreement={a} />
                <AgreementTimeline agreement={a} />
              </div>
              <aside className="contract-checks space-y-4 rounded-2xl border border-[#e7dfd7] bg-white p-5">
                <h2 className="font-semibold">{ag("Company and signature checks")}</h2>
                <p className="text-xs leading-5 text-[#302923]">{ag("Company register checks can run before the vendor opens or signs the document. Signing checks are separate.")}</p>
                <ul className="divide-y divide-[#eee7df]">
                  {[
                    ["companyFound", ag("Company found in register")],
                    ["companyNameMatches", ag("Company name matches")],
                    ["signingOtpStatus", ag("Signing email code")],
                    ["originalDocumentIntegrityStatus", ag("Original document integrity")],
                    ["signedDocumentIntegrityStatus", ag("Signed document integrity")],
                  ].map(([key, label]) => (
                    <li
                      key={key}
                      className="flex justify-between gap-3 py-3 text-xs"
                    >
                      <span>{ag(label)}</span>
                      <span
                        className={agreementCheckStatus(a,key)==='Passed'?'font-semibold text-green-700':agreementCheckStatus(a,key)==='Failed'?'font-semibold text-red-700 bg-red-50':'font-semibold text-amber-800'}
                      >
                        {ag(agreementCheckStatus(a,key))}
                      </span>
                    </li>
                  ))}
                </ul>
                {a.checks?.signingOtpStatus === "VERIFIED" && a.checks?.signingOtpVerifiedAt && <p className="text-xs">{ag("Signing code verified at")}: {agreementDate(a.checks.signingOtpVerifiedAt)}</p>}
                <div className="rounded-xl border border-[#e7ddd3] bg-[#faf7f2] p-3"><h3 className="text-sm font-semibold">{ag("Registry verification evidence")}</h3><dl className="mt-3 space-y-3 text-xs">
<div><dt className="font-semibold">{ag("Source")}</dt><dd>{a.checks?.verificationSource || ag("Not provided by server")}</dd></div>
<div><dt className="font-semibold">{ag("Checked organisation number")}</dt><dd>{a.checks?.checkedOrganisationNumber || ag("Not provided")}</dd></div>
<div><dt className="font-semibold">{ag("Registered company name")}</dt><dd>{a.checks?.registryCompanyName || ag("No verified registry name")}</dd></div>
</dl>{a.checks?.verificationMessage && <p className="mt-3 border-t border-[#e6dbcf] pt-3 text-xs leading-5">{a.checks.verificationMessage}</p>}</div>
                <p className="text-xs text-[#8d7764]">{ag("Last checked:")}{agreementDate(a.checks?.checkedAt)}
                </p>
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href={
                    "https://virksomhet.brreg.no/nb/oppslag/enheter/" +
                    encodeURIComponent(a.organisationNumber.replace(/\s/g, ""))
                  }
                  className="block text-xs text-[#ab5c32] underline"
                >{ag("Open company register")}</a>
                <p className="text-xs leading-5 text-[#8d7764]">{ag("Mailbox verification and a matching company name do not establish signing authority. Review the signer and relevant company authorisations.")}</p>
                {a.rejectionReason && (
                  <p className="rounded-lg bg-red-50 p-3 text-xs text-red-800">{ag("Rejection reason:")}{a.rejectionReason}
                  </p>
                )}
                {a.status === "PENDING_APPROVAL" && !canReview(a) && <div role="status" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-5 text-red-800"><strong>{ag("Approval is blocked")}</strong><p className="mt-1">{ag("All company, email and document checks must pass. Ask the vendor to correct their company details, or review the verification message before rejecting.")}</p></div>}
                {a.status === "PENDING_APPROVAL" && (
                  <>
                    <label className="flex items-start gap-2 text-xs leading-5">
                      <input
                        type="checkbox"
                        checked={authority === a.revision}
                        disabled={busy}
                        onChange={(e) =>
                          setAuthority(e.target.checked ? a.revision : null)
                        }
                      />{ag("I have checked that")}{a.signer?.fullName || ag("the signer")}{" "}{ag("is authorised to sign for")}{a.companyName}.
                    </label>
                    <button
                      disabled={
                        busy || authority !== a.revision || !canReview(a)
                      }
                      onClick={() => action(() => decide("APPROVE"))}
                      className={buttonClass + " w-full"}
                    >{ag("Approve agreement")}</button>
                    <label className="block text-xs">{ag("Reason for rejecting (sent to vendor)")}<textarea
                        maxLength={2000}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        disabled={busy}
                        className={inputClass}
                        rows={3}
                      />
                    </label>
                    <button
                      disabled={busy || !reason.trim()}
                      onClick={() => action(() => decide("REJECT"))}
                      className="w-full rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 disabled:opacity-40"
                    >{ag("Reject agreement")}</button>
                  </>
                )}
                {a.status === "REJECTED" && (
                  <button
                    className={buttonClass + " w-full"}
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
                        navigate(
                          "/contracts/" +
                            encodeURIComponent(result.agreement.id),
                        );
                      })
                    }
                  >{ag("Issue new signing attempt")}</button>
                )}
                <button
                  onClick={refresh}
                  disabled={busy}
                  className="text-sm underline"
                >{ag("Refresh checks")}</button>
              </aside>
            </div>
          </>
        )
      )}
    </div>
  );
}
