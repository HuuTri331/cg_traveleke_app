'use client';

import React, { useState, useMemo } from 'react';
import { Doughnut, PolarArea, Bar as ChartJsBar } from 'react-chartjs-2';
import type { ChartOptions } from 'chart.js';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend as RechartsLegend,
} from 'recharts';
import {
  UserCheck,
  BarChart3,
  PieChart as PieChartIcon,
  Layers,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import type { HotelRoomBookingCustomersComparisonResponse } from '@/services/api/analytics.api';
import { formatCurrency, cn } from '@/lib/utils';

type PeriodTab = 'CURRENT_MONTH' | 'PREVIOUS_MONTH' | 'COMPARE_BOTH';
type BookingCustomersChartMode = 'DAILY_TIMELINE' | 'DOUGHNUT' | 'HORIZONTAL_BAR' | 'POLAR';

export interface MonthlyBookingCustomersChartCardProps {
  data: HotelRoomBookingCustomersComparisonResponse | null;
  loading: boolean;
}

export function MonthlyBookingCustomersChartCard({
  data,
  loading,
}: MonthlyBookingCustomersChartCardProps) {
  // Mặc định hiển thị Tháng hiện tại trước; có Tab Badge để click xem Tháng trước hoặc So sánh 2 tháng trên cùng biểu đồ
  const [activePeriodTab, setActivePeriodTab] = useState<PeriodTab>('CURRENT_MONTH');
  const [chartMode, setChartMode] = useState<BookingCustomersChartMode>('DAILY_TIMELINE');

  const activeMonthStats = useMemo(() => {
    if (!data) return null;
    return activePeriodTab === 'PREVIOUS_MONTH' ? data.previousMonth : data.currentMonth;
  }, [data, activePeriodTab]);

  const comparisonBarRows = useMemo(() => {
    if (!data) return [];
    return [
      {
        category: 'Tổng khách duy nhất',
        currentCount: data.currentMonth.totalUniqueBookingCustomers,
        previousCount: data.previousMonth.totalUniqueBookingCustomers,
      },
      {
        category: 'Đặt 1 phòng (1 lần)',
        currentCount: data.currentMonth.singleBookingSingleTypeCustomersCount,
        previousCount: data.previousMonth.singleBookingSingleTypeCustomersCount,
      },
      {
        category: 'Nhiều phòng / nhiều đơn (=1)',
        currentCount: data.currentMonth.multiTypeOrRepeatCustomersCount,
        previousCount: data.previousMonth.multiTypeOrRepeatCustomersCount,
      },
    ];
  }, [data]);

  const behaviorSlices = useMemo(
    () => activeMonthStats?.byBookingBehavior || [],
    [activeMonthStats],
  );

  const circleData = useMemo(
    () => ({
      labels: behaviorSlices.map((s) => s.label),
      datasets: [
        {
          label: 'Số khách đặt phòng duy nhất',
          data: behaviorSlices.map((s) => s.uniqueCustomersCount),
          backgroundColor: ['#4F46E5', '#0284C7'],
          borderColor: '#ffffff',
          borderWidth: 2,
          hoverOffset: 8,
        },
      ],
    }),
    [behaviorSlices],
  );

  const doughnutOptions: ChartOptions<'doughnut'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      cutout: '62%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: { boxWidth: 11, padding: 12, font: { size: 11 } },
        },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const val = Number(ctx.parsed || 0);
              const total = activeMonthStats?.totalUniqueBookingCustomers || 0;
              const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
              return ` ${ctx.label}: ${val} khách (${pct}%)`;
            },
          },
        },
      },
    }),
    [activeMonthStats],
  );

  const polarOptions: ChartOptions<'polarArea'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { boxWidth: 11, padding: 10, font: { size: 11 } },
        },
      },
      scales: {
        r: { ticks: { stepSize: 1, font: { size: 10 } } },
      },
    }),
    [],
  );

  const horizontalBarData = useMemo(
    () => ({
      labels: ['Đặt 1 phòng (1 lần)', 'Đặt nhiều phòng / nhiều đơn (vẫn tính = 1 khách)'],
      datasets: [
        {
          label: activeMonthStats?.periodLabel || 'Số khách duy nhất',
          data: [
            activeMonthStats?.singleBookingSingleTypeCustomersCount ?? 0,
            activeMonthStats?.multiTypeOrRepeatCustomersCount ?? 0,
          ],
          backgroundColor: ['#4F46E5', '#0284C7'],
          borderRadius: 6,
          barThickness: 22,
        },
      ],
    }),
    [activeMonthStats],
  );

  const horizontalBarOptions: ChartOptions<'bar'> = useMemo(
    () => ({
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { boxWidth: 11, font: { size: 11 } },
        },
      },
      scales: {
        x: {
          ticks: { stepSize: 1 },
          grid: { color: 'rgba(148, 163, 184, 0.16)' },
        },
        y: {
          grid: { display: false },
        },
      },
    }),
    [],
  );

  const deltaCust = data?.comparisonSummary.deltaCustomers ?? 0;

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs flex flex-col overflow-hidden h-full">
      {/* Header + Clickable Tab Badges (Tháng hiện tại / Tháng trước / So sánh 2 tháng) */}
      <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-indigo-600 text-white text-xs font-bold">
                5
              </span>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                Số lượng khách hàng đặt thuê phòng trong tháng
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Tính theo tháng trả phòng, gồm đơn đã thanh toán và{' '}
              <strong className="text-slate-700 dark:text-slate-200">đã trả phòng</strong>, hoặc{' '}
              <strong className="text-slate-700 dark:text-slate-200">khách không đến mà không hủy vé</strong>{' '}
              khi kỳ ở đã qua. Đặt nhiều phòng hay nhiều đơn vẫn là 1 khách. Đơn chưa nhận phòng, đang
              ở, đã hủy hoặc đã hoàn tiền không tính.
            </p>
          </div>

          <Badge variant="brand" size="sm" className="shrink-0">
            1 khách / tháng
          </Badge>
        </div>

        {/* Tab Badges chuyển nhanh giữa Tháng hiện tại (mặc định), Tháng trước và So sánh 2 tháng */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div
            role="tablist"
            aria-label="Chọn kỳ xem thống kê khách đặt thuê phòng"
            className="inline-flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/90 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activePeriodTab === 'CURRENT_MONTH'}
              onClick={() => setActivePeriodTab('CURRENT_MONTH')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer tabular-nums',
                activePeriodTab === 'CURRENT_MONTH'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white',
              )}
            >
              <span>Tháng hiện tại</span>
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                  activePeriodTab === 'CURRENT_MONTH'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200',
                )}
              >
                {data?.currentMonth.periodLabel || '—'} •{' '}
                {data?.currentMonth.totalUniqueBookingCustomers ?? 0} khách
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activePeriodTab === 'PREVIOUS_MONTH'}
              onClick={() => setActivePeriodTab('PREVIOUS_MONTH')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer tabular-nums',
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
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200',
                )}
              >
                {data?.previousMonth.periodLabel || '—'} •{' '}
                {data?.previousMonth.totalUniqueBookingCustomers ?? 0} khách
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activePeriodTab === 'COMPARE_BOTH'}
              onClick={() => setActivePeriodTab('COMPARE_BOTH')}
              className={cn(
                'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                activePeriodTab === 'COMPARE_BOTH'
                  ? 'bg-sky-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white',
              )}
            >
              So sánh 2 tháng
            </button>
          </div>

          {activePeriodTab !== 'COMPARE_BOTH' && (
            <div
              role="group"
              aria-label="Chọn kiểu biểu đồ khách đặt thuê phòng"
              className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 p-0.5 text-xs"
            >
              {(
                [
                  { id: 'DAILY_TIMELINE', label: 'Theo ngày', icon: TrendingUp },
                  { id: 'DOUGHNUT', label: 'Vòng tròn', icon: PieChartIcon },
                  { id: 'HORIZONTAL_BAR', label: 'Thanh ngang', icon: BarChart3 },
                  { id: 'POLAR', label: 'Polar', icon: Layers },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = chartMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setChartMode(tab.id)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-all cursor-pointer',
                      active
                        ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-5 flex-1 flex flex-col gap-4">
        {/* 3 ô chỉ số nhanh của kỳ đang chọn + chênh lệch so với tháng trước */}
        <div className="grid grid-cols-3 gap-2.5 tabular-nums">
          <div className="rounded-xl border border-indigo-200/70 dark:border-indigo-800/50 bg-indigo-50/50 dark:bg-indigo-950/20 px-3 py-2.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {activePeriodTab === 'PREVIOUS_MONTH'
                ? `Khách đặt (${data?.previousMonth.periodLabel || 'Tháng trước'})`
                : `Khách đặt (${data?.currentMonth.periodLabel || 'Tháng này'})`}
            </div>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-lg font-bold text-indigo-700 dark:text-indigo-300">
                {activeMonthStats?.totalUniqueBookingCustomers ?? 0}
              </span>
              <span className="text-[11px] text-slate-500">khách</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3 py-2.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Đặt nhiều phòng / nhiều đơn
            </div>
            <div className="mt-0.5 flex items-baseline gap-1.5">
              <span className="text-lg font-bold text-sky-700 dark:text-sky-300">
                {activeMonthStats?.multiTypeOrRepeatCustomersCount ?? 0}
              </span>
              <span className="text-[11px] text-slate-500">khách (=1)</span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3 py-2.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              So với tháng trước
            </div>
            <div className="mt-0.5 flex items-center gap-1">
              {deltaCust > 0 ? (
                <span className="inline-flex items-center gap-0.5 text-sm font-bold text-emerald-600 dark:text-emerald-400">
                  <ArrowUpRight className="h-4 w-4" />+{deltaCust} khách
                </span>
              ) : deltaCust < 0 ? (
                <span className="inline-flex items-center gap-0.5 text-sm font-bold text-rose-600 dark:text-rose-400">
                  <ArrowDownRight className="h-4 w-4" />
                  {deltaCust} khách
                </span>
              ) : (
                <span className="inline-flex items-center gap-0.5 text-sm font-bold text-slate-600 dark:text-slate-300">
                  <Minus className="h-3.5 w-3.5" />0 khách
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Khung biểu đồ chính */}
        <div className="h-[290px] w-full rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-950/30 p-3">
          {loading ? (
            <div className="h-full w-full rounded-lg ops-skeleton" />
          ) : activePeriodTab === 'COMPARE_BOTH' ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={comparisonBarRows}
                margin={{ top: 12, right: 16, left: -12, bottom: 12 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} interval={0} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <RechartsTooltip
                  formatter={(value, name) => [`${Number(value || 0)} khách`, String(name)]}
                />
                <RechartsLegend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="previousCount"
                  name={`Tháng trước (${data?.previousMonth.periodLabel || ''})`}
                  fill="#94A3B8"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={40}
                />
                <Bar
                  dataKey="currentCount"
                  name={`Tháng hiện tại (${data?.currentMonth.periodLabel || ''})`}
                  fill="#4F46E5"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={40}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : !activeMonthStats || activeMonthStats.totalUniqueBookingCustomers === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4">
              <UserCheck className="h-9 w-9 text-slate-300 dark:text-slate-600 mb-2" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Chưa có khách đặt phòng nào trả phòng trong {activeMonthStats?.periodLabel || 'kỳ này'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md">
                Đơn đang chờ nhận phòng hoặc đang ở sẽ hiện sau khi khách trả phòng. Nhấn{' '}
                <strong>
                  {activePeriodTab === 'CURRENT_MONTH' ? 'Tháng trước' : 'Tháng hiện tại'}
                </strong>{' '}
                ở trên để xem tháng kia.
              </p>
            </div>
          ) : chartMode === 'DAILY_TIMELINE' ? (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={activeMonthStats.dailyTimeline}
                margin={{ top: 10, right: 12, left: -14, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="dayLabel" tick={{ fontSize: 10 }} minTickGap={14} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <RechartsTooltip
                  formatter={(value, name) => [`${Number(value || 0)}`, String(name)]}
                />
                <RechartsLegend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="newUniqueCustomers"
                  name="Khách đặt phòng theo ngày trả phòng"
                  fill="#4F46E5"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                />
                <Area
                  type="monotone"
                  dataKey="cumulativeUniqueCustomers"
                  name="Lũy kế khách duy nhất trong tháng"
                  stroke="#0284C7"
                  fill="rgba(2, 132, 199, 0.14)"
                  strokeWidth={2}
                />
              </ComposedChart>
            </ResponsiveContainer>
          ) : chartMode === 'DOUGHNUT' ? (
            <Doughnut data={circleData} options={doughnutOptions} />
          ) : chartMode === 'HORIZONTAL_BAR' ? (
            <ChartJsBar data={horizontalBarData} options={horizontalBarOptions} />
          ) : (
            <PolarArea data={circleData} options={polarOptions} />
          )}
        </div>

        {/* Bảng đối chiếu danh sách khách đặt phòng đã khử trùng (= 1 khách / người) */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Danh sách khách đặt phòng ({activeMonthStats?.periodLabel || '—'}) —{' '}
              {activeMonthStats?.totalValidBookingsCount ?? 0} đơn /{' '}
              {activeMonthStats?.totalRoomsBookedCount ?? 0} phòng
              <span className="block text-[11px] font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                {activeMonthStats?.checkedOutBookingsCount ?? 0} đơn đã trả phòng •{' '}
                {activeMonthStats?.noShowBookingsCount ?? 0} đơn khách không đến
              </span>
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              Mới tháng này: <strong>{data?.comparisonSummary.newInCurrentMonthCustomersCount ?? 0}</strong> •
              Có ở cả 2 tháng: <strong>{data?.comparisonSummary.returningInBothMonthsCustomersCount ?? 0}</strong>
            </span>
          </div>
          <div className="max-h-[185px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs tabular-nums">
            {(activeMonthStats?.customers || []).length === 0 ? (
              <div className="px-3.5 py-4 text-center text-slate-400">
                Chưa có khách nào trong kỳ đang chọn.
              </div>
            ) : (
              (activeMonthStats?.customers || []).map((cust) => (
                <div
                  key={cust.customerKey}
                  className="px-3.5 py-2 flex items-center justify-between gap-2 hover:bg-slate-50/80 dark:hover:bg-slate-800/30"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {cust.fullName}
                      </span>
                      {cust.alsoBookedInOtherMonth && (
                        <span className="rounded bg-sky-100 dark:bg-sky-950/60 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300 shrink-0">
                          Có ở tháng kia
                        </span>
                      )}
                      {cust.noShowBookingsCount > 0 && (
                        <span className="rounded bg-amber-100 dark:bg-amber-950/60 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300 shrink-0">
                          Không đến {cust.noShowBookingsCount} đơn
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {cust.bookingsCountInMonth} đơn • {cust.totalRoomsBooked} phòng (
                      {cust.distinctRoomTypesCount} loại:{' '}
                      {cust.roomTypeNames.join(', ') || 'Tiêu chuẩn'}) •{' '}
                      {formatCurrency(cust.totalBookedValueVnd)}
                      {cust.surchargeVnd > 0 && ` (gồm ${formatCurrency(cust.surchargeVnd)} phụ thu)`}
                    </p>
                  </div>

                  <Badge variant="brand" size="sm" className="shrink-0">
                    +{cust.countedAsUniqueCustomer} khách
                  </Badge>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
