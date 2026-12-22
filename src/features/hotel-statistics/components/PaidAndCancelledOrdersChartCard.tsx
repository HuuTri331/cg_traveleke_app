'use client';

import React, { useState, useMemo } from 'react';
import { Doughnut, PolarArea, Bar as ChartJsBar } from 'react-chartjs-2';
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
  CheckCircle2,
  XCircle,
  BarChart3,
  PieChart as PieChartIcon,
  Layers,
  CalendarDays,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import type { HotelPaidAndCancelledOrdersComparisonResponse } from '@/services/api/analytics.api';
import { formatCurrency, cn } from '@/lib/utils';

type PeriodTab = 'CURRENT_MONTH' | 'PREVIOUS_MONTH' | 'COMPARE_BOTH';
type OrdersOutcomeChartMode = 'DAILY_BAR' | 'DOUGHNUT' | 'SUBSTAGE_BAR' | 'POLAR';

const SUBSTAGE_COLORS: Record<string, string> = {
  PAID_AWAITING_CHECKIN: '#0284C7',
  PAID_CHECKED_IN: '#059669',
  PAID_CHECKED_OUT: '#1E4752',
  PAID_NOSHOW: '#0D9488',
  CANCELLED_UNPAID: '#F59E0B',
  CANCELLED_AFTER_PAID: '#E11D48',
};

export interface PaidAndCancelledOrdersChartCardProps {
  data: HotelPaidAndCancelledOrdersComparisonResponse | null;
  loading: boolean;
}

