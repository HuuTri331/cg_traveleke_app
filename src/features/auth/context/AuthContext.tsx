'use client';

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { authApi } from '@/services/api/auth.api';
import { hotelStaffApi } from '@/services/api/hotel-staff.api';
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
import {
  LoginDto,
  StaffHotelAssignmentSummary,
  UserProfile,
} from '@/types/auth';

export function checkIsHotelManagerProfile(profile?: UserProfile | null): boolean {
  if (!profile || profile.role !== 'EMPLOYEE') return false;
  if (profile.isHotelManager === true || profile.portalRole === 'HOTEL_MANAGER') {
    return true;
  }
  if (Array.isArray(profile.managedHotelIds) && profile.managedHotelIds.length > 0) {
    return true;
  }
  if (
    Array.isArray(profile.hotelAssignments) &&
    profile.hotelAssignments.some((a) => {
      const upper = String(a.staffRole || '').toUpperCase();
      return (
        a.isManager ||
        upper === 'MANAGER' ||
        upper === 'QUAN_LY' ||
        upper === 'OWNER' ||
        upper === 'CHU_KHACH_SAN'
      );
    })
  ) {
    return true;
  }
  return false;
}

export function resolveStaffDefaultRoute(profile?: UserProfile | null): string {
  if (!profile) return '/login';
  if (profile.role === 'CUSTOMER') return '/home';
  if (profile.role === 'ADMIN') return '/dashboard';
  if (checkIsHotelManagerProfile(profile)) {
    return '/hotel-statistics';
  }
  // Nhân viên lễ tân / vận hành: khi đăng nhập vào thẳng trang Quản lý khách hàng
  return '/customers';
}

