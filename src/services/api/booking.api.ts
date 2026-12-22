import { apiClient } from './client';
import type { OrderTicketItem, OrderTicketSummary } from './orders-checkin.api';
import type { InStayServiceInvoiceItem } from './in-stay-service-orders.api';
import type { BundledPaidServiceItem } from './prebooked-bundled-services.api';

export interface CheckoutRoomLineItemPayload {
  clientItemId?: string;
  roomId: string;
  roomCount: number;
  adultsCount?: number;
  childrenCount?: number;
  totalGuests?: number;
  guestNames?: string[];
  selectedServices?: Array<{
    serviceId: string;
    quantity?: number;
    totalQuantity?: number;
    roomQuantities?: number[];
  }>;
}

export interface CreateBookingData {
  roomId?: string;
  hotelId?: string;
  userId?: string;
  checkInAt: string;
  checkOutAt: string;
  totalGuests?: number;
  adultsCount?: number;
  childrenCount?: number;
  selectedServices?: Array<{
    serviceId: string;
    quantity?: number;
    totalQuantity?: number;
    roomQuantities?: number[];
  }>;
  roomCount?: number;
  items?: CheckoutRoomLineItemPayload[];
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  specialRequest?: string;
  idempotencyKey?: string;
  quoteId?: string;
  quoteVersion?: number;
  priceHash?: string;
}

export interface RetryServiceLinePreview {
  snapshotId: string | number;
  serviceId: string;
  serviceName: string;
  unit: string;
  quantity: number;
  baseUnitPrice: number;
  baseGrossAmount: number;
  discountAmount: number;
  payableAmount: number;
  activeCampaignId: string | null;
  activeCampaignCode: string | null;
  activeCampaignName: string | null;
}

export interface RetryPricingPreview {
  hasAuthoritativeLines: boolean;
  roomBaseTotal: number;
  roomDiscountTotal: number;
  roomPayableTotal: number;
  servicesGrossTotal: number;
  servicesDiscountTotal: number;
  servicesPayableTotal: number;
  originalGrossTotal: number;
  discountTotal: number;
  previousPayableTotal: number;
  payableTotal: number;
  promotionChanged: boolean;
  hadExpiredPromotionsRemoved: boolean;
  expiredCampaignCodes: string[];
  activeCampaigns: Array<{
    campaignId: string;
    code: string;
    name: string;
    version: number;
    benefitKind: string;
    discountAmount: number;
  }>;
  paidServiceLines: RetryServiceLinePreview[];
}

export interface BookingPaymentGateStatus {
  bookingId: string;
  bookingCode: string;
  hotelId?: string;
  roomId?: string | null;
  checkInAt?: string | null;
  checkOutAt?: string | null;
  totalGuests?: number;
  roomCount?: number;
  bookingStatus: string;
  paymentStatus: string;
  holdStatus: string | null;
  holdExpiresAt: string | null;
  paymentCutoffAt: string | null;
  estimatedTotal: number;
  retryPricing?: RetryPricingPreview | null;
  latestAttemptNo: number;
  vnpTransactionNo: string | null;
  paidAt?: string | null;
  isAlreadyPaid?: boolean;
  canResumePayment?: boolean;
  canRetryExpiredPayment?: boolean;
  cancellationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | string | null;
  cancellationRequestId?: string | null;
  cancellationReason?: string | null;
}

export interface BookingInvoiceLineItem {
  id: string;
  bookingId: string;
  roomId: string;
  roomName?: string;
  roomImage?: string | null;
  quantity: number;
  pricePerNight: string;
  nights: number;
  subtotal: string;
}

