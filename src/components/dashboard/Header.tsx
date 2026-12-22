'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Menu,
  Bell,
  User,
  LogOut,
  Settings,
  ShieldCheck,
  Building2,
  CheckCircle2,
} from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { Dropdown } from '../ui/Dropdown';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useRealtime } from '@/features/realtime/RealtimeContext';
import { cn } from '@/lib/utils';

export interface HeaderProps {
  onToggleSidebar: () => void;
}

export function Header({ onToggleSidebar }: HeaderProps) {
  const router = useRouter();
  const { user, isAdmin, isHotelManager, logout } = useAuth();
  const { isConnected, notifications, unreadCount, markAllAsRead, clearNotifications } =
    useRealtime();
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showNotifications) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target as Node)
      ) {
        setShowNotifications(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowNotifications(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showNotifications]);

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-slate-200 bg-white/95 backdrop-blur-xs px-4 sm:px-6 dark:border-slate-800 dark:bg-slate-900/95 transition-colors duration-200">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Mở hoặc đóng menu điều hướng"
          className="flex h-9.5 w-9.5 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white transition-colors cursor-pointer"
        >
          <Menu className="h-4.5 w-4.5" />
        </button>
      </div>

      <div className="flex items-center gap-2 sm:gap-2.5">
        <div
          className={cn(
            'hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border select-none',
            isConnected
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
              : 'bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300',
          )}
          title={
            isConnected
              ? 'Kết nối đồng bộ thời gian thực ổn định'
              : 'Đang kết nối lại máy chủ thời gian thực...'
          }
        >
          <span
            className={cn(
              'h-2 w-2 rounded-full',
              isConnected ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse',
            )}
          />
          <span>{isConnected ? 'Trực tuyến' : 'Đang kết nối'}</span>
        </div>

        <ThemeToggle />

        <div ref={notificationRef} className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !showNotifications;
              setShowNotifications(next);
              if (next && unreadCount > 0) {
                markAllAsRead();
              }
            }}
            aria-label="Thông báo vận hành"
            aria-expanded={showNotifications}
            className="relative flex h-9.5 w-9.5 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            {unreadCount > 0 && (
              <span className="tabular-nums absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-slate-950 shadow-2xs">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
            <Bell className="h-4.5 w-4.5" />
          </button>

          {showNotifications && (
            <div
              role="dialog"
              aria-label="Thông báo thời gian thực"
              className="absolute right-0 mt-2 w-84 sm:w-96 rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-900 z-50"
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5 mb-2.5">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                    Thông báo vận hành
                  </h4>
                  {unreadCount > 0 && (
                    <span className="tabular-nums rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">
                      {unreadCount} mới
                    </span>
                  )}
                </div>
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={clearNotifications}
                    className="text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    Xóa tất cả
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                {notifications.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    <CheckCircle2 className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-600 mb-2" />
                    Chưa có thông báo mới.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={cn(
                        'flex items-start gap-2.5 rounded-lg p-2.5 transition-colors',
                        n.read
                          ? 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          : 'bg-brand-50/50 dark:bg-brand-950/30 hover:bg-brand-50',
                      )}
                    >
                      <div className="flex h-7.5 w-7.5 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0 mt-0.5">
                        {n.category === 'booking' ? (
                          <Building2 className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {n.title}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-0.5">
                          {n.message}
                        </p>
                        <span className="tabular-nums text-[11px] text-slate-400 mt-1 block">
                          {new Date(n.timestamp).toLocaleTimeString('vi-VN')}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <Dropdown
          trigger={
            <button
              type="button"
              className="flex items-center gap-2.5 rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <div className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-[#E8A700] font-bold text-xs uppercase">
                {user?.fullName ? user.fullName.slice(0, 2) : 'AD'}
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
              </div>
              <div className="hidden lg:flex flex-col text-left">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                  {user?.fullName || 'Người dùng'}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <ShieldCheck className="h-3 w-3 text-brand-600 dark:text-brand-400" />
                  {isAdmin
                    ? 'Quản trị viên'
                    : isHotelManager
                      ? 'Quản lý khách sạn'
                      : 'Nhân viên lễ tân'}
                </span>
              </div>
            </button>
          }
          items={[
            {
              label: 'Hồ sơ cá nhân',
              icon: <User className="h-4 w-4" />,
              onClick: () => router.push('/profile'),
            },
            {
              label: 'Thiết lập tài khoản',
              icon: <Settings className="h-4 w-4" />,
              onClick: () => router.push('/profile'),
            },
            {
              label: 'Đăng xuất',
              icon: <LogOut className="h-4 w-4" />,
              variant: 'danger',
              onClick: () => logout(),
            },
          ]}
        />
      </div>
    </header>
  );
}
