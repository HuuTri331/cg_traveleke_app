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
  stayedGuestsCount: number;
  guestPercentage: number;
  uniqueCustomersCount: number;
  percentage: number;
  description: string;
}

export interface CompletedCustomerDailyPoint {
  date: string;
  dayOfMonth: number;
  dayLabel: string;
  stayedGuestsCount: number;
  cumulativeStayedGuests: number;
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
  stayedGuestsCount: number;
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
  bookedGuestsCount: number;
  stayedGuestsCount: number;
  completedInvoicesCount: number;
  totalRoomsRented: number;
  distinctRoomTypesCount: number;
  roomTypeNames: string[];
  firstCheckOutAt: string;
  latestCheckOutAt: string;
  /** Đã gồm phụ thu khách ở thêm mà khách đã trả */
  totalPaidRevenueVnd: number;
}

export interface PromotionSubsidyAmounts {
  directRoomAmount: number;
  directServiceAmount: number;
  compensatedRoomAmount: number;
  compensatedServiceAmount: number;
  /** = 4 khoản trên cộng lại */
  totalAmount: number;
}

export type PromotionSubsidySourceKey =
  | 'DIRECT_ROOM'
  | 'DIRECT_SERVICE'
  | 'COMPENSATED_ROOM'
  | 'COMPENSATED_SERVICE';

export interface PromotionSubsidySource {
  key: PromotionSubsidySourceKey;
  label: string;
  amount: number;
  percentage: number;
  ordersCount: number;
  customersCount: number;
}

export interface PromotionSubsidyServiceRow {
  serviceId: string;
  serviceName: string;
  directServiceAmount: number;
  compensatedServiceAmount: number;
  totalAmount: number;
  percentage: number;
  ordersCount: number;
}

export type CampaignDiscountScopeCategory = 'ROOM_ONLY' | 'SERVICE_ONLY' | 'BOTH_ROOM_AND_SERVICE';

export interface PromotionSubsidyCampaignRow extends PromotionSubsidyAmounts {
  campaignId: string;
  code: string;
  name: string;
  status: string;
  /** null khi chương trình không còn trên hệ thống */
  scopeCategory: CampaignDiscountScopeCategory | null;
  discountSummaryText: string;
  startDate: string | null;
  endInclusiveDate: string | null;
  percentage: number;
  ordersCount: number;
}

export interface PromotionSubsidyDailyPoint extends PromotionSubsidyAmounts {
  date: string;
  dayLabel: string;
}

