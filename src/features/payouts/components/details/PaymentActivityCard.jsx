import { payoutDate, pt, usePayoutLanguage } from "../../payoutTranslation.js";
function TimelineItem({ helperText, isComplete, timestamp, title }) {
  usePayoutLanguage();
  return (
    <div className="relative flex gap-3.5">
      <div className="relative flex w-5 shrink-0 justify-center">
        <span
          className={[
            "relative z-10 mt-1.5 inline-flex h-3.5 w-3.5 rounded-full border-[3px]",
            isComplete
              ? "border-[#cf6e38] bg-[#cf6e38] shadow-[0_0_0_3px_#fff3eb]"
              : "border-[#cf6e38] bg-white shadow-[0_0_0_3px_#fff3eb]",
          ].join(" ")}
        />
      </div>
      <div className="min-w-0 flex-1 pb-4">
        <div className="rounded-[14px] border border-[#efe6de] bg-[#fcfaf8] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[14px] font-bold leading-5 text-[#14100d]">{pt(title)}</p>
            <span className="inline-flex items-center rounded-full border border-[#ebe0d6] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#2f2722]">
              {payoutDate(timestamp)}
            </span>
          </div>
          {helperText ? (
            <p className="mt-2 break-words text-[12.5px] leading-5 text-[#3a3029]">
              {pt(helperText)}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function PaymentActivityCard({ activity }) {
  usePayoutLanguage();
  return (
    <section className="overflow-hidden rounded-[20px] border border-[#e6dad0] bg-white shadow-[0_8px_22px_rgba(55,31,13,0.04)]">
      <div className="border-b border-[#efe6de] bg-[#fffaf6] px-5 py-4">
        <h2 className="text-[17px] font-bold text-[#14100d]">{pt("Activity Timeline")}</h2>
      </div>

      <div className="p-5">
        {activity.length ? (
          activity.map((item, index) => (
            <div key={item.id} className="relative">
              {index !== activity.length - 1 ? (
                <span className="absolute left-[9px] top-5 h-[calc(100%-6px)] w-[2px] bg-[#f0dfd3]" />
              ) : null}
              <TimelineItem {...item} />
            </div>
          ))
        ) : (
          <div className="rounded-[14px] border border-dashed border-[#e5d8cf] bg-[#fffdfa] px-4 py-8 text-center text-[13.5px] text-[#3a3029]">{pt("No finance activity yet.")}</div>
        )}
      </div>
    </section>
  );
}