export function PaidAndCancelledOrdersChartCard({
  data,
  loading,
}: PaidAndCancelledOrdersChartCardProps) {
  // Mặc định hiển thị Tháng hiện tại trước; có Tab Badge click xem Tháng trước hoặc So sánh trực tiếp 2 tháng
  const [activePeriodTab, setActivePeriodTab] = useState<PeriodTab>('CURRENT_MONTH');
  const [chartMode, setChartMode] = useState<OrdersOutcomeChartMode>('DOUGHNUT');

  const activeMonthStats = useMemo(() => {
    if (!data) return null;
    return activePeriodTab === 'PREVIOUS_MONTH' ? data.previousMonth : data.currentMonth;
  }, [data, activePeriodTab]);

  const compareTwoMonthsRows = useMemo(() => {
    if (!data) return [];
    return [
      {
        metric: 'Đơn đã thanh toán',
        previousCount: data.previousMonth.paidOrdersCount,
        currentCount: data.currentMonth.paidOrdersCount,
      },
      {
        metric: 'Đơn bị hủy bỏ',
        previousCount: data.previousMonth.cancelledOrdersCount,
        currentCount: data.currentMonth.cancelledOrdersCount,
      },
      {
        metric: 'Hủy khi chưa TT',
        previousCount: data.previousMonth.cancelledOrdersBreakdown.cancelledUnpaidOrdersCount,
        currentCount: data.currentMonth.cancelledOrdersBreakdown.cancelledUnpaidOrdersCount,
      },
      {
        metric: 'Hủy sau khi đã TT',
        previousCount: data.previousMonth.cancelledOrdersBreakdown.cancelledAfterPaidOrdersCount,
        currentCount: data.currentMonth.cancelledOrdersBreakdown.cancelledAfterPaidOrdersCount,
      },
    ];
  }, [data]);

  const compositionSlices = useMemo(
    () => activeMonthStats?.compositionSlices || [],
    [activeMonthStats],
  );

  const circleData = useMemo(
    () => ({
      labels: compositionSlices.map((s) => s.label),
      datasets: [
        {
          label: 'Số lượng hóa đơn',
          data: compositionSlices.map((s) => s.ordersCount),
          backgroundColor: ['#059669', '#E11D48'],
          borderColor: '#ffffff',
          borderWidth: 2,
          hoverOffset: 8,
        },
      ],
    }),
    [compositionSlices],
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
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const val = Number(ctx.parsed || 0);
              const total = activeMonthStats?.totalTrackedOrdersCount || 0;
              const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
              return ` ${ctx.label}: ${val} đơn (${pct}%)`;
            },
          },
        },
      },
    }),
    [activeMonthStats],
  );

  const subStageSlices = useMemo(
    () => activeMonthStats?.detailedSubStageSlices || [],
    [activeMonthStats],
  );

  const subStageHorizontalBarData = useMemo(
    () => ({
      labels: subStageSlices.map((s) => s.label),
      datasets: [
        {
          label: 'Số lượng hóa đơn (khử trùng 1 đơn = 1 lần)',
          data: subStageSlices.map((s) => s.ordersCount),
          backgroundColor: subStageSlices.map(
            (s) => SUBSTAGE_COLORS[s.key] || '#64748B',
          ),
          borderRadius: 6,
          barThickness: 18,
        },
      ],
    }),
    [subStageSlices],
  );

  const subStageHorizontalBarOptions: ChartOptions<'bar'> = useMemo(
    () => ({
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false,
        },
      },
      scales: {
        x: {
          ticks: { stepSize: 1 },
          grid: { color: 'rgba(148, 163, 184, 0.16)' },
        },
        y: {
          grid: { display: false },
          ticks: { font: { size: 11 } },
        },
      },
    }),
    [],
  );

  const polarData = useMemo(
    () => ({
      labels: subStageSlices.map((s) => s.label),
      datasets: [
        {
          label: 'Số lượng hóa đơn',
          data: subStageSlices.map((s) => s.ordersCount),
          backgroundColor: subStageSlices.map(
            (s) => SUBSTAGE_COLORS[s.key] || '#64748B',
          ),
          borderColor: '#ffffff',
          borderWidth: 2,
        },
      ],
    }),
    [subStageSlices],
  );

  const polarOptions: ChartOptions<'polarArea'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { boxWidth: 10, padding: 8, font: { size: 10 } },
        },
      },
      scales: {
        r: { ticks: { stepSize: 1, font: { size: 10 } } },
      },
    }),
    [],
  );

  const paidDelta = data?.comparisonSummary.paidDeltaCount ?? 0;
  const cancelDelta = data?.comparisonSummary.cancelledDeltaCount ?? 0;

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs flex flex-col overflow-hidden h-full">
      {/* Header + Tab Badges */}
      <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-rose-600 text-white text-xs font-bold">
                6
              </span>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                Đơn hàng đã thanh toán & Đơn hàng bị hủy bỏ
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Mỗi hóa đơn đã thanh toán (chờ check-in, checked-in hay check-out) chỉ tính{' '}
              <strong className="text-slate-700 dark:text-slate-200">đúng +1 lần</strong>. Nếu đơn đã thanh toán bị hủy về sau, hệ thống tự động{' '}
              <strong className="text-rose-600 dark:text-rose-400">-1 Đã thanh toán</strong> và{' '}
              <strong className="text-rose-600 dark:text-rose-400">+1 Đơn bị hủy</strong>.
            </p>
          </div>

          <Badge variant="success" size="sm" className="shrink-0">
            2 luồng độc lập
          </Badge>
        </div>

        {/* Tab Badges chuyển giữa Tháng hiện tại (mặc định), Tháng trước và So sánh 2 tháng */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div
            role="tablist"
            aria-label="Chọn kỳ xem thống kê đơn thanh toán và đơn bị hủy"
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
                  ? 'bg-emerald-700 text-white shadow-2xs'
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
                {data?.currentMonth.paidOrdersCount ?? 0} TT /{' '}
                {data?.currentMonth.cancelledOrdersCount ?? 0} hủy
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
                {data?.previousMonth.paidOrdersCount ?? 0} TT /{' '}
                {data?.previousMonth.cancelledOrdersCount ?? 0} hủy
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
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white',
              )}
            >
              So sánh 2 tháng
            </button>
          </div>

          {activePeriodTab !== 'COMPARE_BOTH' && (
            <div
              role="group"
              aria-label="Chọn kiểu biểu đồ đơn đã thanh toán và đơn bị hủy"
              className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 p-0.5 text-xs"
            >
              {(
                [
                  { id: 'DOUGHNUT', label: 'Vòng tròn', icon: PieChartIcon },
                  { id: 'SUBSTAGE_BAR', label: 'Chi tiết trạng thái', icon: BarChart3 },
                  { id: 'DAILY_BAR', label: 'Theo ngày', icon: CalendarDays },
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
                        ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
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
        {/* 2 khối đối chiếu rõ ràng: Đã thanh toán vs Bị hủy bỏ */}
        <div className="grid grid-cols-2 gap-3 tabular-nums">
          <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-800/50 bg-emerald-50/50 dark:bg-emerald-950/20 px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Đơn đã thanh toán
              </span>
              {paidDelta > 0 ? (
                <span className="inline-flex items-center text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                  <ArrowUpRight className="h-3.5 w-3.5" />+{paidDelta}
                </span>
              ) : paidDelta < 0 ? (
                <span className="inline-flex items-center text-[11px] font-bold text-rose-600 dark:text-rose-400">
                  <ArrowDownRight className="h-3.5 w-3.5" />
                  {paidDelta}
                </span>
              ) : (
                <span className="inline-flex items-center text-[11px] font-semibold text-slate-400">
                  <Minus className="h-3 w-3" />0
                </span>
              )}
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-emerald-700 dark:text-emerald-400">
                {activeMonthStats?.paidOrdersCount ?? 0}
              </span>
              <span className="text-xs text-slate-500">
                đơn ({activeMonthStats?.paidSuccessRatePercent ?? 0}%)
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Chờ check-in: <strong>{activeMonthStats?.paidOrdersBreakdown.awaitingCheckInOrdersCount ?? 0}</strong> •
              Checked-in: <strong>{activeMonthStats?.paidOrdersBreakdown.checkedInOrdersCount ?? 0}</strong> •
              Check-out: <strong>{activeMonthStats?.paidOrdersBreakdown.checkedOutCompletedOrdersCount ?? 0}</strong>
            </p>
          </div>

          <div className="rounded-xl border border-rose-200/80 dark:border-rose-800/50 bg-rose-50/50 dark:bg-rose-950/20 px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-800 dark:text-rose-300">
                <XCircle className="h-3.5 w-3.5" />
                Đơn bị hủy bỏ
              </span>
              {cancelDelta > 0 ? (
                <span className="inline-flex items-center text-[11px] font-bold text-rose-600 dark:text-rose-400">
                  <ArrowUpRight className="h-3.5 w-3.5" />+{cancelDelta}
                </span>
              ) : cancelDelta < 0 ? (
                <span className="inline-flex items-center text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                  <ArrowDownRight className="h-3.5 w-3.5" />
                  {cancelDelta}
                </span>
              ) : (
                <span className="inline-flex items-center text-[11px] font-semibold text-slate-400">
                  <Minus className="h-3 w-3" />0
                </span>
              )}
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-rose-700 dark:text-rose-400">
                {activeMonthStats?.cancelledOrdersCount ?? 0}
              </span>
              <span className="text-xs text-slate-500">
                đơn ({activeMonthStats?.cancellationRatePercent ?? 0}%)
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Hủy chưa TT: <strong>{activeMonthStats?.cancelledOrdersBreakdown.cancelledUnpaidOrdersCount ?? 0}</strong> •
              Hủy sau khi đã TT: <strong>{activeMonthStats?.cancelledOrdersBreakdown.cancelledAfterPaidOrdersCount ?? 0}</strong>
            </p>
          </div>
        </div>

        {/* Khung biểu đồ chính */}
        <div className="h-[290px] w-full rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-950/30 p-3">
          {loading ? (
            <div className="h-full w-full rounded-lg ops-skeleton" />
          ) : activePeriodTab === 'COMPARE_BOTH' ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={compareTwoMonthsRows}
                margin={{ top: 12, right: 14, left: -12, bottom: 12 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="metric" tick={{ fontSize: 11 }} interval={0} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <RechartsTooltip
                  formatter={(value, name) => [`${Number(value || 0)} đơn`, String(name)]}
                />
                <RechartsLegend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="previousCount"
                  name={`Tháng trước (${data?.previousMonth.periodLabel || ''})`}
                  fill="#94A3B8"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={38}
                />
                <Bar
                  dataKey="currentCount"
                  name={`Tháng hiện tại (${data?.currentMonth.periodLabel || ''})`}
                  fill="#059669"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={38}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : !activeMonthStats || activeMonthStats.totalTrackedOrdersCount === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4">
              <CheckCircle2 className="h-9 w-9 text-slate-300 dark:text-slate-600 mb-2" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Chưa phát sinh đơn đã thanh toán hoặc đơn bị hủy trong{' '}
                {activeMonthStats?.periodLabel || 'kỳ này'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md">
                Nhấn vào Tab Badge{' '}
                <strong>
                  {activePeriodTab === 'CURRENT_MONTH' ? 'Tháng trước' : 'Tháng hiện tại'}
                </strong>{' '}
                hoặc <strong>So sánh 2 tháng</strong> để xem dữ liệu kỳ liền kề.
              </p>
            </div>
          ) : chartMode === 'DOUGHNUT' ? (
            <Doughnut data={circleData} options={doughnutOptions} />
          ) : chartMode === 'SUBSTAGE_BAR' ? (
            <ChartJsBar
              data={subStageHorizontalBarData}
              options={subStageHorizontalBarOptions}
            />
          ) : chartMode === 'DAILY_BAR' ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={activeMonthStats.dailyTimeline}
                margin={{ top: 10, right: 12, left: -14, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="dayLabel" tick={{ fontSize: 10 }} minTickGap={14} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <RechartsTooltip
                  formatter={(value, name) => [`${Number(value || 0)} đơn`, String(name)]}
                />
                <RechartsLegend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="paidOrdersCount"
                  name="Đơn đã thanh toán (khử trùng)"
                  fill="#059669"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={18}
                />
                <Bar
                  dataKey="cancelledOrdersCount"
                  name="Đơn bị hủy bỏ"
                  fill="#E11D48"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <PolarArea data={polarData} options={polarOptions} />
          )}
        </div>

        {/* Bảng bóc tách đối chiếu rõ ràng từng giai đoạn của 2 luồng */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Bóc tách chi tiết ({activeMonthStats?.periodLabel || '—'})
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              Giá trị đơn đã TT:{' '}
              <strong className="text-emerald-700 dark:text-emerald-400">
                {formatCurrency(activeMonthStats?.paidOrdersBreakdown.totalPaidValueVnd ?? 0)}
              </strong>
            </span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs tabular-nums">
            {subStageSlices.map((s) => (
              <div
                key={s.key}
                className="px-3.5 py-1.5 flex items-center justify-between gap-2 hover:bg-slate-50/80 dark:hover:bg-slate-800/30"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: SUBSTAGE_COLORS[s.key] || '#64748B' }}
                  />
                  <span className="text-slate-700 dark:text-slate-200 truncate">{s.label}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {s.ordersCount} đơn
                  </span>
                  <span className="text-[11px] text-slate-400 w-12 text-right">
                    ({s.percentageOfTotalTracked}%)
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
