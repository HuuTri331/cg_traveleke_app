import { apiClient } from './client';

export type BundledPaidServiceFulfillmentStatus =
  | 'UNPAID_PENDING'
  | 'PAID'
  | 'READY_TO_SERVE'
  | 'CANCELLED';

export type BundledPaidServicePhase =
  | 'AWAITING_PAYMENT'
  | 'PAID_AWAITING_CHECKIN'
  | 'CHECKED_IN_AWAITING_GUEST_READY'
  | 'READY_TO_SERVE'
  | 'STAY_COMPLETED'
  | 'CANCELLED';

export interface BundledPaidServiceItem {
  snapshotId: string;
  bookingId: string;
  bookingCode: string;
  hotelId: string;
  hotelName?: string | null;
  roomSummaryLabel?: string | null;
  allocatedRoomNumbers?: string[];
  customerName?: string | null;
  customerEmail?: string | null;
  handledBy?: string | null;
  handledByName?: string | null;
  bookingStatus: string;
  checkInAt?: string | null;
  actualCheckInAt?: string | null;
  serviceId: string;
  serviceName: string;
  unit: string;
  paidQuantity: number;
  includedFreeQuota: number;
  unitPrice: number;
  grossAmount: number;
  discountAmount: number;
  netPaidAmount: number;
  fulfillmentStatus: BundledPaidServiceFulfillmentStatus;
  fulfillmentPhase: BundledPaidServicePhase;
  statusLabelVi: string;
  phaseNoteVi: string;
  isRoomCheckedIn: boolean;
  canConfirmReadyToServe: boolean;
  serviceRequestId: number | null;
  confirmedBy: string | null;
  confirmedByName: string | null;
  confirmedAt: string | null;
  confirmNote: string | null;
}

export const prebookedBundledServicesApi = {
  listHotelBundledServices: async (params?: {
    hotelId?: string | number;
    phaseFilter?: string;
    search?: string;
  }): Promise<BundledPaidServiceItem[]> => {
    const res = await apiClient.get('/prebooked-bundled-services', { params });
    return res.data;
  },

  listBookingBundledServices: async (
    bookingId: string | number,
  ): Promise<BundledPaidServiceItem[]> => {
    const res = await apiClient.get(
      `/prebooked-bundled-services/booking/${bookingId}`,
    );
    return res.data;
  },

  confirmSingleReady: async (
    bookingId: string | number,
    snapshotId: string | number,
    note?: string,
  ): Promise<BundledPaidServiceItem> => {
    const res = await apiClient.patch(
      `/prebooked-bundled-services/booking/${bookingId}/snapshot/${snapshotId}/confirm-ready`,
      { note },
    );
    return res.data;
  },

  confirmAllReady: async (
    bookingId: string | number,
    note?: string,
  ): Promise<BundledPaidServiceItem[]> => {
    const res = await apiClient.patch(
      `/prebooked-bundled-services/booking/${bookingId}/confirm-all-ready`,
      { note },
    );
    return res.data;
  },
};
