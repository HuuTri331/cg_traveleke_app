import { apiClient } from './client';

export interface RecentlyViewedHotel {
  hotelId: number | string;
  name: string;
  slug: string;
  address: string;
  starRating?: number;
  coverImageUrl?: string;
  minPricePerNight?: number;
  lastViewedAt?: string;
}

export interface TopHotelOfMonth {
  rank: number;
  hotelId: number | string;
  name: string;
  slug: string;
  address: string;
  starRating?: number;
  coverImageUrl?: string;
  minPricePerNight: number;
  totalInteractions: number;
  uniqueVisitors: number;
  popularPriceRange: string;
  month: number;
  year: number;
}

export interface PriceDistributionItem {
  range: string;
  count: number;
  percentage: number;
  color: string;
}

export interface AdminSearchTrendsResponse {
  month: number;
  year: number;
  summary: {
    totalInteractions: number;
    topHotelName: string;
    mostSearchedPriceRange: string;
  };
  priceDistribution: PriceDistributionItem[];
  topHotels: TopHotelOfMonth[];
}

export type CampaignDiscountScopeCategory =
  | 'ROOM_ONLY'
  | 'SERVICE_ONLY'
  | 'BOTH_ROOM_AND_SERVICE';

export interface AccessibleStatisticsHotelItem {
  id: string;
  name: string;
  address: string | null;
  starRating: number;
  coverImageUrl: string | null;
  staffRole: string;
}

export interface CompletedCustomerBookingPatternSlice {
  key: 'SINGLE_ROOM' | 'MULTI_ROOM_SAME_TYPE' | 'MULTI_TYPE_OR_REPEAT';
  label: string;
  uniqueCustomersCount: number;
  percentage: number;
  description: string;
}

export interface CompletedCustomerDailyPoint {
  date: string;
  dayOfMonth: number;
  dayLabel: string;
  newUniqueCustomers: number;
  cumulativeUniqueCustomers: number;
  completedInvoicesCount: number;
  completedRoomsCount: number;
}

export interface CompletedCustomerRoomTypePoint {
  roomTypeId: string;
  roomTypeName: string;
  serviceTier: string;
  pricePerNight: number;
  uniqueCustomersCount: number;
  completedRoomsCount: number;
  completedRoomNightsCount: number;
}

export interface CompletedCustomerSummaryRow {
  customerKey: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  countedAsUniqueCustomer: 1;
  completedInvoicesCount: number;
  totalRoomsRented: number;
  distinctRoomTypesCount: number;
  roomTypeNames: string[];
  firstCheckOutAt: string;
  latestCheckOutAt: string;
  totalPaidRevenueVnd: number;
}

export interface PromotionPieItemizedSlice {
  key: string;
  category: 'ROOM_RENTAL' | 'PAID_SERVICE';
  serviceId: string | null;
  label: string;
  shortLabel: string;
  amount: number;
  percentage: number;
  invoicesCount: number;
}

export interface PaidServiceDiscountBreakdownRow {
  serviceId: string;
  serviceName: string;
  unit: string;
  discountAmount: number;
  invoicesCount: number;
  percentageOfTotalSubsidy: number;
  percentageOfServiceSubsidy: number;
}

export interface CampaignServiceDiscountSubItem {
  serviceId: string;
  serviceName: string;
  discountAmount: number;
  invoicesCount: number;
}

export interface CampaignMonthlySubsidyRow {
  campaignId: string;
  code: string;
  name: string;
  status: string;
  scopeCategory: CampaignDiscountScopeCategory;
  scopeLabel: string;
  discountSummaryText: string;
  originalStartDate: string;
  originalEndInclusiveDate: string;
  effectiveStartDate: string;
  effectiveEndInclusiveDate: string;
  isClippedToMonthBoundary: boolean;
  participatingInvoicesCount: number;
  excludedOutOfMonthInvoicesCount: number;
  roomDiscountAmount: number;
  serviceDiscountAmount: number;
  totalDiscountAmount: number;
  percentageOfTotalSubsidy: number;
  services: CampaignServiceDiscountSubItem[];
}

