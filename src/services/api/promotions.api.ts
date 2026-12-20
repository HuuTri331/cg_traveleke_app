import { apiClient } from './client';
import { revalidateHotelPromotionsAction } from '@/app/actions/promotions-revalidate';

export interface ServiceRoomTierPricingRule {
  roomId: string;
  roomName: string;
  offerMode: 'PAID_ADDON' | 'INCLUDED_QUOTA';
  includedFreeUnits: number;
  quotaCycle: string | null;
  paidUnitPrice: number;
  ruleSummary: string;
}

export interface HotelPromotionCatalogService {
  id: string;
  name: string;
  unit: string;
  basePrice: number;
  catalogBasePrice?: number;
  paidUnitPrice?: number;
  effectiveUnitPrice?: number | null;
  isComplimentary: boolean;
  isCatalogComplimentary?: boolean;
  isGlobalComplimentary?: boolean;
  isFreeAllOnThisLuxuryTier?: boolean;
  serviceType: string;
  categoryName: string | null;
  offerMode?: string | null;
  includedQuantity?: number | null;
  quotaCycle?: string | null;
  allowExtraPurchase?: boolean;
  canPurchase?: boolean;
  eligibleForServicePromotion?: boolean;
  hasTierSponsoredFreeQuota?: boolean;
  includedFreeUnits?: number;
  exclusionReason?: string | null;
  includedInRoomIds?: string[];
  includedInRoomNames?: string[];
  roomPricingRules?: ServiceRoomTierPricingRule[];
}

export interface HotelPromotionCatalogRoom {
  id: string;
  hotelId: string;
  name: string;
  serviceTier: string;
  pricePerNight: number;
  maxAdults: number;
  maxChildren: number;
  status: string;
  services: HotelPromotionCatalogService[];
  paidServices?: HotelPromotionCatalogService[];
  excludedComplimentaryServices?: HotelPromotionCatalogService[];
}

export interface HotelPromotionEligibilityCatalog {
  hotelId: string;
  canManage: boolean;
  viewerRole: 'ADMIN' | 'MANAGER' | 'EMPLOYEE';
  rooms: HotelPromotionCatalogRoom[];
  services?: HotelPromotionCatalogService[];
}

export interface SelectedServiceSelectionPayload {
  serviceId: string;
  quantity?: number;
  totalQuantity?: number;
  roomQuantities?: number[];
}

export interface TierServiceQuoteBreakdown {
  serviceId: string;
  serviceName: string;
  categoryName: string | null;
  unit: string;
  benefitSource: 'HOTEL_COMMON' | 'ROOM_TIER';
  offerMode: 'GLOBAL_INCLUDED' | 'INCLUDED_ALL' | 'INCLUDED_QUOTA' | 'PAID_ADDON';
  quotaCycle: 'PER_NIGHT' | 'PER_STAY' | 'UNLIMITED' | null;
  includedPerRoomPerCycle: number | null;
  includedUnitsTotal: number;
  totalDesiredUnits: number;
  unusedIncludedUnits: number;
  payableExtraUnits: number;
  canPurchaseExtra: boolean;
  basePrice: number;
  effectiveUnitPrice: number | null;
  version: number;
  perRoomBreakdown?: Array<{
    roomIndex: number;
    includedUnits: number;
    desiredUnits: number;
    unusedIncludedUnits: number;
    payableExtraUnits: number;
  }>;
}

export type PromotionProgramKind = 'ROOM_RENTAL' | 'ROOM_SERVICE';

export interface PromotionCampaignPackageConfig {
  promotionKind?: PromotionProgramKind;
  includedQuotas?: Array<{ serviceCode: string; serviceName: string; quantity: number }>;
  roomPriceDiscountPercent?: number;
  allocatedRoomIds?: string[];
  roomSelectionMode?: 'ALL_ROOMS' | 'SELECTED_ROOMS';
  applyRoomDiscount?: boolean;
  applyServiceDiscount?: boolean;
  serviceSelectionMode?: 'NONE' | 'ALL_ROOM_SERVICES' | 'SELECTED_ROOM_SERVICES';
  serviceDiscountType?: 'PERCENT' | 'FIXED_AMOUNT' | 'SERVICE_CREDIT' | 'PACKAGE_FIXED';
  serviceDiscountValue?: number;
  maxDiscountedNights?: number | null;
}

