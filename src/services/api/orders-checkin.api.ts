import { apiClient } from './client';
import type { AdminBookingItem } from './booking.api';

export type OrderTicketStatusType =
  | 'PAYMENT_PENDING'
  | 'ISSUED_PENDING_CHECKIN'
  | 'ARRIVED_WAITING_CLEANING'
  | 'CHECKED_IN'
  | 'CHECKED_OUT'
  | 'CANCELLED'
  | string;

export interface OrderTicketServiceSnapshot {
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
}

export interface OrderGuestSummary {
  bookedGuestCount: number;
  arrivedGuestCount: number;
  inHouseGuestCount: number;
  departedGuestCount: number;
  /** Trẻ dưới 9 tuổi trong số khách đã đặt và đã đến */
  bookedChildrenCount: number;
  arrivedChildrenCount: number;
}

export interface TicketGuestInfo {
  bookedGuestCount: number;
  /** null khi phòng chưa ghi số khách thực tế */
  checkedInGuestCount: number | null;
  bookedChildrenCount: number;
  checkedInChildrenCount: number | null;
  /** Tổng số người và số khách từ 9 tuổi tối đa của phòng */
  maxGuestCount: number;
  maxAdultCount: number;
}

export interface ArrivedGuestsPayload {
  ticketGuestCounts?: Array<{ ticketId: string; guestCount: number; childrenCount?: number }>;
}

export interface OrderTicketSummary extends Partial<OrderGuestSummary> {
  totalTickets: number;
  totalActiveTickets: number;
  checkedInCount: number;
  waitingCleaningCount: number;
  pendingCheckInCount: number;
  checkedOutCount: number;
  cancelledCount: number;
}

export interface OrderTicketItem {
  id: string;
  bookingId: string;
  ticketIndex: number;
  ticketLabel: string;
  ticketCode: string;
  roomTypeId: string;
  roomTypeName: string;
  allocatedUnitId: string | null;
  allocatedRoomNumber: string | null;
  adultsCount: number;
  childrenCount: number;
  guestName?: string | null;
  roomGrossAmount?: number;
  roomDiscountAmount?: number;
  roomNetAmount?: number;
  serviceGrossAmount?: number;
  serviceDiscountAmount?: number;
  serviceNetAmount?: number;
  allocatedPayableAmount: number;
  services?: OrderTicketServiceSnapshot[];
  ticketStatus: OrderTicketStatusType;
  arrivedWaitingAt?: string | null;
  checkedInAt?: string | null;
  checkedOutAt?: string | null;
  unitHousekeepingState?: string | null;
  unitCleaningExpectedReadyAt?: string | null;
  cleaningInfo?: {
    housekeepingState: string;
    blockingStage: string;
    cleaningExpectedReadyAt: string | null;
    remainingCleaningMinutes: number;
    isOverdue70Minutes: boolean;
    reason: string | null;
  } | null;
}

export interface CandidatePhysicalUnitOption {
  unitId: string;
  roomNumber: string;
  floor: string | null;
  housekeepingState: string;
  isReadyForHandover: boolean;
  isInCleaningBuffer: boolean;
  remainingCleaningMinutes: number;
  cleaningExpectedReadyAt: string | null;
  reason: string | null;
}

export interface ReadinessTicketItem extends TicketGuestInfo {
  ticketId: string;
  ticketIndex: number;
  ticketLabel: string;
  ticketCode: string;
  roomTypeId: string;
  roomTypeName: string;
  guestName: string | null;
  adultsCount: number;
  childrenCount: number;
  allocatedPayableAmount: number;
  allocatedUnitId: string | null;
  allocatedRoomNumber: string | null;
  ticketStatus: OrderTicketStatusType;
  arrivedWaitingAt?: string | null;
  checkedInAt?: string | null;
  readinessCategory:
    | 'READY_NOW'
    | 'CLEANING_50M_WAIT'
    | 'NEEDS_UNIT_ASSIGNMENT'
    | 'ALREADY_CHECKED_IN'
    | 'CHECKED_OUT'
    | 'CANCELLED'
    | 'BLOCKED_OPERATIONAL';
  unitReadiness: {
    unitId: string;
    roomNumber: string;
    housekeepingState: string;
    isReadyForHandover: boolean;
    isInCleaningBuffer: boolean;
    blockingStage: string;
    cleaningTaskId: string | null;
    cleaningTaskStatus: string | null;
    cleaningStartedAt: string | null;
    cleaningExpectedReadyAt: string | null;
    remainingCleaningMinutes: number;
    elapsedCleaningMinutes: number;
    isOverdue50Minutes: boolean;
    isOverdue70Minutes: boolean;
    reason: string | null;
  } | null;
  suggestedUnit: {
    unitId: string;
    roomNumber: string;
    isReady: boolean;
  } | null;
}

