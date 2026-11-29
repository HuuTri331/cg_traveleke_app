import axios from 'axios';
import type { UserProfile } from '@/types/auth';

export type PortalAuthContext = 'customer' | 'staff';

function resolveApiBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_BASE_URL) {
    return process.env.NEXT_PUBLIC_API_BASE_URL;
  }
  if (typeof window !== 'undefined' && process.env.NODE_ENV === 'production') {
    return `${window.location.origin}/api`;
  }
  return 'http://localhost:3001/api';
}

const BASE_URL = resolveApiBaseUrl();

// Danh sách toàn bộ các đường dẫn thuộc Cổng Quản Trị (Staff / Admin)
export const STAFF_PORTAL_PREFIXES = [
  '/login',
  '/dashboard',
  '/hotels',
  '/rooms',
  '/room-types',
  '/room-board',
  '/bookings',
  '/staff',
  '/staff-skills',
  '/staff-requests',
  '/customers',
  '/hotel-staff',
  '/housekeeping',
  '/kpi-management',
  '/my-kpi',
  '/my-tasks',
  '/services',
  '/shifts',
  '/approvals',
  '/promotions',
  '/profile',
  '/today',
  '/top-searched-hotels',
] as const;

/**
 * Xác định chính xác ngữ cảnh cổng truy cập từ pathname (tránh nhầm '/' hoặc '/hotels_home' sang cổng Admin)
 */
export function resolvePortalContext(pathname?: string | null): PortalAuthContext {
  if (!pathname) return 'customer';
  const isStaff = STAFF_PORTAL_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  return isStaff ? 'staff' : 'customer';
}

/**
 * Xóa bỏ triệt để mọi vết tích lưu trữ token nhạy cảm trong localStorage / sessionStorage của trình duyệt
 */
const LEGACY_STORAGE_KEYS = [
  'traveleke_token',
  'traveleke_refresh_token',
  'traveleke_user',
  'traveleke_customer_token',
  'traveleke_customer_refresh_token',
  'traveleke_customer_user',
];

export function purgeLegacyBrowserAuthStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    for (const key of LEGACY_STORAGE_KEYS) {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // ignore storage access errors in restricted privacy modes
  }
}

if (typeof window !== 'undefined') {
  purgeLegacyBrowserAuthStorage();
}

// ============================================================================
// IN-MEMORY ACCESS TOKEN VAULT (Đóng kín trong Closure RAM, không lưu Web Storage)
// ============================================================================
let inMemoryCustomerToken: string | null = null;
let inMemoryStaffToken: string | null = null;

type TokenChangeListener = (
  context: PortalAuthContext,
  token: string | null,
  user?: UserProfile | null,
) => void;

const tokenListeners = new Set<TokenChangeListener>();

export function subscribeAccessTokenChange(listener: TokenChangeListener): () => void {
  tokenListeners.add(listener);
  return () => {
    tokenListeners.delete(listener);
  };
}

function notifyTokenListeners(
  context: PortalAuthContext,
  token: string | null,
  user?: UserProfile | null,
) {
  tokenListeners.forEach((fn) => {
    try {
      fn(context, token, user);
    } catch {
      // ignore listener errors
    }
  });
}

export function setInMemoryAccessToken(
  context: PortalAuthContext,
  token: string | null,
  user?: UserProfile | null,
) {
  purgeLegacyBrowserAuthStorage();
  if (context === 'customer') {
    inMemoryCustomerToken = token;
  } else {
    inMemoryStaffToken = token;
  }
  notifyTokenListeners(context, token, user);
}

export function getInMemoryAccessToken(context: PortalAuthContext): string | null {
  return context === 'customer' ? inMemoryCustomerToken : inMemoryStaffToken;
}

export function getActiveInMemoryAccessToken(): string | null {
  if (typeof window !== 'undefined') {
    const ctx = resolvePortalContext(window.location.pathname);
    if (ctx === 'staff') {
      return inMemoryStaffToken || inMemoryCustomerToken;
    }
    return inMemoryCustomerToken || inMemoryStaffToken;
  }
  return inMemoryCustomerToken || inMemoryStaffToken;
}

// ============================================================================
// SINGLE-FLIGHT SILENT REFRESH ENGINE (Chống Race Condition & StrictMode Double-Call)
// ============================================================================
export interface RefreshedSessionResult {
  accessToken: string;
  user: UserProfile;
}

const refreshPromiseByContext: Record<
  PortalAuthContext,
  Promise<RefreshedSessionResult | null> | null
> = {
  customer: null,
  staff: null,
};

