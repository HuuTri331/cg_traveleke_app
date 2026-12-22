'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip as ChartJsTooltip,
  Legend as ChartJsLegend,
  CategoryScale,
  LinearScale,
  BarElement,
} from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import type { ChartOptions } from 'chart.js';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend as RechartsLegend,
} from 'recharts';
import {
  Zap,
  Headset,
  ConciergeBell,
  Calendar,
  Building2,
  RefreshCw,
  Lock,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  BarChart3,
  PieChart as PieChartIcon,
  ArrowRightLeft,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  analyticsApi,
  type PersonalStaffPerformanceResponse,
} from '@/services/api/analytics.api';
import { formatCurrency, cn } from '@/lib/utils';

ChartJS.register(
  ArcElement,
  ChartJsTooltip,
  ChartJsLegend,
  CategoryScale,
  LinearScale,
  BarElement,
);

type PersonalPeriodTab = 'CURRENT_MONTH' | 'PREVIOUS_MONTH' | 'COMPARE_BOTH';
type PersonalChartMode = 'DAILY_BAR' | 'DOUGHNUT';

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

export function PersonalStaffPerformanceSection() {
  const now = useMemo(() => new Date(), []);
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const [selectedHotelId, setSelectedHotelId] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<number>(currentMonth);
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [activePeriodTab, setActivePeriodTab] = useState<PersonalPeriodTab>('CURRENT_MONTH');
  const [chartMode, setChartMode] = useState<PersonalChartMode>('DAILY_BAR');

  const [perfData, setPerfData] = useState<PersonalStaffPerformanceResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchMyPerformance = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await analyticsApi.getMyPersonalStaffPerformance({
        hotelId: selectedHotelId || undefined,
        month: selectedMonth,
        year: selectedYear,
      });
      setPerfData(res);
      if (!selectedHotelId && res.selectedHotel?.id) {
        setSelectedHotelId(res.selectedHotel.id);
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Không thể tải dữ liệu thống kê hiệu suất cá nhân.',
      );
    } finally {
      setLoading(false);
    }
  }, [selectedHotelId, selectedMonth, selectedYear]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(async () => {
      if (active) {
        await fetchMyPerformance();
      }
    });
    return () => {
      active = false;
    };
  }, [fetchMyPerformance]);

  const activeMonthStats = useMemo(() => {
    if (!perfData) return null;
    return activePeriodTab === 'PREVIOUS_MONTH' ? perfData.previousMonth : perfData.currentMonth;
  }, [perfData, activePeriodTab]);

  const twoMonthsCompareRows = useMemo(() => {
    if (!perfData) return [];
    return [
      {
        metric: 'Tư vấn đặt phòng',
        previousCount: perfData.previousMonth.consultationOrdersCount,
        currentCount: perfData.currentMonth.consultationOrdersCount,
      },
      {
        metric: 'Phục vụ kỳ lưu trú',
        previousCount: perfData.previousMonth.inStayServedOrdersCount,
        currentCount: perfData.currentMonth.inStayServedOrdersCount,
      },
      {
        metric: 'Ngày hoạt động',
        previousCount: perfData.previousMonth.activeWorkingDaysCount,
        currentCount: perfData.currentMonth.activeWorkingDaysCount,
      },
    ];
  }, [perfData]);

  const doughnutData = useMemo(
    () => ({
      labels: ['Ca hỗ trợ tư vấn đặt phòng', 'Ca phục vụ hóa đơn trong kỳ lưu trú'],
      datasets: [
        {
          data: [
            activeMonthStats?.consultationOrdersCount ?? 0,
            activeMonthStats?.inStayServedOrdersCount ?? 0,
          ],
          backgroundColor: ['#0284C7', '#059669'],
          borderColor: '#ffffff',
          borderWidth: 2,
          hoverOffset: 8,
        },
      ],
    }),
    [activeMonthStats],
  );

  const doughnutOptions: ChartOptions<'doughnut'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      cutout: '62%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: { boxWidth: 12, padding: 12, font: { size: 11 } },
        },
      },
    }),
    [],
  );

  const months = useMemo(() => Array.from({ length: 12 }, (_, idx) => idx + 1), []);
  const years = useMemo(() => [currentYear - 1, currentYear, currentYear + 1], [currentYear]);

  const consultDelta = perfData?.comparisonSummary.consultationDelta ?? 0;
  const stayDelta = perfData?.comparisonSummary.inStayServingDelta ?? 0;

  return (
    <section
      id="my-performance"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden"
    >
      {/* Header của hàng Thống kê hiệu suất & năng lượng cá nhân */}
      <div className="border-b border-slate-200 dark:border-slate-800 px-6 py-4 space-y-3 bg-slate-50/60 dark:bg-slate-800/40">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600 text-[#E8A700]">
                <Zap className="h-4 w-4" />
              </span>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Thống kê hiệu suất & năng lượng làm việc cá nhân
              </h2>
              <Badge variant="brand" size="sm">
                <Lock className="h-3 w-3 mr-1 inline" />
                Chỉ riêng tài khoản của bạn
              </Badge>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Ghi nhận minh bạch từng ngày bạn{' '}
              <strong className="text-slate-700 dark:text-slate-200">
                hỗ trợ tư vấn đơn đặt phòng
              </strong>{' '}
              và{' '}
              <strong className="text-slate-700 dark:text-slate-200">
                phục vụ hóa đơn khách trong kỳ lưu trú
              </strong>{' '}
              ở Tháng hiện tại và Tháng trước (tách biệt hoàn toàn dữ liệu cá nhân, không ai xem chéo được của đồng nghiệp khác).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(perfData?.hotels || []).length > 1 && (
              <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 h-8 text-xs">
                <Building2 className="h-3.5 w-3.5 text-brand-600" />
                <select
                  aria-label="Chọn cơ sở khách sạn làm việc"
                  value={selectedHotelId}
                  onChange={(e) => setSelectedHotelId(e.target.value)}
                  className="bg-transparent font-semibold text-slate-800 dark:text-slate-100 outline-none cursor-pointer"
                >
                  {(perfData?.hotels || []).map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 h-8 text-xs tabular-nums">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <select
                aria-label="Chọn tháng xem hiệu suất cá nhân"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="bg-transparent font-semibold text-slate-800 dark:text-slate-100 outline-none cursor-pointer"
              >
                {months.map((m) => (
                  <option key={m} value={m}>
                    Tháng {String(m).padStart(2, '0')}
                  </option>
                ))}
              </select>
              <span className="text-slate-300">/</span>
              <select
                aria-label="Chọn năm xem hiệu suất cá nhân"
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="bg-transparent font-semibold text-slate-800 dark:text-slate-100 outline-none cursor-pointer"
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
              onClick={() => void fetchMyPerformance()}
              disabled={loading}
              leftIcon={<RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />}
            >
              Tải lại
            </Button>
          </div>
        </div>

        {/* Tab Badges chuyển đổi giữa Tháng hiện tại, Tháng trước và Đối chiếu 2 tháng */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div
            role="tablist"
            aria-label="Chọn kỳ xem hiệu suất làm việc cá nhân"
            className="inline-flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activePeriodTab === 'CURRENT_MONTH'}
              onClick={() => setActivePeriodTab('CURRENT_MONTH')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer tabular-nums',
                activePeriodTab === 'CURRENT_MONTH'
                  ? 'bg-brand-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white',
              )}
            >
              <span>Tháng hiện tại</span>
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                  activePeriodTab === 'CURRENT_MONTH'
                    ? 'bg-white/20 text-white'
                    : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200',
                )}
              >
                {perfData?.currentMonth.periodLabel || '—'} •{' '}
                {perfData?.currentMonth.consultationOrdersCount ?? 0} tư vấn /{' '}
                {perfData?.currentMonth.inStayServedOrdersCount ?? 0} phục vụ
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activePeriodTab === 'PREVIOUS_MONTH'}
              onClick={() => setActivePeriodTab('PREVIOUS_MONTH')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer tabular-nums',
                activePeriodTab === 'PREVIOUS_MONTH'
                  ? 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white',
              )}
            >
              <span>Tháng trước</span>
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                  activePeriodTab === 'PREVIOUS_MONTH'
                    ? 'bg-white/20 dark:bg-slate-900/15 text-current'
                    : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200',
                )}
              >
                {perfData?.previousMonth.periodLabel || '—'} •{' '}
                {perfData?.previousMonth.consultationOrdersCount ?? 0} tư vấn /{' '}
                {perfData?.previousMonth.inStayServedOrdersCount ?? 0} phục vụ
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activePeriodTab === 'COMPARE_BOTH'}
              onClick={() => setActivePeriodTab('COMPARE_BOTH')}
              className={cn(
                'inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                activePeriodTab === 'COMPARE_BOTH'
                  ? 'bg-sky-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white',
              )}
            >
              So sánh 2 tháng
            </button>
          </div>

          {activePeriodTab !== 'COMPARE_BOTH' && (
            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setChartMode('DAILY_BAR')}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer',
                  chartMode === 'DAILY_BAR'
                    ? 'bg-brand-50 dark:bg-brand-500/20 text-brand-700 dark:text-brand-300 font-semibold'
                    : 'text-slate-500',
                )}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                <span>Nhịp độ theo ngày</span>
              </button>
              <button
                type="button"
                onClick={() => setChartMode('DOUGHNUT')}
                className={cn(
                  'inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer',
                  chartMode === 'DOUGHNUT'
                    ? 'bg-brand-50 dark:bg-brand-500/20 text-brand-700 dark:text-brand-300 font-semibold'
                    : 'text-slate-500',
                )}
              >
                <PieChartIcon className="h-3.5 w-3.5" />
                <span>Tỷ trọng ca</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="p-6 space-y-6">
        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* 3 Thẻ tổng kết hiệu suất & năng lượng làm việc cá nhân */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 tabular-nums">
          <div className="rounded-xl border border-sky-200/80 dark:border-sky-800/50 bg-sky-50/40 dark:bg-sky-950/20 p-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-800 dark:text-sky-300">
                <Headset className="h-4 w-4" />
                Đơn hỗ trợ tư vấn đặt phòng
              </span>
              {consultDelta > 0 ? (
                <span className="inline-flex items-center text-xs font-bold text-emerald-600">
                  <ArrowUpRight className="h-3.5 w-3.5" />+{consultDelta}
                </span>
              ) : consultDelta < 0 ? (
                <span className="inline-flex items-center text-xs font-bold text-rose-600">
                  <ArrowDownRight className="h-3.5 w-3.5" />
                  {consultDelta}
                </span>
              ) : (
                <span className="inline-flex items-center text-xs text-slate-400">
                  <Minus className="h-3 w-3" />0
                </span>
              )}
            </div>
            {loading ? (
              <div className="mt-2 h-8 w-24 rounded ops-skeleton" />
            ) : (
              <div className="mt-2 text-2xl font-bold text-sky-700 dark:text-sky-300">
                {activeMonthStats?.consultationOrdersCount ?? 0}{' '}
                <span className="text-xs font-semibold text-slate-500">đơn đặt phòng</span>
              </div>
            )}
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Tháng trước ({perfData?.previousMonth.periodLabel || '—'}):{' '}
              <strong>{perfData?.previousMonth.consultationOrdersCount ?? 0} đơn</strong>
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-800/50 bg-emerald-50/40 dark:bg-emerald-950/20 p-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                <ConciergeBell className="h-4 w-4" />
                Đơn phục vụ trong kỳ lưu trú
              </span>
              {stayDelta > 0 ? (
                <span className="inline-flex items-center text-xs font-bold text-emerald-600">
                  <ArrowUpRight className="h-3.5 w-3.5" />+{stayDelta}
                </span>
              ) : stayDelta < 0 ? (
                <span className="inline-flex items-center text-xs font-bold text-rose-600">
                  <ArrowDownRight className="h-3.5 w-3.5" />
                  {stayDelta}
                </span>
              ) : (
                <span className="inline-flex items-center text-xs text-slate-400">
                  <Minus className="h-3 w-3" />0
                </span>
              )}
            </div>
            {loading ? (
              <div className="mt-2 h-8 w-24 rounded ops-skeleton" />
            ) : (
              <div className="mt-2 text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                {activeMonthStats?.inStayServedOrdersCount ?? 0}{' '}
                <span className="text-xs font-semibold text-slate-500">hóa đơn lưu trú</span>
              </div>
            )}
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Tháng trước: <strong>{perfData?.previousMonth.inStayServedOrdersCount ?? 0} đơn</strong>{' '}
              • Hỗ trợ thay ca: <strong>{activeMonthStats?.handoverAssistedOrdersCount ?? 0} đơn</strong>
            </p>
          </div>

          <div className="rounded-xl border border-amber-200/80 dark:border-amber-800/50 bg-amber-50/40 dark:bg-amber-950/20 p-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                <Zap className="h-4 w-4" />
                Năng lượng & nhịp độ làm việc
              </span>
              <Badge variant="warning" size="sm">
                {activeMonthStats?.activeWorkingDaysCount ?? 0} ngày hoạt động
              </Badge>
            </div>
            {loading ? (
              <div className="mt-2 h-8 w-28 rounded ops-skeleton" />
            ) : (
              <div className="mt-2 text-2xl font-bold text-amber-700 dark:text-amber-300">
                {activeMonthStats?.energyScore ?? 0}
                <span className="text-xs font-semibold text-slate-500"> / 100 điểm năng lượng</span>
              </div>
            )}
            <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300 font-medium">
              {activeMonthStats?.energyLevelLabel || '—'} ({activeMonthStats?.totalInStayActionsCount ?? 0}{' '}
              tác vụ lưu trú)
            </p>
          </div>
        </div>

        {/* Biểu đồ nhịp độ năng lượng làm việc theo ngày của riêng nhân viên */}
        <div className="h-[240px] w-full rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 p-3">
          {loading ? (
            <div className="h-full w-full rounded-lg ops-skeleton" />
          ) : activePeriodTab === 'COMPARE_BOTH' ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={twoMonthsCompareRows}
                margin={{ top: 10, right: 16, left: -12, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <RechartsTooltip />
                <RechartsLegend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="previousCount"
                  name={`Tháng trước (${perfData?.previousMonth.periodLabel || ''})`}
                  fill="#94A3B8"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={38}
                />
                <Bar
                  dataKey="currentCount"
                  name={`Tháng hiện tại (${perfData?.currentMonth.periodLabel || ''})`}
                  fill="#0284C7"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={38}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : chartMode === 'DOUGHNUT' ? (
            <Doughnut data={doughnutData} options={doughnutOptions} />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={activeMonthStats?.dailyTimeline || []}
                margin={{ top: 10, right: 12, left: -14, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="dayLabel" tick={{ fontSize: 10 }} minTickGap={12} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <RechartsTooltip />
                <RechartsLegend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="consultationOrdersCount"
                  name="Đơn hỗ trợ tư vấn đặt phòng"
                  stackId="personal"
                  fill="#0284C7"
                  radius={[0, 0, 0, 0]}
                  maxBarSize={20}
                />
                <Bar
                  dataKey="inStayServedOrdersCount"
                  name="Đơn phục vụ trong kỳ lưu trú"
                  stackId="personal"
                  fill="#059669"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={20}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* 2 Bảng chi tiết từng hóa đơn song song trên 1 hàng ngang: Tư vấn đặt phòng vs Phục vụ lưu trú */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
          {/* Bảng 1: Chi tiết từng đơn Hỗ trợ tư vấn đặt phòng */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="bg-sky-50/70 dark:bg-sky-950/30 px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Headset className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                  Chi tiết đơn hỗ trợ tư vấn ({activeMonthStats?.periodLabel || '—'})
                </h3>
              </div>
              <Badge variant="info" size="sm">
                {activeMonthStats?.consultationLogs.length ?? 0} đơn
              </Badge>
            </div>

            <div className="max-h-[340px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs tabular-nums">
              {(activeMonthStats?.consultationLogs || []).length === 0 ? (
                <div className="p-6 text-center text-slate-400">
                  Chưa phát sinh đơn hỗ trợ tư vấn đặt phòng nào trong kỳ này.
                </div>
              ) : (
                (activeMonthStats?.consultationLogs || []).map((item) => (
                  <div
                    key={`consult-${item.bookingId}`}
                    className="p-3.5 space-y-1.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-bold text-sky-700 dark:text-sky-300">
                          #{item.bookingCode}
                        </span>
                        {item.ticketCodes.length > 0 && (
                          <span className="text-[11px] text-slate-500">
                            ({item.ticketCodes.join(', ')})
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-medium text-slate-500">
                        Ngày tư vấn: <strong>{formatViDateTime(item.consultedAt)}</strong>
                      </span>
                    </div>

                    <p className="text-slate-700 dark:text-slate-200">
                      Khách: <strong>{item.customerName}</strong> • {item.roomSummary} •{' '}
                      <strong>{formatCurrency(item.estimatedTotalVnd)}</strong>
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <Badge variant="default" size="sm">
                        {item.bookingStatus}
                      </Badge>
                      {item.wasHandedOverForStay &&
                        item.inStayServedByStaffNames.length > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 px-2 py-0.5 text-[11px] text-amber-800 dark:text-amber-300">
                            <ArrowRightLeft className="h-3 w-3" />
                            Lưu trú phục vụ bởi: {item.inStayServedByStaffNames.join(', ')}
                          </span>
                        )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Bảng 2: Chi tiết từng hóa đơn Phục vụ trong kỳ lưu trú */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ConciergeBell className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                  Chi tiết hóa đơn phục vụ lưu trú ({activeMonthStats?.periodLabel || '—'})
                </h3>
              </div>
              <Badge variant="success" size="sm">
                {activeMonthStats?.inStayServingLogs.length ?? 0} đơn
              </Badge>
            </div>

            <div className="max-h-[340px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs tabular-nums">
              {(activeMonthStats?.inStayServingLogs || []).length === 0 ? (
                <div className="p-6 text-center text-slate-400">
                  Chưa phát sinh hóa đơn phục vụ trong kỳ lưu trú nào ở kỳ này.
                </div>
              ) : (
                (activeMonthStats?.inStayServingLogs || []).map((item) => (
                  <div
                    key={`serve-${item.bookingId}`}
                    className="p-3.5 space-y-1.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                          #{item.bookingCode}
                        </span>
                        {item.ticketCodes.length > 0 && (
                          <span className="text-[11px] text-slate-500">
                            ({item.ticketCodes.join(', ')})
                          </span>
                        )}
                        {item.allocatedRoomNumbers.length > 0 && (
                          <Badge variant="default" size="sm">
                            Phòng {item.allocatedRoomNumbers.join(', ')}
                          </Badge>
                        )}
                      </div>
                      <span className="text-[11px] font-medium text-slate-500">
                        Ngày phục vụ: <strong>{formatViShortDate(item.servedLocalDate)}</strong>
                      </span>
                    </div>

                    <p className="text-slate-700 dark:text-slate-200">
                      Khách: <strong>{item.customerName}</strong> • {item.roomSummary} •{' '}
                      <strong>{formatCurrency(item.estimatedTotalVnd)}</strong>
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {item.performedActions.map((act) => (
                        <span
                          key={act}
                          className="rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/60 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:text-emerald-300"
                        >
                          {act}
                        </span>
                      ))}
                      {item.isHandoverFromAnotherConsultant &&
                        item.initialConsultantStaffName && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/60 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                            <ArrowRightLeft className="h-3 w-3" />
                            Nhận phục vụ thay ca tư vấn của {item.initialConsultantStaffName}
                          </span>
                        )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
