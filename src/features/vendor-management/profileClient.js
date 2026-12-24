import { canonicalId, imageUrl, unwrapMutation } from "./model.js";
export const PAYOUT_QUERY = `query ManagedVendorPayout($vendorId: ID!) {
  adminVendorPayoutProfile(vendorId:$vendorId) {id vendorId payoutMethod accountHolderName bankName accountNumber iban swiftBic routingNumber branchName branchCode billingAddress city postalCode country bankDetailsVerified verificationStatus verificationNote dinteroAccountId dinteroOnboardingStatus dinteroOnboardingStatusLabel dinteroOnboardingStatusLabelEn dinteroOnboardingUrl dinteroApprovalCaseId dinteroOnboardingError dinteroApprovedAt dinteroLastSyncedAt dinteroFormEmailSentAt dinteroIsApproved}
}`;
export const PAYOUT_SAVE = `mutation ManagedVendorBank($input: VendorPayoutProfileInput!) {
  upsertVendorPayoutProfile(input:$input) {success message payoutProfile {id vendorId bankDetailsVerified verificationStatus dinteroAccountId dinteroOnboardingStatus dinteroOnboardingStatusLabel dinteroOnboardingStatusLabelEn dinteroOnboardingUrl dinteroApprovalCaseId dinteroOnboardingError dinteroApprovedAt dinteroLastSyncedAt dinteroFormEmailSentAt dinteroIsApproved}}
}`;
export function createProfileApi(request, base) {
  return {
    async payout(vendorId) {
      const data = await request(PAYOUT_QUERY, { vendorId });
      if (!Object.hasOwn(data, "adminVendorPayoutProfile")) throw new Error("Payout details could not be loaded.");
      const profile = data.adminVendorPayoutProfile;
      if (profile && canonicalId(profile.vendorId) !== canonicalId(vendorId)) throw new Error("Payout details do not belong to this vendor.");
      return profile;
    },
    async savePayout(vendorId, values, current) {
      if (!vendorId || !values.accountHolderName.trim() || (!values.accountNumber.trim() && !current?.iban)) throw new Error("Enter an account holder and account number.");
      const input = { vendorId, payoutMethod: current?.payoutMethod || "BANK_TRANSFER", accountHolderName: values.accountHolderName.trim(), bankName: values.bankName.trim(), accountNumber: values.accountNumber.trim() };
      // Preserve bank fields outside this form rather than clearing existing international details.
      for (const field of ["iban","swiftBic","routingNumber","branchName","branchCode","billingAddress","city","postalCode","country"]) {
        if (current?.[field]) input[field] = current[field];
      }
      const result = unwrapMutation(await request(PAYOUT_SAVE,{input}),"upsertVendorPayoutProfile");
      if (!result.payoutProfile || canonicalId(result.payoutProfile.vendorId) !== canonicalId(vendorId)) throw new Error("The server did not confirm this vendor's payout details.");
      return result;
    },
    async business(vendorId, values, initial, supported, reason) {
      if (!values.name.trim() || !values.contact.trim()) throw new Error("Business name and contact phone are required.");
      if (!/^\d{4}$/.test(values.postCode)) throw new Error("Enter a four-digit Norwegian postal code.");
      if (!values.businessAddress.trim()) throw new Error("Business address is required.");
      const basicKeys=["name","email","contact","postCode"];
      const businessKeys=["businessAddress","businessDescription","taxId"];
      const basicChanged=basicKeys.some(key=>values[key]!==initial[key]);
      const detailsChanged=businessKeys.some(key=>values[key]!==initial[key]);
      let saved=false, result;
      try {
        if (detailsChanged) {
          result=await base.targeted("business",vendorId,Object.fromEntries(businessKeys.map(key=>[key,String(values[key]||"").trim()])),supported,reason);
          saved=true;
        }
        if (basicChanged) result=await base.profile({id:vendorId,name:values.name.trim(),email:values.email.trim(),contact:values.contact.trim(),postCode:Number(values.postCode)},supported,reason);
        return result || {success:true};
      } catch(error) {
        if(saved) throw new Error("Some business details were saved, but the contact details could not be saved. Refresh the page before retrying.",{cause:error});
        throw error;
      }
    },
    async images(vendorId, values, supported) {
      return base.profile({id:vendorId,logoUrl:imageUrl(values.logoUrl),coverPhotoUrl:imageUrl(values.coverPhotoUrl)},supported);
    },
  };
}