async function ensureStaffAssignmentsHydrated(profile: UserProfile): Promise<UserProfile> {
  if (profile.role !== 'EMPLOYEE') {
    return {
      ...profile,
      portalRole: profile.role === 'ADMIN' ? 'ADMIN' : 'CUSTOMER',
      isHotelManager: false,
      isReceptionist: false,
      defaultLandingRoute: resolveStaffDefaultRoute(profile),
    };
  }

  // Nếu backend đã đính kèm sẵn portalRole + hotelAssignments thì dùng ngay
  if (
    (profile.portalRole === 'HOTEL_MANAGER' || profile.portalRole === 'RECEPTIONIST') &&
    Array.isArray(profile.hotelAssignments)
  ) {
    const isMgr = checkIsHotelManagerProfile(profile);
    return {
      ...profile,
      isHotelManager: isMgr,
      isReceptionist: !isMgr,
      portalRole: isMgr ? 'HOTEL_MANAGER' : 'RECEPTIONIST',
      defaultLandingRoute: isMgr ? '/hotel-statistics' : '/customers',
    };
  }

  try {
    const staffRes = await hotelStaffApi.getAll();
    const rows = Array.isArray(staffRes?.data) ? staffRes.data : [];
    const myActive = rows.filter(
      (r) => String(r.staffUserId) === String(profile.id) && r.status === 'ACTIVE',
    );
    const assignments: StaffHotelAssignmentSummary[] = myActive.map((r) => {
      const roleStr = String(r.staffRole || 'EMPLOYEE');
      const upper = roleStr.toUpperCase();
      return {
        hotelId: String(r.hotelId),
        hotelName: r.hotelName ? String(r.hotelName) : null,
        staffRole: roleStr,
        isManager:
          upper === 'MANAGER' ||
          upper === 'QUAN_LY' ||
          upper === 'OWNER' ||
          upper === 'CHU_KHACH_SAN',
      };
    });
    const assignedHotelIds = [...new Set(assignments.map((a) => a.hotelId))];
    const managedHotelIds = [
      ...new Set(assignments.filter((a) => a.isManager).map((a) => a.hotelId)),
    ];
    const isHotelManager = managedHotelIds.length > 0;
    return {
      ...profile,
      portalRole: isHotelManager ? 'HOTEL_MANAGER' : 'RECEPTIONIST',
      isHotelManager,
      isReceptionist: !isHotelManager,
      managedHotelIds,
      assignedHotelIds,
      hotelAssignments: assignments,
      defaultLandingRoute: isHotelManager ? '/hotel-statistics' : '/customers',
    };
  } catch {
    const isMgr = checkIsHotelManagerProfile(profile);
    return {
      ...profile,
      portalRole: isMgr ? 'HOTEL_MANAGER' : 'RECEPTIONIST',
      isHotelManager: isMgr,
      isReceptionist: !isMgr,
      defaultLandingRoute: isMgr ? '/hotel-statistics' : '/customers',
    };
  }
}

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isEmployee: boolean;
  isHotelManager: boolean;
  isReceptionist: boolean;
  managedHotelIds: string[];
  assignedHotelIds: string[];
  defaultLandingRoute: string;
  canManageHotelId: (hotelId?: string | number | null) => boolean;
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

  // Khôi phục phiên Nhân viên/Quản lý/Admin từ HttpOnly Refresh Cookie vào RAM
  const initStaffAuth = useCallback(async () => {
    if (typeof window === 'undefined') return;
    purgeLegacyBrowserAuthStorage();
    setIsLoading(true);
    try {
      const ramToken = getInMemoryAccessToken('staff');
      if (ramToken) {
        try {
          const rawProfile = await authApi.getMe();
          if (rawProfile.role !== 'CUSTOMER') {
            const hydrated = await ensureStaffAssignmentsHydrated(rawProfile);
            setInMemoryAccessToken('staff', ramToken, hydrated);
            setToken(ramToken);
            setUser(hydrated);
            hasHydratedStaffRef.current = true;
            return;
          }
        } catch {
          // Tiếp tục silent refresh bên dưới
        }
      }

      const refreshed = await silentRefreshSession('staff');
      if (refreshed && refreshed.user.role !== 'CUSTOMER') {
        const hydrated = await ensureStaffAssignmentsHydrated(refreshed.user);
        setInMemoryAccessToken('staff', refreshed.accessToken, hydrated);
        setToken(refreshed.accessToken);
        setUser(hydrated);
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

  const defaultLandingRoute = useMemo(() => resolveStaffDefaultRoute(user), [user]);

  // Kiểm tra bảo vệ các route Quản trị & điều hướng đúng vai trò khi đứng tại /login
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
      router.replace(resolveStaffDefaultRoute(user));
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
        const hydratedUser = await ensureStaffAssignmentsHydrated(data.user);
        setInMemoryAccessToken('staff', data.access_token, hydratedUser);
        setToken(data.access_token);
        setUser(hydratedUser);
        router.replace(resolveStaffDefaultRoute(hydratedUser));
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
      const rawProfile = await authApi.getMe();
      const hydrated = await ensureStaffAssignmentsHydrated(rawProfile);
      setUser(hydrated);
    } catch {
      // Ignored
    }
  }, []);

  const isAuthenticated = Boolean(token) && Boolean(user) && user?.role !== 'CUSTOMER';
  const isAdmin = user?.role === 'ADMIN';
  const isEmployee = user?.role === 'EMPLOYEE' || user?.role === 'ADMIN';
  const isHotelManager = useMemo(() => checkIsHotelManagerProfile(user), [user]);
  const isReceptionist = Boolean(user?.role === 'EMPLOYEE' && !isHotelManager);

  const managedHotelIds = useMemo(() => {
    if (Array.isArray(user?.managedHotelIds) && user.managedHotelIds.length > 0) {
      return user.managedHotelIds.map(String);
    }
    if (Array.isArray(user?.hotelAssignments)) {
      return user.hotelAssignments
        .filter((a) => {
          const upper = String(a.staffRole || '').toUpperCase();
          return (
            a.isManager ||
            upper === 'MANAGER' ||
            upper === 'QUAN_LY' ||
            upper === 'OWNER' ||
            upper === 'CHU_KHACH_SAN'
          );
        })
        .map((a) => String(a.hotelId));
    }
    return [];
  }, [user]);

  const assignedHotelIds = useMemo(() => {
    if (Array.isArray(user?.assignedHotelIds) && user.assignedHotelIds.length > 0) {
      return user.assignedHotelIds.map(String);
    }
    if (Array.isArray(user?.hotelAssignments)) {
      return user.hotelAssignments.map((a) => String(a.hotelId));
    }
    return [];
  }, [user]);

  const canManageHotelId = useCallback(
    (hotelId?: string | number | null) => {
      if (isAdmin) return true;
      if (!hotelId) return false;
      return managedHotelIds.includes(String(hotelId));
    },
    [isAdmin, managedHotelIds],
  );

  const contextValue = useMemo(
    () => ({
      user,
      token,
      isLoading,
      isAuthenticated,
      isAdmin,
      isEmployee,
      isHotelManager,
      isReceptionist,
      managedHotelIds,
      assignedHotelIds,
      defaultLandingRoute,
      canManageHotelId,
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
      isHotelManager,
      isReceptionist,
      managedHotelIds,
      assignedHotelIds,
      defaultLandingRoute,
      canManageHotelId,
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