export interface PromotionCampaignItem {
  id: string;
  hotelId: string;
  code: string;
  name: string;
  description?: string | null;
  campaignType: string;
  status: string;
  chargeComponentType: string;
  targetScope: 'ALL_ROOMS' | 'ROOM_IDS' | 'ALL_SERVICES' | 'SERVICE_IDS';
  targetRoomIds?: string[] | null;
  targetServiceIds?: string[] | null;
  stayStartDate: string;
  stayEndExclusiveDate: string;
  bookableStartAt?: string | null;
  bookableEndAt?: string | null;
  serviceStartHour?: number | null;
  serviceEndHour?: number | null;
  discountType: 'PERCENT' | 'FIXED_AMOUNT' | 'SERVICE_CREDIT' | 'PACKAGE_FIXED';
  discountValue: number;
  floorPrice: number;
  maxDiscountPerNight?: number | null;
  maxDiscountPerBooking?: number | null;
  minNights: number;
  minRooms: number;
  minGuests: number;
  minOrderAmount?: number;
  benefitKind: 'ROOM_PRICE_ADJUSTMENT' | 'SERVICE_BENEFIT_CREDIT' | 'INCLUDED_QUOTA';
  existingBookingsEligible: boolean;
  retroactiveMode: boolean;
  budgetTotal?: number | null;
  budgetReserved: number;
  budgetConsumed: number;
  redemptionsCount: number;
  packageConfig?: PromotionCampaignPackageConfig | null;
  version: number;
  createdAt: string;
  promotionKind?: PromotionProgramKind;
  hasStarted?: boolean;
  hasEnded?: boolean;
  usedOrdersCount?: number;
  hasOrdersUsed?: boolean;
  canEdit?: boolean;
  editLockCode?: 'STAFF_READ_ONLY' | 'CAMPAIGN_ENDED' | 'LOCKED_ACTIVE_WITH_ORDERS' | null;
  editLockReason?: string | null;
}

export interface PostPaymentRoomNightSupportLine {
  flowKind: 'ROOM_NIGHT_RENTAL';
  unitKey: string;
  ticketId: string | null;
  ticketCode: string | null;
  roomTypeId: string;
  roomTypeName: string;
  quantity: number;
  baseRatePerNight: number;
  campaignId: string;
  campaignCode: string;
  campaignName: string;
  campaignVersion: number;
  discountType: string;
  discountValue: number;
  overlappingNightsCount: number;
  perNightSupportAmount?: number;
  overlappingNights: Array<{
    nightDate: string;
    baseNightAmount: number;
    campaignFullNightDiscount: number;
    alreadyEnjoyedDiscount: number;
    supplementarySupportAmount: number;
  }>;
  supplementarySupportAmount: number;
}

export interface PostPaymentPaidServiceSupportLine {
  flowKind: 'PAID_ROOM_SERVICE';
  usageKey: string;
  sourceKind: 'PREPAID_TICKET_ADDON' | 'PREPAID_BOOKING_SNAPSHOT' | 'IN_STAY_SERVICE_REQUEST';
  roomTypeId: string | null;
  roomTypeName: string | null;
  serviceId: string;
  serviceName: string;
  totalOrderedQuantity?: number;
  includedFreeUnitsExcluded: number;
  paidQuantity: number;
  paidUnitPrice: number;
  paidGrossAmount: number;
  perUnitCampaignDiscount?: number;
  perUnitSupportAmount?: number;
  campaignFullServiceDiscount: number;
  alreadyEnjoyedDiscount: number;
  supplementarySupportAmount: number;
  campaignId: string;
  campaignCode: string;
  campaignName: string;
  campaignVersion: number;
  discountType: string;
  discountValue: number;
}

export type PostPaymentRewardSkipReason =
  | 'NOT_PAID'
  | 'BOOKING_CANCELLED_OR_INVALID_STATUS'
  | 'NO_ACTIVE_CAMPAIGNS'
  | 'STAY_OUTSIDE_PROMOTION_WINDOW'
  | 'PAID_AFTER_CAMPAIGN_PUBLISHED'
  | 'NO_MATCHING_PAID_ITEMS_FOR_ACTIVE_CAMPAIGNS'
  | 'ALREADY_FULLY_SETTLED';

