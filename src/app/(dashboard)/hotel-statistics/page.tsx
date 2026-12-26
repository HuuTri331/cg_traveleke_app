'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip as ChartJsTooltip,
  Legend as ChartJsLegend,
  CategoryScale,
  LinearScale,
  RadialLinearScale,
  BarElement,
  PointElement,
  LineElement,
  Filler,
} from 'chart.js';
import {
  Building2,
  Users,
  UserCheck,
  Sparkles,
  BedDouble,
  FileCheck2,
  Calendar,
  RefreshCw,
  ShieldAlert,
  Star,
  Filter,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  analyticsApi,
  type AccessibleStatisticsHotelItem,
  type HotelMonthlyStatisticsResponse,
  type HotelRoomTypeRentalComparisonResponse,
  type HotelPaidServiceUsageComparisonResponse,
  type HotelRoomBookingCustomersComparisonResponse,
  type HotelPaidAndCancelledOrdersComparisonResponse,
} from '@/services/api/analytics.api';
import { CompletedCustomersChartCard } from '@/features/hotel-statistics/components/CompletedCustomersChartCard';
import { PromotionSubsidiesChartCard } from '@/features/hotel-statistics/components/PromotionSubsidiesChartCard';
import { RoomTypeRentalChartCard } from '@/features/hotel-statistics/components/RoomTypeRentalChartCard';
import { PaidServiceUsageChartCard } from '@/features/hotel-statistics/components/PaidServiceUsageChartCard';
import { MonthlyBookingCustomersChartCard } from '@/features/hotel-statistics/components/MonthlyBookingCustomersChartCard';
import { PaidAndCancelledOrdersChartCard } from '@/features/hotel-statistics/components/PaidAndCancelledOrdersChartCard';
import { formatCurrency, cn } from '@/lib/utils';

ChartJS.register(
  ArcElement,
  ChartJsTooltip,
  ChartJsLegend,
  CategoryScale,
  LinearScale,
  RadialLinearScale,
  BarElement,
  PointElement,
  LineElement,
  Filler,
);

