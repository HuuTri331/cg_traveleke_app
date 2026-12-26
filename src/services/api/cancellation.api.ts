import { apiClient } from './client';

/** QUEUED: chờ gửi · PROCESSING: VNPay đang chuyển · NEEDS_STAFF: cần tra cứu · RECEIVED: tiền đã về khách. */
export type RefundProgress = 'QUEUED' | 'PROCESSING' | 'NEEDS_STAFF' | 'RECEIVED';

export interface CancelledTicketItem {
  ticketId: string;
  ticketLabel: string;
  ticketCode: string;
  roomTypeName: string;
  refundAmount: number;
}

export interface RefundOrderItem {
  id: string;
  amount: number;
  status: 'QUEUED' | 'SENDING' | 'ACCEPTED' | 'UNKNOWN' | 'SETTLED' | 'REJECTED';
  needsStaff: boolean;
  providerRef: string | null;
  acceptedAt: string | null;
  settledAt: string | null;
  lastError: string | null;
}

/** Một lần hủy vé của đơn (đang chờ duyệt hoặc đã duyệt). */
export interface TicketCancellationItem {
  requestId: string;
  status: 'PENDING' | 'APPROVED';
  scope: 'FULL' | 'PARTIAL';
  /** Có giá trị: lễ tân lập vì phòng gặp sự cố, chờ khách xác nhận. */
  roomIncidentId?: string | null;
  refundAmount: number;
  refundProgress: RefundProgress | null;
  tickets: CancelledTicketItem[];
  requestedAt: string | null;
}

export interface PaidCancellationPreview {
  bookingId: string;
  bookingCode: string;
  canCancel: boolean;
  message: string | null;
  refundableAmount: number;
  /** Phần khách đã trả bằng số dư ví, sẽ về lại ví. */
  walletReturnAmount?: number;
  tickets: Array<{
    id: string;
    ticketLabel: string;
    ticketCode: string;
    roomTypeName: string;
    guestName: string | null;
    ticketStatus: string;
    canSelect: boolean;
    refundAmount: number;
  }>;
}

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
  roomIncidentId?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  reviewedBy?: string | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  refundAmount: string | number;
  scope?: 'FULL' | 'PARTIAL';
  tickets?: CancelledTicketItem[];
  keptTickets?: Array<{ ticketId: string; ticketLabel: string; roomTypeName: string }>;
  refundProgress?: RefundProgress | null;
  refundOrders?: RefundOrderItem[];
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
  /** Danh sách vé kèm số tiền hoàn của từng vé, do máy chủ tính. */
  previewPaidBookingCancellation: async (bookingId: string): Promise<PaidCancellationPreview> => {
    const response = await apiClient.get(`/cancellations/paid/preview/${bookingId}`);
    return response.data;
  },

  /** Bỏ trống `ticketIds` để hủy toàn bộ đơn. */
  requestPaidBookingCancellation: async (data: {
    bookingId: string;
    reason: string;
    ticketIds?: string[];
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
  // LUỒNG 3: PHÒNG GẶP SỰ CỐ LÚC CHECK-IN MÀ HẾT PHÒNG CÙNG HẠNG
  // =========================================================================
  /** Lễ tân lập yêu cầu, chưa hoàn gì cho tới khi khách đồng ý. */
  requestRoomIncidentRefund: async (
    incidentId: string,
    note?: string,
  ): Promise<{ message: string; data: CancellationRequestItem }> => {
    const response = await apiClient.post(
      `/cancellations/room-incidents/${incidentId}/refund-request`,
      { note },
    );
    return response.data;
  },

  answerRoomIncidentRefund: async (
    requestId: string,
    accept: boolean,
  ): Promise<{ message: string }> => {
    const response = await apiClient.patch(
      `/cancellations/room-incident-refunds/${requestId}/answer`,
      { accept },
    );
    return response.data;
  },

  /** Nhân viên chốt kết quả hoàn tiền sau khi tra cứu trên trang quản trị VNPay. */
  confirmRefundOutcome: async (
    requestId: string,
    data: {
      refundOrderId: string;
      outcome: 'RECEIVED' | 'NOT_RECEIVED';
      providerRef?: string;
      note?: string;
    },
  ): Promise<{ message: string; data: unknown }> => {
    const response = await apiClient.patch(
      `/cancellations/paid/${requestId}/refund-outcome`,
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
