import { apiClient } from './client';

export interface CancellationRequestItem {
  id: string;
  bookingId: string;
  bookingCode?: string;
  bookingStatus?: string;
  paymentStatus?: string | null;
  isUnpaidOrder?: boolean;
  hotelId?: string;
  hotelName?: string;
  contactName?: string;
  contactPhone?: string;
  requestedRoomCount?: number;
  estimatedTotal?: string | number;
  checkInAt?: string;
  checkOutAt?: string;
  roomSummaryLabel?: string;
  handledBy?: string | null;
  handledByName?: string | null;
  activeDelegateId?: string | null;
  activeDelegateName?: string | null;
  requestedBy: string;
  requestedByName?: string | null;
  requesterType: 'CUSTOMER' | 'STAFF' | 'ADMIN';
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  reviewedBy?: string | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  refundAmount: string | number;
  createdAt: string;
  updatedAt: string;
}

export const cancellationApi = {
  // =========================================================================
  // LUỒNG 1 (TÁCH RIÊNG): HỦY ĐƠN ĐẶT PHÒNG CHƯA THANH TOÁN (0 ₫)
  // =========================================================================
  requestUnpaidOrderCancellation: async (data: {
    bookingId: string;
    reason: string;
  }): Promise<{ message: string; data: CancellationRequestItem }> => {
    const response = await apiClient.post('/cancellations/unpaid/request', data);
    return response.data;
  },

  reviewUnpaidOrderCancellation: async (
    requestId: string,
    data: { action: 'APPROVE' | 'REJECT'; reviewNote?: string },
  ): Promise<{ message: string; data: unknown }> => {
    const response = await apiClient.patch(
      `/cancellations/unpaid/${requestId}/review`,
      data,
    );
    return response.data;
  },

  // =========================================================================
  // LUỒNG 2 (TÁCH RIÊNG): HỦY & HOÀN TIỀN ĐƠN ĐÃ THANH TOÁN (VNPay)
  // =========================================================================
  requestPaidBookingCancellation: async (data: {
    bookingId: string;
    reason: string;
  }): Promise<{ message: string; data: CancellationRequestItem }> => {
    const response = await apiClient.post('/cancellations/paid/request', data);
    return response.data;
  },

  reviewPaidBookingCancellation: async (
    requestId: string,
    data: { action: 'APPROVE' | 'REJECT'; reviewNote?: string },
  ): Promise<{ message: string; data: unknown }> => {
    const response = await apiClient.patch(
      `/cancellations/paid/${requestId}/review`,
      data,
    );
    return response.data;
  },

  // =========================================================================
  // TƯƠNG THÍCH NGƯỢC & TRUY VẤN DANH SÁCH
  // =========================================================================
  requestCancellation: async (data: {
    bookingId: string;
    reason: string;
  }): Promise<{ message: string; data: CancellationRequestItem }> => {
    const response = await apiClient.post('/cancellations/request', data);
    return response.data;
  },

  reviewCancellation: async (
    requestId: string,
    data: { action: 'APPROVE' | 'REJECT'; reviewNote?: string },
  ): Promise<{ message: string; data: unknown }> => {
    const response = await apiClient.patch(
      `/cancellations/${requestId}/review`,
      data,
    );
    return response.data;
  },

  getAll: async (): Promise<CancellationRequestItem[]> => {
    const response = await apiClient.get('/cancellations');
    return response.data;
  },

  getOne: async (requestId: string): Promise<CancellationRequestItem> => {
    const response = await apiClient.get(`/cancellations/${requestId}`);
    return response.data;
  },
};
