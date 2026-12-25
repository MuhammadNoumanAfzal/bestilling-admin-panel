import { payoutDate, pt, usePayoutLanguage } from "../../payoutTranslation.js";
function hasValue(value) {
  return value != null && !["", "pending update", "not available", "not provided", "n/a", "not scheduled"].includes(String(value).trim().toLowerCase());
}

function ContractTile({ label, mono = false, value }) {
  usePayoutLanguage();
  if (!hasValue(value)) return null;
  return (
    <div className="rounded-[12px] border border-[#efe6de] bg-[#faf7f4] px-3.5 py-2.5">
      <p className="text-[10.5px] font-bold uppercase tracking-[0.11em] text-[#3a3029]">{pt(label)}</p>
      <p className={`mt-1 break-all text-[13.5px] font-semibold text-[#14100d] ${mono ? "font-mono text-[12.5px]" : ""}`}>
        {value}
      </p>
    </div>
  );
}

function InfoRow({ highlight = false, label, value }) {
  usePayoutLanguage();
  if (!hasValue(value)) return null;
  return (
    <div className={`flex items-center justify-between gap-4 px-3.5 py-2.5 ${highlight ? "rounded-[10px] bg-[#fff4ec]" : ""}`}>
      <span className={`text-[13.5px] ${highlight ? "font-bold text-[#14100d]" : "font-medium text-[#3a3029]"}`}>{pt(label)}</span>
      <span className={`text-right text-[14px] tabular-nums ${highlight ? "font-extrabold text-[#c45f2b]" : "font-semibold text-[#14100d]"}`}>
        {value}
      </span>
    </div>
  );
}

