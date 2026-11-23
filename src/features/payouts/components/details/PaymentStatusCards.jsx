import { pt, usePayoutLanguage } from "../../payoutTranslation.js";
import { BadgeCheck, CreditCard, FileText } from "lucide-react";

function StatusDot({ label }) {
  usePayoutLanguage();
  return (
    <span className="inline-flex items-center gap-2 text-[14px] font-semibold text-[#cf6e38]">
      <span className="h-2 w-2 rounded-full bg-current" />
      {pt(label)}
    </span>
  );
}

function DetailRow({ label, value }) {
  usePayoutLanguage();
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[14px] text-[#4f433d]">{pt(label)}</span>
      <span className="text-[14px] font-semibold text-[#18120f]">{value}</span>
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
    <section className="rounded-[18px] border border-[#ddd4cd] bg-white p-4 shadow-[0_10px_24px_rgba(55,31,13,0.05)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[17px] font-bold text-[#221914]">{pt(title)}</h3>
          <p className="mt-1.5 text-[14px] leading-6 text-[#5f534c]">{pt(description)}</p>
        </div>
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-[12px] bg-[#f4f7ff] text-[#657aab]">
          <Icon size={18} />
        </span>
      </div>

      <div className="mt-4 rounded-[16px] border border-[#ece5df] bg-[linear-gradient(180deg,#f7f7f8_0%,#fefdfc_100%)] px-4 py-3.5">
        <div className="space-y-2.5">
          {details.map((detail) => (
            <DetailRow key={detail.label} label={detail.label} value={detail.value} />
          ))}
          <div className="flex items-center justify-between gap-3">
            <span className="text-[14px] text-[#4f433d]">{pt("Status")}</span>
            <StatusDot label={status} />
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2">
        <button
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[14px] border border-[#ef9f7f] bg-white px-3 text-[13px] font-semibold text-[#cf6e38] transition hover:-translate-y-[1px] hover:bg-[#fff5ef] disabled:cursor-not-allowed disabled:opacity-60"
          disabled={disabled}
          onClick={onClick}
          type="button"
        >
          <BadgeCheck size={15} />
          <span>{pt(buttonLabel)}</span>
        </button>
        {secondaryButtonLabel ? (
          <button
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[12px] border border-[#eadccd] bg-[#fffaf6] px-3 text-[12px] font-semibold text-[#8a5b16] transition hover:bg-[#fff2e7] disabled:cursor-not-allowed disabled:opacity-60"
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