export interface BookingHistory {
  id: string;
  bookingCode: string;
  userId: string;
  hotelId: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  checkInAt: string;
  checkOutAt: string;
  totalGuests: number;
  requestedRoomCount: number;
  estimatedTotal: string;
  status: string;
  specialRequest?: string | null;
  createdAt: string;
  roomId: string;
  roomName?: string;
  roomSummaryLabel?: string;
  bookingLines?: BookingInvoiceLineItem[];
  orderTickets?: OrderTicketItem[];
  ticketSummary?: OrderTicketSummary | null;
  inStayServiceInvoices?: InStayServiceInvoiceItem[];
  bundledPaidServices?: BundledPaidServiceItem[];
  retryPricing?: RetryPricingPreview | null;
  roomImage?: string | null;
  hotelName?: string;
  hotelAddress?: string;
  quantity: number;
  pricePerNight: string;
  nights: number;
  subtotal: string;
  paymentStatus?: string | null;
  vnpTransactionNo?: string | null;
  gatewayExpireAt?: string | null;
  holdExpiresAt?: string | null;
  holdStatus?: string | null;
  actualCheckInAt?: string | null;
  actualCheckOutAt?: string | null;
  lateCheckInRecoveredAt?: string | null;
  noShowAt?: string | null;
  noShowClosedAt?: string | null;
  lateArrivalExpectedAt?: string | null;
  lateArrivalNote?: string | null;
  cancelledAt?: string | null;
  cancellationRequestId?: string | null;
  cancellationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | string | null;
  cancellationReason?: string | null;
  cancellationRequesterType?: 'CUSTOMER' | 'STAFF' | 'ADMIN' | string | null;
  cancellationRequestedBy?: string | null;
  cancellationRequestedByName?: string | null;
  cancellationReviewedBy?: string | null;
  cancellationReviewedByName?: string | null;
  cancellationReviewedAt?: string | null;
  cancellationReviewNote?: string | null;
  cancellationRefundAmount?: string | number | null;
  cancellationRequestedAt?: string | null;
  responsibleContact?: {
    publicName: string;
    roleLabel: string;
    supportGroup: string;
    contactChannel: string;
    status: 'AVAILABLE' | 'CONTACT_PENDING' | 'ESCALATED' | string;
    isDelegatedCoverage?: boolean;
  } | null;
}

export interface AdminBookingItem {
  id: string;
  bookingCode: string;
  userId: string;
  hotelId: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  checkInAt: string;
  checkOutAt: string;
  totalGuests: number;
  requestedRoomCount: number;
  estimatedTotal: string;
  status:
    | 'PAYMENT_PENDING'
    | 'PENDING'
    | 'CONFIRMED'
    | 'CHECKED_IN'
    | 'COMPLETED'
    | 'REJECTED'
    | 'CANCELLED'
    | 'PAYMENT_EXPIRED'
    | 'PAYMENT_FAILED'
    | 'PAYMENT_REVIEW'
    | 'NO_SHOW'
    | 'CLOSED_NO_SHOW';
  specialRequest?: string | null;
  handledBy?: string | null;
  assignmentType?: 'AUTO' | 'MANUAL';
  assignmentNote?: string | null;
  handledByName?: string | null;
  handledByEmail?: string | null;
  handledByRole?: string | null;
  canReassign?: boolean;
  reassignedAt?: string | null;
  reassignedBy?: string | null;
  confirmedAt?: string | null;
  rejectedAt?: string | null;
  cancelledAt?: string | null;
  actualCheckInAt?: string | null;
  actualCheckOutAt?: string | null;
  noShowAt?: string | null;
  noShowClosedAt?: string | null;
  lateCheckInRecoveredAt?: string | null;
  checkInConfirmedBy?: string | null;
  checkOutConfirmedBy?: string | null;
  presenceVersion?: number;
  lateArrivalExpectedAt?: string | null;
  lateArrivalNote?: string | null;
  createdAt: string;
  hotelName?: string;
  hotelAddress?: string;
  customerName?: string;
  customerEmail?: string;
  paymentStatus?: string | null;
  vnpTransactionNo?: string | null;
  paidAmount?: string | null;
  holdStatus?: string | null;
  assignmentStatus?: 'ASSIGNMENT_PENDING' | 'ASSIGNED' | 'UNASSIGNED_CRITICAL' | string;
  assignmentReason?: string;
  assignmentVersion?: number;
  roomName?: string;
  roomSummaryLabel?: string;
  bookingLines?: BookingInvoiceLineItem[];
  orderTickets?: OrderTicketItem[];
  ticketSummary?: OrderTicketSummary | null;
  inStayServiceInvoices?: InStayServiceInvoiceItem[];
  bundledPaidServices?: BundledPaidServiceItem[];
  retryPricing?: RetryPricingPreview | null;
  cancellationRequestId?: string | null;
  cancellationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | string | null;
  cancellationReason?: string | null;
  cancellationRequesterType?: 'CUSTOMER' | 'STAFF' | 'ADMIN' | string | null;
  cancellationRequestedBy?: string | null;
  cancellationRequestedByName?: string | null;
  cancellationReviewedBy?: string | null;
  cancellationReviewedByName?: string | null;
  cancellationReviewedAt?: string | null;
  cancellationReviewNote?: string | null;
  cancellationRefundAmount?: string | number | null;
  cancellationRequestedAt?: string | null;
}