export interface PostPaymentRewardBookingInspection {
  bookingId: string;
  bookingCode: string;
  hotelId: string;
  userId: string | null;
  customerName: string | null;
  bookingStatus: string;
  checkInLocalDate: string;
  checkOutLocalDate: string;
  stayNightsCount: number;
  paidAt: string | null;
  invoiceImmutable: true;
  originalInvoicePaidAmount: number;
  eligibleForNewSettlement: boolean;
  skipReason: PostPaymentRewardSkipReason | null;
  rentedRoomsSummary: Array<{
    roomTypeId: string;
    roomTypeName: string;
    quantity: number;
    baseRatePerNight: number;
  }>;
  roomNightSupportLines: PostPaymentRoomNightSupportLine[];
  paidServiceSupportLines: PostPaymentPaidServiceSupportLine[];
  alreadyCreditedRewardAmount: number;
  pendingSettlementRewardAmount: number;
  totalEligibleRewardAmount: number;
}

export interface PostPaymentRewardCandidatesResponse {
  hotelIds: string[];
  totalEligibleBookings: number;
  totalPendingRewardAmount: number;
  totalAlreadyCreditedAmount: number;
  items: PostPaymentRewardBookingInspection[];
}

export interface PostPaymentRewardSettlementResponse {
  bookingId: string;
  bookingCode: string;
  hotelId: string;
  userId: string | null;
  settledByStaffId: string | null;
  settledByRole: string | null;
  invoiceImmutable: true;
  originalInvoicePaidAmount: number;
  eligible: boolean;
  skipReason: PostPaymentRewardSkipReason | null;
  newlySettledRewardAmount: number;
  alreadyCreditedRewardAmount: number;
  totalCustomerRewardForBooking: number;
  items?: Array<{
    accountId: string;
    campaignId: string;
    campaignCode: string;
    campaignName: string;
    compensationType: 'ROOM_RENTAL' | 'PAID_ROOM_SERVICE';
    targetId: string;
    targetName: string;
    compensatedAmount: number;
    note: string;
  }>;
}

export interface PostPaymentSupportBookingPreview {
  bookingId: string;
  bookingCode: string;
  hotelId: string;
  bookingStatus: string;
  isPaidBeforePromo: boolean;
  invoiceImmutable: true;
  originalInvoicePaidAmount: number;
  rentedRoomsSummary: Array<{
    roomTypeId: string;
    roomTypeName: string;
    quantity: number;
    baseRatePerNight: number;
  }>;
  creditedSupportItems: Array<{
    accountId: string;
    campaignId: string | null;
    flowKind: 'ROOM_NIGHT_RENTAL' | 'PAID_ROOM_SERVICE';
    grantedAmount: number;
    availableAmount: number;
    note: string | null;
  }>;
  roomNightSupportLines: PostPaymentRoomNightSupportLine[];
  paidServiceSupportLines: PostPaymentPaidServiceSupportLine[];
  alreadyCreditedSupportAmount: number;
  additionalCalculatedSupportAmount: number;
  totalSupplementarySupportAmount: number;
  supportState:
    | 'CREDITED_TO_CUSTOMER_BALANCE'
    | 'CALCULATED_PENDING_CHECKIN'
    | 'NOT_PAID'
    | 'NO_POST_PAYMENT_PROMO_APPLICABLE';
}

export interface PostPaymentSupportCampaignPreview {
  campaignId: string;
  campaignCode: string;
  campaignName: string;
  hotelId: string;
  status: string;
  stayStartDate: string;
  stayEndExclusiveDate: string;
  discountTargetCategory: 'ROOM_NIGHT_RENTAL' | 'PAID_ROOM_SERVICE';
  discountType: string;
  discountValue: number;
  targetedRoomIds: string[] | null;
  targetedServiceIds: string[] | null;
  invoiceImmutable: true;
  eligiblePaidBookingsCount: number;
  totalAlreadyCreditedAmount: number;
  totalPendingCheckInSupportAmount: number;
  totalCampaignSupplementarySupportAmount: number;
  bookings: Array<{
    bookingId: string;
    bookingCode: string;
    bookingStatus: string;
    originalInvoicePaidAmount: number;
    alreadyCreditedSupportAmount: number;
    additionalCalculatedSupportAmount: number;
    totalBookingSupportAmount: number;
    supportState: PostPaymentSupportBookingPreview['supportState'];
    roomNightSupportLines: PostPaymentRoomNightSupportLine[];
    paidServiceSupportLines: PostPaymentPaidServiceSupportLine[];
  }>;
}

