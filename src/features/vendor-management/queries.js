export const SCHEMA_QUERY = `
  query AdminVendorManagementSchema {
    __schema {
      queryType { fields { name args { name } } }
      mutationType { fields { name args { name } } }
    }
  }
`;
export const VENDOR_WORKSPACE_QUERY = `
  query AdminVendorWorkspace($id: ID!) {
    vendor(id: $id) {
      id name email contact postCode logoUrl coverPhotoUrl fileId coverPhotoFileId isKitchenActive
      serviceAreas { id name city region postCode isActive }
      availableServiceAreas { id name city region postCode isActive }
      businessSettings {
        id businessAddress businessDescription organizationNumber establishedYear businessType
        businessProfile {businessName businessEmail phoneNumber businessAddress businessDescription taxId establishedYear cuisineType {id name} cuisineTypes {id name} businessType {id name} customCuisineType customBusinessType}
        regionalPreferences {language {code label} currency {code label} timeZone {value label}}
        account {id fullName emailAddress phoneNumber role username accountId avatar {fileUrl}}
        notifications { newOrder orderUpdates reviewsRatings promosTips emailNotifications pushNotifications smsNotifications }
        businessHours { id day enabled openTime closeTime }
        specialClosures { id startDate endDate reason type { id name } }
      }
      deliverySettings {
        deliveryMode deliveryAvailable pickupAvailable pickupAddress pickupInstructions
        baseDeliveryFee freeDeliveryOver sameFeeAllDistances deliveryDays
        deliveryTimeSlots { day start end } maxDeliveriesPerDay maxOrdersPerTimeSlot minimumOrderNoticeHours
      }
    }
  }
`;
export const TAXONOMY_QUERY = `
  query AdminVendorManagementOptions {
    categories { edges { node { id name } } }
    allergens { id name }
    dietaryTags { id name isActive }
    foodTypes { id name }
    vendorSettingsBootstrap { closureTypes { id name } cuisineTypes {id name isActive} businessTypes {id name isActive} languages {code label isActive} }
    productTypeChoices menuStatusChoices pricingTypeChoices
  }
`;
export const CATALOG_QUERY = `
  query AdminVendorCatalog($vendor: String!, $first: Int!, $after: String, $productType: String!) {
    vendorMenus(vendor: $vendor, first: $first, after: $after, productType: $productType) {
      edges { cursor node { id title name description productType menuStatus priceWithTax minimumGuests addOnType coverImage { fileUrl } vendor { id } } }
      pageInfo { hasNextPage endCursor }
    }
  }
`;
export const PRODUCT_DETAIL_QUERY = `
  query AdminManagedProduct($id: ID!) {
    product(id: $id) {
      id name title description productType menuStatus pricingType priceWithTax taxPercent minimumGuests minimumQuantity
      minLeadTimeHours isAvailabilityWindowEnabled availableFrom availableUntil addOnType
      allergens dietaryTags { id name } foodTypes { id name }
      category { id } vendor { id } coverImage { fileUrl fileId }
      attachments { edges { node { fileUrl fileId isCover } } }
      menuItems { id title description imageUrl fileId allergens { id name } order }
    }
  }
`;
export const SAVE_PRODUCT = `
  mutation AdminSaveManagedProduct($input: ProductInput!, $attachments: [ProductAttachmentInput]) {
    productMutation(input: $input, attachments: $attachments) { success message instance { id vendor { id } } }
  }
`;
export const DELETE_PRODUCT = `
  mutation AdminDeleteManagedProduct($id: ID!) { productDelete(id: $id) { success message } }
`;
export const SAVE_PROFILE = `
  mutation AdminSaveVendorProfile($input: VendorUpdateMutationInput!) {
    vendorUpdate(input: $input) { success message errors { field messages } instance { id name } }
  }
`;
export const VENDOR_ORDERS = `
  query AdminManagedVendorOrders($vendorId: ID!, $page: Int!, $pageSize: Int!) {
    adminVendorOrders(vendorId: $vendorId, pagination: { page: $page, pageSize: $pageSize }) {
      items { id customerName event guests deliveryDate deliveryTime status }
      pageInfo { page totalPages totalItems hasNextPage hasPreviousPage }
    }
  }
`;
export const ACTIVITY_QUERY = `
  query AdminManagedVendorActivity($vendorId: ID!) {
    vendorAuditLog(vendorId: $vendorId) { id action status note createdAt actor { id fullName } metadata }
  }
`;
// These existing self-service operations MUST gain vendorId + admin authorization server-side.
// They are never sent unless live schema introspection confirms the vendorId argument.
export const TARGETED_OPERATIONS = {
  business: { name: "updateVendorBusinessProfile", type: "VendorBusinessProfileInput!", selection: "success message errors { field message code }" },
  images: { name: "vendorSettingsMutation", type: "VendorSettingsInput!", selection: "success message" },
  page: { name: "vendorSettingsMutation", type: "VendorSettingsInput!", selection: "success message" },
  delivery: { name: "updateVendorDeliverySettings", type: "VendorDeliverySettingsInput!", selection: "success message errors { field message code }" },
  notifications: { name: "updateVendorNotificationPreferences", type: "VendorNotificationPreferencesInput!", selection: "success message errors { field message code }" },
  hours: { name: "updateVendorBusinessHours", type: "[VendorBusinessHourInput!]!", selection: "success message errors { field message code }" },
  closure: { name: "upsertVendorSpecialClosure", type: "VendorSpecialClosureInput!", selection: "success message errors { field message code }" },
};
