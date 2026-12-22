'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  BarChart3,
  Building2,
  BedDouble,
  Layers,
  X,
  Sparkles,
  Users,
  ShieldCheck,
  CalendarCheck,
  UserCheck,
  Brain,
  TrendingUp,
  CheckSquare,
  CalendarOff,
  UserCog,
  Award,
  Sliders,
  ClipboardList,
  LayoutGrid,
  SprayCan,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { cn } from '@/lib/utils';

export interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SidebarMenuItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  exact?: boolean;
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const {
    user,
    isAdmin,
    isHotelManager,
    isReceptionist,
    defaultLandingRoute,
  } = useAuth();

  const canManageHotel = isAdmin || isHotelManager;

  const roleBadgeText = isAdmin
    ? 'Admin'
    : isHotelManager
      ? 'Quản lý KS'
      : 'Lễ tân';

  const roleFullLabel = isAdmin
    ? 'Quản trị viên hệ thống'
    : isHotelManager
      ? 'Quản lý khách sạn'
      : 'Nhân viên lễ tân';

  const menuSections: { title: string; items: SidebarMenuItem[] }[] = [
    {
      title: isReceptionist
        ? 'Quầy lễ tân & khách hàng'
        : isHotelManager
          ? 'Thống kê & điều hành khách sạn'
          : 'Điều hành trực nhật',
      items: [
        ...(isAdmin
          ? [
              {
                label: 'Tổng quan hệ thống',
                href: '/dashboard',
                icon: <LayoutDashboard className="h-4.5 w-4.5" />,
                exact: true,
              },
            ]
          : []),
        ...(canManageHotel
          ? [
              {
                label: 'Thống kê dữ liệu khách sạn',
                href: '/hotel-statistics',
                icon: <BarChart3 className="h-4.5 w-4.5" />,
              },
              {
                label: 'Thống kê hiệu suất nhân viên',
                href: '/staff-performance',
                icon: <Users className="h-4.5 w-4.5" />,
              },
            ]
          : []),
        ...(isReceptionist
          ? [
              {
                label: 'Quản lý khách hàng',
                href: '/customers',
                icon: <UserCheck className="h-4.5 w-4.5" />,
              },
            ]
          : []),
        {
          label: 'Điều hành hôm nay',
          href: '/today',
          icon: <ClipboardList className="h-4.5 w-4.5" />,
        },
        {
          label: 'Sơ đồ phòng vật lý',
          href: '/room-board',
          icon: <LayoutGrid className="h-4.5 w-4.5" />,
        },
        {
          label: 'Buồng phòng & vệ sinh',
          href: '/housekeeping',
          icon: <SprayCan className="h-4.5 w-4.5" />,
        },
        {
          label: 'Ca trực & quỹ tiền mặt',
          href: '/shifts',
          icon: <Wallet className="h-4.5 w-4.5" />,
        },
        {
          label: 'Đơn đặt khách sạn',
          href: '/bookings',
          icon: <CalendarCheck className="h-4.5 w-4.5" />,
        },
        {
          label: 'Nhiệm vụ phục vụ',
          href: '/my-tasks',
          icon: <CheckSquare className="h-4.5 w-4.5" />,
        },
      ],
    },
    {
      title: 'Nhân sự, KPI & phê duyệt',
      items: [
        {
          label: 'Hồ sơ & hiệu suất của tôi',
          href: '/profile',
          icon: <UserCheck className="h-4.5 w-4.5" />,
        },
        {
          label: 'KPI của tôi',
          href: '/my-kpi',
          icon: <Award className="h-4.5 w-4.5" />,
        },
        {
          label: 'Đơn nghỉ / đi muộn',
          href: '/staff-requests',
          icon: <CalendarOff className="h-4.5 w-4.5" />,
          exact: true,
        },
        {
          label: 'Đề xuất & duyệt hạn mức',
          href: '/approvals',
          icon: <ShieldCheck className="h-4.5 w-4.5" />,
        },
        ...(canManageHotel
          ? [
              {
                label: 'Duyệt đơn & khả dụng',
                href: '/staff-requests/management',
                icon: <UserCog className="h-4.5 w-4.5" />,
              },
              {
                label: 'Quản lý KPI',
                href: '/kpi-management',
                icon: <Sliders className="h-4.5 w-4.5" />,
              },
              {
                label: 'Khuyến mãi & giá đêm',
                href: '/promotions',
                icon: <Sparkles className="h-4.5 w-4.5" />,
              },
            ]
          : []),
      ],
    },
    {
      title: 'Danh mục lưu trú',
      items: [
        ...(!isReceptionist
          ? [
              {
                label: 'Khách hàng',
                href: '/customers',
                icon: <UserCheck className="h-4.5 w-4.5" />,
              },
            ]
          : []),
        {
          label: 'Khách sạn',
          href: '/hotels',
          icon: <Building2 className="h-4.5 w-4.5" />,
        },
        {
          label: 'Phòng khách sạn',
          href: '/rooms',
          icon: <BedDouble className="h-4.5 w-4.5" />,
        },
        {
          label: 'Loại phòng',
          href: '/room-types',
          icon: <Layers className="h-4.5 w-4.5" />,
        },
        {
          label: 'Dịch vụ phòng',
          href: '/services',
          icon: <Sparkles className="h-4.5 w-4.5" />,
        },
        ...(canManageHotel
          ? [
              {
                label: 'Xu hướng tìm kiếm',
                href: '/top-searched-hotels',
                icon: <TrendingUp className="h-4.5 w-4.5" />,
              },
            ]
          : []),
      ],
    },
    ...(isAdmin
      ? [
          {
            title: 'Quản trị hệ thống',
            items: [
              {
                label: 'Quản lý nhân viên',
                href: '/staff',
                icon: <Users className="h-4.5 w-4.5" />,
              },
              {
                label: 'Phân công khách sạn',
                href: '/hotel-staff',
                icon: <UserCheck className="h-4.5 w-4.5" />,
              },
              {
                label: 'Năng lực nhân sự',
                href: '/staff-skills',
                icon: <Brain className="h-4.5 w-4.5" />,
              },
            ],
          },
        ]
      : []),
  ];

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs xl:hidden transition-opacity duration-200"
          onClick={onClose}
        />
      )}

      <aside
        className={cn(
          'fixed top-0 bottom-0 left-0 z-50 flex w-sidebar flex-col justify-between border-r border-slate-200 bg-white px-4 py-4 transition-transform duration-300 ease-in-out dark:border-slate-800 dark:bg-slate-900 shadow-xl xl:shadow-none',
          isOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <Link href={defaultLandingRoute} className="flex items-center gap-3 group">
            <div className="flex h-9.5 w-9.5 items-center justify-center rounded-xl bg-brand-600 text-[#E8A700] font-display font-bold text-lg shadow-2xs">
              T
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <span>Traveleke Ops</span>
                <span
                  className={cn(
                    'text-[10px] px-1.5 py-0.5 rounded-md font-semibold',
                    isAdmin
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                      : isHotelManager
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                        : 'bg-brand-50 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300',
                  )}
                >
                  {roleBadgeText}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Điều hành & quản trị lưu trú
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng menu"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 xl:hidden dark:hover:bg-slate-800 cursor-pointer transition-colors"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3.5 custom-scrollbar space-y-5">
          {menuSections.map((section) => (
            <div key={section.title}>
              <h3 className="mb-1.5 px-3 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                {section.title}
              </h3>
              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  const isActive = item.exact
                    ? pathname === item.href
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => {
                          if (typeof window !== 'undefined' && window.innerWidth < 1280) {
                            onClose();
                          }
                        }}
                        className={cn(
                          'group flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors',
                          isActive
                            ? 'bg-brand-600 text-white font-semibold shadow-2xs dark:bg-brand-500'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100',
                        )}
                      >
                        <span
                          className={cn(
                            'shrink-0 transition-colors',
                            isActive
                              ? 'text-[#E8A700]'
                              : 'text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300',
                          )}
                        >
                          {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
          <Link
            href="/profile"
            className="rounded-xl bg-slate-50 hover:bg-slate-100 p-3 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/70 flex items-center gap-2.5 transition-colors"
          >
            <div className="h-8 w-8 rounded-lg bg-brand-600 text-[#E8A700] flex items-center justify-center font-bold text-xs shrink-0 uppercase">
              {user?.fullName ? user.fullName.slice(0, 2) : 'TK'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {user?.fullName || 'Người dùng'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
                <ShieldCheck className="h-3 w-3 text-brand-600 dark:text-brand-400 shrink-0" />
                <span>{roleFullLabel}</span>
              </p>
            </div>
          </Link>
        </div>
      </aside>
    </>
  );
}
