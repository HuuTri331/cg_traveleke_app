import { apiClient, getInMemoryAccessToken } from './client';
import { ApiResponse } from '@/types/common';
import { LoginDto, LoginResponseData, UserProfile } from '@/types/auth';

export const authApi = {
  /**
   * Đăng nhập hệ thống Quản trị (Nhân viên / Admin)
   */
  login: async (dto: LoginDto): Promise<LoginResponseData> => {
    const res = await apiClient.post<ApiResponse<LoginResponseData>>('/auth/login', dto, {
      headers: { 'X-Auth-Context': 'staff' },
    });
    return res.data.data;
  },

  /**
   * Lấy thông tin tài khoản hiện tại kèm danh sách permissions
   */
  getMe: async (): Promise<UserProfile> => {
    const staffToken = getInMemoryAccessToken('staff');
    const res = await apiClient.get<ApiResponse<UserProfile>>('/auth/me', {
      headers: {
        ...(staffToken ? { Authorization: `Bearer ${staffToken}` } : {}),
        'X-Auth-Context': 'staff',
      },
    });
    return res.data.data;
  },

  /**
   * Đăng xuất phiên nhân viên và thu hồi Refresh Cookie ở Backend
   */
  logout: async (): Promise<void> => {
    const staffToken = getInMemoryAccessToken('staff');
    try {
      await apiClient.post(
        '/auth/logout',
        {},
        {
          headers: {
            ...(staffToken ? { Authorization: `Bearer ${staffToken}` } : {}),
            'X-Auth-Context': 'staff',
            'X-Requested-With': 'Traveleke-WebClient',
          },
        },
      );
    } catch {
      // Bỏ qua lỗi mạng nếu có khi logout
    }
  },
};