export interface CampaignScopeSummaryItem {
  scopeCategory: CampaignDiscountScopeCategory;
  label: string;
  campaignsCount: number;
  participatingInvoicesCount: number;
  roomDiscountAmount: number;
  serviceDiscountAmount: number;
  totalDiscountAmount: number;
  percentage: number;
}

export interface DailyPromotionSubsidyPoint {
  date: string;
  dayOfMonth: number;
  dayLabel: string;
  roomDiscountAmount: number;
  serviceDiscountAmount: number;
  totalDiscountAmount: number;
  invoicesCount: number;
}

export interface HotelMonthlyStatisticsResponse {
  hotel: {
    id: string;
    name: string;
    address: string | null;
    starRating: number;
    timezone: string;
  };
  period: {
    month: number;
    year: number;
    periodLabel: string;
    monthStartDate: string;
    monthEndInclusiveDate: string;
    daysInMonth: number;
    evaluatedAt: string;
    isCurrentMonth: boolean;
  };
  completedCustomers: {
    totalUniqueCustomers: number;
    totalCompletedInvoices: number;
    totalCompletedRooms: number;
    totalCompletedRoomNights: number;
    singleRoomCustomersCount: number;
    multiRoomSameTypeCustomersCount: number;
    multiTypeOrRepeatCustomersCount: number;
    byBookingPattern: CompletedCustomerBookingPatternSlice[];
    dailyTimeline: CompletedCustomerDailyPoint[];
    byRoomType: CompletedCustomerRoomTypePoint[];
    customers: CompletedCustomerSummaryRow[];
  };
  promotionSubsidies: {
    grandTotalSubsidyAmount: number;
    roomRentalDiscountAmount: number;
    roomRentalDiscountedInvoicesCount: number;
    paidServicesDiscountAmount: number;
    paidServicesDiscountedInvoicesCount: number;
    totalParticipatingInvoicesCount: number;
    overlappingCampaignsCount: number;
    clippedBoundaryCampaignsCount: number;
    pieItemizedSlices: PromotionPieItemizedSlice[];
    paidServicesBreakdown: PaidServiceDiscountBreakdownRow[];
    campaignsBreakdown: CampaignMonthlySubsidyRow[];
    byCampaignScope: CampaignScopeSummaryItem[];
    dailySubsidyTimeline: DailyPromotionSubsidyPoint[];
  };
}

// ============================================================================
// TYPES ĐỘC LẬP CHO BIỂU ĐỒ 3: THỐNG KÊ SỐ LƯỢNG ĐẶT THUÊ MỖI LOẠI PHÒNG
// ============================================================================
export interface RoomTypeRentalItemStat {
  roomTypeId: string;
  roomTypeName: string;
  serviceTier: string;
  pricePerNight: number;
  totalPhysicalInventory: number;
  checkedInRoomsCount: number;
  lateOrNoShowRoomsCount: number;
  totalRentedRoomsCount: number;
  totalRentedRoomNights: number;
  qualifyingInvoicesCount: number;
  percentageOfTotalRented: number;
}

export interface SingleMonthRoomTypeRentalStats {
  month: number;
  year: number;
  periodLabel: string;
  monthStartDate: string;
  monthEndInclusiveDate: string;
  totalRentedRoomsCount: number;
  checkedInRoomsCount: number;
  lateOrNoShowRoomsCount: number;
  totalRentedRoomNights: number;
  qualifyingInvoicesCount: number;
  excludedFutureUnarrivedInvoicesCount: number;
  roomTypes: RoomTypeRentalItemStat[];
}

export interface HotelRoomTypeRentalComparisonResponse {
  hotel: {
    id: string;
    name: string;
    address: string | null;
    starRating: number;
    timezone: string;
  };
  evaluatedAt: string;
  currentMonth: SingleMonthRoomTypeRentalStats;
  previousMonth: SingleMonthRoomTypeRentalStats;
}