export interface BookingBenefitFolioResponse {
  bookingId: string;
  bookingCode: string;
  hotelId: string;
  refundProviderMode?: 'MOCK' | 'VNPAY_SANDBOX' | 'MANUAL_TEST' | string;
  isDemoMode?: boolean;
  originalEstimatedTotal: number;
  refundReceivableAmount: number;
  availableServiceCredit: number;
  inStayCompensatedGrantedTotal?: number;
  inStayCompensatedBalance?: number;
  customerTotalAvailableBalance?: number;
  postPaymentSupportPreview?: PostPaymentSupportBookingPreview | null;
  availableQuota: number;
  adjustmentRefundableWithoutConsent?: number;
  refundableButOffsetPermitted?: number;
  pureServiceVoucher?: number;
  pendingRefundSettlementAmount?: number;
  simulatedRefundedAmount?: number;
  settledRefundedAmount?: number;
  totalOutstandingLiability?: number;
  totalServiceAmountDue?: number;
  serviceReceivables?: Array<{
    serviceRequestId: string;
    serviceId: string;
    serviceName: string;
    status: string;
    grossTotal: number;
    directDiscountAmount: number;
    netTotal: number;
    creditsApplied: number;
    redeemedAmount: number;
    redeemedQuota: number;
    cashPaid: number;
    amountDue: number;
    remainingPayable: number;
    settlementStatus: string;
  }>;
  refundIntents?: Array<{
    id: string;
    amount: number;
    channel: string;
    status: string;
    providerRef?: string | null;
    payoutReceiptRef?: string | null;
    createdAt: string;
  }>;
  accounts: Array<{
    id: string;
    benefitKind: string;
    sourceType?: string;
    status: string;
    grantedAmount: number;
    redeemedAmount: number;
    reversedAmount: number;
    refundedAmount: number;
    availableAmount: number;
    grantedQuota: number;
    usedQuota: number;
    availableQuota: number;
    allowedServiceIds?: string[] | null;
    customerAcceptedCredit: boolean;
    note?: string | null;
  }>;
  ledger: Array<{
    id: string;
    entryType: string;
    amountDelta: number;
    balanceAfter: number;
    quotaDelta: number;
    quotaAfter: number;
    serviceRequestId?: string | null;
    performedBy?: string | null;
    reason?: string | null;
    occurredAt: string;
  }>;
}

export interface BundledServiceQuoteLine {
  serviceId: string;
  serviceName: string;
  categoryName: string | null;
  unit: string;
  serviceType: string;
  isComplimentary: boolean;
  quantity: number;
  baseUnitPrice: number;
  grossTotal: number;
  discountAmount: number;
  netTotal: number;
  appliedCampaignId: string | null;
  appliedCampaignCode: string | null;
  appliedCampaignName: string | null;
  appliedCampaignVersion: number | null;
}

export interface QuoteRoomLineItemPayload {
  clientItemId?: string;
  roomId: string;
  roomCount: number;
  adultsCount?: number;
  childrenCount?: number;
  totalGuests?: number;
  guestNames?: string[];
  selectedServices?: SelectedServiceSelectionPayload[];
}

export interface InvoiceTicketPreviewLine {
  ticketIndex: number;
  ticketLabel: string;
  clientItemId: string | null;
  roomTypeId: string;
  roomTypeName: string;
  adultsCount: number;
  childrenCount: number;
  guestName: string | null;
  roomGrossAmount: number;
  roomDiscountAmount: number;
  roomNetAmount: number;
  serviceGrossAmount: number;
  serviceDiscountAmount: number;
  serviceNetAmount: number;
  allocatedPayableAmount: number;
  services: Array<{
    serviceId: string;
    serviceName: string;
    unit: string;
    offerMode: string;
    includedUnits: number;
    paidExtraUnits: number;
    unitPrice: number;
    grossAmount: number;
    discountAmount: number;
    netAmount: number;
  }>;
}

