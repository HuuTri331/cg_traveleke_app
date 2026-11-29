'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { hotelsApi } from '@/services/api/hotels.api';
import { bookingApi, DashboardStatistics } from '@/services/api/booking.api';
import { bookingPresenceApi } from '@/services/api/booking-presence.api';
import { hotelStaffApi } from '@/services/api/hotel-staff.api';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { Hotel } from '@/types/hotel';
import { getFullImageUrl, formatCurrency } from '@/lib/utils';
import {
  Building2,
  BedDouble,
  CalendarCheck,
  TrendingUp,
  Plus,
  Users,
  Star,
  Receipt,
  PhoneCall,
  Globe,
  Clock3,
  ShieldCheck,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  LayoutGrid,
} from 'lucide-react';

interface StaffAssignmentItem {
  staffUserId?: string | number;
  hotelId?: string | number;
  hotelName?: string;
  staffRole?: string;
  status?: string;
}

interface PresenceCountsPayload {
  inHouseRooms?: number;
  inHouseCount?: number;
  noShowCommittedRooms?: number;
  activeNoShowsCount?: number;
  reservedOrCommittedRooms?: number;
  sellableRooms?: number;
  totalRooms?: number;
}

export default function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const [statistics, setStatistics] = useState<DashboardStatistics | null>(null);
  const [recentHotels, setRecentHotels] = useState<Hotel[]>([]);
  const [loading, setLoading] = useState(true);
  const [staffRoleInfo, setStaffRoleInfo] = useState({
    roleLabel: 'Nhân sự vận hành',
    hotelId: '',
    hotelName: 'Khách sạn đang phụ trách',
    inHouseRooms: 0,
    noShowCommittedRooms: 0,
    reservedOrCommittedRooms: 0,
    sellableRooms: 0,
    totalRooms: 0,
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [statsRes, hotelsRes, staffRes] = await Promise.all([
          bookingApi.getStatistics().catch(() => ({ data: null })),
          hotelsApi.getAll({ perPage: 5 }).catch(() => ({ data: [], meta: { total: 0 } })),
          hotelStaffApi.getAll().catch(() => ({ data: [] })),
        ]);

        if (statsRes.data) {
          setStatistics(statsRes.data);
        }
        const hotelList = hotelsRes.data || [];
        setRecentHotels(hotelList);

        let targetHotelId = hotelList[0]?.id ? String(hotelList[0].id) : '';
        let targetHotelName = hotelList[0]?.name || 'Khách sạn #1';
        let roleLabel = isAdmin ? 'Quản trị viên hệ thống' : 'Lễ tân khách sạn';

        if (staffRes.data && Array.isArray(staffRes.data) && user?.id) {
          const myRel = (staffRes.data as StaffAssignmentItem[]).find(
            (s) => String(s.staffUserId) === String(user.id) && s.status === 'ACTIVE',
          );
          if (myRel) {
            targetHotelId = String(myRel.hotelId);
            targetHotelName = myRel.hotelName || `Khách sạn #${myRel.hotelId}`;
            roleLabel =
              myRel.staffRole === 'MANAGER'
                ? `Quản lý khách sạn (${targetHotelName})`
                : `Lễ tân vận hành (${targetHotelName})`;
          }
        }

        const presenceSummary = targetHotelId
          ? await bookingPresenceApi.getArrivalsSummary(targetHotelId).catch(() => null)
          : null;
        const counts: PresenceCountsPayload =
          (presenceSummary as { data?: { counts?: PresenceCountsPayload } } | null)?.data?.counts || {};

        setStaffRoleInfo({
          roleLabel,
          hotelId: targetHotelId,
          hotelName: targetHotelName,
          inHouseRooms: Number(
            counts.inHouseRooms ?? counts.inHouseCount ?? statsRes.data?.checkedInBookings ?? 0,
          ),
          noShowCommittedRooms: Number(
            counts.noShowCommittedRooms ?? counts.activeNoShowsCount ?? 0,
          ),
          reservedOrCommittedRooms: Number(
            counts.reservedOrCommittedRooms ?? counts.inHouseCount ?? 0,
          ),
          sellableRooms: Number(counts.sellableRooms ?? 0),
          totalRooms: Number(counts.totalRooms ?? statsRes.data?.totalRooms ?? 0),
        });
      } catch (err) {
        console.error('Dashboard load error:', err);
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user?.id, isAdmin]);

  const stats = [
    {
      title: 'Tổng khách sạn',
      value: statistics?.totalHotels ?? 0,
      meta: 'Đang hoạt động',
      desc: 'cơ sở lưu trú trên hệ thống',
      icon: <Building2 className="h-5 w-5 text-brand-600 dark:text-brand-300" />,
      bg: 'bg-brand-50 dark:bg-brand-500/15',
    },
    {
      title: 'Tổng phòng quản lý',
      value: statistics?.totalRooms ?? 0,
      meta: `${staffRoleInfo.sellableRooms} còn trống`,
      desc: 'hạng phòng đang mở phục vụ',
      icon: <BedDouble className="h-5 w-5 text-sky-600 dark:text-sky-400" />,
      bg: 'bg-sky-50 dark:bg-sky-500/15',
    },
    {
      title: 'Lượt đặt phòng',
      value: statistics?.totalBookings ?? 0,
      meta: `${statistics?.pendingBookings ?? 0} chờ xử lý`,
      desc: `${statistics?.checkedInBookings ?? 0} khách đang lưu trú`,
      icon: <CalendarCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />,
      bg: 'bg-emerald-50 dark:bg-emerald-500/15',
    },
    {
      title: 'Thực thu đã đối soát',
      value: formatCurrency(statistics?.cashCollected ?? statistics?.totalRevenue ?? 0),
      meta: `${formatCurrency(statistics?.monthlyRevenue ?? 0)} / tháng`,
      desc: 'tổng tiền thực thu sau thanh toán',
      icon: <TrendingUp className="h-5 w-5 text-amber-600 dark:text-amber-400" />,
      bg: 'bg-amber-50 dark:bg-amber-500/15',
    },
  ];

  const quickLinks = [
    {
      href: '/today',
      label: 'Bảng điều hành hôm nay (Nhận / trả phòng)',
      icon: <ClipboardList className="h-4 w-4 text-brand-600 dark:text-brand-400" />,
    },
    {
      href: '/room-board',
      label: 'Sơ đồ phòng vật lý theo tầng',
      icon: <LayoutGrid className="h-4 w-4 text-sky-600 dark:text-sky-400" />,
    },
    {
      href: '/my-tasks',
      label: 'Nhiệm vụ phục vụ & cam kết SLA',
      icon: <Clock3 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />,
    },
    {
      href: '/my-kpi',
      label: 'Bảng điểm KPI & minh chứng cá nhân',
      icon: <Star className="h-4 w-4 text-amber-500" />,
    },
    {
      href: '/approvals',
      label: 'Hàng đợi xét duyệt hạn mức & hoàn tiền',
      icon: <ShieldCheck className="h-4 w-4 text-amber-600 dark:text-amber-400" />,
    },
    {
      href: '/hotel-staff',
      label: 'Nhân sự & phân công theo khách sạn',
      icon: <Users className="h-4 w-4 text-slate-600 dark:text-slate-400" />,
    },
  ];

  return (
    <div className="space-y-6">
      <Breadcrumb
        pageTitle="Tổng quan điều hành lưu trú"
        description="Theo dõi công suất phòng thực tế, tồn kho khả dụng, doanh thu đối soát và nhiệm vụ trực nhật."
        actions={
          <>
            <Link href="/hotels">
              <Button size="sm" leftIcon={<Plus className="h-4 w-4" />}>
                Thêm khách sạn
              </Button>
            </Link>
            <Link href="/rooms">
              <Button size="sm" variant="outline" leftIcon={<BedDouble className="h-4 w-4" />}>
                Quản lý phòng
              </Button>
            </Link>
          </>
        }
      />

      {/* 4 Key Stat Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div
            key={stat.title}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between gap-2">
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${stat.bg}`}>
                {stat.icon}
              </div>
              <span className="tabular-nums rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                {stat.meta}
              </span>
            </div>

            <div className="mt-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {stat.title}
              </p>
              {loading ? (
                <div className="mt-1.5 h-7 w-28 rounded-md ops-skeleton" />
              ) : (
                <h2 className="tabular-nums mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {stat.value}
                </h2>
              )}
              <p className="tabular-nums mt-1 text-xs text-slate-500 dark:text-slate-400">
                {stat.desc}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Physical Occupancy vs Reserved/Committed vs Sellable Inventory */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800 mb-4">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <ShieldCheck className="h-4.5 w-4.5 text-brand-600 dark:text-brand-400" />
              <span>Đối chiếu tồn phòng & hiện diện thực tế ({staffRoleInfo.hotelName})</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Vai trò: <strong className="text-slate-700 dark:text-slate-300">{staffRoleInfo.roleLabel}</strong> • Đơn đã thanh toán chưa nhận phòng vẫn bảo lưu suất phòng đến hết kỳ lưu trú.
            </p>
          </div>
          <Link href="/bookings">
            <Button size="sm" variant="outline">
              Giám sát hiện diện & đơn đặt
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
          <div className="rounded-xl bg-slate-50/70 p-4 border border-slate-200 dark:bg-slate-800/50 dark:border-slate-800">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              1. Phòng đang có khách lưu trú
            </span>
            {loading ? (
              <div className="mt-2 h-7 w-24 rounded ops-skeleton" />
            ) : (
              <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-slate-100">
                {staffRoleInfo.inHouseRooms}{' '}
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  phòng đã nhận
                </span>
              </div>
            )}
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Đã ghi nhận giờ nhận phòng thực tế tại quầy
            </p>
          </div>

          <div className="rounded-xl bg-amber-50/50 p-4 border border-amber-200/80 dark:bg-amber-950/20 dark:border-amber-900/50">
            <span className="text-xs font-medium text-amber-800 dark:text-amber-300">
              2. Suất phòng đã bán / đang giữ chỗ
            </span>
            {loading ? (
              <div className="mt-2 h-7 w-28 rounded ops-skeleton" />
            ) : (
              <div className="mt-1.5 text-2xl font-bold text-amber-700 dark:text-amber-300">
                {staffRoleInfo.reservedOrCommittedRooms}{' '}
                <span className="text-xs font-medium text-amber-700/80 dark:text-amber-300/80">
                  (gồm {staffRoleInfo.noShowCommittedRooms} phòng bảo lưu)
                </span>
              </div>
            )}
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Đã khóa chống đặt trùng trong kỳ lưu trú
            </p>
          </div>

          <div className="rounded-xl bg-emerald-50/50 p-4 border border-emerald-200/80 dark:bg-emerald-950/20 dark:border-emerald-900/50">
            <span className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
              3. Suất phòng còn được mở bán
            </span>
            {loading ? (
              <div className="mt-2 h-7 w-24 rounded ops-skeleton" />
            ) : (
              <div className="mt-1.5 text-2xl font-bold text-emerald-700 dark:text-emerald-300">
                {staffRoleInfo.sellableRooms}{' '}
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  / {staffRoleInfo.totalRooms} tổng phòng
                </span>
              </div>
            )}
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Khả dụng = Tổng phòng − Suất đã bán hoặc giữ chỗ
            </p>
          </div>
        </div>
      </div>

      {/* Sales Attribution Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Doanh số đã chốt</span>
            <Receipt className="h-4 w-4 text-brand-600 dark:text-brand-400" />
          </div>
          {loading ? (
            <div className="mt-2 h-6 w-28 rounded ops-skeleton" />
          ) : (
            <div className="mt-2 text-lg font-bold text-slate-900 dark:text-slate-100">
              {formatCurrency(statistics?.bookedSales ?? 0)}
            </div>
          )}
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Đơn xác nhận, đang ở và hoàn tất
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Doanh thu thực hiện</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          {loading ? (
            <div className="mt-2 h-6 w-28 rounded ops-skeleton" />
          ) : (
            <div className="mt-2 text-lg font-bold text-slate-900 dark:text-slate-100">
              {formatCurrency(statistics?.realizedRevenue ?? 0)}
            </div>
          )}
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Khách đã nhận phòng và lưu trú
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Bán tại quầy / điện thoại</span>
            <PhoneCall className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          </div>
          {loading ? (
            <div className="mt-2 h-6 w-28 rounded ops-skeleton" />
          ) : (
            <div className="mt-2 text-lg font-bold text-slate-900 dark:text-slate-100">
              {formatCurrency(statistics?.directFrontDeskSales ?? 0)}
            </div>
          )}
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Doanh số do lễ tân trực tiếp chốt
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Kênh trực tuyến (Website)</span>
            <Globe className="h-4 w-4 text-brand-600 dark:text-brand-400" />
          </div>
          {loading ? (
            <div className="mt-2 h-6 w-28 rounded ops-skeleton" />
          ) : (
            <div className="mt-2 text-lg font-bold text-slate-900 dark:text-slate-100">
              {formatCurrency(statistics?.websiteSales ?? 0)}
            </div>
          )}
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Khách tự đặt và thanh toán VNPay
          </p>
        </div>
      </div>

      {/* Main Grid: Recent Hotels List + Quick Operational Navigation */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Building2 className="h-4.5 w-4.5 text-brand-600 dark:text-brand-400" />
                <span>Khách sạn mới cập nhật</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Danh sách các cơ sở lưu trú gần đây trên hệ thống
              </p>
            </div>
            <Link href="/hotels">
              <Button variant="ghost" size="sm">
                Xem tất cả
              </Button>
            </Link>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              <div className="py-4 space-y-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-12 w-full rounded-lg ops-skeleton" />
                ))}
              </div>
            ) : recentHotels.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                Chưa có dữ liệu khách sạn. Bấm &ldquo;Thêm khách sạn&rdquo; để khởi tạo cơ sở đầu tiên.
              </div>
            ) : (
              recentHotels.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 px-2 rounded-lg transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
                      <img
                        src={getFullImageUrl(h.coverImageUrl)}
                        alt={h.name}
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = '/images/hotel-placeholder.png';
                        }}
                      />
                    </div>
                    <div className="min-w-0">
                      <Link
                        href="/hotels"
                        className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-brand-600 dark:hover:text-brand-300 transition-colors block truncate"
                      >
                        {h.name}
                      </Link>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-md">
                        {h.address}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="tabular-nums hidden sm:flex items-center gap-1 text-amber-500 text-xs font-semibold">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      <span className="text-slate-700 dark:text-slate-300">{h.starRating || 0} sao</span>
                    </div>
                    <Badge variant={h.status === 'ACTIVE' ? 'success' : 'warning'} size="sm">
                      {h.status === 'ACTIVE' ? 'Hoạt động' : h.status}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl bg-brand-600 p-5 text-white shadow-sm">
            <h3 className="text-sm sm:text-base font-bold flex items-center justify-between">
              <span>Trung tâm điều hành ca lễ tân</span>
              <span className="h-2 w-2 rounded-full bg-[#E8A700]" />
            </h3>
            <p className="mt-1.5 text-xs text-white/85 leading-relaxed">
              Quản lý phân công nhân sự khả dụng, nhiệm vụ phục vụ theo ngưỡng SLA và nghiệm thu minh chứng KPI.
            </p>
            <div className="mt-4">
              <Link
                href="/my-tasks"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#E8A700] hover:bg-[#d99b00] py-2.5 px-4 text-xs font-bold text-[#1E4752] transition-colors"
              >
                <span>Mở nhiệm vụ phục vụ & SLA</span>
                <ChevronRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 space-y-1">
            <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-2 px-2">
              Lối tắt nghiệp vụ
            </h4>
            {quickLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="flex items-center justify-between p-2.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors"
              >
                <span className="flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
