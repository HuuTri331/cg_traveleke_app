import { apiClient } from './client';
import { revalidateHotelPromotionsAction } from '@/app/actions/promotions-revalidate';

export interface HotelPromotionCatalogService {
  id: string;
  name: string;
  unit: string;
  basePrice: number;
  isComplimentary: boolean;
  serviceType: string;
  categoryName: string | null;
  includedInRoomIds?: string[];
  includedInRoomNames?: string[];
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
}

export interface HotelPromotionEligibilityCatalog {
  hotelId: string;
  canManage: boolean;
  viewerRole: 'ADMIN' | 'MANAGER' | 'EMPLOYEE';
  rooms: HotelPromotionCatalogRoom[];
  services?: HotelPromotionCatalogService[];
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

export interface BookingBenefitFolioResponse {
  bookingId: string;
  bookingCode: string;
  hotelId: string;
  refundProviderMode?: 'MOCK' | 'VNPAY_SANDBOX' | 'MANUAL_TEST' | string;
  isDemoMode?: boolean;
  originalEstimatedTotal: number;
  refundReceivableAmount: number;
  availableServiceCredit: number;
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
    roomId: string;
    hotelId?: string;
    checkInAt: string;
    checkOutAt: string;
    roomCount?: number;
    totalGuests?: number;
    adultsCount?: number;
    childrenCount?: number;
    selectedServices?: Array<{ serviceId: string; quantity: number }>;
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
};