export interface MultiRoomLineQuoteSummary {
  lineIndex: number;
  clientItemId: string | null;
  roomId: string;
  roomName: string;
  roomCount: number;
  pricePerNight: number;
  nightsCount: number;
  adultsCount: number;
  childrenCount: number;
  totalGuests: number;
  roomBaseTotal: number;
  roomDiscountTotal: number;
  roomPayableTotal: number;
  servicesGrossTotal: number;
  servicesDiscountTotal: number;
  servicesNetTotal: number;
  linePayableTotal: number;
  serviceLines: BundledServiceQuoteLine[];
  tierServiceBreakdowns: TierServiceQuoteBreakdown[];
}

export interface PriceQuoteResponse {
  id: string;
  quoteCode: string;
  hotelId: string;
  roomId: string;
  roomQuantity: number;
  totalGuests: number;
  adultsCount?: number;
  childrenCount?: number;
  hasChildren?: boolean;
  maxAdultsPerRoom?: number;
  maxChildrenPerRoom?: number;
  checkInLocalDate: string;
  checkOutLocalDate: string;
  nightsCount: number;
  roomBaseTotal?: number;
  roomDiscountTotal?: number;
  roomMonetaryDiscountTotal?: number;
  roomNoncashBenefitValue?: number;
  roomPayableTotal?: number;
  servicesGrossTotal?: number;
  servicesDiscountTotal?: number;
  servicesNetTotal?: number;
  serviceLines?: BundledServiceQuoteLine[];
  tierServiceBreakdowns?: TierServiceQuoteBreakdown[];
  isMultiRoomInvoice?: boolean;
  lines?: MultiRoomLineQuoteSummary[];
  ticketLines?: InvoiceTicketPreviewLine[];
  baseTotal: number;
  discountTotal: number;
  monetaryDiscountTotal?: number;
  noncashBenefitValue?: number;
  payableTotal: number;
  currency: string;
  priceHash: string;
  status: string;
  expiresAt: string;
  version: number;
  nightlyLines: Array<{
    nightDate: string;
    roomId: string;
    quantity: number;
    baseRatePerRoom: number;
    baseSubtotal: number;
    appliedCampaignId: string | null;
    appliedCampaignCode: string | null;
    appliedCampaignVersion: number | null;
    discountAmount: number;
    payableSubtotal: number;
  }>;
  appliedCampaigns?: Array<{
    campaignId: string;
    code: string;
    name: string;
    version: number;
    benefitKind: string;
    chargeComponentType?: string;
    discountAmount: number;
    includedQuotas?: Array<{ serviceCode: string; serviceName: string; quantity: number }>;
  }> | null;
}

export interface CampaignMutationPayload {
  hotelId?: string;
  code?: string;
  name?: string;
  description?: string;
  promotionKind?: PromotionProgramKind;
  campaignType?: string;
  roomSelectionMode?: 'ALL_ROOMS' | 'SELECTED_ROOMS';
  applyRoomDiscount?: boolean;
  applyServiceDiscount?: boolean;
  serviceSelectionMode?: 'NONE' | 'ALL_ROOM_SERVICES' | 'SELECTED_ROOM_SERVICES';
  serviceDiscountType?: 'PERCENT' | 'FIXED_AMOUNT' | 'SERVICE_CREDIT' | 'PACKAGE_FIXED';
  serviceDiscountValue?: number;
  chargeComponentType?: string;
  targetScope?: 'ALL_ROOMS' | 'ROOM_IDS' | 'ALL_SERVICES' | 'SERVICE_IDS';
  targetRoomIds?: string[];
  targetServiceIds?: string[];
  stayStartDate?: string;
  stayEndDate?: string;
  stayEndExclusiveDate?: string;
  bookableStartAt?: string | null;
  bookableEndAt?: string | null;
  serviceStartHour?: number;
  serviceEndHour?: number;
  discountType?: 'PERCENT' | 'FIXED_AMOUNT' | 'SERVICE_CREDIT' | 'PACKAGE_FIXED';
  discountValue?: number;
  floorPrice?: number;
  maxDiscountPerNight?: number;
  maxDiscountPerBooking?: number;
  minNights?: number;
  minRooms?: number;
  minGuests?: number;
  benefitKind?: 'ROOM_PRICE_ADJUSTMENT' | 'SERVICE_BENEFIT_CREDIT' | 'INCLUDED_QUOTA';
  existingBookingsEligible?: boolean;
  retroactiveMode?: boolean;
  budgetTotal?: number;
  maxRedemptions?: number;
  packageConfig?: PromotionCampaignPackageConfig;
}

