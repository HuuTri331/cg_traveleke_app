import type { ArrivedGuestsPayload } from './orders-checkin.api';
import { apiClient } from './client';
import type { AdminBookingItem } from './booking.api';

export type PresenceEventType =
  | 'ARRIVAL_CONFIRMED'
  | 'NO_SHOW_MARKED'
  | 'LATE_CHECK_IN_RECOVERED'
  | 'DEPARTURE_CONFIRMED'
  | 'NO_SHOW_CLOSED'
  | 'LATE_ARRIVAL_NOTICED';

export interface BookingPresenceEventItem {
  id: string;
  bookingId: string;
  hotelId: string;
  fromStatus: string;
  toStatus: string;
  actorType: 'USER' | 'SYSTEM';
  actorId?: string | null;
  actorName?: string | null;
  eventType: PresenceEventType;
  lateMinutes?: number | null;
  reason?: string | null;
  occurredAt: string;
  createdAt: string;
}

export interface ConfirmArrivalPayload extends ArrivedGuestsPayload {
  note?: string;
  commandId?: string;
  expectedPresenceVersion?: number;
}

export interface ConfirmDeparturePayload {
  note?: string;
  commandId?: string;
  servicePaymentReceiptRef?: string;
  acknowledgeServiceReceivables?: boolean;
}

export interface LateArrivalNoticePayload {
  expectedArrivalAt: string;
  note?: string;
}

export interface ReleaseExpiredBookingPayload {
  note?: string;
  commandId?: string;
}

export interface LateArrivalStatusResponse {
  bookingId: string;
  bookingCode: string;
  status: string;
  lateArrivalExpectedAt?: string | null;
  lateArrivalNote?: string | null;
  phase:
    | 'ALREADY_CHECKED_IN'
    | 'TERMINAL_CLOSED'
    | 'BEFORE_CHECKIN_KEEP_SCHEDULE'
    | 'ON_TIME_CHECKIN_WINDOW'
    | 'LATE_CHECKIN_ALLOWED'
    | 'PAST_FINAL_CUTOFF_BLOCK_CHECKIN_ALLOW_RELEASE';
  nowIso: string;
  checkInAtIso: string;
  checkOutAtIso: string;
  finalCheckInCutoffAtIso: string;
  finalCutoffGraceMinutes: number;
  isBeforeCheckInTime: boolean;
  isOnTimeMinute: boolean;
  isLateArrival: boolean;
  lateMinutes: number;
  minutesUntilCheckIn: number;
  minutesUntilFinalCutoff: number;
  canStandardOrEarlyCheckIn: boolean;
  canLateCheckIn: boolean;
  isCheckInBlockedPastCutoff: boolean;
  canReceptionistReleaseToVacant: boolean;
  statusBanner: string;
}

export type EarlyCheckInUnitOutcome =
  | 'NOT_EARLY_WINDOW'
  | 'ALLOWED_EARLY_VACANT_NO_PRIOR_CHECKOUT'
  | 'ALLOWED_EARLY_AFTER_50M_CLEANING_COMPLETED'
  | 'WAIT_50M_POST_CHECKOUT_CLEANING'
  | 'WAIT_HOUSEKEEPING_FINISH_AFTER_50M'
  | 'BLOCKED_PREVIOUS_GUEST_STILL_IN_ROOM'
  | 'BLOCKED_ROOM_INCIDENT_OR_OUT_OF_ORDER'
  | 'BLOCKED_UNVERIFIED';

export interface EarlyCheckInUnitEvaluationDto {
  unitId: string;
  roomNumber: string;
  roomTypeId: string;
  outcome: EarlyCheckInUnitOutcome;
  canEarlyCheckInNow: boolean;
  hadPriorCheckout: boolean;
  earlyMinutesBeforeSchedule: number;
  cleaningBufferMinutes: number;
  lastCheckedOutAtIso: string | null;
  earliestEarlyCheckInAtIso: string | null;
  remainingWaitMinutes: number;
  housekeepingState: string;
  operationalStatus: string;
  reason: string;
}