// ============================================================================
// TYPES ĐỘC LẬP CHO BIỂU ĐỒ 4: THỐNG KÊ SỐ LƯỢNG DỊCH VỤ TRẢ PHÍ ĐƯỢC ĐẶT MUA
// ============================================================================
export interface PaidServiceUsageItemStat {
  serviceId: string;
  serviceName: string;
  unit: string;
  baseUnitPrice: number;
  preBookedUnitsCount: number;
  inStayUnitsCount: number;
  totalUnitsOrdered: number;
  preBookedOrdersCount: number;
  inStayOrdersCount: number;
  totalOrdersCount: number;
  totalRevenueVnd: number;
  percentageOfTotalUnits: number;
}

export interface SingleMonthPaidServiceUsageStats {
  month: number;
  year: number;
  periodLabel: string;
  monthStartDate: string;
  monthEndInclusiveDate: string;
  totalUnitsOrdered: number;
  preBookedUnitsCount: number;
  inStayUnitsCount: number;
  totalOrdersCount: number;
  totalPaidServiceRevenueVnd: number;
  services: PaidServiceUsageItemStat[];
}

export interface HotelPaidServiceUsageComparisonResponse {
  hotel: {
    id: string;
    name: string;
    address: string | null;
    starRating: number;
    timezone: string;
  };
  evaluatedAt: string;
  currentMonth: SingleMonthPaidServiceUsageStats;
  previousMonth: SingleMonthPaidServiceUsageStats;
}

// ============================================================================
// TYPES ĐỘC LẬP CHO BIỂU ĐỒ 5: KHÁCH ĐẶT THUÊ PHÒNG DUY NHẤT (THÁNG NÀY & THÁNG TRƯỚC)
// ============================================================================
export interface BookingCustomerBehaviorSlice {
  key: 'SINGLE_BOOKING_SINGLE_TYPE' | 'MULTI_TYPE_OR_REPEAT_BOOKINGS';
  label: string;
  uniqueCustomersCount: number;
  percentage: number;
  description: string;
}

export interface DailyUniqueBookingCustomerPoint {
  date: string;
  dayOfMonth: number;
  dayLabel: string;
  newUniqueCustomers: number;
  cumulativeUniqueCustomers: number;
  validBookingsCount: number;
  totalRoomsBooked: number;
}

export interface MonthlyUniqueBookingCustomerRow {
  customerKey: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  countedAsUniqueCustomer: 1;
  bookingsCountInMonth: number;
  totalRoomsBooked: number;
  distinctRoomTypesCount: number;
  roomTypeNames: string[];
  firstBookedAt: string;
  latestBookedAt: string;
  totalBookedValueVnd: number;
  alsoBookedInOtherMonth: boolean;
}

export interface SingleMonthBookingCustomersStats {
  month: number;
  year: number;
  periodLabel: string;
  monthStartDate: string;
  monthEndInclusiveDate: string;
  daysInMonth: number;
  totalUniqueBookingCustomers: number;
  totalValidBookingsCount: number;
  totalRoomsBookedCount: number;
  singleBookingSingleTypeCustomersCount: number;
  multiTypeOrRepeatCustomersCount: number;
  byBookingBehavior: BookingCustomerBehaviorSlice[];
  dailyTimeline: DailyUniqueBookingCustomerPoint[];
  customers: MonthlyUniqueBookingCustomerRow[];
}

export interface HotelRoomBookingCustomersComparisonResponse {
  hotel: {
    id: string;
    name: string;
    address: string | null;
    starRating: number;
    timezone: string;
  };
  evaluatedAt: string;
  comparisonSummary: {
    currentMonthUniqueCustomers: number;
    previousMonthUniqueCustomers: number;
    deltaCustomers: number;
    deltaPercentage: number | null;
    newInCurrentMonthCustomersCount: number;
    returningInBothMonthsCustomersCount: number;
    onlyInPreviousMonthCustomersCount: number;
  };
  currentMonth: SingleMonthBookingCustomersStats;
  previousMonth: SingleMonthBookingCustomersStats;
}

