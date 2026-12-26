import { apiClient } from './client';

export interface SupportPerson {
  id: string;
  name: string;
}

export interface LargeOrderTicketStaff {
  ticketId: string;
  ticketLabel: string;
  roomTypeName: string;
  roomNumber: string | null;
  ticketStatus: string;
  isServedBySupport: boolean;
  checkInStaff: SupportPerson | null;
  checkedInAt: string | null;
  inStayStaff: SupportPerson | null;
  checkOutStaff: SupportPerson | null;
  checkedOutAt: string | null;
}

export interface LargeOrderSupportOverview {
  bookingId: string;
  /** Đơn có nhiều hơn số vé này thì bắt buộc có nhân viên hỗ trợ. */
  threshold: number;
  ticketCount: number;
  isSupportRequired: boolean;
  canManage: boolean;
  primaryStaff: SupportPerson | null;
  supportStaff:
    | (SupportPerson & {
        assignedAt: string;
        assignedBy: SupportPerson | null;
        reason: string | null;
      })
    | null;
  tickets: LargeOrderTicketStaff[];
  candidates: Array<SupportPerson & { isManager: boolean; isAbsent: boolean }>;
}

export const largeOrderSupportApi = {
  getOverview: async (bookingId: string): Promise<LargeOrderSupportOverview> => {
    const res = await apiClient.get(`/large-order-support/${encodeURIComponent(bookingId)}`);
    return res.data.data;
  },

  assign: async (
    bookingId: string,
    payload: { staffUserId: string; ticketIds?: string[] },
  ): Promise<LargeOrderSupportOverview> => {
    const res = await apiClient.put(
      `/large-order-support/${encodeURIComponent(bookingId)}`,
      payload,
    );
    return res.data.data;
  },
};
