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
} from 'chart.js';
import {
  Building2,
  Users,
  Headset,
  ConciergeBell,
  ArrowRightLeft,
  Filter,
  Search,
  RefreshCw,
  ShieldAlert,
  BarChart3,
  CheckCircle2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  analyticsApi,
  type AccessibleStatisticsHotelItem,
  type HotelTeamStaffPerformanceResponse,
  type TeamStaffRankingRow,
} from '@/services/api/analytics.api';
import { TopSevenConsultationStaffChartCard } from '@/features/staff-performance/components/TopSevenConsultationStaffChartCard';
import { TopSevenInStayServingStaffChartCard } from '@/features/staff-performance/components/TopSevenInStayServingStaffChartCard';
import { formatCurrency, cn } from '@/lib/utils';

ChartJS.register(
  ArcElement,
  ChartJsTooltip,
  ChartJsLegend,
  CategoryScale,
  LinearScale,
  RadialLinearScale,
  BarElement,
);

type TeamPeriodTab = 'CURRENT_MONTH' | 'PREVIOUS_MONTH';
type LeaderboardSortBy = 'TOTAL_COMBINED' | 'CONSULTATION_FIRST' | 'INSTAY_FIRST';
type DetailFlowTab = 'BOTH_FLOWS' | 'CONSULTATION_ONLY' | 'INSTAY_ONLY';

function formatViDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatViShortDate(ymd?: string | null): string {
  if (!ymd) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
    const [y, m, d] = ymd.split('-');
    return `${d}/${m}/${y}`;
  }
  return ymd;
}