export interface MonthlyPromotionSubsidies extends PromotionSubsidyAmounts {
  /** Trong số tiền bù của tháng, khách đã dùng bao nhiêu; chỉ để xem, không cộng vào tổng */
  compensationUsedAmount: number;
  ordersCount: number;
  customersCount: number;
  /** Số chương trình có phát sinh tiền giảm hoặc tiền bù trong tháng */
  campaignsCount: number;
  sources: PromotionSubsidySource[];
  services: PromotionSubsidyServiceRow[];
  campaigns: PromotionSubsidyCampaignRow[];
  daily: PromotionSubsidyDailyPoint[];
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
    /** Số khách thực tế đã ở và trả phòng xong */
    totalStayedGuests: number;
    totalBookedGuests: number;
    /** Số tài khoản đứng tên đặt phòng */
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
  promotionSubsidies: MonthlyPromotionSubsidies;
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
  /** Số phòng được thuê trong tháng, gồm cả phòng khách đặt mà không đến ở */
  totalRentedRoomsCount: number;
  /** Trong đó: khách đặt, không hủy, hết lịch vẫn không đến */
  noShowRoomsCount: number;
  /** Tới giờ nhận mà khách chưa đến; chưa cộng vào tổng */
  lateRoomsCount: number;
  /** Số đêm của các phòng đó rơi vào tháng này */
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
  noShowRoomsCount: number;
  lateRoomsCount: number;
  totalRentedRoomNights: number;
  qualifyingInvoicesCount: number;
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
/** Lượt dùng và tiền của một dịch vụ trả phí (hoặc cộng cả tháng). */
export interface PaidServiceUsageFigures {
  /** Suất khách trả tiền mua kèm lúc đặt phòng */
  preBookedUnitsCount: number;
  /** Suất dịch vụ trả phí được tặng theo hạng phòng */
  includedFreeUnitsCount: number;
  /** Suất khách trả tiền mua thêm lúc đang ở */
  inStayUnitsCount: number;
  /** Tổng lượt dùng = 3 loại trên cộng lại */
  totalUnitsOrdered: number;
  totalOrdersCount: number;
  /** Tiền theo giá gốc = tiền được giảm + tiền khách trả */
  grossAmountVnd: number;
  /** Tiền chương trình khuyến mãi giảm ngay trên hóa đơn */
  discountAmountVnd: number;
  /** Tiền khách đã trả sau khi giảm */
  paidAmountVnd: number;
  /** Tiền chương trình bù vào số dư của khách đã trả đủ từ trước; không làm đổi hóa đơn cũ */
  compensatedAmountVnd: number;
}

export interface PaidServiceUsageItemStat extends PaidServiceUsageFigures {
  serviceId: string;
  serviceName: string;
  unit: string;
  baseUnitPrice: number;
  percentageOfTotalUnits: number;
}

export interface SingleMonthPaidServiceUsageStats extends PaidServiceUsageFigures {
  month: number;
  year: number;
  periodLabel: string;
  monthStartDate: string;
  monthEndInclusiveDate: string;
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
  /** Trong đó, số đơn khách không đến nhận phòng */
  noShowBookingsCount: number;
  totalRoomsBooked: number;
  distinctRoomTypesCount: number;
  roomTypeNames: string[];
  /** Ngày trả phòng; khách không đến thì là ngày trả phòng ghi trên vé */
  firstEndedAt: string;
  latestEndedAt: string;
  /** Đã gồm phụ thu khách ở thêm mà khách đã trả */
  totalBookedValueVnd: number;
  /** Phần phụ thu khách ở thêm nằm trong totalBookedValueVnd */
  surchargeVnd: number;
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
  checkedOutBookingsCount: number;
  noShowBookingsCount: number;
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
// BIỂU ĐỒ 6: ĐƠN ĐÃ THANH TOÁN, ĐÃ HUỶ VÀ THẤT BẠI
// ============================================================================
export type OrderOutcomeGroup = 'PAID' | 'CANCELLED' | 'FAILED';

export type OrderOutcomeStage =
  | 'PAID_AWAITING_CHECKIN'
  | 'PAID_CHECKED_IN'
  | 'PAID_CHECKED_OUT'
  | 'PAID_NOSHOW'
  | 'CANCELLED_UNPAID'
  | 'FAILED_AWAITING_REFUND'
  | 'FAILED_REFUNDED'
  | 'FAILED_PAYMENT_EXPIRED'
  | 'FAILED_PAYMENT_ERROR';

export interface OrderOutcomeCounts {
  paidOrdersCount: number;
  cancelledOrdersCount: number;
  failedOrdersCount: number;
}

export interface OrderOutcomeStageStat {
  key: OrderOutcomeStage;
  group: OrderOutcomeGroup;
  label: string;
  ordersCount: number;
  percentage: number;
}

export interface DailyOrderOutcomePoint extends OrderOutcomeCounts {
  date: string;
  dayLabel: string;
}

export interface MonthlyOrderOutcomePoint extends OrderOutcomeCounts {
  month: number;
  year: number;
  periodLabel: string;
}

export interface SingleMonthOrderOutcomeStats extends MonthlyOrderOutcomePoint {
  monthStartDate: string;
  monthEndInclusiveDate: string;
  /** = 3 nhóm cộng lại, mỗi đơn chỉ nằm trong đúng một nhóm của đúng một tháng */
  totalOrdersCount: number;
  paidPercentage: number;
  cancelledPercentage: number;
  failedPercentage: number;
  /** Giá trị các đơn đã thanh toán, đã gồm phụ thu khách ở thêm */
  totalPaidValueVnd: number;
  /** Phần phụ thu khách ở thêm nằm trong totalPaidValueVnd */
  surchargeVnd: number;
  stages: OrderOutcomeStageStat[];
  dailyTimeline: DailyOrderOutcomePoint[];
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
  currentMonth: SingleMonthOrderOutcomeStats;
  previousMonth: SingleMonthOrderOutcomeStats;
  /** 6 tháng gần nhất tính tới tháng đang xem, cũ trước mới sau */
  monthlyTrend: MonthlyOrderOutcomePoint[];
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

/** 4 tiêu chí duy nhất dùng để chấm điểm lễ tân. */
export type StaffScoreCriterion =
  | 'ONLINE_BOOKING_SUPPORT'
  | 'CHECK_IN'
  | 'IN_STAY_SERVICE'
  | 'CHECK_OUT';

/** Điểm cộng dồn theo ca thực tế, không có điểm sàn và không giới hạn trên. */
export interface StaffScoreSummary {
  criteria: Array<{
    criterion: StaffScoreCriterion;
    label: string;
    pointsPerCase: number;
    casesCount: number;
    points: number;
  }>;
  totalCases: number;
  totalPoints: number;
}

export interface StaffScoreCaseLog {
  criterion: StaffScoreCriterion;
  points: number;
  staffUserId: string;
  staffName: string;
  occurredAt: string;
  localDate: string;
  actions: string[];
  bookingId: string;
  bookingCode: string;
  bookingStatus: string;
  ticketCodes: string[];
  allocatedRoomNumbers: string[];
  customerName: string;
  roomSummary: string;
  estimatedTotalVnd: number;
  initialConsultantStaffId: string | null;
  initialConsultantStaffName: string | null;
  isSubstitute: boolean;
}

export interface StaffDailyScorePoint {
  date: string;
  dayOfMonth: number;
  dayLabel: string;
  casesByCriterion: Record<StaffScoreCriterion, number>;
  totalPoints: number;
}

export interface PersonalSingleMonthPerformanceStats {
  month: number;
  year: number;
  periodLabel: string;
  monthStartDate: string;
  monthEndInclusiveDate: string;
  daysInMonth: number;
  score: StaffScoreSummary;
  dailyTimeline: StaffDailyScorePoint[];
  caseLogs: StaffScoreCaseLog[];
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
  currentMonth: PersonalSingleMonthPerformanceStats;
  previousMonth: PersonalSingleMonthPerformanceStats;
}

export interface TeamStaffRankingRow extends StaffBasicIdentity {
  rank: number;
  score: StaffScoreSummary;
  pointsSharePercent: number;
  previousMonthTotalPoints: number;
}

export interface TopSevenStaffChartItem {
  rank: number;
  staffUserId: string;
  fullName: string;
  shortName: string;
  staffRole: string;
  casesCount: number;
  previousMonthCasesCount: number;
}

export interface HotelTeamSingleMonthPerformanceStats {
  month: number;
  year: number;
  periodLabel: string;
  monthStartDate: string;
  monthEndInclusiveDate: string;
  totalStaffCount: number;
  activeParticipatingStaffCount: number;
  score: StaffScoreSummary;
  staffLeaderboard: TeamStaffRankingRow[];
  topStaffByCriterion: Record<StaffScoreCriterion, TopSevenStaffChartItem[]>;
  caseLogs: StaffScoreCaseLog[];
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
   * Điểm & ca làm việc CÁ NHÂN theo 4 tiêu chí (khóa chặt theo JWT người đăng nhập cho trang Profile)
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
   * Điểm toàn bộ nhân viên khách sạn theo 4 tiêu chí + Top 7 của mỗi tiêu chí (CHỈ Quản lý KS & Admin)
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
