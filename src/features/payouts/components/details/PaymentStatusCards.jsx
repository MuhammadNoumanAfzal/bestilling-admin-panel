import { pt, usePayoutLanguage } from "../../payoutTranslation.js";
import { BadgeCheck, CreditCard, FileText } from "lucide-react";

function StatusDot({ label }) {
  usePayoutLanguage();
  const norm = String(label || "").trim().toLowerCase();
  const tone =
    norm === "paid" || norm === "released"
      ? "border-[#c7e6d1] bg-[#eefaf2] text-[#1c7a42]"
      : norm === "rejected" || norm === "canceled" || norm === "failed"
        ? "border-[#f2cccc] bg-[#fff2f2] text-[#b83636]"
        : "border-[#f3d4be] bg-[#fff4ec] text-[#c45f2b]";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-bold ${tone}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {pt(label)}
    </span>
  );
}

function DetailRow({ label, value }) {
  usePayoutLanguage();
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <span className="text-[13.5px] font-medium text-[#3a3029]">{pt(label)}</span>
      <span className="text-[14px] font-semibold text-[#14100d]">{value}</span>
    </div>
  );
}

function PaymentActionCard({
  buttonLabel,
  description,
  details,
  disabled = false,
  icon: Icon,
  onClick,
  secondaryButtonLabel = "",
  secondaryDisabled = false,
  onSecondaryClick,
  status,
  title,
}) {
  usePayoutLanguage();
  return (
    <section className="flex flex-col justify-between rounded-[20px] border border-[#e6dad0] bg-white p-5 shadow-[0_8px_22px_rgba(55,31,13,0.04)]">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border border-[#f2d6c4] bg-[#fff3eb] text-[#cf6e38]">
              <Icon size={18} />
            </span>
            <div>
              <h3 className="text-[16px] font-bold text-[#14100d]">{pt(title)}</h3>
              <div className="mt-1">
                <StatusDot label={status} />
              </div>
            </div>
          </div>
        </div>
        <p className="mt-3 text-[13px] leading-5 text-[#3a3029]">{pt(description)}</p>

        <div className="mt-4 divide-y divide-[#efe6de] rounded-[14px] border border-[#efe6de] bg-[#faf7f4] px-4 py-1.5">
          {details.map((detail) => (
            <DetailRow key={detail.label} label={detail.label} value={detail.value} />
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2">
        <button
          className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-[12px] px-4 text-[13.5px] font-bold transition ${
            disabled
              ? "cursor-not-allowed border border-[#eadfd6] bg-[#faf6f2] text-[#9b8c82]"
              : "cursor-pointer bg-[#cf6e38] text-white shadow-[0_8px_18px_rgba(207,110,56,0.24)] hover:bg-[#b95d2b]"
          }`}
          disabled={disabled}
          onClick={onClick}
          type="button"
        >
          <BadgeCheck size={16} />
          <span>{pt(buttonLabel)}</span>
        </button>
        {secondaryButtonLabel ? (
          <button
            className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-[#eadccd] bg-[#fffaf6] px-3 text-[12.5px] font-semibold text-[#8a5b16] transition hover:bg-[#fff2e7] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={secondaryDisabled}
            onClick={onSecondaryClick}
            type="button"
          >
            <span>{pt(secondaryButtonLabel)}</span>
          </button>
        ) : null}
      </div>
    </section>
  );
}

export default function PaymentStatusCards({
  isApprovingInvoice = false,
  isVerifyingBankProfile = false,
  isRejectingInvoice = false,
  isUpdatingCustomerPayment = false,
  isReleasingVendorPayout = false,
  isUpdatingVendorPayout = false,
  onApproveInvoice,
  onVerifyBankProfile,
  onRejectInvoice,
  onReleasePayout,
  onMarkPaid,
  onMarkReceived,
  payout,
  onMarkInvoicePaid,
  isMarkingInvoicePaid = false,
}) {
  usePayoutLanguage();
  const customerStatus = payout.statuses.customerPaymentStatus;
  const payoutStatus = payout.statuses.vendorPayoutStatus;
  const isOrderCanceled = payout.order?.status === "Canceled";
  const payoutProfile = payout.vendor?.payoutProfile;
  const isBankProfileVerified = Boolean(payoutProfile?.bankDetailsVerified);
  const isReported = customerStatus === "Reported";
  const isPaid = customerStatus === "Paid";
  const isReserved = customerStatus === "Reserved";
  const isRejected = customerStatus === "Rejected";
  const isPendingCustomerPayment = customerStatus === "Pending";
  const canManualMarkInvoicePaid =
    !isOrderCanceled && !isReported && !isPaid && !isReserved && !isRejected && !isPendingCustomerPayment;
  const customerPrimaryLabel = isReserved ? "Funds reserved" : isOrderCanceled
    ? "Order Canceled"
    : isReported
    ? isApprovingInvoice
      ? "Approving..."
      : "Approve Reported Payment"
    : isPendingCustomerPayment
      ? isUpdatingCustomerPayment
        ? "Updating..."
        : "Mark as Received"
      : isPaid
        ? "Already Paid"
        : isRejected
          ? "Waiting for Resubmission"
          : isMarkingInvoicePaid
            ? "Updating..."
            : "Mark Invoice Paid";
  const customerPrimaryAction = isReported
    ? onApproveInvoice
    : isPendingCustomerPayment
      ? onMarkReceived
      : onMarkInvoicePaid;
  const vendorPrimaryLabel = isOrderCanceled ? "Order Canceled"
    : payoutStatus === "Paid" ? "Already Paid"
    : !isBankProfileVerified ? (isVerifyingBankProfile ? "Verifying..." : "Verify Bank Details")
    : isUpdatingVendorPayout ? "Recording payment..." : "Mark vendor paid";
  const vendorPrimaryAction = !isBankProfileVerified ? onVerifyBankProfile : onMarkPaid;
  const vendorPrimaryDisabled = isOrderCanceled || payoutStatus === "Paid" ||
    isUpdatingVendorPayout || isVerifyingBankProfile || isReleasingVendorPayout ||
    (isBankProfileVerified && (!isPaid || (!payout.payoutId && !payout.settlementId)));

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <PaymentActionCard
        buttonLabel={customerPrimaryLabel}
        description={
          isOrderCanceled
            ? pt("This order was canceled, so no customer payment can be recorded.")
            : isReported
            ? pt("Review the reported payment and confirm it against the bank statement.")
            : isPendingCustomerPayment
              ? pt("Customer payment is still waiting for manual confirmation.")
              : isRejected
                ? pt("The reported payment was rejected and is waiting for corrected resubmission.")
                : pt("Use this card to confirm customer-side invoice payment activity.")
        }
        details={[
          { label: "Invoice", value: payout.invoiceNumber },
          { label: "Customer", value: payout.customer.fullName },
        ]}
        disabled={
          isOrderCanceled
            ? true
            : isReported
            ? isApprovingInvoice
            : isPendingCustomerPayment
              ? isUpdatingCustomerPayment
              : isPaid
                ? true
                : isRejected
                  ? true
                  : isMarkingInvoicePaid || !canManualMarkInvoicePaid
        }
        icon={FileText}
        onClick={customerPrimaryAction}
        onSecondaryClick={isReported ? onRejectInvoice : undefined}
        secondaryButtonLabel={isReported ? (isRejectingInvoice ? pt("Rejecting...") : pt("Reject Report")) : ""}
        secondaryDisabled={isRejectingInvoice}
        status={customerStatus}
        title={pt("Customer Payment")}
      />
      <PaymentActionCard
        buttonLabel={vendorPrimaryLabel}
        description={
          isOrderCanceled
            ? pt("This order was canceled, so no vendor payout can be released.")
            : !isBankProfileVerified
            ? pt("Verify the vendor bank profile before releasing this payout.")
            : payoutStatus === "Released"
            ? pt("The payout is already released. Use this to confirm the outbound transfer is completed.")
            : pt("Once customer payment is received, record the completed bank transfer with Mark vendor paid.")
        }
        details={[
          { label: "Vendor", value: payout.vendor.name },
          { label: "Payout", value: payout.financials.vendorAmount },
        ]}
        disabled={vendorPrimaryDisabled}
        icon={CreditCard}
        onClick={vendorPrimaryAction}
        status={payoutStatus}
        title={pt("Vendor Payout")}
      />
    </div>
  );
}
