import { apiClient } from './client';

export type InStayServicePaymentStatus =
  | 'PAYMENT_PENDING'
  | 'PAID'
  | 'PAYMENT_FAILED'
  | 'PAYMENT_EXPIRED'
  | 'REFUNDED'
  | 'CANCELLED_UNPAID';

export type InStayServiceOrderStatus =
  | 'PAYMENT_PENDING'
  | 'PAYMENT_FAILED'
  | 'PAYMENT_EXPIRED'
  | 'AWAITING_RECEPTION_CONFIRMATION'
  | 'READY_TO_SERVE'
  | 'CANCELLED';

export interface CheckedInRoomOption {
  unitKey: string;
  ticketId: string | null;
  ticketCode: string | null;
  roomTypeId: string;
  roomTypeName: string;
  roomNumber: string | null;
  displayLabel: string;
}

export interface InStayVnpayCatalogServiceItem {
  serviceId: string;
  serviceName: string;
  unit: string;
  roomTypeId: string;
  roomTypeName: string;
  roomNumber: string | null;
  ticketId: string | null;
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

export interface InStayVnpayCatalogResponse {
  bookingId: string;
  bookingCode: string;
  hotelId: string;
  hotelName: string | null;
  bookingStatus: string;
  isEligibleInStay: boolean;
  checkedInRooms: CheckedInRoomOption[];
  customerAvailableServiceBalance: number;
  services: InStayVnpayCatalogServiceItem[];
}

export interface InStayServiceOrderLineSelection {
  serviceId: string;
  quantity: number;
  roomTypeId?: string;
  ticketId?: string | null;
}

export interface InStayServiceOrderComputedLine {
  serviceId: string;
  serviceName: string;
  unit: string;
  roomTypeId: string;
  roomTypeName: string;
  roomNumber: string | null;
  ticketId: string | null;
  requestedQuantity: number;
  tierFreeUnitsApplied: number;
  payableQuantity: number;
  unitPrice: number;
  grossAmount: number;
  directDiscountAmount: number;
  netAmountAfterPromo: number;
  appliedCampaign: {
    campaignId: string;
    campaignCode: string;
    campaignName: string;
    campaignVersion: number;
    discountType: string;
    discountValue: number;
  } | null;
}

export interface InStayVnpayOrderPreviewResult {
  bookingId: string;
  bookingCode: string;
  hotelId: string;
  roomTypeId: string;
  roomTypeName: string;
  roomNumber: string | null;
  ticketId: string | null;
  items: InStayServiceOrderComputedLine[];
  grossAmount: number;
  directDiscountAmount: number;
  amountAfterDirectPromotion: number;
  availableCustomerServiceBalance: number;
  benefitBalanceApplied: number;
  finalPayableAmount: number;
}

export interface InStayServiceInvoiceItem {
  id: string;
  invoiceCode: string;
  txnRef: string;
  attemptNo: number;
  bookingId: string;
  bookingCode: string;
  hotelId: string;
  hotelName?: string | null;
  userId: string;
  customerName?: string | null;
  customerEmail?: string | null;
  handledBy?: string | null;
  handledByName?: string | null;
  ticketId: string | null;
  ticketCode: string | null;
  roomTypeId: string;
  roomTypeName: string;
  roomNumber: string | null;
  items: InStayServiceOrderComputedLine[];
  grossAmount: number;
  directDiscountAmount: number;
  benefitBalanceApplied: number;
  finalPayableAmount: number;
  paymentStatus: InStayServicePaymentStatus;
  orderStatus: InStayServiceOrderStatus;
  vnpTransactionNo: string | null;
  bankCode: string | null;
  paidAt: string | null;
  gatewayExpireAt: string | null;
  serviceRequestIds?: number[];
  note: string | null;
  confirmedBy: string | null;
  confirmedByName: string | null;
  confirmedAt: string | null;
  confirmNote: string | null;
  cancelledBy: string | null;
  cancelledByName: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  refundAmount: number;
  refundProviderRef: string | null;
  emailSentAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InStayVnpayCheckoutResult {
  requiresVnpayRedirect: boolean;
  paymentUrl: string | null;
  paymentCutoffAt: string | null;
  txnRef: string;
  invoice: InStayServiceInvoiceItem;
}

export const inStayServiceOrdersApi = {
  getCheckedInCatalog: async (
    bookingId: string | number,
  ): Promise<InStayVnpayCatalogResponse> => {
    const res = await apiClient.get(
      `/in-stay-service-orders/booking/${bookingId}/catalog`,
    );
    return res.data;
  },

  previewOrder: async (
    bookingId: string | number,
    payload: {
      items: InStayServiceOrderLineSelection[];
      useBenefitBalance?: boolean;
      note?: string;
    },
  ): Promise<InStayVnpayOrderPreviewResult> => {
    const res = await apiClient.post(
      `/in-stay-service-orders/booking/${bookingId}/preview`,
      payload,
    );
    return res.data;
  },

  checkoutOrder: async (
    bookingId: string | number,
    payload: {
      items: InStayServiceOrderLineSelection[];
      useBenefitBalance?: boolean;
      note?: string;
    },
  ): Promise<InStayVnpayCheckoutResult> => {
    const res = await apiClient.post(
      `/in-stay-service-orders/booking/${bookingId}/checkout`,
      payload,
    );
    return res.data;
  },

  listBookingServiceOrders: async (
    bookingId: string | number,
  ): Promise<InStayServiceInvoiceItem[]> => {
    const res = await apiClient.get(
      `/in-stay-service-orders/booking/${bookingId}`,
    );
    return res.data;
  },

  listHotelServiceOrders: async (params?: {
    hotelId?: string | number;
    bookingId?: string | number;
    orderStatus?: string;
    search?: string;
  }): Promise<InStayServiceInvoiceItem[]> => {
    const res = await apiClient.get('/in-stay-service-orders', { params });
    return res.data;
  },

  retryPayment: async (
    invoiceId: string | number,
  ): Promise<{
    paymentUrl: string;
    paymentCutoffAt: string;
    txnRef: string;
    invoice: InStayServiceInvoiceItem;
  }> => {
    const res = await apiClient.post(
      `/in-stay-service-orders/${invoiceId}/retry-payment`,
    );
    return res.data;
  },

  confirmServiceOrder: async (
    invoiceId: string | number,
    note?: string,
  ): Promise<InStayServiceInvoiceItem> => {
    const res = await apiClient.patch(
      `/in-stay-service-orders/${invoiceId}/confirm`,
      { note },
    );
    return res.data;
  },

  cancelServiceOrder: async (
    invoiceId: string | number,
    reason?: string,
  ): Promise<InStayServiceInvoiceItem> => {
    const res = await apiClient.post(
      `/in-stay-service-orders/${invoiceId}/cancel`,
      { reason },
    );
    return res.data;
  },
};
