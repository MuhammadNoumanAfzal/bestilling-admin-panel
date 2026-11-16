import { ag, useAgreementLanguage } from "./agreementTranslations.js";
import { useEffect, useRef, useState } from "react";
import { agreementRequest } from "./agreementApi";
import { buttonClass, inputClass, ErrorNotice } from "./AgreementUi";
export default function TemplateDialog({ onClose, onPublished }) {
  useAgreementLanguage();
  const dialog = useRef(null),
    pending = useRef(false);
  const [version, setVersion] = useState(""),
    [title, setTitle] = useState(""),
    [file, setFile] = useState(null),
    [confirmed, setConfirmed] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  async function submit(e) {
    e.preventDefault();
    if (pending.current || !file || !confirmed) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      if (file.size > 10 * 1024 * 1024)
        throw new Error(ag("PDF must be 10 MB or smaller."));
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-")
        throw new Error(ag("Choose a valid PDF file."));
      let binary = "";
      for (let i = 0; i < bytes.length; i += 8192)
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      await agreementRequest("template", {
        input: {
          version: version.trim(),
          title: title.trim(),
          pdfBase64: btoa(binary),
          fileName: file.name,
          confirmedLegalReview: true,
          idempotencyKey,
        },
      });
      await onPublished();
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        if (busy) e.preventDefault();
        else onClose();
      }}
      className="m-auto max-h-[90dvh] w-[min(94vw,540px)] overflow-y-auto rounded-2xl bg-white p-6 text-[#40342b] shadow-2xl backdrop:bg-black/40"
    >
      <form onSubmit={submit} className="space-y-4">
        <h2 className="text-xl font-bold">{ag("Upload new contract version")}</h2>
        <p className="text-sm leading-6 text-[#826d5b]">{ag("Publish an approved English contract PDF for future agreements. Existing signed documents remain unchanged. GoCatering must separately decide which vendors need a new agreement.")}</p>
        {error && <ErrorNotice message={error} />}
        <label className="block text-sm">{ag("Version")}<input
            required
            maxLength={40}
            value={version}
            onChange={(e) => setVersion(e.target.value)}
            disabled={busy}
            className={inputClass}
          />
        </label>
        <label className="block text-sm">{ag("Document title")}<input
            required
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={busy}
            className={inputClass}
          />
        </label>
        <label className="block text-sm">{ag("Contract PDF (up to 10 MB)")}<input
            required
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => {
              setFile(e.target.files[0] || null);
              setConfirmed(false);
            }}
            disabled={busy}
            className={inputClass}
          />
        </label>
        <label className="flex gap-2 text-xs leading-5">
          <input
            type="checkbox"
            required
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            disabled={busy}
          />{ag("I confirm this is the reviewed production contract, contains no sample data, and is approved for publication.")}</label>
        <footer className="flex justify-end gap-3 pt-3">
          <button type="button" disabled={busy} onClick={onClose}>{ag("Cancel")}</button>
          <button
            className={buttonClass}
            disabled={busy || !confirmed || !file}
          >
            {busy ? "Publishing..." : ag("Publish version")}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
