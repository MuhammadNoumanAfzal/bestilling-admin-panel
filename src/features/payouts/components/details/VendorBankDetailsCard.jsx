import { pt, usePayoutLanguage } from "../../payoutTranslation.js";
import { BadgeCheck, Building2, Landmark, ShieldCheck } from "lucide-react";

function DetailCell({ label, value }) {
  usePayoutLanguage();
  return (
    <div className="rounded-[16px] border border-[#eee3db] bg-[#fffdfa] px-4 py-3.5">
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#2f2722]">{pt(label)}</p>
      <p className="mt-1.5 break-words text-[14.5px] font-semibold leading-6 text-[#14100d]">
        {value || pt("Not provided")}
      </p>
    </div>
  );
}

function StatusPill({ verified, verificationStatus }) {
  usePayoutLanguage();
  const label = verificationStatus || (verified ? "Verified" : "Pending review");
  const normalized = `${verificationStatus || ""}`.trim().toLowerCase();
  const tone = verified
    ? "border-[#cde8d4] bg-[#effaf2] text-[#208348]"
    : normalized === "changes requested"
      ? "border-[#f2cfcf] bg-[#fff1f1] text-[#be4141]"
      : "border-[#f3d8c7] bg-[#fff5ee] text-[#c96533]";

  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-bold ${tone}`}>
      <span className="h-2 w-2 rounded-full bg-current" />
      {pt(label)}
    </span>
  );
}

export default function VendorBankDetailsCard({
  isApproving = false,
  onApprove,
  payout,
}) {
  usePayoutLanguage();
  const payoutProfile = payout?.vendor?.payoutProfile;

  if (!payoutProfile) {
    return (
      <section className="overflow-hidden rounded-[24px] border border-[#ddd4cd] bg-white shadow-[0_14px_34px_rgba(55,31,13,0.06)]">
        <div className="flex items-center gap-2 border-b border-[#eee5de] bg-[linear-gradient(180deg,#fff8f3_0%,#ffffff_100%)] px-5 py-4 text-[#221914]">
          <Landmark size={17} className="text-[#cf6e38]" />
          <h2 className="text-[18px] font-bold">{pt("Vendor Payout Bank Details")}</h2>
        </div>
        <div className="px-5 py-5">
          <div className="rounded-[18px] border border-dashed border-[#ecd8cb] bg-[#fffaf6] px-4 py-5 text-[14px] leading-6 text-[#6c5d54]">{pt("Bank details were not returned in this admin payout response yet. The vendor may already have saved them, but backend still needs to expose the payout profile on the admin payout detail contract before operations can review it here.")}</div>
        </div>
      </section>
    );
  }

  return (
    <section className="overflow-hidden rounded-[20px] border border-[#e6dad0] bg-white shadow-[0_8px_22px_rgba(55,31,13,0.04)]">
      <div className="flex flex-col gap-3 border-b border-[#efe6de] bg-[#fffaf6] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5 text-[#14100d]">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] border border-[#f2d6c4] bg-[#fff3eb] text-[#cf6e38]">
            <Landmark size={16} />
          </span>
          <h2 className="text-[17px] font-bold">{pt("Vendor Payout Bank Details")}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill
            verified={payoutProfile.bankDetailsVerified}
            verificationStatus={payoutProfile.verificationStatus}
          />
          {!payoutProfile.bankDetailsVerified ? (
            <button
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#cf6e38] px-4 text-[12px] font-bold text-white shadow-[0_6px_14px_rgba(207,110,56,0.22)] transition hover:bg-[#b95d2b] disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isApproving || typeof onApprove !== "function"}
              onClick={onApprove}
              type="button"
            >
              <BadgeCheck size={14} />
              {isApproving ? pt("Approving...") : pt("Approve vendor bank details")}
            </button>
          ) : null}
        </div>
      </div>

      <div className="space-y-4 p-5">
        <div className="grid divide-y divide-[#efe6de] overflow-hidden rounded-[16px] border border-[#efe6de] bg-[#faf7f4] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="px-4 py-3.5">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#3a3029]">{pt("Account Holder")}</p>
            <p className="mt-1.5 break-words text-[15px] font-bold text-[#14100d]">
              {payoutProfile.accountHolderName || pt("Not provided")}
            </p>
          </div>
          <div className="px-4 py-3.5">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#3a3029]">{pt("Bank Name")}</p>
            <p className="mt-1.5 break-words text-[15px] font-bold text-[#14100d]">
              {payoutProfile.bankName || pt("Not provided")}
            </p>
          </div>
          <div className="px-4 py-3.5">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#3a3029]">{pt("Account Number")}</p>
            <p className="mt-1.5 break-words font-mono text-[14.5px] font-bold text-[#14100d]">
              {payoutProfile.accountNumber || pt("Not provided")}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-[14px] border border-[#f0e2d6] bg-[#fffaf6] px-4 py-3 text-[13px] leading-5 text-[#2f2722]">
          <div className="flex items-start gap-2.5">
            <Building2 size={16} className="mt-0.5 shrink-0 text-[#cf6e38]" />
            <p>{pt("Use these saved bank details when you manually transfer the vendor payout.")}</p>
          </div>
          {payoutProfile.bankDetailsVerified ? (
            <span className="hidden shrink-0 items-center gap-1.5 text-[12px] font-bold text-[#1c7a42] sm:inline-flex">
              <ShieldCheck size={15} />
              {pt("Bank details approved")}
            </span>
          ) : null}
        </div>
      </div>
    </section>
  );
}
