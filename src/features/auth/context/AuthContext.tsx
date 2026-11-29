'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { authApi } from '@/services/api/auth.api';
import {
  getInMemoryAccessToken,
  purgeLegacyBrowserAuthStorage,
  resolvePortalContext,
  setInMemoryAccessToken,
  silentRefreshSession,
  STAFF_PORTAL_PREFIXES,
  subscribeAccessTokenChange,
} from '@/services/api/client';
import { disconnectSocket, updateSocketAuthToken } from '@/lib/socket';
import { LoginDto, UserProfile } from '@/types/auth';

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isEmployee: boolean;
  login: (dto: LoginDto) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const STAFF_PROTECTED_ROUTES = STAFF_PORTAL_PREFIXES.filter((p) => p !== '/login');

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return resolvePortalContext(window.location.pathname) === 'staff';
    }
    return false;
  });

  const hasHydratedStaffRef = useRef(false);
  const router = useRouter();
  const pathname = usePathname();

  // Đồng bộ tự động khi Axios Interceptor xoay vòng Access Token mới trong RAM
  useEffect(() => {
    return subscribeAccessTokenChange((ctx, newToken, newUser) => {
      if (ctx !== 'staff') return;
      setToken(newToken);
      if (!newToken) {
        setUser(null);
      } else if (newUser) {
        setUser(newUser);
      }
      updateSocketAuthToken(newToken);
    });
  }, []);

  // Khôi phục phiên Nhân viên/Admin từ HttpOnly Refresh Cookie vào RAM (không dùng localStorage)
  const initStaffAuth = useCallback(async () => {
    if (typeof window === 'undefined') return;
    purgeLegacyBrowserAuthStorage();
    setIsLoading(true);
    try {
      const ramToken = getInMemoryAccessToken('staff');
      if (ramToken) {
        try {
          const profile = await authApi.getMe();
          if (profile.role !== 'CUSTOMER') {
            setToken(ramToken);
            setUser(profile);
            hasHydratedStaffRef.current = true;
            return;
          }
        } catch {
          // Tiếp tục silent refresh bên dưới
        }
      }

      const refreshed = await silentRefreshSession('staff');
      if (refreshed && refreshed.user.role !== 'CUSTOMER') {
        setToken(refreshed.accessToken);
        setUser(refreshed.user);
      } else {
        setInMemoryAccessToken('staff', null, null);
        setToken(null);
        setUser(null);
      }
    } finally {
      hasHydratedStaffRef.current = true;
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const isStaffPortal = resolvePortalContext(pathname) === 'staff';
    if (isStaffPortal && !hasHydratedStaffRef.current) {
      void initStaffAuth();
    }
  }, [pathname, initStaffAuth]);

  // Kiểm tra bảo vệ các route Quản trị & chặn nhân viên đã đăng nhập quay lại /login
  useEffect(() => {
    const isStaffPortal = resolvePortalContext(pathname) === 'staff';
    if (!isStaffPortal) return;
    if (!hasHydratedStaffRef.current || isLoading) return;

    const isStaffProtected = STAFF_PROTECTED_ROUTES.some(
      (r) => pathname === r || pathname?.startsWith(`${r}/`),
    );
    const isLoginPage = pathname === '/login';
    const hasStaffAuth = Boolean(token) && Boolean(user) && user?.role !== 'CUSTOMER';

    if (isStaffProtected && !hasStaffAuth) {
      const hasCustomerRamToken = Boolean(getInMemoryAccessToken('customer'));
      router.replace(hasCustomerRamToken ? '/home' : '/login');
    } else if (isLoginPage && hasStaffAuth) {
      router.replace('/dashboard');
    }
  }, [isLoading, token, user, pathname, router]);

  const login = useCallback(
    async (dto: LoginDto) => {
      setIsLoading(true);
      try {
        const data = await authApi.login(dto);

        if (data.user.role === 'CUSTOMER') {
          throw new Error(
            'Tài khoản khách hàng không có quyền truy cập bảng quản trị. Vui lòng đăng nhập tại trang người dùng.',
          );
        }

        hasHydratedStaffRef.current = true;
        setInMemoryAccessToken('staff', data.access_token, data.user);
        setToken(data.access_token);
        setUser(data.user);
        router.replace('/dashboard');
      } finally {
        setIsLoading(false);
      }
    },
    [router],
  );

  const logout = useCallback(async () => {
    setIsLoading(true);
    try {
      await authApi.logout();
    } finally {
      setInMemoryAccessToken('staff', null, null);
      disconnectSocket();
      setToken(null);
      setUser(null);
      setIsLoading(false);
      router.replace('/login');
    }
  }, [router]);

  const refreshProfile = useCallback(async () => {
    try {
      const profile = await authApi.getMe();
      setUser(profile);
    } catch {
      // Ignored
    }
  }, []);

  const isAuthenticated = Boolean(token) && Boolean(user) && user?.role !== 'CUSTOMER';
  const isAdmin = user?.role === 'ADMIN';
  const isEmployee = user?.role === 'EMPLOYEE' || user?.role === 'ADMIN';

  const contextValue = useMemo(
    () => ({
      user,
      token,
      isLoading,
      isAuthenticated,
      isAdmin,
      isEmployee,
      login,
      logout,
      refreshProfile,
    }),
    [
      user,
      token,
      isLoading,
      isAuthenticated,
      isAdmin,
      isEmployee,
      login,
      logout,
      refreshProfile,
    ],
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