export interface EarlyCheckInOperatorAuthorityDto {
  canActorExecute: boolean;
  operatorRoleMode:
    | 'ASSIGNED_RECEPTIONIST'
    | 'DELEGATED_RECEPTIONIST'
    | 'MANAGER_FALLBACK'
    | 'ADMIN_FALLBACK'
    | 'BLOCKED_UNASSIGNED_STAFF';
  isPrimaryAssignedReceptionist: boolean;
  isManagerOrAdmin: boolean;
  assignedReceptionistId: string | null;
  assignedReceptionistName: string | null;
  blockedReason: string | null;
}

export interface RoomTypeEarlyFeePolicyItemDto {
  roomTypeId: string;
  roomTypeName: string;
  serviceTier: string;
  pricePerNight: number;
  tierGroup: 'STANDARD' | 'DELUXE' | 'SUITE_OR_HIGHER';
  isStandardFreeTier: boolean;
  chargeEarlyFee: boolean;
  earlyFeeVnd: number;
  maxAllowedModestFeeVnd: number;
  policyNote: string | null;
  isConfiguredByManager: boolean;
  updatedByManagerId: string | null;
}

export interface EarlyCheckInReadinessResponse {
  bookingId: string;
  bookingCode: string;
  hotelId?: string;
  status: string;
  checkInAt: string;
  nowIso: string;
  isEarlyWindow: boolean;
  earlyMinutesBeforeSchedule: number;
  cleaningBufferMinutes: number;
  canExecuteEarlyCheckInNow: boolean;
  maxRemainingWaitMinutes: number;
  operatorAuthority?: EarlyCheckInOperatorAuthorityDto | null;
  feeQuote?: {
    totalEarlyCheckInFeeVnd: number;
    requiresFeeCollection: boolean;
    lines: Array<{
      ticketId: string | null;
      ticketLabel: string | null;
      roomTypeId: string;
      roomTypeName: string;
      tierGroup: 'STANDARD' | 'DELUXE' | 'SUITE_OR_HIGHER';
      isStandardFreeTier: boolean;
      quantity: number;
      unitEarlyFeeVnd: number;
      lineEarlyFeeVnd: number;
      feeRuleSummary: string;
    }>;
  };
  assignedUnits: EarlyCheckInUnitEvaluationDto[];
  tickets: Array<{
    ticketId: string;
    ticketLabel: string;
    ticketCode: string;
    roomTypeId: string;
    roomTypeName: string;
    allocatedUnitId: string | null;
    allocatedRoomNumber: string | null;
    ticketStatus: string;
    earlyEvaluation: EarlyCheckInUnitEvaluationDto | null;
  }>;
  candidatesByRoomType: Record<string, EarlyCheckInUnitEvaluationDto[]>;
}

export interface CheckInRoomIncidentDto {
  id: string;
  hotelId: string;
  bookingId: string;
  ticketId: string | null;
  ticketLabel: string | null;
  defectiveUnitId: string;
  defectiveRoomNumber: string;
  roomTypeId: string;
  roomTypeName: string;
  incidentCategory: string;
  severity: 'MEDIUM' | 'HIGH' | 'CRITICAL';
  incidentDescription: string;
  status:
    | 'REPORTED_AWAITING_MANAGER'
    | 'MANAGER_PAUSED_REMEDIATING'
    | 'COMPENSATED_SWAPPED_CHECKED_IN'
    | 'REFUNDED_NO_ROOM'
    | 'DEFECTIVE_ROOM_RESOLVED';
  reportedByStaffId: string;
  reportedAt: string;
  managerReviewedById: string | null;
  managerReviewedAt: string | null;
  managerRemediationNote: string | null;
  substituteUnitId: string | null;
  substituteRoomNumber: string | null;
  substituteRoomTypeId: string | null;
  substituteRoomTypeName: string | null;
  compensatedSwappedById: string | null;
  compensatedSwappedAt: string | null;
  defectiveResolvedById: string | null;
  defectiveResolvedAt: string | null;
  resolutionNote: string | null;
}

export interface SubstituteRoomCandidateDto {
  unitId: string;
  roomNumber: string;
  floor: string | null;
  roomTypeId: string;
  roomTypeName: string;
  pricePerNight: number;
  housekeepingState: string;
}