// ============================================================================
// TYPES ĐỘC LẬP CHO BIỂU ĐỒ 6: ĐƠN HÀNG ĐÃ THANH TOÁN VS ĐƠN HÀNG BỊ HỦY BỎ
// ============================================================================
export interface OrderOutcomeCompositionSlice {
  key: 'PAID_ACTIVE_ORDERS' | 'CANCELLED_ORDERS';
  label: string;
  ordersCount: number;
  percentage: number;
  description: string;
}

export interface OrderDetailedSubStageSlice {
  key:
    | 'PAID_AWAITING_CHECKIN'
    | 'PAID_CHECKED_IN'
    | 'PAID_CHECKED_OUT'
    | 'PAID_NOSHOW'
    | 'CANCELLED_UNPAID'
    | 'CANCELLED_AFTER_PAID';
  group: 'PAID' | 'CANCELLED';
  label: string;
  ordersCount: number;
  percentageOfTotalTracked: number;
}

export interface DailyPaidVsCancelledOrderPoint {
  date: string;
  dayOfMonth: number;
  dayLabel: string;
  paidOrdersCount: number;
  cancelledOrdersCount: number;
  cancelledUnpaidCount: number;
  cancelledAfterPaidCount: number;
}

export interface SingleMonthPaidAndCancelledOrdersStats {
  month: number;
  year: number;
  periodLabel: string;
  monthStartDate: string;
  monthEndInclusiveDate: string;
  daysInMonth: number;
  totalTrackedOrdersCount: number;
  paidOrdersCount: number;
  paidOrdersBreakdown: {
    awaitingCheckInOrdersCount: number;
    checkedInOrdersCount: number;
    checkedOutCompletedOrdersCount: number;
    noShowPaidOrdersCount: number;
    totalPaidValueVnd: number;
  };
  cancelledOrdersCount: number;
  cancelledOrdersBreakdown: {
    cancelledUnpaidOrdersCount: number;
    cancelledAfterPaidOrdersCount: number;
    totalCancelledValueVnd: number;
  };
  cancellationRatePercent: number;
  paidSuccessRatePercent: number;
  compositionSlices: OrderOutcomeCompositionSlice[];
  detailedSubStageSlices: OrderDetailedSubStageSlice[];
  dailyTimeline: DailyPaidVsCancelledOrderPoint[];
}

export interface HotelPaidAndCancelledOrdersComparisonResponse {
  hotel: {
    id: string;
    name: string;
    address: string | null;
    starRating: number;
    timezone: string;
  };
  evaluatedAt: string;
  comparisonSummary: {
    currentPaidOrdersCount: number;
    previousPaidOrdersCount: number;
    paidDeltaCount: number;
    paidDeltaPercent: number | null;
    currentCancelledOrdersCount: number;
    previousCancelledOrdersCount: number;
    cancelledDeltaCount: number;
    cancelledDeltaPercent: number | null;
  };
  currentMonth: SingleMonthPaidAndCancelledOrdersStats;
  previousMonth: SingleMonthPaidAndCancelledOrdersStats;
}

// ============================================================================
// TYPES ĐỘC LẬP CHO THỐNG KÊ HIỆU SUẤT NHÂN VIÊN (CÁ NHÂN PROFILE & ĐỘI NGŨ QUẢN LÝ)
// ============================================================================
export interface StaffBasicIdentity {
  staffUserId: string;
  fullName: string;
  email: string;
  phone: string | null;
  staffRole: string;
  staffStatus: string;
}