export async function silentRefreshSession(
  context: PortalAuthContext,
): Promise<RefreshedSessionResult | null> {
  if (typeof window === 'undefined') return null;

  if (refreshPromiseByContext[context]) {
    return refreshPromiseByContext[context];
  }

  const promise = (async (): Promise<RefreshedSessionResult | null> => {
    try {
      const refreshRes = await axios.post(
        `${BASE_URL}/auth/refresh`,
        {},
        {
          withCredentials: true,
          timeout: 10000,
          headers: {
            'Content-Type': 'application/json',
            'X-Auth-Context': context,
            'X-Requested-With': 'Traveleke-WebClient',
          },
        },
      );

      const newTokenData = refreshRes.data?.data;
      const newAccessToken: string | undefined = newTokenData?.access_token;
      const refreshedUser: UserProfile | undefined = newTokenData?.user;
      const refreshedRole = refreshedUser?.role;

      if (
        !newAccessToken ||
        !refreshedUser ||
        (context === 'customer' && refreshedRole !== 'CUSTOMER') ||
        (context === 'staff' && refreshedRole === 'CUSTOMER')
      ) {
        setInMemoryAccessToken(context, null, null);
        return null;
      }

      setInMemoryAccessToken(context, newAccessToken, refreshedUser);
      return {
        accessToken: newAccessToken,
        user: refreshedUser,
      };
    } catch {
      setInMemoryAccessToken(context, null, null);
      return null;
    } finally {
      refreshPromiseByContext[context] = null;
    }
  })();

  refreshPromiseByContext[context] = promise;
  return promise;
}

// ============================================================================
// AXIOS INSTANCE & AUTOMATIC SILENT TOKEN ROTATION INTERCEPTORS
// ============================================================================
export const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'Traveleke-WebClient',
  },
  timeout: 15000,
  withCredentials: true, // Trình duyệt tự động gửi ngầm HttpOnly Refresh Cookie khi gọi /api/auth/*
});

apiClient.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      const portalContext = resolvePortalContext(window.location.pathname);

      if (config.headers && !config.headers['X-Auth-Context']) {
        config.headers['X-Auth-Context'] = portalContext;
      }
      if (config.headers && !config.headers['X-Requested-With']) {
        config.headers['X-Requested-With'] = 'Traveleke-WebClient';
      }

      if (config.headers?.Authorization) {
        return config;
      }

      const activeToken =
        portalContext === 'customer' ? inMemoryCustomerToken : inMemoryStaffToken;
      if (activeToken && config.headers) {
        config.headers.Authorization = `Bearer ${activeToken}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error),
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    let errorMessage = 'Đã có lỗi xảy ra. Vui lòng thử lại sau.';

    if (error.response) {
      const reqUrl = String(originalRequest?.url || '');
      const isAuthEndpoint =
        reqUrl.includes('/auth/login') ||
        reqUrl.includes('/auth/register') ||
        reqUrl.includes('/auth/refresh') ||
        reqUrl.includes('/auth/logout') ||
        reqUrl.includes('/auth/verify-email') ||
        reqUrl.includes('/auth/resend-verification') ||
        reqUrl.includes('/auth/validate-email');

      // Khi Access Token trong RAM hết hạn (401) -> Tự động xoay vòng ngầm Refresh Token và gọi lại API
      if (error.response.status === 401 && !isAuthEndpoint && originalRequest && !originalRequest._retry) {
        originalRequest._retry = true;

        const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/';
        const explicitContext = originalRequest.headers?.['X-Auth-Context'] as
          | PortalAuthContext
          | undefined;
        const portalContext: PortalAuthContext =
          explicitContext === 'customer' || explicitContext === 'staff'
            ? explicitContext
            : resolvePortalContext(currentPath);

        const refreshed = await silentRefreshSession(portalContext);

        if (refreshed?.accessToken) {
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${refreshed.accessToken}`;
          }
          return apiClient(originalRequest);
        }

        // Làm mới phiên thất bại: chỉ chuyển hướng nếu người dùng đang đứng ở trang bắt buộc đăng nhập
        if (typeof window !== 'undefined') {
          if (portalContext === 'customer') {
            if (
              currentPath.startsWith('/booking-history') ||
              currentPath.startsWith('/process-order')
            ) {
              const redirect = encodeURIComponent(
                window.location.pathname + window.location.search,
              );
              window.location.replace(`/customer-login?redirect=${redirect}`);
            }
          } else if (currentPath !== '/login') {
            window.location.replace('/login');
          }
        }
      }

      if (error.response.data) {
        if (Array.isArray(error.response.data.message)) {
          errorMessage = error.response.data.message.join(', ');
        } else if (typeof error.response.data.message === 'string') {
          errorMessage = error.response.data.message;
        } else if (error.response.data.error) {
          errorMessage = error.response.data.error;
        }
      }
    } else if (error.message) {
      errorMessage = error.message;
    }

    const customError: Error & {
      response?: unknown;
      requiresVerification?: boolean;
      email?: string;
      locked?: boolean;
      tier?: number;
      lockedUntil?: number;
    } = new Error(errorMessage);
    if (error.response?.data) {
      customError.response = error.response;
      customError.requiresVerification = error.response.data.requiresVerification;
      customError.email = error.response.data.email;
      customError.locked = error.response.data.locked;
      customError.tier = error.response.data.tier;
      customError.lockedUntil = error.response.data.lockedUntil;
    }
    return Promise.reject(customError);
  },
);