export const promotionsApi = {
  revalidateHotelPromotions: async (hotelId: string | number, reason = 'PROMOTION_EXPIRED') => {
    try {
      return await revalidateHotelPromotionsAction(String(hotelId), reason);
    } catch {
      return { revalidated: false, tags: [], reason, timestamp: new Date().toISOString() };
    }
  },

  getPublicActiveCampaigns: async (hotelId: string | number): Promise<Partial<PromotionCampaignItem>[]> => {
    const res = await apiClient.get(`/promotions/hotels/${hotelId}/active`);
    return res.data;
  },

  getEligibilityCatalog: async (hotelId: string | number): Promise<HotelPromotionEligibilityCatalog> => {
    const res = await apiClient.get(`/promotions/hotels/${hotelId}/eligibility-catalog`);
    return res.data;
  },

  getHotelCampaigns: async (hotelId: string | number): Promise<PromotionCampaignItem[]> => {
    const res = await apiClient.get(`/promotions/hotels/${hotelId}/campaigns`);
    return res.data;
  },

  createCampaign: async (
    payload: CampaignMutationPayload & { hotelId: string; code: string; name: string; stayStartDate: string; discountValue: number },
  ): Promise<{
    campaign: PromotionCampaignItem;
    conflictWarnings: Array<{ conflictingCampaignId: string; conflictingCode: string; conflictingName: string; reason: string }>;
  }> => {
    const res = await apiClient.post(`/promotions/hotels/${payload.hotelId}/campaigns`, payload);
    return res.data;
  },

  updateCampaign: async (
    hotelId: string | number,
    campaignId: string | number,
    payload: CampaignMutationPayload,
  ): Promise<{
    campaign: PromotionCampaignItem;
    conflictWarnings: Array<{ conflictingCampaignId: string; conflictingCode: string; conflictingName: string; reason: string }>;
  }> => {
    const res = await apiClient.patch(`/promotions/hotels/${hotelId}/campaigns/${campaignId}`, payload);
    return res.data;
  },

  previewCampaign: async (campaignId: string | number): Promise<{
    campaign: PromotionCampaignItem;
    canPublish: boolean;
    conflicts: Array<{ conflictingCampaignId: string; conflictingCode: string; conflictingName: string; reason: string }>;
  }> => {
    const res = await apiClient.post(`/promotions/campaigns/${campaignId}/preview`);
    return res.data;
  },

  activateCampaign: async (campaignId: string | number): Promise<PromotionCampaignItem> => {
    const res = await apiClient.post(`/promotions/campaigns/${campaignId}/activate`);
    return res.data;
  },

  pauseCampaign: async (campaignId: string | number, reason?: string): Promise<PromotionCampaignItem> => {
    const res = await apiClient.post(`/promotions/campaigns/${campaignId}/pause`, { reason });
    return res.data;
  },

  getReconciliation: async (hotelId: string | number) => {
    const res = await apiClient.get(`/promotions/hotels/${hotelId}/reconciliation`);
    return res.data;
  },

  calculateQuote: async (payload: {
    roomId?: string;
    hotelId?: string;
    checkInAt: string;
    checkOutAt: string;
    roomCount?: number;
    totalGuests?: number;
    adultsCount?: number;
    childrenCount?: number;
    selectedServices?: SelectedServiceSelectionPayload[];
    items?: QuoteRoomLineItemPayload[];
  }): Promise<PriceQuoteResponse> => {
    const res = await apiClient.post('/promotions/quotes', payload);
    return res.data;
  },

  quoteServiceItem: async (payload: {
    serviceId: string;
    quantity?: number;
    usageAt?: string;
  }) => {
    const res = await apiClient.post('/promotions/service-quotes', payload);
    return res.data;
  },

  getBookingFolio: async (bookingId: string | number): Promise<BookingBenefitFolioResponse> => {
    const res = await apiClient.get(`/promotions/booking/${bookingId}/folio`);
    return res.data;
  },

  evaluateBookingBenefits: async (bookingId: string | number) => {
    const res = await apiClient.post(`/promotions/booking/${bookingId}/evaluate-benefits`);
    return res.data;
  },

  compensateInStayBooking: async (bookingId: string | number): Promise<{
    bookingId: string;
    hotelId?: string;
    eligible: boolean;
    skipReason?: string | null;
    totalCompensatedAmount: number;
    items?: Array<{
      accountId: string;
      campaignCode: string;
      campaignName: string;
      compensationType: 'ROOM_RENTAL' | 'PAID_ROOM_SERVICE';
      targetName: string;
      compensatedAmount: number;
    }>;
  }> => {
    const res = await apiClient.post(`/promotions/booking/${bookingId}/compensate-in-stay`);
    return res.data;
  },

  compensateInStayHotel: async (hotelId: string | number): Promise<{
    hotelId: string;
    evaluatedInStayBookings: number;
    compensatedBookingsCount: number;
    totalCompensatedAmount: number;
    grantedAccountsCount: number;
  }> => {
    const res = await apiClient.post(`/promotions/hotels/${hotelId}/compensate-in-stay`);
    return res.data;
  },

  getMyPromotionBalance: async (): Promise<{
    userId: string;
    currency: string;
    totalAvailableBalance: number;
    totalInStayCompensatedGranted: number;
    totalInStayCompensatedAvailable: number;
    totalRedeemedAmount: number;
    totalRefundedAmount: number;
    activeAccountsCount: number;
  }> => {
    const res = await apiClient.get('/promotions/customer/my-balance');
    return res.data;
  },

  getBookingPostPaymentSupportPreview: async (
    bookingId: string | number,
  ): Promise<PostPaymentSupportBookingPreview> => {
    const res = await apiClient.get(`/promotions/booking/${bookingId}/post-payment-support`);
    return res.data;
  },

  getCampaignPostPaymentSupportPreview: async (
    campaignId: string | number,
  ): Promise<PostPaymentSupportCampaignPreview> => {
    const res = await apiClient.get(`/promotions/campaigns/${campaignId}/post-payment-support`);
    return res.data;
  },

  listPostPaymentRewardCandidates: async (
    hotelId?: string | number,
  ): Promise<PostPaymentRewardCandidatesResponse> => {
    const query = hotelId ? `?hotelId=${encodeURIComponent(String(hotelId))}` : '';
    const res = await apiClient.get(`/promotions/post-payment-rewards/candidates${query}`);
    return res.data;
  },

  inspectBookingPostPaymentReward: async (
    bookingId: string | number,
  ): Promise<PostPaymentRewardBookingInspection> => {
    const res = await apiClient.get(`/promotions/booking/${bookingId}/post-payment-reward`);
    return res.data;
  },

  settleBookingPostPaymentReward: async (
    bookingId: string | number,
    note?: string,
  ): Promise<PostPaymentRewardSettlementResponse> => {
    const res = await apiClient.post(
      `/promotions/booking/${bookingId}/settle-post-payment-reward`,
      note ? { note } : {},
    );
    return res.data;
  },

  settleHotelPostPaymentRewards: async (
    hotelId: string | number,
  ): Promise<{
    hotelId: string;
    evaluatedPaidBookings: number;
    settledBookingsCount: number;
    totalNewlySettledRewardAmount: number;
  }> => {
    const res = await apiClient.post(`/promotions/hotels/${hotelId}/settle-post-payment-rewards`);
    return res.data;
  },

  acceptRoomAdjustmentAsCredit: async (
    bookingId: string | number,
    accountId: string | number,
    payload?: { channel?: string; termsVersion?: string; evidenceRef?: string },
  ) => {
    const res = await apiClient.post(`/promotions/booking/${bookingId}/accounts/${accountId}/accept-credit`, payload || {});
    return res.data;
  },

  redeemBenefit: async (payload: {
    bookingId: string;
    serviceRequestId: string;
    requestedAmount?: number;
    requestedQuota?: number;
    serviceId?: string;
    idempotencyKey: string;
    reason?: string;
  }) => {
    const res = await apiClient.post('/promotions/redeem', payload);
    return res.data;
  },

  reverseServiceRedemption: async (bookingId: string | number, serviceRequestId: string | number, reason?: string) => {
    const res = await apiClient.post(`/promotions/booking/${bookingId}/service/${serviceRequestId}/reverse`, { reason });
    return res.data;
  },

  settleRefund: async (
    bookingId: string | number,
    accountId: string | number,
    payload?: {
      idempotencyKey?: string;
      channel?: 'VNPAY_PROVIDER' | 'BANK_TRANSFER_PROOF' | 'CASH_RECEIPT';
      payoutReceiptRef?: string;
      reason?: string;
    },
  ) => {
    const res = await apiClient.post(
      `/promotions/booking/${bookingId}/accounts/${accountId}/settle-refund`,
      payload || {},
    );
    return res.data;
  },

  getInStayServiceCatalog: async (
    bookingId: string | number,
  ): Promise<InStayServiceCatalogForBookingResponse> => {
    const res = await apiClient.get(
      `/promotions/booking/${bookingId}/in-stay-service-catalog`,
    );
    return res.data;
  },

  previewInStayServiceInvoice: async (
    bookingId: string | number,
    payload: InStayServiceInvoicePreviewInput,
  ): Promise<InStayServiceInvoicePreviewResult> => {
    const res = await apiClient.post(
      `/promotions/booking/${bookingId}/in-stay-service-invoices/preview`,
      payload,
    );
    return res.data;
  },

  createInStayServiceInvoice: async (
    bookingId: string | number,
    payload: CreateInStayServiceInvoiceInput,
  ): Promise<InStayServiceInvoiceCreatedResult> => {
    const res = await apiClient.post(
      `/promotions/booking/${bookingId}/in-stay-service-invoices`,
      payload,
    );
    return res.data;
  },
};

