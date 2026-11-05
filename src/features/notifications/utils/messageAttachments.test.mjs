import test from "node:test";
import assert from "node:assert/strict";
import { extractAttachmentsFromMessage } from "./messageAttachments.js";
test("extracts inline attachment URLs while preserving support message",()=>{
 const result=extractAttachmentsFromMessage("Order not received. Attachment: https://res.cloudinary.com/example/image/upload/receipt.png");assert.equal(result.message,"Order not received.");assert.equal(result.attachments.length,1);assert.equal(result.attachments[0].isImage,true);
});
test("handles line breaks, repeated URLs, and Norwegian attachment labels",()=>{
 const result=extractAttachmentsFromMessage("Details\nAttachment: https://example.com/a.pdf\nVedlegg: https://example.com/a.pdf");assert.equal(result.message,"Details");assert.equal(result.attachments.length,1);
});
test("does not convert unsafe or credential-bearing attachments to clickable links",()=>{
 for(const message of ["Attachment: javascript:alert(1)","Attachment: https://user:password@example.com/a.png"]){const result=extractAttachmentsFromMessage(message);assert.equal(result.message,message);assert.equal(result.attachments.length,0);}
});