function formatViDate(isoOrYmd?: string | null): string {
  if (!isoOrYmd) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrYmd)) {
    const [y, m, d] = isoOrYmd.split('-');
    return `${d}/${m}/${y}`;
  }
  const dt = new Date(isoOrYmd);
  if (Number.isNaN(dt.getTime())) return isoOrYmd;
  return dt.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export default function HotelStatisticsPage() {
  const router = useRouter();
  const {
    isAdmin,
    isHotelManager,
    isReceptionist,
    isLoading: isAuthLoading,
    managedHotelIds,
  } = useAuth();

  const now = useMemo(() => new Date(), []);
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const [accessibleHotels, setAccessibleHotels] = useState<AccessibleStatisticsHotelItem[]>([]);
  const [selectedHotelId, setSelectedHotelId] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<number>(currentMonth);
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);

  // State tách riêng hoàn toàn cho từng luồng biểu đồ để không bao giờ ảnh hưởng chéo nhau
  const [monthlyOverview, setMonthlyOverview] = useState<HotelMonthlyStatisticsResponse | null>(
    null,
  );
  const [roomRentalStats, setRoomRentalStats] =
    useState<HotelRoomTypeRentalComparisonResponse | null>(null);
  const [paidServiceStats, setPaidServiceStats] =
    useState<HotelPaidServiceUsageComparisonResponse | null>(null);
  const [bookingCustomersStats, setBookingCustomersStats] =
    useState<HotelRoomBookingCustomersComparisonResponse | null>(null);
  const [orderOutcomesStats, setOrderOutcomesStats] =
    useState<HotelPaidAndCancelledOrdersComparisonResponse | null>(null);

  const [loadingHotels, setLoadingHotels] = useState<boolean>(true);
  const [loadingOverview, setLoadingOverview] = useState<boolean>(true);
  const [loadingRoomRentals, setLoadingRoomRentals] = useState<boolean>(true);
  const [loadingPaidServices, setLoadingPaidServices] = useState<boolean>(true);
  const [loadingBookingCustomers, setLoadingBookingCustomers] = useState<boolean>(true);
  const [loadingOrderOutcomes, setLoadingOrderOutcomes] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Chặn nghiêm ngặt Nhân viên lễ tân truy cập trang biểu đồ thống kê khách sạn
  useEffect(() => {
    if (isAuthLoading) return;
    if (isReceptionist || (!isAdmin && !isHotelManager)) {
      router.replace('/customers');
    }
  }, [isAuthLoading, isReceptionist, isAdmin, isHotelManager, router]);

  // 1. Nạp danh sách khách sạn thuộc quyền Admin / Chủ & Quản lý khách sạn
  useEffect(() => {
    if (isAuthLoading || (!isAdmin && !isHotelManager)) return;
    let active = true;
    void Promise.resolve().then(async () => {
      try {
        setLoadingHotels(true);
        setErrorMsg(null);
        const list = await analyticsApi.getAccessibleStatisticsHotels();
        if (!active) return;
        setAccessibleHotels(list);

        if (list.length > 0) {
          const preferred =
            managedHotelIds.length > 0
              ? list.find((h) => managedHotelIds.includes(String(h.id)))
              : list[0];
          setSelectedHotelId(String((preferred || list[0]).id));
        } else {
          setLoadingOverview(false);
          setLoadingRoomRentals(false);
          setLoadingPaidServices(false);
          setLoadingBookingCustomers(false);
          setLoadingOrderOutcomes(false);
        }
      } catch (err: unknown) {
        if (!active) return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Không thể tải danh sách khách sạn thuộc thẩm quyền quản lý.';
        setErrorMsg(msg);
        setLoadingOverview(false);
        setLoadingRoomRentals(false);
        setLoadingPaidServices(false);
        setLoadingBookingCustomers(false);
        setLoadingOrderOutcomes(false);
      } finally {
        if (active) setLoadingHotels(false);
      }
    });
    return () => {
      active = false;
    };
  }, [isAuthLoading, isAdmin, isHotelManager, managedHotelIds]);

  // 2. Năm luồng tải dữ liệu độc lập hoàn toàn (dùng Promise.allSettled để cô lập tuyệt đối từng luồng)
  const fetchAllIndependentChartStreams = useCallback(async () => {
    if (!selectedHotelId) return;
    setLoadingOverview(true);
    setLoadingRoomRentals(true);
    setLoadingPaidServices(true);
    setLoadingBookingCustomers(true);
    setLoadingOrderOutcomes(true);
    setErrorMsg(null);

    const queryParams = {
      hotelId: selectedHotelId,
      month: selectedMonth,
      year: selectedYear,
    };

    const [
      overviewRes,
      roomRentalsRes,
      paidSvcRes,
      bookingCustRes,
      orderOutcomesRes,
    ] = await Promise.allSettled([
      analyticsApi.getHotelMonthlyStatistics(queryParams),
      analyticsApi.getHotelRoomTypeRentalStats(queryParams),
      analyticsApi.getHotelPaidServiceUsageStats(queryParams),
      analyticsApi.getHotelRoomBookingCustomersStats(queryParams),
      analyticsApi.getHotelPaidAndCancelledOrdersStats(queryParams),
    ]);

    const errors: string[] = [];

    if (overviewRes.status === 'fulfilled') {
      setMonthlyOverview(overviewRes.value);
    } else {
      errors.push(
        overviewRes.reason instanceof Error
          ? overviewRes.reason.message
          : 'Không thể nạp biểu đồ khách hoàn tất & chi phí ưu đãi.',
      );
    }
    setLoadingOverview(false);

    if (roomRentalsRes.status === 'fulfilled') {
      setRoomRentalStats(roomRentalsRes.value);
    } else {
      errors.push(
        roomRentalsRes.reason instanceof Error
          ? roomRentalsRes.reason.message
          : 'Không thể nạp biểu đồ số lượng đặt thuê loại phòng.',
      );
    }
    setLoadingRoomRentals(false);

    if (paidSvcRes.status === 'fulfilled') {
      setPaidServiceStats(paidSvcRes.value);
    } else {
      errors.push(
        paidSvcRes.reason instanceof Error
          ? paidSvcRes.reason.message
          : 'Không thể nạp biểu đồ số lượng dịch vụ trả phí.',
      );
    }
    setLoadingPaidServices(false);

    if (bookingCustRes.status === 'fulfilled') {
      setBookingCustomersStats(bookingCustRes.value);
    } else {
      errors.push(
        bookingCustRes.reason instanceof Error
          ? bookingCustRes.reason.message
          : 'Không thể nạp biểu đồ số lượng khách đặt thuê phòng.',
      );
    }
    setLoadingBookingCustomers(false);

    if (orderOutcomesRes.status === 'fulfilled') {
      setOrderOutcomesStats(orderOutcomesRes.value);
    } else {
      errors.push(
        orderOutcomesRes.reason instanceof Error
          ? orderOutcomesRes.reason.message
          : 'Không thể nạp biểu đồ đơn đã thanh toán, đã hủy và thất bại.',
      );
    }
    setLoadingOrderOutcomes(false);

    if (errors.length > 0) {
      setErrorMsg(errors[0]);
    }
  }, [selectedHotelId, selectedMonth, selectedYear]);

  useEffect(() => {
    if (!selectedHotelId) return;
    let active = true;
    void Promise.resolve().then(async () => {
      if (active) {
        await fetchAllIndependentChartStreams();
      }
    });
    return () => {
      active = false;
    };
  }, [selectedHotelId, fetchAllIndependentChartStreams]);

  const months = useMemo(() => Array.from({ length: 12 }, (_, idx) => idx + 1), []);
  const years = useMemo(() => [currentYear - 1, currentYear, currentYear + 1], [currentYear]);

  if (!isAuthLoading && (isReceptionist || (!isAdmin && !isHotelManager))) {
    return null;
  }

  const isRefreshingAny =
    loadingHotels ||
    loadingOverview ||
    loadingRoomRentals ||
    loadingPaidServices ||
    loadingBookingCustomers ||
    loadingOrderOutcomes;

  const activeHotelMeta =
    monthlyOverview?.hotel ||
    roomRentalStats?.hotel ||
    paidServiceStats?.hotel ||
    bookingCustomersStats?.hotel ||
    orderOutcomesStats?.hotel ||
    null;
  const activePeriodLabel =
    monthlyOverview?.period.periodLabel ||
    `Tháng ${String(selectedMonth).padStart(2, '0')}/${selectedYear}`;

  return (
    <div className="space-y-6 pb-10">
      <Breadcrumb
        pageTitle={
          activeHotelMeta?.name
            ? `Thống kê dữ liệu — ${activeHotelMeta.name}`
            : 'Thống kê dữ liệu khách sạn'
        }
        description="Hệ thống phân tích đa biểu đồ dành riêng cho Quản trị viên và Chủ / Quản lý khách sạn (bố cục chuẩn 2 biểu đồ / 1 hàng ngang)."
        items={[
          { label: isAdmin ? 'Quản trị & Phân tích' : 'Chủ / Quản lý khách sạn' },
          { label: 'Thống kê dữ liệu khách sạn' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/staff-performance"
              className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 dark:border-brand-800 bg-brand-50/80 dark:bg-brand-950/40 px-3 h-9 text-xs font-semibold text-brand-800 dark:text-brand-200 hover:bg-brand-100/80 dark:hover:bg-brand-900/50 transition-colors"
            >
              <Users className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
              <span>Hiệu suất nhân viên</span>
            </Link>

            {accessibleHotels.length > 1 ? (
              <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 h-9 text-xs shadow-2xs">
                <Building2 className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400 shrink-0" />
                <select
                  aria-label="Chọn khách sạn thống kê"
                  value={selectedHotelId}
                  onChange={(e) => setSelectedHotelId(e.target.value)}
                  className="bg-transparent font-semibold text-slate-900 dark:text-slate-100 outline-none cursor-pointer max-w-[230px]"
                >
                  {accessibleHotels.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} (#{h.id})
                    </option>
                  ))}
                </select>
              </div>
            ) : accessibleHotels.length === 1 ? (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 dark:border-brand-800/60 bg-brand-50/70 dark:bg-brand-950/40 px-3 h-9 text-xs font-semibold text-brand-800 dark:text-brand-200">
                <Building2 className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400 shrink-0" />
                <span className="truncate max-w-[220px]">{accessibleHotels[0].name}</span>
              </div>
            ) : null}

            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 h-9 text-xs shadow-2xs tabular-nums">
              <Filter className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <select
                aria-label="Chọn tháng thống kê"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="bg-transparent font-semibold text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                {months.map((m) => (
                  <option key={m} value={m}>
                    Tháng {String(m).padStart(2, '0')}
                  </option>
                ))}
              </select>
              <span className="text-slate-300 dark:text-slate-600">/</span>
              <select
                aria-label="Chọn năm thống kê"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="bg-transparent font-semibold text-slate-900 dark:text-slate-100 outline-none cursor-pointer"
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            {(selectedMonth !== currentMonth || selectedYear !== currentYear) && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSelectedMonth(currentMonth);
                  setSelectedYear(currentYear);
                }}
              >
                Về tháng hiện tại
              </Button>
            )}

            <Button
              size="sm"
              variant="outline"
              onClick={() => void fetchAllIndependentChartStreams()}
              disabled={isRefreshingAny || !selectedHotelId}
              leftIcon={
                <RefreshCw className={cn('h-3.5 w-3.5', isRefreshingAny && 'animate-spin')} />
              }
            >
              Làm mới
            </Button>
          </div>
        }
      />

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs sm:text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200"
        >
          <ShieldAlert className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
          <div>
            <p className="font-bold">Thông báo nạp dữ liệu</p>
            <p className="mt-0.5">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Thanh định danh cơ sở & khung kỳ đang xem */}
      {activeHotelMeta && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-3.5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <Badge variant="brand" dot>
              {isHotelManager && !isAdmin ? 'Cơ sở đang quản lý' : 'Phạm vi khách sạn'}
            </Badge>
            <span className="font-bold text-slate-900 dark:text-slate-100 text-sm">
              {activeHotelMeta.name}
            </span>
            {activeHotelMeta.starRating > 0 && (
              <span className="inline-flex items-center gap-1 text-amber-500 font-semibold tabular-nums">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                {activeHotelMeta.starRating} sao
              </span>
            )}
            {activeHotelMeta.address && (
              <span className="text-slate-500 dark:text-slate-400 hidden md:inline">
                • {activeHotelMeta.address}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums text-slate-600 dark:text-slate-300">
            <Calendar className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
            <span>
              Kỳ đang chọn:{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {monthlyOverview
                  ? `${formatViDate(monthlyOverview.period.monthStartDate)} – ${formatViDate(
                      monthlyOverview.period.monthEndInclusiveDate,
                    )}`
                  : activePeriodLabel}
              </strong>
            </span>
            {selectedMonth === currentMonth && selectedYear === currentYear && (
              <Badge variant="success" size="sm">
                Tháng hiện tại
              </Badge>
            )}
          </div>
        </div>
      )}

      {/* 6 Thẻ tóm tắt nhanh cho đúng 6 biểu đồ đặc trưng */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 tabular-nums">
        {/* Tóm tắt Biểu đồ 1 */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 dark:bg-brand-500/15 text-brand-700 dark:text-brand-300">
              <Users className="h-4.5 w-4.5" />
            </div>
            <Badge variant="brand" size="sm">
              Biểu đồ 1
            </Badge>
          </div>
          <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
            Khách đã ở và trả phòng xong
          </p>
          {loadingHotels || loadingOverview ? (
            <div className="mt-1.5 h-7 w-24 rounded ops-skeleton" />
          ) : (
            <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
              {monthlyOverview?.completedCustomers.totalStayedGuests ?? 0}{' '}
              <span className="text-xs font-semibold text-slate-500">khách</span>
            </div>
          )}
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Từ {monthlyOverview?.completedCustomers.totalCompletedInvoices ?? 0} hóa đơn,{' '}
            {monthlyOverview?.completedCustomers.totalCompletedRooms ?? 0} phòng đã trả
          </p>
        </div>

        {/* Tóm tắt Biểu đồ 2 */}
        <div className="rounded-xl border border-amber-200/80 dark:border-amber-800/50 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <Badge variant="warning" size="sm">
              Biểu đồ 2
            </Badge>
          </div>
          <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
            Tổng giá trị chương trình giảm giá trong tháng
          </p>
          {loadingHotels || loadingOverview ? (
            <div className="mt-1.5 h-7 w-32 rounded ops-skeleton" />
          ) : (
            <div className="mt-1 text-2xl font-bold text-amber-700 dark:text-amber-300">
              {formatCurrency(monthlyOverview?.promotionSubsidies.totalAmount ?? 0)}
            </div>
          )}
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {monthlyOverview?.promotionSubsidies.campaignsCount ?? 0} chương trình •{' '}
            {monthlyOverview?.promotionSubsidies.customersCount ?? 0} khách •{' '}
            {monthlyOverview?.promotionSubsidies.ordersCount ?? 0} đơn
          </p>
        </div>

        {/* Tóm tắt Biểu đồ 3 */}
        <div className="rounded-xl border border-sky-200/80 dark:border-sky-800/50 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300">
              <BedDouble className="h-4.5 w-4.5" />
            </div>
            <Badge variant="info" size="sm">
              Biểu đồ 3
            </Badge>
          </div>
          <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
            Phòng khách đã nhận ({activePeriodLabel})
          </p>
          {loadingHotels || loadingRoomRentals ? (
            <div className="mt-1.5 h-7 w-28 rounded ops-skeleton" />
          ) : (
            <div className="mt-1 text-2xl font-bold text-sky-700 dark:text-sky-300">
              {roomRentalStats?.currentMonth.totalRentedRoomsCount ?? 0}{' '}
              <span className="text-xs font-semibold text-slate-500">
                phòng • {roomRentalStats?.currentMonth.totalRentedRoomNights ?? 0} đêm
              </span>
            </div>
          )}
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Tháng trước ({roomRentalStats?.previousMonth.periodLabel || '—'}):{' '}
            <strong>
              {roomRentalStats?.previousMonth.totalRentedRoomsCount ?? 0} phòng •{' '}
              {roomRentalStats?.previousMonth.totalRentedRoomNights ?? 0} đêm
            </strong>
          </p>
        </div>

        {/* Tóm tắt Biểu đồ 4 */}
        <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-800/50 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <Badge variant="success" size="sm">
              Biểu đồ 4
            </Badge>
          </div>
          <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
            Lượt dùng dịch vụ trả phí ({activePeriodLabel})
          </p>
          {loadingHotels || loadingPaidServices ? (
            <div className="mt-1.5 h-7 w-28 rounded ops-skeleton" />
          ) : (
            <div className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400">
              {paidServiceStats?.currentMonth.totalUnitsOrdered ?? 0}{' '}
              <span className="text-xs font-semibold text-slate-500">
                lượt • khách trả {formatCurrency(paidServiceStats?.currentMonth.paidAmountVnd ?? 0)}
              </span>
            </div>
          )}
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Tháng trước ({paidServiceStats?.previousMonth.periodLabel || '—'}):{' '}
            <strong>
              {paidServiceStats?.previousMonth.totalUnitsOrdered ?? 0} lượt •{' '}
              {formatCurrency(paidServiceStats?.previousMonth.paidAmountVnd ?? 0)}
            </strong>
          </p>
        </div>

        {/* Tóm tắt Biểu đồ 5 */}
        <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-800/50 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
              <UserCheck className="h-4.5 w-4.5" />
            </div>
            <Badge variant="brand" size="sm">
              Biểu đồ 5
            </Badge>
          </div>
          <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
            Khách đặt thuê phòng duy nhất ({activePeriodLabel})
          </p>
          {loadingHotels || loadingBookingCustomers ? (
            <div className="mt-1.5 h-7 w-28 rounded ops-skeleton" />
          ) : (
            <div className="mt-1 text-2xl font-bold text-indigo-700 dark:text-indigo-300">
              {bookingCustomersStats?.currentMonth.totalUniqueBookingCustomers ?? 0}{' '}
              <span className="text-xs font-semibold text-slate-500">khách</span>
            </div>
          )}
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Tháng trước ({bookingCustomersStats?.previousMonth.periodLabel || '—'}):{' '}
            <strong>
              {bookingCustomersStats?.previousMonth.totalUniqueBookingCustomers ?? 0} khách
            </strong>
          </p>
        </div>

        {/* Tóm tắt Biểu đồ 6 */}
        <div className="rounded-xl border border-rose-200/80 dark:border-rose-800/50 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300">
              <FileCheck2 className="h-4.5 w-4.5" />
            </div>
            <Badge variant="warning" size="sm">
              Biểu đồ 6
            </Badge>
          </div>
          <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">
            Đơn đã thanh toán / Đã hủy / Thất bại ({activePeriodLabel})
          </p>
          {loadingHotels || loadingOrderOutcomes ? (
            <div className="mt-1.5 h-7 w-32 rounded ops-skeleton" />
          ) : (
            <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
              <span className="text-emerald-700 dark:text-emerald-400">
                {orderOutcomesStats?.currentMonth.paidOrdersCount ?? 0}
              </span>{' '}
              <span className="text-sm font-semibold text-slate-400">/</span>{' '}
              <span className="text-rose-600 dark:text-rose-400">
                {orderOutcomesStats?.currentMonth.cancelledOrdersCount ?? 0}
              </span>{' '}
              <span className="text-sm font-semibold text-slate-400">/</span>{' '}
              <span className="text-amber-600 dark:text-amber-400">
                {orderOutcomesStats?.currentMonth.failedOrdersCount ?? 0}
              </span>{' '}
              <span className="text-xs font-semibold text-slate-500">đơn</span>
            </div>
          )}
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Tháng trước ({orderOutcomesStats?.previousMonth.periodLabel || '—'}):{' '}
            <strong>
              {orderOutcomesStats?.previousMonth.paidOrdersCount ?? 0} TT /{' '}
              {orderOutcomesStats?.previousMonth.cancelledOrdersCount ?? 0} hủy /{' '}
              {orderOutcomesStats?.previousMonth.failedOrdersCount ?? 0} thất bại
            </strong>
          </p>
        </div>
      </div>

      {/* ========================================================================
          HÀNG NGANG 1 (2 BIỂU ĐỒ SONG SONG TRÊN 1 HÀNG): BIỂU ĐỒ 1 & BIỂU ĐỒ 2
          ======================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
        <CompletedCustomersChartCard
          periodLabel={activePeriodLabel}
          data={monthlyOverview?.completedCustomers || null}
          loading={loadingHotels || loadingOverview}
        />

        <PromotionSubsidiesChartCard
          periodLabel={activePeriodLabel}
          data={monthlyOverview?.promotionSubsidies || null}
          loading={loadingHotels || loadingOverview}
        />
      </div>

      {/* ========================================================================
          HÀNG NGANG 2 (XUỐNG HÀNG MỚI CHO 2 BIỂU ĐỒ TIẾP THEO): BIỂU ĐỒ 3 & BIỂU ĐỒ 4
          ======================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
        <RoomTypeRentalChartCard
          data={roomRentalStats}
          loading={loadingHotels || loadingRoomRentals}
        />

        <PaidServiceUsageChartCard
          data={paidServiceStats}
          loading={loadingHotels || loadingPaidServices}
        />
      </div>

      {/* ========================================================================
          HÀNG NGANG 3 (XUỐNG HÀNG MỚI CHO 2 BIỂU ĐỒ TIẾP THEO): BIỂU ĐỒ 5 & BIỂU ĐỒ 6
          ======================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
        <MonthlyBookingCustomersChartCard
          data={bookingCustomersStats}
          loading={loadingHotels || loadingBookingCustomers}
        />

        <PaidAndCancelledOrdersChartCard
          data={orderOutcomesStats}
          loading={loadingHotels || loadingOrderOutcomes}
        />
      </div>
    </div>
  );
}
