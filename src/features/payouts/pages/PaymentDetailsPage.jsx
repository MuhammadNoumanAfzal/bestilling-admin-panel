import { payoutHtml, payoutDate, pt, usePayoutLanguage, payoutError, payoutDialog } from "../payoutTranslation.js";
import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import Swal from "sweetalert2";
import { ArrowLeft, ArrowUpRight, RefreshCw } from "lucide-react";
import {
  approveInvoicePaymentRequest,
  approveVendorPayoutProfileRequest,
  applyCommissionDisplayFallback,
  getAdminPaymentDetailRequest,
  markInvoicePaidRequest,
  markCustomerPaymentReceivedRequest,
  markVendorPayoutPaidRequest,
  rejectInvoicePaymentRequest,
  releaseVendorPayoutRequest,
} from "../api/paymentsApi.js";
import { getAdminCommissionSettingsRequest } from "../api/commissionApi.js";
import PaymentActivityCard from "../components/details/PaymentActivityCard.jsx";
import PaymentDetailsInfoCard from "../components/details/PaymentDetailsInfoCard.jsx";
import PaymentDetailsOverviewCard from "../components/details/PaymentDetailsOverviewCard.jsx";
import PaymentFinanceContractCard from "../components/details/PaymentFinanceContractCard.jsx";
import PaymentLifecycleCard from "../components/details/PaymentLifecycleCard.jsx";
import PaymentStatusCards from "../components/details/PaymentStatusCards.jsx";
import VendorBankDetailsCard from "../components/details/VendorBankDetailsCard.jsx";
import { showPaymentConfirmation } from "../components/details/paymentConfirmation.js";

function HeaderBadge({ label, value }) {
  usePayoutLanguage();
  return (
    <div className="rounded-[18px] border border-[#efd9cb] bg-white/85 px-4 py-3 shadow-[0_10px_24px_rgba(52,30,16,0.05)]">
      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#a88b7b]">{pt(label)}</p>
      <p className="mt-2 text-[15px] font-semibold text-[#1e1713]">{value}</p>
    </div>
  );
}

function LoadingState() {
  usePayoutLanguage();
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-24 animate-pulse rounded-[16px] border border-[#e8ddd5] bg-white" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_310px]">
        <div className="space-y-4">
          <div className="h-56 animate-pulse rounded-[18px] border border-[#ddd4cd] bg-white" />
          <div className="h-52 animate-pulse rounded-[18px] border border-[#ddd4cd] bg-white" />
          <div className="h-72 animate-pulse rounded-[18px] border border-[#ddd4cd] bg-white" />
        </div>
        <div className="h-80 animate-pulse rounded-[18px] border border-[#ddd4cd] bg-white" />
      </div>
    </div>
  );
}

