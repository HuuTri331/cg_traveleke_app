import { apiClient } from './client';

export interface StaffKpiMetricScoreItem {
  metricCode: string;
  metricName: string;
  /** Điểm mỗi ca. */
  weight: number;
  /** Số ca đã làm trong kỳ. */
  evidenceCount: number;
  score: number;
}

export interface StaffKpiPeriodScoreItem {
  hotelId: string;
  staffUserId: string;
  staffName: string;
  periodKey: string;
  policyVersion: string;
  calculationVersion: number;
  /** Tổng điểm cộng dồn, không giới hạn ở 100. */
  totalScore: number;
  sampleCount: number;
  status: 'DRAFT' | 'APPROVED' | 'LOCKED';
  calculatedAt: string;
  approvedAt?: string | null;
  approvedBy?: string | null;
  reviewNote?: string | null;
  metrics: StaffKpiMetricScoreItem[];
}

export const staffKpiApi = {
  /**
   * Xem điểm KPI của tôi trong kỳ (period format: YYYY-MM)
   */
  getMyKpi: async (
    hotelId: string | number,
    period?: string,
  ): Promise<StaffKpiPeriodScoreItem> => {
    const response = await apiClient.get('/staff-kpi/me', {
      params: { hotelId, period },
    });
    return response.data;
  },

  /**
   * Lấy bảng điểm KPI toàn bộ nhân viên theo khách sạn trong kỳ
   */
  getHotelKpis: async (
    hotelId: string | number,
    period?: string,
  ): Promise<StaffKpiPeriodScoreItem[]> => {
    const response = await apiClient.get(`/staff-kpi/hotels/${hotelId}`, {
      params: { period },
    });
    return response.data;
  },

  /**
   * Xem chi tiết điểm KPI của một nhân viên
   */
  getStaffKpi: async (
    hotelId: string | number,
    staffId: string | number,
    period?: string,
  ): Promise<StaffKpiPeriodScoreItem> => {
    const response = await apiClient.get(`/staff-kpi/hotels/${hotelId}/staff/${staffId}`, {
      params: { period },
    });
    return response.data;
  },

  /**
   * Tính toán lại KPI
   */
  recalculateKpi: async (
    hotelId: string | number,
    period: string,
    staffUserId?: string,
  ): Promise<StaffKpiPeriodScoreItem | { message: string }> => {
    const response = await apiClient.post(
      `/staff-kpi/periods/${period}/recalculate`,
      { staffUserId },
      { params: { hotelId } },
    );
    return response.data;
  },

  /**
   * Quản lý phê duyệt kỳ KPI
   */
  approvePeriod: async (
    hotelId: string | number,
    period: string,
    reviewNote?: string,
  ): Promise<{ message: string }> => {
    const response = await apiClient.post(
      `/staff-kpi/periods/${period}/approve`,
      { reviewNote },
      { params: { hotelId } },
    );
    return response.data;
  },
};