function formatHistoryAction(action) {
  return String(action || "Activity")
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatHistoryActor(item) {
  const actorName = String(item?.actorName || "").trim();
  const actorType = String(item?.actorType || "").trim();

  if (actorName && actorType) {
    return `${actorName} · ${pt(actorType)}`;
  }

  return actorName || pt(actorType || "System");
}

function parsePaymentHistoryNote(note) {
  const rawNote = String(note || "").trim();

  if (!rawNote) {
    return {
      summary: "",
      reference: "",
      note: "",
    };
  }

  const referenceMatch = rawNote.match(/reference:\s*(.*?)(?=(?:\s+note:)|$)/i);
  const noteMatch = rawNote.match(/note:\s*(.*)$/i);
  const summary = rawNote
    .replace(/reference:\s*.*?(?=(?:\s+note:)|$)/i, "")
    .replace(/note:\s*.*$/i, "")
    .trim()
    .replace(/\s{2,}/g, " ");

  return {
    summary,
    reference: referenceMatch?.[1]?.trim() || "",
    note: noteMatch?.[1]?.trim() || "",
  };
}

function HistoryList({ items }) {
  usePayoutLanguage();
  if (!Array.isArray(items) || items.length === 0) {
    return (
      <p className="text-[14px] text-[#2f2722]">{pt("No history entries available.")}</p>
    );
  }

  return (
    <div className="relative space-y-4 pl-6">
      <span className="pointer-events-none absolute bottom-3 left-[7px] top-3 w-[2px] rounded-full bg-[#f0dfd3]" />
      {items.map((item) => {
        const parsedHistoryNote = parsePaymentHistoryNote(item.note);

        return (
          <article
            key={item.id}
            className="relative rounded-[16px] border border-[#ebe0d6] bg-[#fffdfc] p-4 transition hover:border-[#e2cbb9]"
          >
            <span className="absolute -left-[23px] top-5 h-3.5 w-3.5 rounded-full border-[3px] border-[#cf6e38] bg-white shadow-[0_0_0_3px_#fff5ee]" />
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-[14px] font-bold text-[#14100d]">
                      {pt(formatHistoryAction(item.action))}
                    </h4>
                    {(item.fromStatus || item.toStatus) ? (
                      <span className="inline-flex items-center rounded-full border border-[#f0d5c3] bg-[#fff4ec] px-2.5 py-0.5 text-[11px] font-semibold text-[#b85a2a]">
                        {pt("{{from}} to {{to}}", { from: pt(item.fromStatus || "Unknown"), to: pt(item.toStatus || "Unknown") })}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-[12.5px] font-medium text-[#3a3029]">
                    {formatHistoryActor(item)}
                  </p>
                </div>

                <span className="inline-flex shrink-0 items-center self-start rounded-full border border-[#ede2d8] bg-[#faf6f2] px-3 py-1 text-[12px] font-semibold text-[#1f1916]">
                  {payoutDate(item.createdAt || item.createdAtLabel)}
                </span>
              </div>

              {item.note ? (
                <div className="rounded-[12px] border border-[#efe5dc] bg-[#faf7f4] px-3.5 py-3">
                  {parsedHistoryNote.summary ? (
                    <p className="text-[13px] font-medium leading-6 text-[#1f1916]">
                      {parsedHistoryNote.summary}
                    </p>
                  ) : null}

                  {(parsedHistoryNote.reference || parsedHistoryNote.note) ? (
                    <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                      {parsedHistoryNote.reference ? (
                        <div className="rounded-[10px] border border-[#ebe0d6] bg-white px-3 py-2.5">
                          <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#2f2722]">{pt("Transfer Reference")}</p>
                          <p className="mt-1 break-words text-[13px] font-semibold text-[#14100d]">
                            {parsedHistoryNote.reference}
                          </p>
                        </div>
                      ) : null}
                      {parsedHistoryNote.note ? (
                        <div className="rounded-[10px] border border-[#ebe0d6] bg-white px-3 py-2.5">
                          <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#2f2722]">{pt("Verification Note")}</p>
                          <p className="mt-1 break-words text-[13px] font-semibold leading-6 text-[#14100d]">
                            {parsedHistoryNote.note}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function Section({ children, title }) {
  usePayoutLanguage();
  return (
    <section className="overflow-hidden rounded-[20px] border border-[#e3d8ce] bg-white shadow-[0_10px_28px_rgba(55,31,13,0.05)]">
      <div className="border-b border-[#efe6de] bg-[#fffaf6] px-5 py-4">
        <h3 className="text-[17px] font-bold text-[#14100d]">{pt(title)}</h3>
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

function ReceiptPreview({ url }) {
  usePayoutLanguage();
  const normalizedUrl = `${url || ""}`.trim();

  if (!normalizedUrl || normalizedUrl === "Not available") {
    return null;
  }

  const isImage = /\.(png|jpe?g|webp|gif)($|\?)/i.test(normalizedUrl);

  return (
    <div className="mt-4 rounded-[14px] border border-[#ecdcd0] bg-white px-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[14px] font-semibold text-[#221914]">{pt("Uploaded receipt")}</p>
        <a
          className="text-[13px] font-semibold text-[#cf6e38] hover:text-[#bc6030]"
          href={normalizedUrl}
          rel="noreferrer"
          target="_blank"
        >{pt("Open file")}</a>
      </div>
      {isImage ? (
        <img
          alt={pt("Customer payment receipt")}
          className="mt-3 max-h-[320px] w-full rounded-[12px] border border-[#eee3db] object-contain"
          src={normalizedUrl}
        />
      ) : (
        <p className="mt-3 break-all text-[13px] leading-6 text-[#5b4f48]">{normalizedUrl}</p>
      )}
    </div>
  );
}

export default function PaymentFinanceContractCard({ payout }) {
  usePayoutLanguage();
  const invoice = payout.contractInvoice;
  const settlement = payout.settlement;
  const commission = payout.commission;

  if (!invoice && !settlement && !commission) {
    return null;
  }

  return (
    <div className="space-y-4">
      {invoice ? (
        <Section title={pt("Invoice Contract Details")}>
          <div className="grid gap-3 sm:grid-cols-2">
            <ContractTile label={pt("Customer Payment Status")} value={pt(invoice.paymentStatus)} />
            <ContractTile label={pt("Payment Method")} value={pt(invoice.paymentMethod)} />
            {invoice.provider ? <ContractTile label={pt("Payment provider")} value={invoice.provider} /> : null}
            {invoice.dinteroPaymentProduct ? <ContractTile label={pt("Payment product")} value={invoice.dinteroPaymentProduct} /> : null}
            {invoice.dinteroTransactionId ? <ContractTile label={pt("Dintero transaction ID")} mono value={invoice.dinteroTransactionId} /> : null}
            {invoice.dinteroSessionId ? <ContractTile label={pt("Dintero session ID")} mono value={invoice.dinteroSessionId} /> : null}
            <ContractTile label={pt("Reference")} value={invoice.paymentReference} />
            <ContractTile label={pt("Issued At")} value={payoutDate(invoice.issuedAtLabel)} />
            <ContractTile label={pt("Due Date")} value={payoutDate(invoice.dueDateLabel)} />
            <ContractTile label={pt("Paid At")} value={payoutDate(invoice.paidAtLabel)} />
            <ContractTile label={pt("Verified At")} value={payoutDate(invoice.verifiedAtLabel)} />
            <ContractTile label={pt("Rejected At")} value={payoutDate(invoice.rejectedAtLabel)} />
          </div>

          {invoice.paymentReport && [invoice.paymentReport.paymentDate, invoice.paymentReport.reportedAtLabel, invoice.paymentReport.transferReference, invoice.paymentReport.receiptUrl].some(hasValue) ? (
            <div className="mt-5 rounded-[14px] border border-[#f1e2d7] bg-[#fff8f3] px-4 py-4">
              <p className="text-[14px] font-semibold text-[#221914]">{pt("Reported Payment")}</p>
              <div className="mt-3 space-y-3">
                <InfoRow label={pt("Payment Date")} value={invoice.paymentReport.paymentDate} />
                <InfoRow label={pt("Reported At")} value={payoutDate(invoice.paymentReport.reportedAtLabel)} />
                <InfoRow label={pt("Transfer Reference")} value={invoice.paymentReport.transferReference} />
                <InfoRow
                  label={pt("Receipt File")}
                  value={
                    invoice.paymentReport.receiptUrl && invoice.paymentReport.receiptUrl !== "Not available" ? (
                      <a
                        className="inline-flex items-center rounded-full border border-[#edc7b2] bg-[#fff4ec] px-3 py-1.5 text-[13px] font-semibold text-[#c45f2f] transition hover:border-[#d7a98d] hover:text-[#ab5228]"
                        href={invoice.paymentReport.receiptUrl}
                        rel="noreferrer"
                        target="_blank"
                      >{pt("Open uploaded receipt")}</a>
                    ) : (
                      pt("Not available")
                    )
                  }
                />
              </div>
              {invoice.paymentReport.note ? (
                <div className="mt-3 rounded-[14px] border border-[#efe3d8] bg-white/85 px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a78772]">{pt("Customer Note")}</p>
                  <p className="mt-1 text-[13px] leading-6 text-[#5b4f48]">
                    {invoice.paymentReport.note}
                  </p>
                </div>
              ) : null}
              <ReceiptPreview url={invoice.paymentReport.receiptUrl} />
            </div>
          ) : null}
        </Section>
      ) : null}

      {settlement ? (
        <Section title={pt("Settlement & Commission")}>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-[16px] border border-[#efe6de] bg-[#fcfaf8] p-3">
              <p className="px-3.5 pb-2 pt-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#c45f2b]">{pt("Settlement")}</p>
              <div className="divide-y divide-[#f1e8e0]">
                <InfoRow label={pt("Settlement Number")} value={settlement.settlementNumber} />
                <InfoRow label={pt("Settlement Status")} value={pt(settlement.statusLabel)} />
                <InfoRow label={pt("Gross Order Amount")} value={settlement.grossOrderAmount} />
                <InfoRow label={pt("Tax Amount")} value={settlement.taxAmount} />
                <InfoRow label={pt("Delivery Fee")} value={settlement.deliveryFee} />
                <InfoRow label={pt("Service Fee")} value={settlement.serviceFee} />
                <InfoRow highlight label={pt("Vendor Payable")} value={settlement.vendorPayable} />
                <InfoRow label={pt("Funded At")} value={payoutDate(settlement.fundedAtLabel)} />
                <InfoRow label={pt("Ready For Payout")} value={payoutDate(settlement.readyForPayoutAtLabel)} />
                <InfoRow label={pt("Settled At")} value={payoutDate(settlement.settledAtLabel)} />
              </div>
            </div>

            <div className="rounded-[16px] border border-[#efe6de] bg-[#fcfaf8] p-3">
              <p className="px-3.5 pb-2 pt-1 text-[11px] font-bold uppercase tracking-[0.14em] text-[#c45f2b]">{pt("Commission")}</p>
              <div className="divide-y divide-[#f1e8e0]">
                <InfoRow label={pt("Commission Status")} value={pt(commission?.status || "Not available")} />
                <InfoRow label={pt("Commission Model")} value={pt(commission?.model || "Not available")} />
                <InfoRow label={pt("Commission Rate")} value={commission?.ratePercentLabel || "Not available"} />
                <InfoRow label={pt("Gross Commission")} value={commission?.grossCommission || "Not available"} />
                <InfoRow highlight label={pt("Total Commission")} value={commission?.totalCommission || "Not available"} />
                <InfoRow label={pt("Fixed Fee")} value={commission?.fixedFee || "Not available"} />
                <InfoRow label={pt("VAT on Commission")} value={commission?.vatOnCommission || "Not available"} />
                <InfoRow label={pt("Locked At")} value={commission?.lockedAtLabel || "Not available"} />
                <InfoRow label={pt("Adjusted At")} value={commission?.adjustedAtLabel || "Not available"} />
              </div>
            </div>
          </div>

          {commission?.note ? (
            <div className="mt-4 rounded-[14px] border border-[#f1e2d7] bg-[#fff8f3] px-4 py-4 text-[13px] leading-6 text-[#5b4f48]">
              {commission.note}
            </div>
          ) : null}
        </Section>
      ) : null}

      {settlement?.history?.length ? (
        <Section title={pt("Settlement History")}>
          <HistoryList items={settlement.history} />
        </Section>
      ) : null}
    </div>
  );
}
