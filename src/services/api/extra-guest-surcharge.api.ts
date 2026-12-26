import { apiClient } from './client';
import type { ArrivedGuestsPayload } from './orders-checkin.api';

export type ExtraGuestInvoiceStatus = 'AWAITING_PAYMENT' | 'PAID' | 'CANCELLED';
export type ExtraGuestRefundStatus =
  | 'PENDING'
  | 'SENDING'
  | 'ACCEPTED'
  | 'DONE'
  | 'FAILED'
  | 'UNKNOWN';

export interface ExtraGuestInvoice {
  id: string;
  invoiceCode: string;
  bookingId: string;
  /** CHECK_IN: vượt hóa đơn lúc nhận phòng; IN_STAY: tới sau khi phòng đã có người ở */
  kind: 'CHECK_IN' | 'IN_STAY';
  status: ExtraGuestInvoiceStatus;
  bookedGuestCount: number;
  arrivedGuestCount: number;
  extraGuestCount: number;
  baseRoomName: string;
  pricePerNight: number;
  nights: number;
  feePerGuest: number;
  totalAmount: number;
  ticketGuestCounts: Array<{ ticketId: string; guestCount: number; childrenCount?: number }>;
  roomAssignments: Array<{
    ticketId: string;
    ticketLabel: string;
    roomTypeName: string;
    roomNumber: string | null;
    adults: number;
    children: number;
  }>;
  admittedAt: string | null;
  /** Khách đang mở trang VNPay tới giờ này; đã quá giờ nghĩa là đang xác minh với VNPay */
  paymentOpenUntil: string | null;
  note: string | null;
  createdByName: string | null;
  createdAt: string;
  paidAt: string | null;
  vnpTransactionNo: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  refunds: Array<{ amount: number; status: ExtraGuestRefundStatus; vnpTransactionNo: string | null }>;
}

export interface ExtraGuestFeeQuote {
  baseRoomName: string;
  pricePerNight: number;
  nights: number;
  feePerGuest: number;
}

export interface ExtraGuestOverview {
  bookingId: string;
  fee: ExtraGuestFeeQuote | null;
  paidExtraGuestCount: number;
  openInvoice: ExtraGuestInvoice | null;
  invoices: ExtraGuestInvoice[];
}

export interface InStayRooms {
  /** Số suất từ 9 tuổi trên hóa đơn chưa có người dùng */
  freeAdultSlots: number;
  fee: ExtraGuestFeeQuote | null;
  rooms: Array<{
    ticketId: string;
    ticketLabel: string;
    roomTypeName: string;
    roomNumber: string | null;
    guestCount: number;
    maxGuestCount: number;
    maxAdultCount: number;
    freeAdults: number;
    freeTotal: number;
  }>;
}

export const extraGuestSurchargeApi = {
  getInStayRooms: async (bookingId: string): Promise<InStayRooms> =>
    (await apiClient.get(`/extra-guest-surcharges/booking/${bookingId}/in-stay`)).data,

  addInStayGuests: async (
    bookingId: string,
    payload: { ticketId: string; adults: number; children: number },
  ): Promise<{ admitted: boolean; invoice: ExtraGuestInvoice | null }> =>
    (await apiClient.post(`/extra-guest-surcharges/booking/${bookingId}/in-stay`, payload)).data,

  admitGuests: async (invoiceId: string): Promise<ExtraGuestInvoice> =>
    (await apiClient.post(`/extra-guest-surcharges/${invoiceId}/admit`)).data,

  getOverview: async (bookingId: string): Promise<ExtraGuestOverview> =>
    (await apiClient.get(`/extra-guest-surcharges/booking/${bookingId}`)).data,

  createInvoice: async (
    bookingId: string,
    payload: Required<ArrivedGuestsPayload> & { note?: string },
  ): Promise<ExtraGuestInvoice> =>
    (await apiClient.post(`/extra-guest-surcharges/booking/${bookingId}`, payload)).data,

  startPayment: async (invoiceId: string): Promise<{ paymentUrl: string }> =>
    (await apiClient.post(`/extra-guest-surcharges/${invoiceId}/pay`)).data,

  cancelInvoice: async (invoiceId: string, reason: string): Promise<ExtraGuestInvoice> =>
    (await apiClient.post(`/extra-guest-surcharges/${invoiceId}/cancel`, { reason })).data,

  retryRefund: async (invoiceId: string): Promise<ExtraGuestInvoice> =>
    (await apiClient.post(`/extra-guest-surcharges/${invoiceId}/retry-refund`)).data,
};