export interface StaffConsultationLogItem {
  bookingId: string;
  bookingCode: string;
  ticketCodes: string[];
  consultantStaffId: string;
  consultantStaffName: string;
  consultedAt: string;
  consultedLocalDate: string;
  customerName: string;
  customerPhone: string | null;
  roomSummary: string;
  bookingStatus: string;
  estimatedTotalVnd: number;
  checkInAt: string;
  checkOutAt: string;
  wasHandedOverForStay: boolean;
  inStayServedByStaffIds: string[];
  inStayServedByStaffNames: string[];
}

export interface StaffInStayServingLogItem {
  bookingId: string;
  bookingCode: string;
  ticketCodes: string[];
  allocatedRoomNumbers: string[];
  servingStaffId: string;
  servingStaffName: string;
  servedAt: string;
  servedLocalDate: string;
  customerName: string;
  roomSummary: string;
  bookingStatus: string;
  estimatedTotalVnd: number;
  performedActions: string[];
  performedActionsCount: number;
  initialConsultantStaffId: string | null;
  initialConsultantStaffName: string | null;
  isHandoverFromAnotherConsultant: boolean;
}

export interface StaffDailyEnergyPoint {
  date: string;
  dayOfMonth: number;
  dayLabel: string;
  consultationOrdersCount: number;
  inStayServedOrdersCount: number;
  totalDailyCases: number;
}

export interface PersonalSingleMonthPerformanceStats {
  month: number;
  year: number;
  periodLabel: string;
  monthStartDate: string;
  monthEndInclusiveDate: string;
  daysInMonth: number;
  consultationOrdersCount: number;
  inStayServedOrdersCount: number;
  totalCombinedCasesCount: number;
  totalInStayActionsCount: number;
  handoverAssistedOrdersCount: number;
  activeWorkingDaysCount: number;
  energyScore: number;
  energyLevelLabel: string;
  dailyTimeline: StaffDailyEnergyPoint[];
  consultationLogs: StaffConsultationLogItem[];
  inStayServingLogs: StaffInStayServingLogItem[];
}

export interface PersonalStaffPerformanceResponse {
  staff: StaffBasicIdentity;
  hotels: Array<{
    id: string;
    name: string;
    staffRole: string;
  }>;
  selectedHotel: {
    id: string;
    name: string;
    timezone: string;
  } | null;
  evaluatedAt: string;
  comparisonSummary: {
    currentConsultationCount: number;
    previousConsultationCount: number;
    consultationDelta: number;
    currentInStayServingCount: number;
    previousInStayServingCount: number;
    inStayServingDelta: number;
    currentEnergyScore: number;
    previousEnergyScore: number;
  };
  currentMonth: PersonalSingleMonthPerformanceStats;
  previousMonth: PersonalSingleMonthPerformanceStats;
}

export interface TeamStaffRankingRow {
  rank: number;
  staffUserId: string;
  fullName: string;
  email: string;
  phone: string | null;
  staffRole: string;
  staffStatus: string;
  consultationOrdersCount: number;
  inStayServedOrdersCount: number;
  totalCombinedCasesCount: number;
  totalInStayActionsCount: number;
  handoverAssistedOrdersCount: number;
  activeWorkingDaysCount: number;
  workloadSharePercent: number;
  previousMonthConsultationCount: number;
  previousMonthInStayServedCount: number;
  previousMonthCombinedCount: number;
}

export interface TopSevenStaffChartItem {
  rank: number;
  staffUserId: string;
  fullName: string;
  shortName: string;
  staffRole: string;
  casesCount: number;
  otherFlowCasesCount: number;
  previousMonthCasesCount: number;
  percentageOfTopTotal: number;
}

