import { Pencil } from "lucide-react";
import { cmt, useCommissionLanguage } from "../../commissionTranslation.js";
export default function CommissionSettingsHeroCard({ onEdit, settings }) {
  useCommissionLanguage();
  return (
    <section className="overflow-hidden rounded-[16px] border border-[#d8ccc2] bg-white shadow-[0_10px_22px_rgba(56,33,17,0.04)]">
      <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_272px]">
        <div className="border-b border-[#eee4dd] px-4 py-4 sm:px-5 sm:py-5 lg:border-b-0 lg:border-r">
          <div className="inline-flex rounded-full border border-[#e8ddd6] bg-[#faf7f4] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#8d8077]">
            {cmt(settings.label)}
          </div>
          <h2 className="mt-3 text-[18px] font-bold text-[#221914] sm:text-[20px]">{cmt("Platform Default Commission")}</h2>
          <p className="mt-2 max-w-[72ch] text-[14px] leading-6 text-[#6f645d]">{cmt(settings.description)}</p>
        </div>

        <div className="flex flex-col justify-center gap-3.5 bg-[linear-gradient(180deg,#fffdfa_0%,#fff7f1_100%)] px-4 py-4 sm:px-5 sm:py-5">
          <div className="rounded-[16px] border border-[#efddd2] bg-white px-4 py-4 text-center shadow-[0_10px_22px_rgba(56,33,17,0.05)]">
            <p className="text-[32px] font-bold tracking-[-0.05em] text-[#1d1612] sm:text-[36px]">{settings.currentRate}</p>
            <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[#8d8077]">{cmt("Current Rate")}</p>
          </div>

          <button
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[12px] bg-gradient-to-r from-[#cf6e38] to-[#df7338] px-4 py-2.5 text-[13px] font-bold text-white shadow-[0_6px_16px_rgba(207,110,56,0.24)] transition hover:from-[#bc5d2a] hover:to-[#c96028] active:scale-[0.99]"
            onClick={onEdit}
            type="button"
          >
            <Pencil size={14} className="shrink-0" />
            <span>{cmt("Edit Global Commission")}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