export interface BookingStatusLogItem {
  id: string;
  bookingId?: string;
  oldStatus: string | null;
  newStatus: string;
  note: string | null;
  changedAt: string;
  changedByName?: string;
}

export interface BookingDetailServiceSnapshot {
  id: number | string;
  serviceId: number | string;
  serviceName: string;
  serviceType?: string;
  categoryName?: string | null;
  unit?: string;
  basePrice?: string | number;
  unitPrice?: string | number;
  quantity?: number;
  discountAmount?: string | number;
  totalAmount?: string | number;
  isComplimentary?: boolean | number;
  offerMode?: 'GLOBAL_INCLUDED' | 'INCLUDED_ALL' | 'INCLUDED_QUOTA' | 'PAID_ADDON' | string | null;
  benefitSource?: 'HOTEL_COMMON' | 'ROOM_TIER' | string | null;
  quotaCycle?: 'PER_NIGHT' | 'PER_STAY' | 'UNLIMITED' | string | null;
  quotaIncluded?: number | null;
  quotaUsed?: number | null;
  quotaPerNight?: number | null;
  status?: string;
  note?: string | null;
}

export interface BookingDetailServiceRequest {
  id: number | string;
  serviceId: number | string;
  serviceName: string;
  unitPrice: string | number;
  quantity: number;
  totalPrice: string | number;
  status: string;
  note?: string | null;
}

export interface AdminBookingDetail extends AdminBookingItem {
  roomId?: string;
  roomName?: string;
  roomImage?: string;
  hotelImage?: string;
  pricePerNight?: string;
  nights?: number;
  quantity?: number;
  subtotal?: string;
  customerPhone?: string;
  statusLogs?: BookingStatusLogItem[];
  paidAt?: string | null;
  responsibleContact?: BookingHistory['responsibleContact'];
  serviceSnapshots?: BookingDetailServiceSnapshot[];
  serviceRequests?: BookingDetailServiceRequest[];
}

export interface QueryBookingParams {
  page?: number;
  perPage?: number;
  status?: string;
  hotelId?: string;
  search?: string;
}

export interface DashboardStatistics {
  totalHotels: number;
  totalRooms: number;
  totalCustomers: number;
  totalBookings: number;
  paymentPendingBookings?: number;
  pendingBookings: number;
  confirmedBookings: number;
  checkedInBookings: number;
  completedBookings: number;
  rejectedBookings: number;
  cancelledBookings: number;
  paymentExpiredBookings?: number;
  noShowBookings?: number;
  closedNoShowBookings?: number;
  totalRevenue: number;
  cashCollected?: number;
  estimatedGrossBookingValue?: number;
  bookedSales?: number;
  realizedRevenue?: number;
  websiteSales?: number;
  monthlyBookings: number;
  monthlyRevenue: number;
}

export interface StaffPerformanceData {
  staff: {
    id: string;
    fullName?: string;
    email?: string;
    role?: string;
    phone?: string;
  };
  operations: {
    totalHandledBookings: number;
    handledVolumeAmount: number;
    checkedInCount: number;
    completedCount: number;
  };
  services: {
    totalRequests: number;
    completedCount: number;
    totalUpsellAmount: number;
    slaBreachedCount: number;
    onTimeRate: number;
  };
  shifts: {
    totalShifts: number;
    closedShifts: number;
    openShifts: number;
    totalCashVariance: number;
  };
}

export interface ActivityLogItem {
  id: string;
  bookingId: string;
  bookingCode: string;
  customerName: string;
  hotelName: string;
  oldStatus: string | null;
  newStatus: string;
  note: string | null;
  changedAt: string;
  operatorName: string | null;
  operatorEmail: string | null;
  operatorRole: string | null;
}

