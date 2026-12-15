'use client';

import React, { createContext, useCallback, useContext, useEffect, useState, useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  apiClient,
  getInMemoryAccessToken,
  purgeLegacyBrowserAuthStorage,
  resolvePortalContext,
  setInMemoryAccessToken,
  silentRefreshSession,
  subscribeAccessTokenChange,
  triggerCustomerSpamSuspensionKickout,
} from '@/services/api/client';
import { disconnectSocket, getSocket, REALTIME_EVENTS, updateSocketAuthToken } from '@/lib/socket';
import type { UserProfile, LoginDto } from '@/types/auth';

interface CustomerAuthContextType {
  customer: UserProfile | null;
  customerToken: string | null;
  isCustomerLoading: boolean;
  isCustomerAuthenticated: boolean;
  customerLogin: (dto: LoginDto, redirectPath?: string) => Promise<void>;
  customerLogout: () => Promise<void>;
  refreshCustomerProfile: () => Promise<void>;
}

const CustomerAuthContext = createContext<CustomerAuthContextType | undefined>(undefined);

/**
 * Chuẩn hóa đường dẫn chuyển hướng nội bộ an toàn:
 * - Chặn Open Redirect (//evil.com, https://...)
 * - Chặn quay ngược về /customer-login, /register, /verify-email hoặc bất kỳ route Quản trị nào -> Đẩy về /home
 */
export function safeInternalRedirect(input?: string | null): string {
  if (!input || !input.startsWith('/') || input.startsWith('//')) return '/home';
  if (input.includes('\\') || /[\u0000-\u001f\u007f]/.test(input)) return '/home';
  try {
    const decoded = decodeURIComponent(input);
    if (!decoded.startsWith('/') || decoded.startsWith('//') || decoded.includes('\\')) {
      return '/home';
    }
    const cleanPath = decoded.split('?')[0].split('#')[0];
    if (
      cleanPath === '/customer-login' ||
      cleanPath.startsWith('/customer-login/') ||
      cleanPath === '/register' ||
      cleanPath.startsWith('/register/') ||
      cleanPath === '/verify-email' ||
      cleanPath.startsWith('/verify-email/') ||
      resolvePortalContext(cleanPath) === 'staff'
    ) {
      return '/home';
    }
  } catch {
    return '/home';
  }
  return input;
}

async function fetchCustomerProfile(token: string): Promise<UserProfile> {
  const res = await apiClient.get<{ data: UserProfile }>('/auth/me', {
    headers: {
      Authorization: `Bearer ${token}`,
      'X-Auth-Context': 'customer',
    },
  });
  return res.data.data;
}