export default function PaymentDetailsPage() {
  usePayoutLanguage();
  const { payoutId } = useParams();
  const navigate = useNavigate();
  const [paymentDetail, setPaymentDetail] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isUpdatingCustomerPayment, setIsUpdatingCustomerPayment] = useState(false);
  const [isUpdatingVendorPayout, setIsUpdatingVendorPayout] = useState(false);
  const [isApprovingInvoice, setIsApprovingInvoice] = useState(false);
  const [isVerifyingBankProfile, setIsVerifyingBankProfile] = useState(false);
  const [isRejectingInvoice, setIsRejectingInvoice] = useState(false);
  const [isMarkingInvoicePaid, setIsMarkingInvoicePaid] = useState(false);
  const [isReleasingVendorPayout, setIsReleasingVendorPayout] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function loadPaymentDetail() {
      setIsLoading(true);
      setLoadError("");

      try {
        const [detail, commissionSettings] = await Promise.all([
          getAdminPaymentDetailRequest(decodeURIComponent(payoutId || "")),
          getAdminCommissionSettingsRequest(),
        ]);

        if (isMounted) {
          setPaymentDetail(applyCommissionDisplayFallback(detail, commissionSettings));
        }
      } catch (error) {
        if (isMounted) {
          setLoadError(error instanceof Error ? error.message : "Unable to load this payment.");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadPaymentDetail();

    return () => {
      isMounted = false;
    };
  }, [payoutId]);

  async function refreshPaymentDetail() {
    const [detail, commissionSettings] = await Promise.all([
      getAdminPaymentDetailRequest(decodeURIComponent(payoutId || "")),
      getAdminCommissionSettingsRequest(),
    ]);
    const resolvedDetail = applyCommissionDisplayFallback(detail, commissionSettings);
    setPaymentDetail(resolvedDetail);
    return resolvedDetail;
  }

  async function handleRefreshDetails() {
    try {
      setIsRefreshing(true);
      await refreshPaymentDetail();
      await Swal.fire(payoutDialog({
        icon: "success",
        title: "Details refreshed",
        text: "The latest payment detail has been loaded.",
        confirmButtonColor: "#cf6e38",
      }));
    } catch (error) {
      await Swal.fire(payoutDialog({
        icon: "error",
        title: "Refresh failed",
        text: payoutError(error, "Unable to refresh payment details."),
        confirmButtonColor: "#cf6e38",
      }));
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleMarkReceived() {
    if (
      !paymentDetail?.invoiceId ||
      paymentDetail.order?.status === "Canceled" ||
      ["Paid", "Reserved"].includes(paymentDetail.statuses.customerPaymentStatus)
    ) {
      return;
    }

    const prompt = await showPaymentConfirmation();

    if (!prompt.isConfirmed) {
      return;
    }

    try {
      setIsUpdatingCustomerPayment(true);
      const result = await markCustomerPaymentReceivedRequest(paymentDetail.invoiceId, prompt.value || {});
      await refreshPaymentDetail();
      await Swal.fire(payoutDialog({
        icon: "success",
        title: "Customer payment updated",
        text: payoutError(result.message, "Changes saved successfully."),
        confirmButtonColor: "#cf6e38",
      }));
    } catch (error) {
      await Swal.fire(payoutDialog({
        icon: "error",
        title: "Unable to mark payment received",
        text: payoutError(error, "Please try again."),
        confirmButtonColor: "#cf6e38",
      }));
    } finally {
      setIsUpdatingCustomerPayment(false);
    }
  }

  async function handleMarkPaid() {
    if (
      !paymentDetail?.vendor?.payoutProfile?.bankDetailsVerified ||
      paymentDetail?.statuses.customerPaymentStatus !== "Paid" ||
      isUpdatingVendorPayout ||
      paymentDetail.order?.status === "Canceled" ||
      paymentDetail.statuses.vendorPayoutStatus === "Paid"
    ) {
      return;
    }

    const prompt = await showPaymentConfirmation({ vendor: true });

    if (!prompt.isConfirmed) {
      return;
    }

    try {
      setIsUpdatingVendorPayout(true);
      let latest = await refreshPaymentDetail();
      if (latest.statuses.vendorPayoutStatus === "Paid") return;
      if (latest.order?.status === "Canceled" || latest.statuses.customerPaymentStatus !== "Paid" || !latest.vendor?.payoutProfile?.bankDetailsVerified) {
        throw new Error("Customer payment must be received and bank details verified before recording a vendor payout.");
      }
      if (latest.statuses.vendorPayoutStatus !== "Released") {
        if (!latest.settlementId || !latest.vendor?.id) throw new Error("The settlement is not ready for payout yet.");
        await releaseVendorPayoutRequest({ vendorId: latest.vendor.id, settlementIds: [latest.settlementId] }, { note: prompt.value?.note || "Released while recording completed vendor transfer." });
        latest = await refreshPaymentDetail();
      }
      if (!latest.payoutId) throw new Error("The payout record is not available yet. Refresh and retry.");
      const result = await markVendorPayoutPaidRequest(latest.payoutId, prompt.value || {});
      if (result.status !== "Paid") {
        throw new Error(
          "The payout remains released. The payment API must persist the payout as PAID before it can be confirmed.",
        );
      }

      await refreshPaymentDetail();


      await Swal.fire(payoutDialog({
        icon: "success",
        title: "Vendor payout updated",
        text: payoutError(result.message, "Changes saved successfully."),
        confirmButtonColor: "#cf6e38",
      }));
    } catch (error) {
      await refreshPaymentDetail().catch(() => {});
      await Swal.fire(payoutDialog({
        icon: "error",
        title: "Unable to mark vendor payout paid",
        text: payoutError(error, "Please try again."),
        confirmButtonColor: "#cf6e38",
      }));
    } finally {
      setIsUpdatingVendorPayout(false);
    }
  }

  async function handleVerifyBankProfile() {
    const payoutProfile = paymentDetail?.vendor?.payoutProfile;

    if (!paymentDetail?.vendor?.id || payoutProfile?.bankDetailsVerified) {
      return;
    }

    const prompt = await Swal.fire(payoutDialog({
      title: "Verify vendor bank details",
      text: "Confirm that the account holder, bank, and account number match the vendor records before enabling payout release.",
      input: "textarea",
      inputPlaceholder: "Optional verification note",
      showCancelButton: true,
      confirmButtonText: "Verify bank details",
      confirmButtonColor: "#cf6e38",
      cancelButtonColor: "#c8b9aa",
    }));

    if (!prompt.isConfirmed) {
      return;
    }

    try {
      setIsVerifyingBankProfile(true);
      const result = await approveVendorPayoutProfileRequest(paymentDetail.vendor.id, {
        verificationNote: prompt.value || "",
      });
      await refreshPaymentDetail();
      await Swal.fire(payoutDialog({
        icon: "success",
        title: "Bank details verified",
        text: payoutError(result.message, "Changes saved successfully."),
        confirmButtonColor: "#cf6e38",
      }));
    } catch (error) {
      await Swal.fire(payoutDialog({
        icon: "error",
        title: "Unable to verify bank details",
        text: payoutError(error, "Please try again."),
        confirmButtonColor: "#cf6e38",
      }));
    } finally {
      setIsVerifyingBankProfile(false);
    }
  }

  async function handleApproveInvoice() {
    if (
      !paymentDetail?.invoiceId ||
      paymentDetail.order?.status === "Canceled" ||
      paymentDetail.statuses.customerPaymentStatus !== "Reported"
    ) {
      return;
    }

    const prompt = await Swal.fire(payoutDialog({
      title: "Approve invoice payment",
      html: `
        <div style="display:flex;flex-direction:column;gap:12px;text-align:left;">
          <div>
            <label for="approve-note" style="display:block;margin-bottom:6px;font-size:13px;font-weight:600;">${payoutHtml("Verification note")}</label>
            <textarea id="approve-note" class="swal2-textarea" placeholder="${payoutHtml("Payment verified in bank statement")}" style="margin:0;width:100%;min-height:110px;"></textarea>
          </div>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "Approve payment",
      confirmButtonColor: "#cf6e38",
      cancelButtonColor: "#c8b9aa",
      preConfirm: () => ({
        note: document.getElementById("approve-note")?.value?.trim() || "",
      }),
    }));

    if (!prompt.isConfirmed) {
      return;
    }

    try {
      setIsApprovingInvoice(true);
      const result = await approveInvoicePaymentRequest(paymentDetail.invoiceId, prompt.value || {});
      await refreshPaymentDetail();
      await Swal.fire(payoutDialog({
        icon: "success",
        title: "Invoice approved",
        text: payoutError(result.message, "Changes saved successfully."),
        confirmButtonColor: "#cf6e38",
      }));
    } catch (error) {
      await Swal.fire(payoutDialog({
        icon: "error",
        title: "Unable to approve invoice payment",
        text: payoutError(error, "Please try again."),
        confirmButtonColor: "#cf6e38",
      }));
    } finally {
      setIsApprovingInvoice(false);
    }
  }

  async function handleRejectInvoice() {
    if (
      !paymentDetail?.invoiceId ||
      paymentDetail.order?.status === "Canceled" ||
      paymentDetail.statuses.customerPaymentStatus !== "Reported"
    ) {
      return;
    }

    const prompt = await Swal.fire(payoutDialog({
      title: "Reject invoice payment report",
      html: `
        <div style="display:flex;flex-direction:column;gap:12px;text-align:left;">
          <div>
            <label for="reject-reason" style="display:block;margin-bottom:6px;font-size:13px;font-weight:600;">${payoutHtml("Reason")}</label>
            <textarea id="reject-reason" class="swal2-textarea" placeholder="${payoutHtml("Explain why the reported payment is rejected")}" style="margin:0;width:100%;min-height:110px;"></textarea>
          </div>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "Reject report",
      confirmButtonColor: "#cf6e38",
      cancelButtonColor: "#c8b9aa",
      preConfirm: () => ({
        reason: document.getElementById("reject-reason")?.value?.trim() || "",
      }),
    }));

    if (!prompt.isConfirmed) {
      return;
    }

    try {
      setIsRejectingInvoice(true);
      const result = await rejectInvoicePaymentRequest(paymentDetail.invoiceId, prompt.value || {});
      await refreshPaymentDetail();
      await Swal.fire(payoutDialog({
        icon: "success",
        title: "Invoice report rejected",
        text: payoutError(result.message, "Changes saved successfully."),
        confirmButtonColor: "#cf6e38",
      }));
    } catch (error) {
      await Swal.fire(payoutDialog({
        icon: "error",
        title: "Unable to reject invoice payment report",
        text: payoutError(error, "Please try again."),
        confirmButtonColor: "#cf6e38",
      }));
    } finally {
      setIsRejectingInvoice(false);
    }
  }

  async function handleMarkInvoicePaid() {
    if (
      !paymentDetail?.invoiceId ||
      paymentDetail.order?.status === "Canceled" ||
      ["Paid", "Reserved"].includes(paymentDetail.statuses.customerPaymentStatus)
    ) {
      return;
    }

    const prompt = await Swal.fire(payoutDialog({
      title: "Mark invoice paid",
      html: `
        <div style="display:flex;flex-direction:column;gap:12px;text-align:left;">
          <div>
            <label for="invoice-paid-note" style="display:block;margin-bottom:6px;font-size:13px;font-weight:600;">${payoutHtml("Internal note")}</label>
            <textarea id="invoice-paid-note" class="swal2-textarea" placeholder="${payoutHtml("Optional admin note")}" style="margin:0;width:100%;min-height:110px;"></textarea>
          </div>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "Mark invoice paid",
      confirmButtonColor: "#cf6e38",
      cancelButtonColor: "#c8b9aa",
      preConfirm: () => ({
        note: document.getElementById("invoice-paid-note")?.value?.trim() || "",
      }),
    }));

    if (!prompt.isConfirmed) {
      return;
    }

    try {
      setIsMarkingInvoicePaid(true);
      const result = await markInvoicePaidRequest(paymentDetail.invoiceId, prompt.value || {});
      await refreshPaymentDetail();
      await Swal.fire(payoutDialog({
        icon: "success",
        title: "Invoice updated",
        text: payoutError(result.message, "Changes saved successfully."),
        confirmButtonColor: "#cf6e38",
      }));
    } catch (error) {
      await Swal.fire(payoutDialog({
        icon: "error",
        title: "Unable to mark invoice paid",
        text: payoutError(error, "Please try again."),
        confirmButtonColor: "#cf6e38",
      }));
    } finally {
      setIsMarkingInvoicePaid(false);
    }
  }

  async function handleReleasePayout() {
    if (paymentDetail?.order?.status === "Canceled") {
      return;
    }

    const canReleaseFromSettlement = Boolean(paymentDetail?.vendor?.id && paymentDetail?.settlementId);

    if (!canReleaseFromSettlement) {
      await Swal.fire(payoutDialog({
        icon: "info",
        title: "Payout record is not ready",
        text: "The customer payment is approved, but no payout or settlement record is available for release yet. Refresh after the payment settlement is created.",
        confirmButtonColor: "#cf6e38",
      }));
      return;
    }

    if (
      paymentDetail.statuses.vendorPayoutStatus === "Released" ||
      paymentDetail.statuses.vendorPayoutStatus === "Paid"
    ) {
      return;
    }

    const prompt = await Swal.fire(payoutDialog({
      title: "Release vendor payout",
      html: `
        <div style="display:flex;flex-direction:column;gap:12px;text-align:left;">
          <div>
            <label for="release-note" style="display:block;margin-bottom:6px;font-size:13px;font-weight:600;">${payoutHtml("Release note")}</label>
            <textarea id="release-note" class="swal2-textarea" placeholder="${payoutHtml("Approved for payout batch")}" style="margin:0;width:100%;min-height:110px;"></textarea>
          </div>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: "Release payout",
      confirmButtonColor: "#cf6e38",
      cancelButtonColor: "#c8b9aa",
      preConfirm: () => ({
        note: document.getElementById("release-note")?.value?.trim() || "",
      }),
    }));

    if (!prompt.isConfirmed) {
      return;
    }

    try {
      setIsReleasingVendorPayout(true);
      const result = await releaseVendorPayoutRequest(
        {
          vendorId: paymentDetail.vendor.id,
          settlementIds: [paymentDetail.settlementId],
        },
        prompt.value || {},
      );
      await refreshPaymentDetail();
      await Swal.fire(payoutDialog({
        icon: "success",
        title: "Vendor payout released",
        text: payoutError(result.message, "Changes saved successfully."),
        confirmButtonColor: "#cf6e38",
      }));
    } catch (error) {
      await Swal.fire(payoutDialog({
        icon: "error",
        title: "Unable to release vendor payout",
        text: payoutError(error, "Please try again."),
        confirmButtonColor: "#cf6e38",
      }));
    } finally {
      setIsReleasingVendorPayout(false);
    }
  }


  if (isLoading) {
    return <LoadingState />;
  }

  if (!paymentDetail) {
    if (loadError) {
      return (
        <div className="rounded-[16px] border border-[#efd7cc] bg-white px-5 py-10 text-center text-[15px] font-medium text-[#9f4d33]">
          {payoutError(loadError)}
        </div>
      );
    }

    return <Navigate replace to="/payouts" />;
  }

  return (
    <div className="space-y-6 [&_button:enabled]:cursor-pointer [&_button:disabled]:cursor-not-allowed [&_a[href]]:cursor-pointer">
      {loadError ? (
        <div className="rounded-[16px] border border-[#efd7cc] bg-white px-5 py-8 text-center text-[15px] font-medium text-[#9f4d33]">
          {payoutError(loadError)}
        </div>
      ) : null}

      <section className="relative overflow-hidden rounded-[22px] border border-[#e6d7cb] bg-gradient-to-br from-white via-[#fffdfa] to-[#fff5ed] shadow-[0_12px_32px_rgba(51,30,17,0.06)]">
        <div className="h-1 w-full bg-gradient-to-r from-[#cf6e38] via-[#df763c] to-[#f4ad7c]" />

        <div className="space-y-5 p-5 sm:p-6">
          {/* Top Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#edd8ca] bg-white px-4 py-2 text-[13px] font-bold text-[#cf6e38] shadow-xs transition hover:border-[#cf6e38] hover:bg-[#fff9f5]"
              onClick={() => window.history.back()}
              type="button"
            >
              <ArrowLeft size={15} />
              <span>{pt("Back to payouts")}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              {paymentDetail.order?.id ? (
                <button
                  className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-[11px] border border-[#e2cbbb] bg-white px-4 text-[13px] font-bold text-[#1f1711] shadow-xs transition hover:border-[#cf6e38] hover:bg-[#fff9f5] hover:text-[#cf6e38]"
                  onClick={() => navigate(`/orders/${encodeURIComponent(paymentDetail.order.id)}`)}
                  type="button"
                >
                  <span>{pt("View Order")}</span>
                  <ArrowUpRight size={15} className="text-[#cf6e38]" />
                </button>
              ) : null}
              <button
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-[11px] bg-gradient-to-r from-[#cf6e38] to-[#df7338] px-4 text-[13px] font-bold text-white shadow-[0_6px_16px_rgba(207,110,56,0.24)] transition hover:from-[#bc5d2a] hover:to-[#c96028] disabled:cursor-not-allowed disabled:opacity-50"
                disabled={isRefreshing}
                onClick={handleRefreshDetails}
                type="button"
              >
                <RefreshCw size={14} className={isRefreshing ? "animate-spin" : ""} />
                <span>{isRefreshing ? pt("Refreshing...") : pt("Refresh details")}</span>
              </button>
            </div>
          </div>

          {/* Title & Subtitle */}
          <div>
            <span className="inline-flex rounded-full border border-[#efc5b1] bg-[#fff4ec] px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#cf6e38]">
              {pt("Payment Operations")}
            </span>
            <h1 className="mt-2.5 text-[30px] font-black leading-tight tracking-[-0.04em] text-[#191310] sm:text-[36px]">
              {paymentDetail.invoiceNumber}
            </h1>
            <p className="mt-1.5 max-w-3xl text-[14px] leading-6 text-[#5f524a]">
              {pt("Review customer payment proof, vendor payout readiness, settlement details, and finance activity from one place.")}
            </p>
          </div>

          {/* Full-width 4-Column Metadata Grid */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-[14px] border border-[#eddcd0] bg-white px-4 py-3 shadow-2xs">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#1f1711]">
                {pt("Customer")}
              </p>
              <p className="mt-1 truncate text-[15px] font-bold text-[#1f1711]">
                {paymentDetail.customer.fullName}
              </p>
            </div>
            <div className="rounded-[14px] border border-[#eddcd0] bg-white px-4 py-3 shadow-2xs">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#1f1711]">
                {pt("Vendor")}
              </p>
              <p className="mt-1 truncate text-[15px] font-bold text-[#1f1711]">
                {paymentDetail.vendor.name}
              </p>
            </div>
            <div className="rounded-[14px] border border-[#eddcd0] bg-white px-4 py-3 shadow-2xs">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#1f1711]">
                {pt("Order Status")}
              </p>
              <p className="mt-1 truncate text-[15px] font-bold text-[#cf6e38]">
                {pt(paymentDetail.order.status)}
              </p>
            </div>
            <div className="rounded-[14px] border border-[#eddcd0] bg-white px-4 py-3 shadow-2xs">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#1f1711]">
                {pt("Last Updated")}
              </p>
              <p className="mt-1 truncate text-[15px] font-bold text-[#1f1711]">
                {payoutDate(paymentDetail.updatedAtLabel)}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <PaymentDetailsOverviewCard label={pt("Total Order Amount")} value={paymentDetail.financials.orderAmount} />
        <PaymentDetailsOverviewCard label={pt("Platform Commission")} value={paymentDetail.financials.platformCommission} />
        <PaymentDetailsOverviewCard label={pt("Vendor Receives")} value={paymentDetail.financials.vendorAmount} />
        <PaymentDetailsOverviewCard label={pt("Customer Payment Status")} value={pt(paymentDetail.statuses.customerPaymentStatus)} />
      </section>

          <PaymentStatusCards
            isApprovingInvoice={isApprovingInvoice}
            isVerifyingBankProfile={isVerifyingBankProfile}
            isMarkingInvoicePaid={isMarkingInvoicePaid}
            isRejectingInvoice={isRejectingInvoice}
            isReleasingVendorPayout={isReleasingVendorPayout}
            isUpdatingCustomerPayment={isUpdatingCustomerPayment}
            isUpdatingVendorPayout={isUpdatingVendorPayout}
            onApproveInvoice={handleApproveInvoice}
            onVerifyBankProfile={handleVerifyBankProfile}
            onMarkInvoicePaid={handleMarkInvoicePaid}
            onMarkPaid={handleMarkPaid}
            onMarkReceived={handleMarkReceived}
            onRejectInvoice={handleRejectInvoice}
            onReleasePayout={handleReleasePayout}
            payout={paymentDetail}
          />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.08fr)_360px]">
        <div className="space-y-4">
          <PaymentDetailsInfoCard payout={paymentDetail} />
          <PaymentLifecycleCard payout={paymentDetail} />
          <VendorBankDetailsCard
            isApproving={isVerifyingBankProfile}
            onApprove={handleVerifyBankProfile}
            payout={paymentDetail}
          />
          <PaymentFinanceContractCard payout={paymentDetail} />

        </div>

        <div className="xl:sticky xl:top-6">
          <PaymentActivityCard activity={paymentDetail.activityItems} />
        </div>
      </div>
    </div>
  );
}