export interface HotelTeamSingleMonthPerformanceStats {
  month: number;
  year: number;
  periodLabel: string;
  monthStartDate: string;
  monthEndInclusiveDate: string;
  totalStaffCount: number;
  activeParticipatingStaffCount: number;
  totalConsultationCasesCount: number;
  totalInStayServingCasesCount: number;
  totalHandoverStayCasesCount: number;
  staffLeaderboard: TeamStaffRankingRow[];
  top7ConsultationStaff: TopSevenStaffChartItem[];
  top7InStayServingStaff: TopSevenStaffChartItem[];
  consultationLogs: StaffConsultationLogItem[];
  inStayServingLogs: StaffInStayServingLogItem[];
}

export interface HotelTeamStaffPerformanceResponse {
  hotel: {
    id: string;
    name: string;
    address: string | null;
    starRating: number;
    timezone: string;
  };
  evaluatedAt: string;
  currentMonth: HotelTeamSingleMonthPerformanceStats;
  previousMonth: HotelTeamSingleMonthPerformanceStats;
}

export const analyticsApi = {
  /**
   * Ghi nhận lượt xem chi tiết khách sạn hoặc tìm kiếm
   */
  trackView: async (
    hotelId: number | string,
    price?: number,
  ): Promise<{ success: boolean }> => {
    try {
      const res = await apiClient.post('/analytics/track', {
        hotelId: Number(hotelId),
        price: price ? Number(price) : undefined,
      });
      return res.data;
    } catch {
      // Background tracking nên không block client nếu lỗi
      return { success: false };
    }
  },

  /**
   * Lấy danh sách khách sạn đã xem gần đây
   */
  getRecentlyViewed: async (limit = 8): Promise<RecentlyViewedHotel[]> => {
    try {
      const res = await apiClient.get<{ success: boolean; data: RecentlyViewedHotel[] }>(
        '/analytics/recently-viewed',
        { params: { limit } }
      );
      return res.data?.data || [];
    } catch (err) {
      console.warn('Could not fetch recently viewed hotels:', err);
      return [];
    }
  },

  /**
   * Lấy Top khách sạn được tìm kiếm và xem nhiều nhất trong tháng (cho Trang chủ)
   */
  getTopHotelsOfMonth: async (
    month?: number,
    year?: number,
    limit = 8,
  ): Promise<TopHotelOfMonth[]> => {
    try {
      const res = await apiClient.get<{ success: boolean; data: TopHotelOfMonth[] }>(
        '/analytics/top-hotels-of-month',
        { params: { month, year, limit } }
      );
      return res.data?.data || [];
    } catch (err) {
      console.warn('Could not fetch top hotels of month:', err);
      return [];
    }
  },

  /**
   * Lấy báo cáo xu hướng tìm kiếm và phân bố khoảng giá cho Admin Dashboard
   */
  getAdminSearchTrends: async (
    month?: number,
    year?: number,
  ): Promise<AdminSearchTrendsResponse | null> => {
    try {
      const res = await apiClient.get<{ success: boolean; data: AdminSearchTrendsResponse }>(
        '/analytics/admin/search-trends',
        { params: { month, year } }
      );
      return res.data?.data || null;
    } catch (err) {
      console.error('Could not fetch admin search trends:', err);
      return null;
    }
  },

  /**
   * Lấy danh sách khách sạn mà Quản lý khách sạn / Admin có quyền xem thống kê dữ liệu
   */
  getAccessibleStatisticsHotels: async (): Promise<AccessibleStatisticsHotelItem[]> => {
    const res = await apiClient.get<{
      success: boolean;
      data: AccessibleStatisticsHotelItem[];
    }>('/analytics/hotel-statistics/accessible-hotels');
    return res.data?.data || [];
  },

  /**
   * Lấy báo cáo thống kê dữ liệu tháng của khách sạn:
   * 1. Tổng khách hàng duy nhất hoàn thành hóa đơn thuê phòng và đã qua giờ check-out
   * 2. Tổng chi phí ưu đãi giảm giá sự kiện trong tháng (bóc tách tiền thuê phòng & từng dịch vụ trả phí)
   */
  getHotelMonthlyStatistics: async (params?: {
    hotelId?: string;
    month?: number;
    year?: number;
  }): Promise<HotelMonthlyStatisticsResponse> => {
    const res = await apiClient.get<{
      success: boolean;
      data: HotelMonthlyStatisticsResponse;
    }>('/analytics/hotel-statistics', {
      params,
    });
    return res.data.data;
  },

  /**
   * Biểu đồ 3 (Độc lập): Thống kê số lượng đặt thuê theo từng loại phòng (Tháng hiện tại & Tháng trước)
   */
  getHotelRoomTypeRentalStats: async (params?: {
    hotelId?: string;
    month?: number;
    year?: number;
  }): Promise<HotelRoomTypeRentalComparisonResponse> => {
    const res = await apiClient.get<{
      success: boolean;
      data: HotelRoomTypeRentalComparisonResponse;
    }>('/analytics/hotel-statistics/room-type-rentals', {
      params,
    });
    return res.data.data;
  },

  /**
   * Biểu đồ 4 (Độc lập): Thống kê số lượng suất dịch vụ trả phí đặt mua (Tháng hiện tại & Tháng trước)
   */
  getHotelPaidServiceUsageStats: async (params?: {
    hotelId?: string;
    month?: number;
    year?: number;
  }): Promise<HotelPaidServiceUsageComparisonResponse> => {
    const res = await apiClient.get<{
      success: boolean;
      data: HotelPaidServiceUsageComparisonResponse;
    }>('/analytics/hotel-statistics/paid-service-usage', {
      params,
    });
    return res.data.data;
  },

  /**
   * Biểu đồ 5 (Độc lập): Thống kê số lượng khách đặt thuê phòng duy nhất (Tháng hiện tại & Tháng trước)
   */
  getHotelRoomBookingCustomersStats: async (params?: {
    hotelId?: string;
    month?: number;
    year?: number;
  }): Promise<HotelRoomBookingCustomersComparisonResponse> => {
    const res = await apiClient.get<{
      success: boolean;
      data: HotelRoomBookingCustomersComparisonResponse;
    }>('/analytics/hotel-statistics/booking-customers', {
      params,
    });
    return res.data.data;
  },

  /**
   * Biểu đồ 6 (Độc lập): Thống kê tổng số đơn hàng đã thanh toán và đơn hàng bị hủy bỏ (Tháng hiện tại & Tháng trước)
   */
  getHotelPaidAndCancelledOrdersStats: async (params?: {
    hotelId?: string;
    month?: number;
    year?: number;
  }): Promise<HotelPaidAndCancelledOrdersComparisonResponse> => {
    const res = await apiClient.get<{
      success: boolean;
      data: HotelPaidAndCancelledOrdersComparisonResponse;
    }>('/analytics/hotel-statistics/paid-and-cancelled-orders', {
      params,
    });
    return res.data.data;
  },

  /**
   * Hiệu suất & năng lượng làm việc CÁ NHÂN (khóa chặt theo JWT người đăng nhập cho trang Profile)
   */
  getMyPersonalStaffPerformance: async (params?: {
    hotelId?: string;
    month?: number;
    year?: number;
  }): Promise<PersonalStaffPerformanceResponse> => {
    const res = await apiClient.get<{
      success: boolean;
      data: PersonalStaffPerformanceResponse;
    }>('/analytics/staff-performance/me', {
      params,
    });
    return res.data.data;
  },

  /**
   * Hiệu suất toàn bộ nhân viên khách sạn + Top 7 Tư vấn + Top 7 Phục vụ lưu trú (CHỈ Quản lý KS & Admin)
   */
  getHotelTeamStaffPerformance: async (params?: {
    hotelId?: string;
    month?: number;
    year?: number;
  }): Promise<HotelTeamStaffPerformanceResponse> => {
    const res = await apiClient.get<{
      success: boolean;
      data: HotelTeamStaffPerformanceResponse;
    }>('/analytics/staff-performance/hotel-team', {
      params,
    });
    return res.data.data;
  },
};