export function CustomerAuthProvider({ children }: { children: React.ReactNode }) {
  const [customer, setCustomer] = useState<UserProfile | null>(null);
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [isCustomerLoading, setIsCustomerLoading] = useState(true);

  const router = useRouter();
  const pathname = usePathname();

  // Đồng bộ thời gian thực với kho RAM của Axios Interceptor mỗi khi Access Token tự xoay vòng ngầm
  useEffect(() => {
    return subscribeAccessTokenChange((ctx, newToken, newUser) => {
      if (ctx !== 'customer') return;
      setCustomerToken(newToken);
      if (!newToken) {
        setCustomer(null);
      } else if (newUser) {
        setCustomer(newUser);
      }
      updateSocketAuthToken(newToken);
    });
  }, []);

  // Khởi tạo phiên từ HttpOnly Refresh Cookie (Silent Refresh vào RAM, không lưu localStorage)
  const initCustomerAuth = useCallback(async () => {
    try {
      if (typeof window === 'undefined') return;
      purgeLegacyBrowserAuthStorage();

      // Nếu đang đứng ở cổng Quản trị (/dashboard, /login...), không cần kích hoạt phiên khách hàng
      if (resolvePortalContext(window.location.pathname) === 'staff') {
        setIsCustomerLoading(false);
        return;
      }

      const existingRamToken = getInMemoryAccessToken('customer');
      if (existingRamToken) {
        try {
          const profile = await fetchCustomerProfile(existingRamToken);
          if (profile.role === 'CUSTOMER' && profile.isEmailVerified !== false) {
            setCustomerToken(existingRamToken);
            setCustomer(profile);
            return;
          }
        } catch {
          // Tiếp tục thử silent refresh bên dưới
        }
      }

      const refreshed = await silentRefreshSession('customer');
      if (
        refreshed &&
        refreshed.user.role === 'CUSTOMER' &&
        refreshed.user.isEmailVerified !== false
      ) {
        setCustomerToken(refreshed.accessToken);
        setCustomer(refreshed.user);
      } else {
        setInMemoryAccessToken('customer', null, null);
        setCustomerToken(null);
        setCustomer(null);
      }
    } finally {
      setIsCustomerLoading(false);
    }
  }, []);

  useEffect(() => {
    void initCustomerAuth();
  }, [initCustomerAuth]);

  const isCustomerAuthenticated =
    Boolean(customerToken) &&
    Boolean(customer) &&
    customer?.role === 'CUSTOMER' &&
    customer?.isEmailVerified !== false;

  // Chốt chặn toàn cục: Khách hàng đã đăng nhập cố vào /customer-login hoặc /register -> Đá thẳng về trang chủ (/home)
  useEffect(() => {
    if (isCustomerLoading || !isCustomerAuthenticated) return;
    if (
      pathname === '/customer-login' ||
      pathname?.startsWith('/customer-login/') ||
      pathname === '/register' ||
      pathname?.startsWith('/register/')
    ) {
      router.replace('/home');
    }
  }, [isCustomerLoading, isCustomerAuthenticated, pathname, router]);

  // Lắng nghe sự kiện Realtime cưỡng bức đăng xuất khi tài khoản khách hàng bị khóa tạm ngưng 30 phút do spam đơn
  useEffect(() => {
    if (!isCustomerAuthenticated) return;
    const socket = getSocket();
    if (!socket) return;

    const handleAccountSuspended = (payload: {
      message?: string;
      suspendedUntil?: string;
    }) => {
      disconnectSocket();
      setCustomerToken(null);
      setCustomer(null);
      triggerCustomerSpamSuspensionKickout({
        message: payload?.message,
        suspendedUntil: payload?.suspendedUntil ?? null,
      });
    };

    socket.on(REALTIME_EVENTS.ACCOUNT_SUSPENDED, handleAccountSuspended);
    return () => {
      socket.off(REALTIME_EVENTS.ACCOUNT_SUSPENDED, handleAccountSuspended);
    };
  }, [isCustomerAuthenticated]);

  const customerLogin = useCallback(
    async (dto: LoginDto, redirectPath?: string) => {
      setIsCustomerLoading(true);
      try {
        const res = await apiClient.post<{
          data: { access_token: string; user: UserProfile };
        }>('/auth/login', dto, {
          headers: { 'X-Auth-Context': 'customer' },
        });
        const { access_token, user } = res.data.data;

        if (user.role === 'ADMIN' || user.role === 'EMPLOYEE') {
          throw new Error(
            'Thông tin đăng nhập không hợp lệ tại cổng khách hàng vì đây là tài khoản của nhân viên/quản trị viên khách sạn. Vui lòng sử dụng trang đăng nhập quản trị.',
          );
        }

        if (user.isEmailVerified === false) {
          const err: Error & { requiresVerification?: boolean; email?: string } = new Error(
            'Tài khoản của bạn chưa xác thực email. Vui lòng kiểm tra hộp thư Gmail để kích hoạt.',
          );
          err.requiresVerification = true;
          err.email = user.email;
          throw err;
        }

        setInMemoryAccessToken('customer', access_token, user);
        setCustomerToken(access_token);
        setCustomer(user);
        router.replace(safeInternalRedirect(redirectPath));
      } finally {
        setIsCustomerLoading(false);
      }
    },
    [router],
  );

  const customerLogout = useCallback(async () => {
    const activeToken = getInMemoryAccessToken('customer') || customerToken;
    try {
      await apiClient.post(
        '/auth/logout',
        {},
        {
          headers: {
            ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
            'X-Auth-Context': 'customer',
            'X-Requested-With': 'Traveleke-WebClient',
          },
        },
      );
    } catch {
      // Luôn dọn sạch phiên ở client ngay cả khi mạng gián đoạn
    } finally {
      setInMemoryAccessToken('customer', null, null);
      disconnectSocket();
      setCustomerToken(null);
      setCustomer(null);
      router.replace('/customer-login');
    }
  }, [customerToken, router]);

  const refreshCustomerProfile = useCallback(async () => {
    const activeToken = getInMemoryAccessToken('customer') || customerToken;
    if (!activeToken) return;
    try {
      const profile = await fetchCustomerProfile(activeToken);
      setCustomer(profile);
    } catch {
      // ignore
    }
  }, [customerToken]);

  const contextValue = useMemo(
    () => ({
      customer,
      customerToken,
      isCustomerLoading,
      isCustomerAuthenticated,
      customerLogin,
      customerLogout,
      refreshCustomerProfile,
    }),
    [
      customer,
      customerToken,
      isCustomerLoading,
      isCustomerAuthenticated,
      customerLogin,
      customerLogout,
      refreshCustomerProfile,
    ],
  );

  return (
    <CustomerAuthContext.Provider value={contextValue}>
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  const ctx = useContext(CustomerAuthContext);
  if (!ctx) throw new Error('useCustomerAuth must be used within CustomerAuthProvider');
  return ctx;
}