export default function StaffPerformanceManagementPage() {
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

  const [activePeriodTab, setActivePeriodTab] = useState<TeamPeriodTab>('CURRENT_MONTH');
  const [sortBy, setSortBy] = useState<LeaderboardSortBy>('TOTAL_COMBINED');
  const [selectedStaffFilterId, setSelectedStaffFilterId] = useState<string>('ALL');
  const [detailFlowTab, setDetailFlowTab] = useState<DetailFlowTab>('BOTH_FLOWS');
  const [searchKeyword, setSearchKeyword] = useState<string>('');

  const [teamData, setTeamData] = useState<HotelTeamStaffPerformanceResponse | null>(null);
  const [loadingHotels, setLoadingHotels] = useState<boolean>(true);
  const [loadingTeam, setLoadingTeam] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Chặn nghiêm ngặt Nhân viên lễ tân truy cập trang hiệu suất toàn đội ngũ -> chuyển thẳng về trang Profile cá nhân của chính họ
  useEffect(() => {
    if (isAuthLoading) return;
    if (isReceptionist || (!isAdmin && !isHotelManager)) {
      router.replace('/profile');
    }
  }, [isAuthLoading, isReceptionist, isAdmin, isHotelManager, router]);

  // 1. Nạp danh sách khách sạn thuộc thẩm quyền Quản lý / Admin
  useEffect(() => {
    if (isAuthLoading || (!isAdmin && !isHotelManager)) return;
    let active = true;
    void Promise.resolve().then(async () => {
      try {
        setLoadingHotels(true);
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
          setLoadingTeam(false);
        }
      } catch (err: unknown) {
        if (!active) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Không thể tải danh sách khách sạn thuộc thẩm quyền quản lý.',
        );
        setLoadingTeam(false);
      } finally {
        if (active) setLoadingHotels(false);
      }
    });
    return () => {
      active = false;
    };
  }, [isAuthLoading, isAdmin, isHotelManager, managedHotelIds]);

  // 2. Nạp dữ liệu thống kê hiệu suất toàn bộ nhân viên của khách sạn đang chọn
  const fetchTeamPerformance = useCallback(async () => {
    if (!selectedHotelId) return;
    try {
      setLoadingTeam(true);
      setErrorMsg(null);
      const res = await analyticsApi.getHotelTeamStaffPerformance({
        hotelId: selectedHotelId,
        month: selectedMonth,
        year: selectedYear,
      });
      setTeamData(res);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Không thể tải dữ liệu hiệu suất làm việc của đội ngũ nhân viên.',
      );
    } finally {
      setLoadingTeam(false);
    }
  }, [selectedHotelId, selectedMonth, selectedYear]);

  useEffect(() => {
    if (!selectedHotelId) return;
    let active = true;
    void Promise.resolve().then(async () => {
      if (active) {
        await fetchTeamPerformance();
      }
    });
    return () => {
      active = false;
    };
  }, [selectedHotelId, fetchTeamPerformance]);

  const activeMonthStats = useMemo(() => {
    if (!teamData) return null;
    return activePeriodTab === 'PREVIOUS_MONTH' ? teamData.previousMonth : teamData.currentMonth;
  }, [teamData, activePeriodTab]);

  // Sắp xếp danh sách toàn bộ nhân viên ưu tiên người nhiều nhất lên đầu, người càng ít càng xếp về cuối
  const sortedLeaderboard = useMemo(() => {
    const base = activeMonthStats?.staffLeaderboard || [];
    const cloned = [...base];
    cloned.sort((a: TeamStaffRankingRow, b: TeamStaffRankingRow) => {
      if (sortBy === 'CONSULTATION_FIRST') {
        if (b.consultationOrdersCount !== a.consultationOrdersCount) {
          return b.consultationOrdersCount - a.consultationOrdersCount;
        }
        return b.inStayServedOrdersCount - a.inStayServedOrdersCount;
      }
      if (sortBy === 'INSTAY_FIRST') {
        if (b.inStayServedOrdersCount !== a.inStayServedOrdersCount) {
          return b.inStayServedOrdersCount - a.inStayServedOrdersCount;
        }
        return b.consultationOrdersCount - a.consultationOrdersCount;
      }
      if (b.totalCombinedCasesCount !== a.totalCombinedCasesCount) {
        return b.totalCombinedCasesCount - a.totalCombinedCasesCount;
      }
      return b.inStayServedOrdersCount - a.inStayServedOrdersCount;
    });
    return cloned;
  }, [activeMonthStats, sortBy]);

  const maxCombinedCases = useMemo(() => {
    if (sortedLeaderboard.length === 0) return 1;
    return Math.max(1, ...sortedLeaderboard.map((r) => r.totalCombinedCasesCount));
  }, [sortedLeaderboard]);

  const filteredConsultationLogs = useMemo(() => {
    const list = activeMonthStats?.consultationLogs || [];
    const kw = searchKeyword.trim().toLowerCase();
    return list.filter((item) => {
      if (selectedStaffFilterId !== 'ALL' && item.consultantStaffId !== selectedStaffFilterId) {
        return false;
      }
      if (!kw) return true;
      return (
        item.bookingCode.toLowerCase().includes(kw) ||
        item.consultantStaffName.toLowerCase().includes(kw) ||
        item.customerName.toLowerCase().includes(kw) ||
        item.ticketCodes.some((t) => t.toLowerCase().includes(kw))
      );
    });
  }, [activeMonthStats, selectedStaffFilterId, searchKeyword]);

  const filteredInStayLogs = useMemo(() => {
    const list = activeMonthStats?.inStayServingLogs || [];
    const kw = searchKeyword.trim().toLowerCase();
    return list.filter((item) => {
      if (selectedStaffFilterId !== 'ALL' && item.servingStaffId !== selectedStaffFilterId) {
        return false;
      }
      if (!kw) return true;
      return (
        item.bookingCode.toLowerCase().includes(kw) ||
        item.servingStaffName.toLowerCase().includes(kw) ||
        item.customerName.toLowerCase().includes(kw) ||
        item.ticketCodes.some((t) => t.toLowerCase().includes(kw)) ||
        (item.initialConsultantStaffName || '').toLowerCase().includes(kw)
      );
    });
  }, [activeMonthStats, selectedStaffFilterId, searchKeyword]);

  const months = useMemo(() => Array.from({ length: 12 }, (_, idx) => idx + 1), []);
  const years = useMemo(() => [currentYear - 1, currentYear, currentYear + 1], [currentYear]);

  if (!isAuthLoading && (isReceptionist || (!isAdmin && !isHotelManager))) {
    return null;
  }

  const isBusy = loadingHotels || loadingTeam;

  return (
    <div className="space-y-6 pb-10">
      <Breadcrumb
        pageTitle={
          teamData?.hotel.name
            ? `Hiệu suất làm việc nhân viên — ${teamData.hotel.name}`
            : 'Thống kê hiệu suất làm việc nhân viên'
        }
        description="Trung tâm giám sát toàn diện khối lượng ca Hỗ trợ tư vấn đặt phòng & ca Phục vụ khách lưu trú của toàn bộ nhân sự (dành riêng cho Quản lý khách sạn & Quản trị viên)."
        items={[
          { label: isAdmin ? 'Quản trị hệ thống' : 'Chủ / Quản lý khách sạn' },
          { label: 'Thống kê hiệu suất nhân viên' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/hotel-statistics"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 h-9 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <BarChart3 className="h-3.5 w-3.5 text-brand-600" />
              <span>6 Biểu đồ khách sạn</span>
            </Link>

            {accessibleHotels.length > 1 && (
              <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 h-9 text-xs">
                <Building2 className="h-3.5 w-3.5 text-brand-600 shrink-0" />
                <select
                  aria-label="Chọn khách sạn quản lý"
                  value={selectedHotelId}
                  onChange={(e) => {
                    setSelectedHotelId(e.target.value);
                    setSelectedStaffFilterId('ALL');
                  }}
                  className="bg-transparent font-semibold text-slate-900 dark:text-slate-100 outline-none cursor-pointer max-w-[220px]"
                >
                  {accessibleHotels.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} (#{h.id})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 h-9 text-xs tabular-nums">
              <Filter className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <select
                aria-label="Chọn tháng xem hiệu suất nhân viên"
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
              <span className="text-slate-300">/</span>
              <select
                aria-label="Chọn năm xem hiệu suất nhân viên"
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

            <Button
              size="sm"
              variant="outline"
              onClick={() => void fetchTeamPerformance()}
              disabled={isBusy || !selectedHotelId}
              leftIcon={<RefreshCw className={cn('h-3.5 w-3.5', isBusy && 'animate-spin')} />}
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
          <ShieldAlert className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" />
          <div>
            <p className="font-bold">Thông báo nạp dữ liệu</p>
            <p className="mt-0.5">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* 4 Thẻ KPI tổng quan đội ngũ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Tổng nhân sự cơ sở</span>
            <Users className="h-4.5 w-4.5 text-brand-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {activeMonthStats?.totalStaffCount ?? 0}{' '}
            <span className="text-xs font-semibold text-slate-500">nhân viên</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Có phát sinh ca trong kỳ:{' '}
            <strong>{activeMonthStats?.activeParticipatingStaffCount ?? 0} người</strong>
          </p>
        </div>

        <div className="rounded-xl border border-sky-200/80 dark:border-sky-800/50 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Tổng ca Hỗ trợ tư vấn</span>
            <Headset className="h-4.5 w-4.5 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-sky-700 dark:text-sky-300">
            {activeMonthStats?.totalConsultationCasesCount ?? 0}{' '}
            <span className="text-xs font-semibold text-slate-500">ca đặt phòng</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Tháng trước ({teamData?.previousMonth.periodLabel || '—'}):{' '}
            <strong>{teamData?.previousMonth.totalConsultationCasesCount ?? 0} ca</strong>
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-800/50 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Tổng ca Phục vụ lưu trú</span>
            <ConciergeBell className="h-4.5 w-4.5 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {activeMonthStats?.totalInStayServingCasesCount ?? 0}{' '}
            <span className="text-xs font-semibold text-slate-500">hóa đơn lưu trú</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Tháng trước ({teamData?.previousMonth.periodLabel || '—'}):{' '}
            <strong>{teamData?.previousMonth.totalInStayServingCasesCount ?? 0} ca</strong>
          </p>
        </div>

        <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-800/50 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Ca hỗ trợ thay đồng nghiệp</span>
            <ArrowRightLeft className="h-4.5 w-4.5 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-indigo-700 dark:text-indigo-300">
            {activeMonthStats?.totalHandoverStayCasesCount ?? 0}{' '}
            <span className="text-xs font-semibold text-slate-500">ca chuyển giao</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            NV A tư vấn đặt phòng → NV B làm Check-in & phục vụ lưu trú
          </p>
        </div>
      </div>

      {/* ========================================================================
          KHU VỰC THỐNG NHẤT TOÀN ĐỘI NGŨ (MASTER-DETAIL HYBRID TABLE + VISUAL BAR + CHI TIẾT HÓA ĐƠN)
          ======================================================================== */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden">
        {/* Thanh điều khiển chung cho cả Khu vực Tổng hợp & Chi tiết */}
        <div className="border-b border-slate-200 dark:border-slate-800 px-6 py-4 space-y-3 bg-slate-50/70 dark:bg-slate-800/40">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Khu vực tổng hợp & đối chiếu chi tiết toàn bộ nhân viên
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Hàng trên xếp hạng <strong>toàn bộ nhân sự từ nhiều ca nhất xuống ít ca nhất</strong>{' '}
                kèm thanh tỷ trọng trực quan; hàng dưới tra cứu chi tiết từng hóa đơn tư vấn và hóa đơn phục vụ lưu trú (nhấn vào một nhân viên để lọc nhanh).
              </p>
            </div>

            {/* Tab Badges Tháng hiện tại vs Tháng trước */}
            <div
              role="tablist"
              aria-label="Chọn tháng đối chiếu toàn đội ngũ"
              className="inline-flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1 shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activePeriodTab === 'CURRENT_MONTH'}
                onClick={() => setActivePeriodTab('CURRENT_MONTH')}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer tabular-nums',
                  activePeriodTab === 'CURRENT_MONTH'
                    ? 'bg-brand-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300',
                )}
              >
                Tháng hiện tại ({teamData?.currentMonth.periodLabel || '—'})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activePeriodTab === 'PREVIOUS_MONTH'}
                onClick={() => setActivePeriodTab('PREVIOUS_MONTH')}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer tabular-nums',
                  activePeriodTab === 'PREVIOUS_MONTH'
                    ? 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300',
                )}
              >
                Tháng trước ({teamData?.previousMonth.periodLabel || '—'})
              </button>
            </div>
          </div>

          {/* Bộ tiêu chí ưu tiên sắp xếp từ Cao -> Thấp */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-500 font-medium">Ưu tiên xếp từ cao về thấp theo:</span>
              {(
                [
                  { id: 'TOTAL_COMBINED', label: 'Tổng ca (Tư vấn + Phục vụ)' },
                  { id: 'CONSULTATION_FIRST', label: 'Số ca Hỗ trợ tư vấn' },
                  { id: 'INSTAY_FIRST', label: 'Số ca Phục vụ lưu trú' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSortBy(opt.id)}
                  className={cn(
                    'rounded-lg px-2.5 py-1 font-semibold border transition-colors cursor-pointer',
                    sortBy === opt.id
                      ? 'bg-white dark:bg-slate-900 border-brand-500 text-brand-700 dark:text-brand-300 shadow-2xs'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {selectedStaffFilterId !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedStaffFilterId('ALL')}
                className="inline-flex items-center gap-1 rounded-lg bg-brand-50 dark:bg-brand-950/50 border border-brand-200 dark:border-brand-800 px-2.5 py-1 font-semibold text-brand-700 dark:text-brand-300 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Đang lọc 1 nhân sự — Nhấn để xem tất cả</span>
              </button>
            )}
          </div>
        </div>

        {/* PHẦN TRÊN: BẢNG XẾP HẠNG TOÀN BỘ NHÂN VIÊN (CAO NHẤT -> ÍT NHẤT) KÈM THANH TỶ TRỌNG TRỰC QUAN */}
        <div className="border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
          {isBusy ? (
            <div className="p-6 space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-12 w-full rounded-lg ops-skeleton" />
              ))}
            </div>
          ) : sortedLeaderboard.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Chưa có nhân viên nào được phân công tại khách sạn này.
            </div>
          ) : (
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3 w-14">Hạng</th>
                  <th className="px-4 py-3">Nhân viên</th>
                  <th className="px-3 py-3 text-center">Ca tư vấn đặt phòng</th>
                  <th className="px-3 py-3 text-center">Ca phục vụ lưu trú</th>
                  <th className="px-3 py-3 text-center">Nhận hỗ trợ thay ca</th>
                  <th className="px-4 py-3 min-w-[210px]">Tổng khối lượng & Tỷ trọng</th>
                  <th className="px-4 py-3 text-right">Tra cứu chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {sortedLeaderboard.map((staff, index) => {
                  const isSelected = selectedStaffFilterId === staff.staffUserId;
                  const consultWidthPct =
                    maxCombinedCases > 0
                      ? Math.round((staff.consultationOrdersCount / maxCombinedCases) * 100)
                      : 0;
                  const serveWidthPct =
                    maxCombinedCases > 0
                      ? Math.round((staff.inStayServedOrdersCount / maxCombinedCases) * 100)
                      : 0;

                  return (
                    <tr
                      key={staff.staffUserId}
                      onClick={() =>
                        setSelectedStaffFilterId(isSelected ? 'ALL' : staff.staffUserId)
                      }
                      className={cn(
                        'transition-colors cursor-pointer',
                        isSelected
                          ? 'bg-brand-50/70 dark:bg-brand-950/30'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40',
                      )}
                    >
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold',
                            index === 0
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                              : index <= 2
                                ? 'bg-brand-100 text-brand-800 dark:bg-brand-500/20 dark:text-brand-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
                          )}
                        >
                          {index + 1}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {staff.fullName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {staff.email} • {staff.activeWorkingDaysCount} ngày hoạt động
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span className="inline-flex items-center rounded-lg bg-sky-50 dark:bg-sky-950/40 px-2.5 py-1 font-bold text-sky-700 dark:text-sky-300">
                          {staff.consultationOrdersCount} ca
                        </span>
                        {activePeriodTab === 'CURRENT_MONTH' && (
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            Kỳ trước: {staff.previousMonthConsultationCount}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span className="inline-flex items-center rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 font-bold text-emerald-700 dark:text-emerald-400">
                          {staff.inStayServedOrdersCount} ca
                        </span>
                        {activePeriodTab === 'CURRENT_MONTH' && (
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            Kỳ trước: {staff.previousMonthInStayServedCount}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        {staff.handoverAssistedOrdersCount > 0 ? (
                          <Badge variant="brand" size="sm">
                            +{staff.handoverAssistedOrdersCount} ca thay
                          </Badge>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            {staff.totalCombinedCasesCount} tổng ca
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {staff.workloadSharePercent}% toàn đội
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                          <div
                            className="h-full bg-sky-500 transition-all"
                            style={{ width: `${consultWidthPct}%` }}
                            title={`Tư vấn: ${staff.consultationOrdersCount} ca`}
                          />
                          <div
                            className="h-full bg-emerald-500 transition-all"
                            style={{ width: `${serveWidthPct}%` }}
                            title={`Phục vụ lưu trú: ${staff.inStayServedOrdersCount} ca`}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-semibold border',
                            isSelected
                              ? 'bg-brand-600 text-white border-brand-600'
                              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700',
                          )}
                        >
                          {isSelected ? 'Đang xem' : 'Lọc hóa đơn'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* PHẦN DƯỚI TRONG CÙNG KHU VỰC: NHẬT KÝ ĐỐI CHIẾU CHI TIẾT TỪNG CA TƯ VẤN & TỪNG CA PHỤC VỤ LƯU TRÚ */}
        <div className="p-6 space-y-4 bg-slate-50/30 dark:bg-slate-950/20">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  {
                    id: 'BOTH_FLOWS',
                    label: `Song song cả 2 luồng (${filteredConsultationLogs.length + filteredInStayLogs.length})`,
                  },
                  {
                    id: 'CONSULTATION_ONLY',
                    label: `Chỉ ca Hỗ trợ tư vấn (${filteredConsultationLogs.length})`,
                  },
                  {
                    id: 'INSTAY_ONLY',
                    label: `Chỉ ca Phục vụ lưu trú (${filteredInStayLogs.length})`,
                  },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDetailFlowTab(t.id)}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer tabular-nums',
                    detailFlowTab === t.id
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300',
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Lọc nhật ký theo nhân viên"
                value={selectedStaffFilterId}
                onChange={(e) => setSelectedStaffFilterId(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none"
              >
                <option value="ALL">Tất cả nhân viên ({sortedLeaderboard.length})</option>
                {sortedLeaderboard.map((s) => (
                  <option key={s.staffUserId} value={s.staffUserId}>
                    {s.fullName} ({s.consultationOrdersCount} TV / {s.inStayServedOrdersCount} PV)
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  placeholder="Tìm mã đơn, vé VE004, tên NV, khách..."
                  className="h-9 w-60 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-8 pr-3 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-brand-500"
                />
              </div>
            </div>
          </div>

          <div
            className={cn(
              'grid gap-5 items-start',
              detailFlowTab === 'BOTH_FLOWS' ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1',
            )}
          >
            {(detailFlowTab === 'BOTH_FLOWS' || detailFlowTab === 'CONSULTATION_ONLY') && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="bg-sky-50/70 dark:bg-sky-950/30 px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Headset className="h-4 w-4 text-sky-600" />
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                      Chi tiết ca Hỗ trợ tư vấn đặt phòng ({activeMonthStats?.periodLabel || '—'})
                    </h3>
                  </div>
                  <Badge variant="info" size="sm">
                    {filteredConsultationLogs.length} ca
                  </Badge>
                </div>

                <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs tabular-nums">
                  {filteredConsultationLogs.length === 0 ? (
                    <div className="p-6 text-center text-slate-400">
                      Không có ca hỗ trợ tư vấn đặt phòng nào khớp bộ lọc hiện tại.
                    </div>
                  ) : (
                    filteredConsultationLogs.map((c) => (
                      <div
                        key={`team-consult-${c.consultantStaffId}-${c.bookingId}`}
                        className="p-3.5 space-y-1.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-md bg-sky-100 dark:bg-sky-950/70 px-2 py-0.5 font-bold text-sky-800 dark:text-sky-300">
                              NV tư vấn: {c.consultantStaffName}
                            </span>
                            <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                              #{c.bookingCode}
                            </span>
                            {c.ticketCodes.length > 0 && (
                              <span className="text-[11px] text-slate-500">
                                ({c.ticketCodes.join(', ')})
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-500">
                            {formatViDateTime(c.consultedAt)}
                          </span>
                        </div>

                        <p className="text-slate-600 dark:text-slate-300">
                          Khách: <strong>{c.customerName}</strong> • {c.roomSummary} •{' '}
                          <strong>{formatCurrency(c.estimatedTotalVnd)}</strong>
                        </p>

                        {c.wasHandedOverForStay && c.inStayServedByStaffNames.length > 0 && (
                          <div className="inline-flex items-center gap-1 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                            <ArrowRightLeft className="h-3 w-3" />
                            <span>
                              Khi khách lưu trú đã chuyển sang phục vụ bởi:{' '}
                              <strong>{c.inStayServedByStaffNames.join(', ')}</strong>
                            </span>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {(detailFlowTab === 'BOTH_FLOWS' || detailFlowTab === 'INSTAY_ONLY') && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ConciergeBell className="h-4 w-4 text-emerald-600" />
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                      Chi tiết ca Phục vụ khách lưu trú ({activeMonthStats?.periodLabel || '—'})
                    </h3>
                  </div>
                  <Badge variant="success" size="sm">
                    {filteredInStayLogs.length} ca
                  </Badge>
                </div>

                <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs tabular-nums">
                  {filteredInStayLogs.length === 0 ? (
                    <div className="p-6 text-center text-slate-400">
                      Không có ca phục vụ khách lưu trú nào khớp bộ lọc hiện tại.
                    </div>
                  ) : (
                    filteredInStayLogs.map((s) => (
                      <div
                        key={`team-serve-${s.servingStaffId}-${s.bookingId}`}
                        className="p-3.5 space-y-1.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-md bg-emerald-100 dark:bg-emerald-950/70 px-2 py-0.5 font-bold text-emerald-800 dark:text-emerald-300">
                              NV phục vụ: {s.servingStaffName}
                            </span>
                            <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                              #{s.bookingCode}
                            </span>
                            {s.ticketCodes.length > 0 && (
                              <span className="text-[11px] text-slate-500">
                                ({s.ticketCodes.join(', ')})
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-500">
                            Ngày phục vụ: <strong>{formatViShortDate(s.servedLocalDate)}</strong>
                          </span>
                        </div>

                        <p className="text-slate-600 dark:text-slate-300">
                          Khách: <strong>{s.customerName}</strong> • {s.roomSummary} •{' '}
                          <strong>{formatCurrency(s.estimatedTotalVnd)}</strong>
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          {s.performedActions.map((act) => (
                            <span
                              key={act}
                              className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] text-slate-700 dark:text-slate-300"
                            >
                              {act}
                            </span>
                          ))}
                          {s.isHandoverFromAnotherConsultant &&
                            s.initialConsultantStaffName && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/60 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                                <ArrowRightLeft className="h-3 w-3" />
                                Phục vụ thay ca tư vấn của {s.initialConsultantStaffName}
                              </span>
                            )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ========================================================================
          NGAY BÊN DƯỚI (1 HÀNG NGANG 2 BIỂU ĐỒ):
          BIỂU ĐỒ TOP 7 NHÂN VIÊN TƯ VẤN ĐẶT PHÒNG & BIỂU ĐỒ TOP 7 NHÂN VIÊN PHỤC VỤ LƯU TRÚ
          ======================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
        <TopSevenConsultationStaffChartCard data={teamData} loading={isBusy} />
        <TopSevenInStayServingStaffChartCard data={teamData} loading={isBusy} />
      </div>
    </div>
  );
}
