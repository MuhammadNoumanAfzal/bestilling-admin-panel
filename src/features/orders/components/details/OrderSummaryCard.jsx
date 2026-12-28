import { useTranslation } from "react-i18next";
import { ot, useOrderLanguage } from "../../orderTranslation.js";
import { formatMoney, parseMoney } from "../../../../utils/formatMoney.js";

export default function OrderSummaryCard({ amount, payment }) {
  useOrderLanguage();
  const { i18n } = useTranslation();
  const isNo = /^(nb|no|nn)/i.test(i18n.resolvedLanguage || i18n.language || "");

  const grossSubtotal = parseMoney(amount.subtotal);
  const discountAmount = parseMoney(amount.discount);
  const vatAmount = parseMoney(amount.tax);
  const effectiveFoodGross = Math.max(0, grossSubtotal - discountAmount);
  const showNetBreakdown = vatAmount > 0 && effectiveFoodGross >= vatAmount;
  const displaySubtotal = showNetBreakdown
    ? formatMoney(Math.max(0, effectiveFoodGross - vatAmount))
    : amount.subtotal;

  return (
    <article className="h-full rounded-[14px] border border-[#ddd6cf] bg-white p-5 shadow-[0_6px_16px_rgba(53,34,20,0.05)]">
      <header className="mb-4 border-b border-[#eee4dd] pb-3">
        <h3 className="text-[18px] font-bold text-[#18120f]">{ot("Order Summary")}</h3>
      </header>

      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-[13px]">
          <span className="font-semibold text-[#1f1711]">
            {showNetBreakdown
              ? isNo
                ? "Delsum (eks. MVA)"
                : "Subtotal (excl. VAT)"
              : ot("Subtotal")}
          </span>
          <span className="font-bold tabular-nums text-[#18120f]">{displaySubtotal}</span>
        </div>
        {discountAmount > 0 ? (
          <div className="flex items-center justify-between rounded-md bg-[#eefaf2] px-2 py-1 text-[13px] text-[#1c7a42]">
            <span className="font-semibold">{isNo ? "Tilbudsrabatt" : ot("Discount")}</span>
            <span className="font-bold tabular-nums">−{amount.discount}</span>
          </div>
        ) : null}
        <div className="flex items-center justify-between text-[13px]">
          <span className="font-semibold text-[#1f1711]">{ot("Service Fee")}</span>
          <span className="font-bold tabular-nums text-[#18120f]">{amount.serviceFee}</span>
        </div>
        <div className="flex items-center justify-between text-[13px]">
          <span className="font-semibold text-[#1f1711]">{ot("Delivery Fee")}</span>
          <span className="font-bold tabular-nums text-[#18120f]">{amount.deliveryFee}</span>
        </div>
        <div className="flex items-center justify-between text-[13px]">
          <span className="font-semibold text-[#1f1711]">{ot("Tip")}</span>
          <span className="font-bold tabular-nums text-[#18120f]">{amount.tip}</span>
        </div>
        <div className="flex items-center justify-between text-[13px]">
          <span className="font-semibold text-[#1f1711]">
            {isNo ? "MVA (15%)" : "VAT (15%)"}
          </span>
          <span className="font-bold tabular-nums text-[#18120f]">{amount.tax}</span>
        </div>
        <div className="my-2.5 flex items-center justify-between border-t-2 border-double border-[#d8ccc2] py-2.5 text-[16px]">
          <span className="font-extrabold text-[#18120f]">
            {isNo ? "Totalt (inkl. MVA)" : "Total (incl. VAT)"}
          </span>
          <span className="text-[18px] font-extrabold tabular-nums text-[#cf6e38]">{amount.total}</span>
        </div>
        {payment.providerReference || payment.transactionId ? (
          <div className="flex items-center justify-between gap-3 text-[13px]">
            <span className="font-semibold text-[#1f1711]">{ot("Payment Reference")}</span>
            <span className="break-all text-right font-bold text-[#18120f]">
              {payment.providerReference || payment.transactionId}
            </span>
          </div>
        ) : null}
      </div>
    </article>
  );
}