export interface OrderCheckInReadinessResponse {
  orderId: string;
  orderCode: string;
  hotelId: string;
  contactName: string;
  contactPhone: string;
  totalGuests: number;
  orderStatus: string;
  checkInAt: string;
  checkOutAt: string;
  isFinanciallyCommitted: boolean;
  financialBlockReason: string | null;
  canActorOperateCheckIn: boolean;
  operatorBlockReason: string | null;
  isStayExpired: boolean;
  arrivalWindow?: {
    phase: string;
    checkInAtIso: string;
    checkOutAtIso: string;
    finalCheckInCutoffAtIso: string;
    finalCutoffGraceMinutes: number;
    isBeforeCheckInTime: boolean;
    isOnTimeMinute: boolean;
    isLateArrival: boolean;
    lateMinutes: number;
    canStandardOrEarlyCheckIn: boolean;
    canLateCheckIn: boolean;
    isCheckInBlockedPastCutoff: boolean;
    canReceptionistReleaseToVacant: boolean;
    statusBanner: string;
  };
  summary: {
    totalTickets: number;
    totalActiveTickets: number;
    alreadyCheckedInCount: number;
    readyNowCount: number;
    waitingCleaningCount: number;
    unassignedCount: number;
    checkedOutCount: number;
    cancelledCount: number;
  } & OrderGuestSummary;
  tickets: ReadinessTicketItem[];
  candidatesByRoomType: Record<string, CandidatePhysicalUnitOption[]>;
}

export interface BatchCheckInResultResponse {
  orderId: string;
  orderCode: string;
  orderStatus: string;
  outcome: 'ALL_CHECKED_IN' | 'PARTIAL_CHECKED_IN_WAITING_CLEANING' | 'ALL_WAITING_CLEANING';
  message: string;
  summary: OrderTicketSummary;
  newlyCheckedInTickets: Array<{
    ticketId: string;
    ticketLabel: string;
    ticketCode: string;
    roomTypeName: string;
    allocatedRoomNumber: string | null;
    checkedInAt: string | null;
  }>;
  waitingCleaningTickets: Array<{
    ticketId: string;
    ticketLabel: string;
    ticketCode: string;
    roomTypeName: string;
    allocatedRoomNumber: string | null;
    remainingCleaningMinutes: number;
    cleaningExpectedReadyAt: string | null;
    reason: string;
  }>;
  isIdempotentReplay?: boolean;
}

export const ordersCheckInApi = {
  getOrderTickets: async (orderIdOrCode: string): Promise<{
    orderId: string;
    orderCode: string;
    hotelId: string;
    orderStatus: string;
    totalRooms: number;
    estimatedTotal: number;
    summary: OrderTicketSummary;
    tickets: Array<OrderTicketItem & TicketGuestInfo>;
  }> => {
    const res = await apiClient.get(`/orders/${encodeURIComponent(orderIdOrCode)}/tickets`);
    return res.data;
  },

  getCheckInReadiness: async (orderIdOrCode: string): Promise<OrderCheckInReadinessResponse> => {
    const res = await apiClient.get(`/orders/${encodeURIComponent(orderIdOrCode)}/check-in-readiness`);
    return res.data;
  },

  allocateTickets: async (
    orderIdOrCode: string,
    payload: {
      assignments?: Array<{ ticketId: string; unitId: string }>;
      autoAssign?: boolean;
      commandId?: string;
    },
  ): Promise<OrderCheckInReadinessResponse> => {
    const res = await apiClient.post(
      `/orders/${encodeURIComponent(orderIdOrCode)}/allocate-tickets`,
      payload,
    );
    return res.data;
  },

  batchCheckIn: async (
    orderIdOrCode: string,
    payload: {
      assignments?: Array<{ ticketId: string; unitId: string }>;
      autoAssignIfUnassigned?: boolean;
      representativeName?: string;
      note?: string;
      commandId?: string;
    } & ArrivedGuestsPayload,
  ): Promise<BatchCheckInResultResponse> => {
    const res = await apiClient.post(
      `/orders/${encodeURIComponent(orderIdOrCode)}/batch-check-in`,
      payload,
    );
    return res.data;
  },

  completeWaitingCheckIn: async (
    orderIdOrCode: string,
    payload?: {
      ticketIds?: string[];
      note?: string;
      commandId?: string;
    } & ArrivedGuestsPayload,
  ): Promise<{
    orderId: string;
    orderCode: string;
    orderStatus: string;
    handedOverCount: number;
    stillWaitingCount: number;
    message: string;
    summary: OrderTicketSummary;
  }> => {
    const res = await apiClient.post(
      `/orders/${encodeURIComponent(orderIdOrCode)}/complete-waiting-check-in`,
      payload || {},
    );
    return res.data;
  },

  batchCheckOut: async (
    orderIdOrCode: string,
    payload?: {
      ticketIds?: string[];
      note?: string;
      servicePaymentReceiptRef?: string;
      acknowledgeServiceReceivables?: boolean;
      commandId?: string;
    },
  ): Promise<{
    orderId: string;
    orderCode: string;
    orderStatus: string;
    message: string;
    summary: OrderTicketSummary;
  }> => {
    const res = await apiClient.post(
      `/orders/${encodeURIComponent(orderIdOrCode)}/batch-check-out`,
      payload || {},
    );
    return res.data;
  },

  releaseExpiredOrderToVacant: async (
    orderIdOrCode: string,
    payload?: {
      note?: string;
      commandId?: string;
    },
  ): Promise<{
    booking: AdminBookingItem;
    alreadyReleased: boolean;
    releasedUnitNumbers: string[];
    syncedRoomIds: string[];
    fromStatus: string;
    message: string;
  }> => {
    const res = await apiClient.post(
      `/orders/${encodeURIComponent(orderIdOrCode)}/release-expired-to-vacant`,
      payload || {},
    );
    return res.data;
  },
};
