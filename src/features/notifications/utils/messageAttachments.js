export function extractAttachmentsFromMessage(value) {
  const attachments = [];
  const seen = new Set();
  const message = String(value || "").replace(/\b(?:Attachments?|Vedlegg):\s*(https?:\/\/[^\s<>"']+)/gi, (match, rawUrl) => {
    try {
      const url = new URL(rawUrl.replace(/[.,;]+$/, ""));
      if (!/^https?:$/.test(url.protocol) || url.username || url.password) return match;
      if (!seen.has(url.href)) {
        let fileName = url.pathname.split("/").filter(Boolean).pop() || "Attachment";
        try { fileName = decodeURIComponent(fileName); } catch { /* Keep the encoded filename. */ }
        attachments.push({ id: url.href, url: url.href, fileName, isImage: /\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(url.pathname) });
        seen.add(url.href);
      }
      return "";
    } catch { return match; }
  }).replace(/[ \t]+\n/g,"\n").replace(/\n{3,}/g,"\n\n").trim();
  return { message, attachments };
}