export interface InStayPurchasableServiceOption {
  serviceId: string;
  serviceName: string;
  unit: string;
  roomTypeId: string;
  roomTypeName: string;
  unitPrice: number;
  remainingFreeTierQuota: number;
  activePromotion: {
    campaignId: string;
    campaignCode: string;
    campaignName: string;
    discountType: string;
    discountValue: number;
    perUnitDiscountAmount: number;
    discountedUnitPrice: number;
  } | null;
}

export interface InStayServiceCatalogForBookingResponse {
  bookingId: string;
  bookingCode: string;
  hotelId: string;
  bookingStatus: string;
  customerAvailableServiceBalance: number;
  services: InStayPurchasableServiceOption[];
}

export interface InStayServiceInvoicePreviewInput {
  serviceId: string;
  quantity: number;
  scheduledAt?: string;
  useBenefitBalance?: boolean;
}

export interface CreateInStayServiceInvoiceInput extends InStayServiceInvoicePreviewInput {
  paymentMethod?: 'DIRECT_PAYMENT' | 'BENEFIT_BALANCE' | 'COMBINED';
  paymentReference?: string;
  note?: string;
}

export interface InStayServiceInvoicePreviewResult {
  bookingId: string;
  bookingCode: string;
  hotelId: string;
  roomTypeId: string;
  roomTypeName: string;
  serviceId: string;
  serviceName: string;
  unit: string;
  requestedQuantity: number;
  tierFreeUnitsApplied: number;
  payableQuantity: number;
  unitPrice: number;
  grossAmount: number;
  perUnitDirectDiscountAmount: number;
  directPromotionDiscountAmount: number;
  appliedCampaign: {
    campaignId: string;
    campaignCode: string;
    campaignName: string;
    campaignVersion: number;
    discountType: string;
    discountValue: number;
  } | null;
  amountAfterDirectPromotion: number;
  availableCustomerServiceBalance: number;
  benefitBalanceApplied: number;
  finalPayableAmount: number;
}

export interface InStayServiceInvoiceCreatedResult extends InStayServiceInvoicePreviewResult {
  invoiceCode: string;
  serviceRequestId: number;
  paymentStatus: 'PAID_IMMEDIATELY';
  remainingCustomerServiceBalance: number;
  createdAt: string;
}
