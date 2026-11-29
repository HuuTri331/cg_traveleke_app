'use client';

import React, { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';

import { Sidebar } from '@/components/dashboard/Sidebar';
import { Header } from '@/components/dashboard/Header';
import NotFound from '@/app/not-found';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useCustomerAuth } from '@/features/auth/context/CustomerAuthContext';
import { hotelStaffApi } from '@/services/api/hotel-staff.api';
import { cn } from '@/lib/utils';

interface StaffAssignmentGuardRow {
  staffUserId?: string | number;
  status?: string;
  staffRole?: string;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mounted, setMounted] = useState(false);
  const { isLoading, isAuthenticated, isAdmin, user } = useAuth();
  const { isCustomerAuthenticated } = useCustomerAuth();

  const isPromotionsRoute =
    pathname === '/promotions' || Boolean(pathname?.startsWith('/promotions/'));

  const [promoManagerState, setPromoManagerState] = useState<
    'idle' | 'checking' | 'allowed' | 'blocked'
  >('idle');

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
      // Bất kỳ khách hàng hoặc người truy cập trái phép nào cố tình gõ đường dẫn /promotions đều trả về 404 Not Found
      if (isPromotionsRoute) {
        return;
      }
      if (isCustomerAuthenticated || user?.role === 'CUSTOMER') {
        router.replace('/home');
      } else {
        router.replace('/login');
      }
    }
  }, [mounted, isLoading, isAuthenticated, isCustomerAuthenticated, isPromotionsRoute, user, router]);

  useEffect(() => {
    if (!mounted || isLoading || !isPromotionsRoute) return;
    if (!isAuthenticated || user?.role === 'CUSTOMER') return;
    if (isAdmin) {
      Promise.resolve().then(() => setPromoManagerState('allowed'));
      return;
    }

    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      setPromoManagerState('checking');
      try {
        const res = await hotelStaffApi.getAll();
        if (!active) return;
        const rows = Array.isArray(res.data) ? (res.data as StaffAssignmentGuardRow[]) : [];
        const hasManagerRole = rows.some((s) => {
          const roleUpper = String(s.staffRole || '').toUpperCase();
          return (
            String(s.staffUserId) === String(user?.id) &&
            s.status === 'ACTIVE' &&
            (roleUpper === 'MANAGER' || roleUpper === 'QUAN_LY')
          );
        });
        setPromoManagerState(hasManagerRole ? 'allowed' : 'blocked');
      } catch {
        if (active) setPromoManagerState('blocked');
      }
    });

    return () => {
      active = false;
    };
  }, [mounted, isLoading, isPromotionsRoute, isAuthenticated, isAdmin, user?.id, user?.role]);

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

  if (isPromotionsRoute && !isAdmin) {
    if (promoManagerState === 'idle' || promoManagerState === 'checking') {
      return (
        <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
          <div className="h-64 w-full max-w-lg rounded-2xl ops-skeleton" />
        </div>
      );
    }
    if (promoManagerState === 'blocked') {
      return (
        <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
          <NotFound />
        </div>
      );
    }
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
