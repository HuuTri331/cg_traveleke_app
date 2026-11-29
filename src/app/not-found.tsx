'use client';

import React from 'react';
import Link from 'next/link';
import { Compass, ArrowLeft, Home } from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/useAuth';

export default function NotFound() {
  const { isAuthenticated, user } = useAuth();
  const isDashboardOperator =
    isAuthenticated && (user?.role === 'ADMIN' || user?.role === 'EMPLOYEE');

  return (
    <div className="min-h-[78dvh] w-full flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-10 shadow-2xs text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700">
          <Compass className="h-7 w-7" />
        </div>

        <p className="font-mono text-xs font-bold tracking-widest uppercase text-brand-600 dark:text-brand-400">
          404 Not Found
        </p>

        <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Không tìm thấy trang yêu cầu
        </h1>

        <p className="mt-3 text-xs sm:text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          Đường dẫn bạn truy cập không tồn tại, đã bị gỡ bỏ hoặc tài khoản hiện tại không được phép mở liên kết này.
        </p>

        <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
          {isDashboardOperator ? (
            <Link
              href="/dashboard"
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Quay về Bảng điều hành</span>
            </Link>
          ) : (
            <Link
              href="/home"
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors"
            >
              <Home className="h-4 w-4" />
              <span>Về Trang chủ Traveleke</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
