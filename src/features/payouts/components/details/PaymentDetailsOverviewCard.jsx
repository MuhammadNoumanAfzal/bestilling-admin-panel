import { pt, usePayoutLanguage } from "../../payoutTranslation.js";
export default function PaymentDetailsOverviewCard({ label, value }) {
  usePayoutLanguage();
  return (
    <article className="relative overflow-hidden rounded-[18px] border border-[#eadfd6] bg-white px-5 py-4 shadow-[0_6px_18px_rgba(55,31,13,0.04)] transition hover:-translate-y-0.5 hover:border-[#dfb8a1] hover:shadow-[0_12px_26px_rgba(55,31,13,0.08)]">
      <span className="absolute inset-x-0 top-0 h-[3px] bg-[linear-gradient(90deg,#cf6e38_0%,#f0a375_100%)]" />
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#3a3029]">{pt(label)}</p>
      <p className="mt-2.5 text-[26px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[#14100d]">{value}</p>
    </article>
  );
}