export const bookingApi = {
  // ===============================
  // TẠO BOOKING (Khách hàng)
  // ===============================
  create: async (data: CreateBookingData) => {
    const response = await apiClient.post('/payments/checkout-sessions', data);
    return response.data;
  },

  // ===============================
  // LỊCH SỬ BOOKING (Khách hàng)
  // Section 22: Chỉ gọi GET /bookings/me, không fallback /bookings/user/:userId
  // ===============================
  getHistory: async (): Promise<BookingHistory[]> => {
    const response = await apiClient.get('/bookings/me');
    return response.data.data;
  },

  // ===============================
  // TRẠNG THÁI THANH TOÁN
  // ===============================
  getPaymentStatus: async (bookingId: string): Promise<BookingPaymentGateStatus> => {
    const response = await apiClient.get(`/payments/status/${bookingId}`);
    return response.data;
  },

  // ===============================
  // THỬ LẠI THANH TOÁN (Payment Retry)
  // ===============================
  retryPayment: async (bookingId: string) => {
    const response = await apiClient.post(`/payments/${bookingId}/attempts`);
    return response.data;
  },

  // ===============================
  // DANH SÁCH BOOKINGS (Admin/Staff)
  // ===============================
  getAll: async (params?: QueryBookingParams): Promise<{
    data: AdminBookingItem[];
    meta: {
      page: number;
      perPage: number;
      total: number;
      totalPages: number;
    };
  }> => {
    const response = await apiClient.get('/bookings', { params });
    return response.data;
  },

  // ===============================
  // CHI TIẾT BOOKING (Admin/Staff)
  // ===============================
  getOne: async (id: string): Promise<{ data: AdminBookingDetail }> => {
    const response = await apiClient.get(`/bookings/${id}`);
    return response.data;
  },

  // ===============================
  // CẬP NHẬT TRẠNG THÁI (Admin/Staff)
  // ===============================
  updateStatus: async (
    id: string,
    data: { status: string; note?: string }
  ): Promise<{ success: boolean; message: string; data: unknown }> => {
    const response = await apiClient.patch(`/bookings/${id}/status`, data);
    return response.data;
  },

  // ===============================
  // THỐNG KÊ DASHBOARD (Admin/Staff)
  // ===============================
  getStatistics: async (): Promise<{ data: DashboardStatistics }> => {
    const response = await apiClient.get('/bookings/statistics');
    return response.data;
  },

  // ===============================
  // NHẬT KÝ VẬN HÀNH (Activity Logs)
  // ===============================
  getActivityLogs: async (limit = 50): Promise<{ message: string; data: ActivityLogItem[] }> => {
    const response = await apiClient.get('/bookings/activity-logs', {
      params: { limit },
    });
    return response.data;
  },

  // ===============================
  // DANH SÁCH NHÂN VIÊN KHẢ DỤNG ĐỂ PHÂN CÔNG
  // ===============================
  getAvailableStaff: async (bookingId: string): Promise<{
    staff?: Array<{
      id: string;
      fullName: string;
      email: string;
      phone?: string | null;
      staffRole?: string;
      activeWorkload?: number;
      isCurrentlyAssigned?: boolean;
      [key: string]: unknown;
    }>;
    roomInfo?: Record<string, unknown> | null;
    canReassign?: boolean;
  }> => {
    const response = await apiClient.get(`/bookings/${bookingId}/available-staff`);
    return response.data;
  },

  getAllowedActions: async (bookingId: string): Promise<{
    bookingId: string;
    now: string;
    dutyStatus: string;
    coverageRequestStatus: string;
    effectiveExecutorId: string | null;
    coverageGrantId: string | null;
    allowedActions: string[];
    blockedReasons: string[];
  }> => {
    const response = await apiClient.get(`/bookings/${bookingId}/allowed-actions`);
    return response.data;
  },

  // ===============================
  // PHÂN CÔNG LẠI NHÂN VIÊN PHỤ TRÁCH
  // ===============================
  reassignStaff: async (
    bookingId: string,
    data: { staffUserId: string; note?: string }
  ): Promise<{ success: boolean; message: string; data?: unknown }> => {
    const response = await apiClient.patch(`/bookings/${bookingId}/reassign`, data);
    return response.data;
  },

  // ===============================
  // BÁO CÁO HIỆU SUẤT & KPI LỄ TÂN
  // (Section 18 & 21)
  // ===============================
  getMyPerformance: async (): Promise<StaffPerformanceData> => {
    const response = await apiClient.get('/bookings/performance/me');
    return response.data;
  },

  getStaffPerformance: async (staffId: string): Promise<StaffPerformanceData> => {
    const response = await apiClient.get(`/bookings/performance/staff/${staffId}`);
    return response.data;
  },
};