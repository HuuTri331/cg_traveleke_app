'use client';

import React, { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';

import { Sidebar } from '@/components/dashboard/Sidebar';
import { Header } from '@/components/dashboard/Header';
import NotFound from '@/app/not-found';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useCustomerAuth } from '@/features/auth/context/CustomerAuthContext';
import { cn } from '@/lib/utils';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mounted, setMounted] = useState(false);
  const {
    isLoading,
    isAuthenticated,
    isAdmin,
    isHotelManager,
    isReceptionist,
    defaultLandingRoute,
    user,
  } = useAuth();
  const { isCustomerAuthenticated } = useCustomerAuth();

  const isPromotionsRoute =
    pathname === '/promotions' || Boolean(pathname?.startsWith('/promotions/'));

  const isDashboardRoot = pathname === '/dashboard';

  const isStaffPerformanceRoute =
    pathname === '/staff-performance' ||
    Boolean(pathname?.startsWith('/staff-performance/'));

  const isManagerOrAdminOnlyRoute =
    pathname === '/hotel-statistics' ||
    Boolean(pathname?.startsWith('/hotel-statistics/')) ||
    isStaffPerformanceRoute ||
    pathname === '/kpi-management' ||
    Boolean(pathname?.startsWith('/kpi-management/')) ||
    pathname === '/staff-requests/management' ||
    Boolean(pathname?.startsWith('/staff-requests/management/')) ||
    pathname === '/top-searched-hotels' ||
    Boolean(pathname?.startsWith('/top-searched-hotels/'));

  const isAdminOnlyRoute =
    pathname === '/staff' ||
    Boolean(pathname?.startsWith('/staff/')) ||
    pathname === '/hotel-staff' ||
    Boolean(pathname?.startsWith('/hotel-staff/')) ||
    pathname === '/staff-skills' ||
    Boolean(pathname?.startsWith('/staff-skills/'));

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) setMounted(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!mounted || isLoading) return;

    if (!isAuthenticated || user?.role === 'CUSTOMER') {
      if (isPromotionsRoute) {
        return;
      }
      if (isCustomerAuthenticated || user?.role === 'CUSTOMER') {
        router.replace('/home');
      } else {
        router.replace('/login');
      }
      return;
    }

    // 1. Khi đăng nhập vào /dashboard:
    // - Nhân viên lễ tân -> vào thẳng trang Quản lý khách hàng (/customers)
    // - Quản lý khách sạn -> vào thẳng trang Thống kê dữ liệu của khách sạn đó (/hotel-statistics)
    if (isDashboardRoot && !isAdmin) {
      router.replace(isHotelManager ? '/hotel-statistics' : '/customers');
      return;
    }

    // 2. Chặn các route chỉ dành cho Admin hệ thống
    if (isAdminOnlyRoute && !isAdmin) {
      router.replace(defaultLandingRoute);
      return;
    }

    // 3. Chặn nhân viên lễ tân truy cập các route quản lý khách sạn
    // (Nếu cố vào /staff-performance của quản lý sẽ đưa thẳng về trang /profile cá nhân của chính nhân viên đó)
    if (isManagerOrAdminOnlyRoute && isReceptionist) {
      if (isStaffPerformanceRoute) {
        router.replace('/profile');
      } else {
        router.replace('/customers');
      }
    }
  }, [
    mounted,
    isLoading,
    isAuthenticated,
    isCustomerAuthenticated,
    isPromotionsRoute,
    isDashboardRoot,
    isAdminOnlyRoute,
    isManagerOrAdminOnlyRoute,
    isStaffPerformanceRoute,
    isAdmin,
    isHotelManager,
    isReceptionist,
    defaultLandingRoute,
    user,
    router,
  ]);

  if (!mounted || isLoading) {
    return (
      <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 flex">
        <div className="hidden xl:flex w-[280px] shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex-col gap-4">
          <div className="h-10 w-44 rounded-xl ops-skeleton" />
          <div className="space-y-2.5 pt-4">
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-9 w-full rounded-lg ops-skeleton" />
            ))}
          </div>
        </div>
        <div className="flex-1 flex flex-col">
          <div className="h-16 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 flex items-center justify-between">
            <div className="h-9 w-9 rounded-lg ops-skeleton" />
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg ops-skeleton" />
              <div className="h-9 w-28 rounded-lg ops-skeleton" />
            </div>
          </div>
          <div className="p-6 space-y-5">
            <div className="h-8 w-64 rounded-lg ops-skeleton" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-28 rounded-xl ops-skeleton" />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || user?.role === 'CUSTOMER') {
    if (isPromotionsRoute) {
      return (
        <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
          <NotFound />
        </div>
      );
    }
    return null;
  }

  if (isPromotionsRoute && !isAdmin && !isHotelManager) {
    return (
      <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <NotFound />
      </div>
    );
  }

  // Tránh nháy nội dung trước khi router.replace hoàn tất chuyển hướng vai trò
  if (
    (isDashboardRoot && !isAdmin) ||
    (isAdminOnlyRoute && !isAdmin) ||
    (isManagerOrAdminOnlyRoute && isReceptionist)
  ) {
    return (
      <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="h-64 w-full max-w-lg rounded-2xl ops-skeleton" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 flex flex-col font-sans transition-colors duration-200">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div
        className={cn(
          'flex-1 flex flex-col transition-all duration-300 ease-in-out',
          sidebarOpen ? 'xl:ml-[280px]' : 'xl:ml-0',
        )}
      >
        <Header
          onToggleSidebar={() =>
            setSidebarOpen((prev) => !prev)
          }
        />

        <main className="flex-1 p-4 sm:p-5 md:p-6 w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