export interface BookingRoomIncidentsResponse {
  /** Yêu cầu hoàn tiền vì phòng sự cố đang chờ khách xác nhận. */
  pendingRefund: { requestId: string; incidentId: string; refundAmount: number } | null;
  /** Phòng cùng hạng không có khách nhưng còn đang dọn. */
  cleaningRoomsBySourceType: Record<
    string,
    Array<{ roomNumber: string; expectedReadyAt: string | null }>
  >;
  bookingId: string;
  bookingCode: string;
  hotelId: string;
  bookingStatus: string;
  isActorManagerOrAdmin: boolean;
  actorStaffRole: string;
  incidents: CheckInRoomIncidentDto[];
  assignedUnits: Array<{
    unitId: string;
    roomNumber: string;
    roomTypeId: string;
    roomTypeName: string;
    operationalStatus: string;
    housekeepingState: string;
    ticketId: string | null;
    ticketLabel: string | null;
  }>;
  selectableHotelUnits: Array<{
    unitId: string;
    roomNumber: string;
    roomTypeId: string;
    roomTypeName: string;
    operationalStatus: string;
    housekeepingState: string;
  }>;
  substituteCandidatesBySourceType: Record<string, SubstituteRoomCandidateDto[]>;
}

export const bookingPresenceApi = {
  /**
   * Đọc trạng thái khung giờ đến muộn & hạn chót 12:30 ngày cuối
   */
  getLateArrivalStatus: async (
    bookingId: string | number,
  ): Promise<LateArrivalStatusResponse> => {
    const response = await apiClient.get(
      `/booking-presence/${bookingId}/late-arrival-status`,
    );
    return response.data;
  },

  /**
   * Thủ tục riêng Check-in trễ / Nhận phòng muộn (từ 14:01 tới hạn chót 12:30 ngày cuối)
   */
  confirmLateCheckIn: async (
    bookingId: string | number,
    payload?: ConfirmArrivalPayload,
  ): Promise<{
    booking: AdminBookingItem;
    presenceEvent?: BookingPresenceEventItem;
    isFromNoShow: boolean;
    lateMinutes: number;
    alreadyCheckedIn: boolean;
    message: string;
  }> => {
    const response = await apiClient.post(
      `/booking-presence/${bookingId}/late-check-in`,
      payload || {},
    );
    return response.data;
  },

  /**
   * Thủ tục riêng Lễ tân Check-out thu hồi & hoàn trả phòng về trạng thái trống sau hạn chót 12:30 ngày cuối
   */
  releaseExpiredToVacant: async (
    bookingId: string | number,
    payload?: ReleaseExpiredBookingPayload,
  ): Promise<{
    booking: AdminBookingItem;
    alreadyReleased: boolean;
    releasedUnitNumbers: string[];
    syncedRoomIds: string[];
    fromStatus: string;
    message: string;
  }> => {
    const response = await apiClient.post(
      `/booking-presence/${bookingId}/release-expired-to-vacant`,
      payload || {},
    );
    return response.data;
  },

  /**
   * Xác nhận khách nhận phòng tại quầy (Check-in hoặc Late Check-In Recovery)
   */
  confirmArrival: async (
    bookingId: string | number,
    payload?: ConfirmArrivalPayload,
  ): Promise<{
    booking: AdminBookingItem;
    presenceEvent?: BookingPresenceEventItem;
    isFromNoShow: boolean;
    lateMinutes: number;
    alreadyCheckedIn: boolean;
    message: string;
  }> => {
    const response = await apiClient.post(
      `/booking-presence/${bookingId}/check-in`,
      payload || {},
    );
    return response.data;
  },

  /**
   * Xác nhận khách hoàn tất trả phòng (Check-out)
   */
  confirmDeparture: async (
    bookingId: string | number,
    payload?: ConfirmDeparturePayload,
  ): Promise<{
    booking: AdminBookingItem;
    presenceEvent?: BookingPresenceEventItem;
    alreadyCompleted: boolean;
    message: string;
  }> => {
    const response = await apiClient.post(
      `/booking-presence/${bookingId}/check-out`,
      payload || {},
    );
    return response.data;
  },

  /**
   * Khách hàng gửi thông báo "Tôi dự kiến đến muộn"
   */
  recordLateArrivalNotice: async (
    bookingId: string | number,
    payload: LateArrivalNoticePayload,
  ): Promise<{
    success: boolean;
    data: Record<string, unknown>;
    message: string;
  }> => {
    const response = await apiClient.post(
      `/booking-presence/${bookingId}/late-arrival-notice`,
      payload,
    );
    return response.data;
  },

  /**
   * Lấy nhật ký dòng thời gian hiện diện của booking
   */
  getTimeline: async (
    bookingId: string | number,
  ): Promise<{
    success: boolean;
    data: BookingPresenceEventItem[];
  }> => {
    const response = await apiClient.get(
      `/booking-presence/${bookingId}/timeline`,
    );
    return response.data;
  },

  /**
   * Thống kê lượt đến, No-show, in-house theo khách sạn
   */
  getArrivalsSummary: async (
    hotelId: string | number,
  ): Promise<{
    success: boolean;
    data: {
      todayArrivals: AdminBookingItem[];
      activeNoShows: AdminBookingItem[];
      counts: {
        todayArrivalsCount: number;
        activeNoShowsCount: number;
        inHouseCount: number;
        inHouseRooms: number;
        inHouseGuests: number;
      };
    };
  }> => {
    const response = await apiClient.get(
      `/booking-presence/hotel/${hotelId}/arrivals`,
    );
    return response.data;
  },

  /**
   * Quản lý đánh dấu No-show thủ công
   */
  markNoShowManual: async (
    bookingId: string | number,
  ): Promise<{
    success: boolean;
    data: AdminBookingItem | null;
    message: string;
  }> => {
    const response = await apiClient.post(
      `/booking-presence/${bookingId}/mark-no-show`,
    );
    return response.data;
  },

  /**
   * Kiểm tra điều kiện Check-in sớm & xung đột khoảng đệm vệ sinh 50 phút của khách trước
   */
  getEarlyCheckInStatus: async (
    bookingId: string | number,
  ): Promise<EarlyCheckInReadinessResponse> => {
    const response = await apiClient.get(
      `/booking-presence/${bookingId}/early-check-in-status`,
    );
    return response.data;
  },

  /**
   * Ghi nhận khách đến sớm nhưng phải đợi đủ 50 phút dọn dẹp vệ sinh của khách trước
   */
  recordEarlyWaitingCleaning: async (
    bookingId: string | number,
    payload?: {
      unitId?: string;
      note?: string;
      commandId?: string;
    },
  ): Promise<{
    bookingId: string;
    bookingCode: string;
    status: string;
    remainingWaitMinutes: number;
    earliestEarlyCheckInAt: string;
    message: string;
  }> => {
    const response = await apiClient.post(
      `/booking-presence/${bookingId}/early-check-in/wait-cleaning`,
      payload || {},
    );
    return response.data;
  },

  /**
   * Thực thi thủ tục Check-in sớm (nhận ngay nếu phòng trống sẵn hoặc đã qua 50 phút dọn vệ sinh)
   */
  confirmEarlyCheckIn: async (
    bookingId: string | number,
    payload?: {
      unitId?: string;
      assignments?: Array<{ ticketId?: string; unitId: string }>;
      acknowledgeEarlyFeeCollected?: boolean;
      earlyFeePaymentMethod?: 'CASH' | 'BANK_TRANSFER' | 'CARD' | string;
      earlyFeeReceiptRef?: string;
      waiveEarlyFeeByManager?: boolean;
      earlyFeeWaiverReason?: string;
      note?: string;
      commandId?: string;
    } & ArrivedGuestsPayload,
  ): Promise<{
    booking: AdminBookingItem;
    alreadyCheckedIn: boolean;
    earlyMinutes: number;
    collectedEarlyFeeVnd?: number;
    operatorRoleMode?: string;
    fromStatus: string;
    checkedInRoomNumbers: string[];
    message: string;
  }> => {
    const response = await apiClient.post(
      `/booking-presence/${bookingId}/early-check-in`,
      payload || {},
    );
    return response.data;
  },

  /**
   * Đọc bảng quy định mức lệ phí Check-in sớm theo hạng phòng của khách sạn
   */
  getHotelEarlyFeePolicies: async (
    hotelId: string | number,
  ): Promise<{
    hotelId: string;
    canEditPolicy: boolean;
    actorStaffRole: string;
    maxRatioPercent: number;
    items: RoomTypeEarlyFeePolicyItemDto[];
  }> => {
    const response = await apiClient.get(
      `/booking-presence/hotel/${hotelId}/early-checkin-fee-policies`,
    );
    return response.data;
  },

  /**
   * Quản lý khách sạn lưu quy định mức lệ phí Check-in sớm theo hạng phòng (Standard = 0đ, Deluxe/Suite trở lên = phí vừa phải)
   */
  upsertHotelEarlyFeePolicies: async (
    hotelId: string | number,
    policies: Array<{
      roomTypeId: string;
      chargeEarlyFee: boolean;
      earlyFeeVnd: number;
      policyNote?: string;
    }>,
  ): Promise<{
    hotelId: string;
    items: RoomTypeEarlyFeePolicyItemDto[];
    message: string;
  }> => {
    const response = await apiClient.put(
      `/booking-presence/hotel/${hotelId}/early-checkin-fee-policies`,
      { policies },
    );
    return response.data;
  },

  /**
   * Lấy danh sách sự cố phòng khi Check-in của 1 đơn & danh sách phòng trống cùng hạng để đổi bù trừ
   */
  getBookingRoomIncidents: async (
    bookingId: string | number,
  ): Promise<BookingRoomIncidentsResponse> => {
    const response = await apiClient.get(
      `/booking-presence/${bookingId}/room-incidents`,
    );
    return response.data;
  },

  /**
   * Lấy danh sách sự cố phòng khi Check-in toàn khách sạn
   */
  listHotelRoomIncidents: async (
    hotelId: string | number,
  ): Promise<{
    hotelId: string;
    isActorManagerOrAdmin: boolean;
    incidents: CheckInRoomIncidentDto[];
  }> => {
    const response = await apiClient.get(
      `/booking-presence/hotel/${hotelId}/room-incidents`,
    );
    return response.data;
  },

  /**
   * BƯỚC 1: Nhân viên báo cáo sự cố phòng cho Quản lý khi khách tới Check-in
   */
  reportRoomIncident: async (
    bookingId: string | number,
    payload: {
      defectiveUnitId: string;
      ticketId?: string;
      incidentCategory?: string;
      severity?: 'MEDIUM' | 'HIGH' | 'CRITICAL';
      incidentDescription: string;
      commandId?: string;
    },
  ): Promise<{
    incident: CheckInRoomIncidentDto;
    substituteCandidates: SubstituteRoomCandidateDto[];
    message: string;
  }> => {
    const response = await apiClient.post(
      `/booking-presence/${bookingId}/room-incidents/report`,
      payload,
    );
    return response.data;
  },

  /**
   * BƯỚC 2: Quản lý xác nhận tạm hoãn phòng lỗi & chỉ đạo xử lý triệt để
   */
  managerHoldRoomIncident: async (
    incidentId: string | number,
    payload: {
      managerRemediationNote: string;
      commandId?: string;
    },
  ): Promise<{
    incident: CheckInRoomIncidentDto;
    message: string;
  }> => {
    const response = await apiClient.post(
      `/booking-presence/room-incidents/${incidentId}/manager-hold`,
      payload,
    );
    return response.data;
  },

  /**
   * BƯỚC 3: Đổi sang phòng khác đúng cùng hạng (0đ phụ thu) & Check-in phòng mới cho khách
   */
  compensateSwapAndCheckIn: async (
    incidentId: string | number,
    payload: {
      substituteUnitId: string;
      arrivedGuestCount?: number;
      managerRemediationNote?: string;
      note?: string;
      commandId?: string;
    },
  ): Promise<{
    booking: AdminBookingItem;
    incident: CheckInRoomIncidentDto;
    alreadySwapped: boolean;
    message: string;
  }> => {
    const response = await apiClient.post(
      `/booking-presence/room-incidents/${incidentId}/compensate-swap-checkin`,
      payload,
    );
    return response.data;
  },

  /**
   * BƯỚC 4: Quản lý nghiệm thu mở lại phòng lỗi cũ sau khi đã sửa chữa & vệ sinh triệt để
   */
  resolveDefectiveRoom: async (
    incidentId: string | number,
    payload?: {
      resolutionNote?: string;
      commandId?: string;
    },
  ): Promise<{
    incident: CheckInRoomIncidentDto;
    message: string;
  }> => {
    const response = await apiClient.post(
      `/booking-presence/room-incidents/${incidentId}/resolve-defective-room`,
      payload || {},
    );
    return response.data;
  },
};
