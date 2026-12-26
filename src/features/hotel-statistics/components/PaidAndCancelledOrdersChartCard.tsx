'use client';

import React, { useState, useMemo } from 'react';
import { Doughnut, Bar as ChartJsBar } from 'react-chartjs-2';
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
  AlertTriangle,
  BarChart3,
  PieChart as PieChartIcon,
  TrendingUp,
  CalendarDays,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import type {
  HotelPaidAndCancelledOrdersComparisonResponse,
  OrderOutcomeCounts,
  OrderOutcomeGroup,
  OrderOutcomeStage,
} from '@/services/api/analytics.api';
import { formatCurrency, cn } from '@/lib/utils';

type PeriodTab = 'CURRENT_MONTH' | 'PREVIOUS_MONTH' | 'COMPARE_BOTH';
type OrdersOutcomeChartMode = 'DAILY_BAR' | 'DOUGHNUT' | 'SUBSTAGE_BAR' | 'MONTHLY_BAR';

const STAGE_COLORS: Record<OrderOutcomeStage, string> = {
  PAID_AWAITING_CHECKIN: '#0284C7',
  PAID_CHECKED_IN: '#059669',
  PAID_CHECKED_OUT: '#1E4752',
  PAID_NOSHOW: '#0D9488',
  CANCELLED_UNPAID: '#E11D48',
  FAILED_AWAITING_REFUND: '#EA580C',
  FAILED_REFUNDED: '#B45309',
  FAILED_PAYMENT_EXPIRED: '#F59E0B',
  FAILED_PAYMENT_ERROR: '#7C2D12',
};

const GROUPS: Array<{
  key: OrderOutcomeGroup;
  countKey: keyof OrderOutcomeCounts;
  percentKey: 'paidPercentage' | 'cancelledPercentage' | 'failedPercentage';
  label: string;
  monthRule: string;
  color: string;
  icon: typeof CheckCircle2;
  /** Tăng số đơn ở nhóm này là tin tốt hay tin xấu */
  moreIsGood: boolean;
  boxClass: string;
  titleClass: string;
  countClass: string;
}> = [
  {
    key: 'PAID',
    countKey: 'paidOrdersCount',
    percentKey: 'paidPercentage',
    label: 'Đơn đã thanh toán',
    monthRule: 'Tính theo ngày thanh toán',
    color: '#059669',
    icon: CheckCircle2,
    moreIsGood: true,
    boxClass:
      'border-emerald-200/80 dark:border-emerald-800/50 bg-emerald-50/50 dark:bg-emerald-950/20',
    titleClass: 'text-emerald-800 dark:text-emerald-300',
    countClass: 'text-emerald-700 dark:text-emerald-400',
  },
  {
    key: 'CANCELLED',
    countKey: 'cancelledOrdersCount',
    percentKey: 'cancelledPercentage',
    label: 'Đơn đã hủy',
    monthRule: 'Tính theo ngày hủy',
    color: '#E11D48',
    icon: XCircle,
    moreIsGood: false,
    boxClass: 'border-rose-200/80 dark:border-rose-800/50 bg-rose-50/50 dark:bg-rose-950/20',
    titleClass: 'text-rose-800 dark:text-rose-300',
    countClass: 'text-rose-700 dark:text-rose-400',
  },
  {
    key: 'FAILED',
    countKey: 'failedOrdersCount',
    percentKey: 'failedPercentage',
    label: 'Đơn thất bại',
    monthRule: 'Tính theo ngày hủy, hết hạn hoặc lỗi',
    color: '#D97706',
    icon: AlertTriangle,
    moreIsGood: false,
    boxClass: 'border-amber-200/80 dark:border-amber-800/50 bg-amber-50/50 dark:bg-amber-950/20',
    titleClass: 'text-amber-800 dark:text-amber-300',
    countClass: 'text-amber-700 dark:text-amber-400',
  },
];

const shortCounts = (month?: OrderOutcomeCounts) =>
  `${month?.paidOrdersCount ?? 0} TT / ${month?.cancelledOrdersCount ?? 0} hủy / ${month?.failedOrdersCount ?? 0} thất bại`;

function CountDelta({ delta, moreIsGood }: { delta: number; moreIsGood: boolean }) {
  if (delta === 0) {
    return (
      <span className="inline-flex items-center text-[11px] font-semibold text-slate-400">
        <Minus className="h-3 w-3" />0
      </span>
    );
  }
  const Icon = delta > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        'inline-flex items-center text-[11px] font-bold',
        delta > 0 === moreIsGood
          ? 'text-emerald-600 dark:text-emerald-400'
          : 'text-rose-600 dark:text-rose-400',
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {delta > 0 ? `+${delta}` : delta}
    </span>
  );
}

function OrderCountsBarChart({
  rows,
  labelKey,
}: {
  rows: OrderOutcomeCounts[];
  labelKey: 'dayLabel' | 'periodLabel';
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={rows} margin={{ top: 10, right: 12, left: -14, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
        <XAxis dataKey={labelKey} tick={{ fontSize: 10 }} minTickGap={14} />
        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
        <RechartsTooltip
          formatter={(value, name) => [`${Number(value || 0)} đơn`, String(name)]}
        />
        <RechartsLegend wrapperStyle={{ fontSize: 11 }} />
        {GROUPS.map((group) => (
          <Bar
            key={group.key}
            dataKey={group.countKey}
            name={group.label}
            fill={group.color}
            radius={[4, 4, 0, 0]}
            maxBarSize={18}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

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
    return GROUPS.map((group) => ({
      metric: group.label,
      previousCount: data.previousMonth[group.countKey],
      currentCount: data.currentMonth[group.countKey],
    }));
  }, [data]);

  const circleData = useMemo(
    () => ({
      labels: GROUPS.map((group) => group.label),
      datasets: [
        {
          label: 'Số đơn',
          data: GROUPS.map((group) => activeMonthStats?.[group.countKey] ?? 0),
          backgroundColor: GROUPS.map((group) => group.color),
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
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const val = Number(ctx.parsed || 0);
              const total = activeMonthStats?.totalOrdersCount || 0;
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
    () => activeMonthStats?.stages || [],
    [activeMonthStats],
  );

  const subStageHorizontalBarData = useMemo(
    () => ({
      labels: subStageSlices.map((s) => s.label),
      datasets: [
        {
          label: 'Số đơn',
          data: subStageSlices.map((s) => s.ordersCount),
          backgroundColor: subStageSlices.map((s) => STAGE_COLORS[s.key]),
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
                Đơn đã thanh toán, đã hủy và thất bại
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Mỗi đơn chỉ nằm trong một nhóm. Bị hủy khi khách chưa trả đồng nào là{' '}
              <strong className="text-rose-600 dark:text-rose-400">đã hủy</strong>. Khách đã thanh toán rồi mới hủy là{' '}
              <strong className="text-amber-600 dark:text-amber-400">thất bại</strong>, dù tiền hoàn đã về hay chưa,
              cùng với đơn hết hạn hoặc lỗi thanh toán.
            </p>
          </div>

          <Badge variant="success" size="sm" className="shrink-0">
            3 nhóm đơn
          </Badge>
        </div>

        {/* Tab Badges chuyển giữa Tháng hiện tại (mặc định), Tháng trước và So sánh 2 tháng */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div
            role="tablist"
            aria-label="Chọn kỳ xem thống kê đơn hàng"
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
                {data?.currentMonth.periodLabel || '—'} • {shortCounts(data?.currentMonth)}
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
                {data?.previousMonth.periodLabel || '—'} • {shortCounts(data?.previousMonth)}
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
              aria-label="Chọn kiểu biểu đồ đơn hàng"
              className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 p-0.5 text-xs"
            >
              {(
                [
                  { id: 'DOUGHNUT', label: 'Vòng tròn', icon: PieChartIcon },
                  { id: 'SUBSTAGE_BAR', label: 'Chi tiết trạng thái', icon: BarChart3 },
                  { id: 'DAILY_BAR', label: 'Theo ngày', icon: CalendarDays },
                  { id: 'MONTHLY_BAR', label: '6 tháng', icon: TrendingUp },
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
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
          {GROUPS.map((group) => {
            const Icon = group.icon;
            return (
              <div key={group.key} className={cn('rounded-xl border px-3.5 py-2.5', group.boxClass)}>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 text-xs font-semibold',
                      group.titleClass,
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {group.label}
                  </span>
                  <CountDelta
                    delta={
                      (data?.currentMonth[group.countKey] ?? 0) -
                      (data?.previousMonth[group.countKey] ?? 0)
                    }
                    moreIsGood={group.moreIsGood}
                  />
                </div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className={cn('text-xl font-bold', group.countClass)}>
                    {activeMonthStats?.[group.countKey] ?? 0}
                  </span>
                  <span className="text-xs text-slate-500">
                    đơn ({activeMonthStats?.[group.percentKey] ?? 0}%)
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {group.monthRule}
                </p>
              </div>
            );
          })}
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
          ) : chartMode === 'MONTHLY_BAR' ? (
            <OrderCountsBarChart rows={data?.monthlyTrend || []} labelKey="periodLabel" />
          ) : !activeMonthStats || activeMonthStats.totalOrdersCount === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4">
              <CheckCircle2 className="h-9 w-9 text-slate-300 dark:text-slate-600 mb-2" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Chưa có đơn đã thanh toán, đã hủy hay thất bại trong{' '}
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
          ) : (
            <OrderCountsBarChart rows={activeMonthStats.dailyTimeline} labelKey="dayLabel" />
          )}
        </div>

        {/* Số đơn theo từng trạng thái trong 3 nhóm */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Bóc tách chi tiết ({activeMonthStats?.periodLabel || '—'})
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              Giá trị đơn đã TT:{' '}
              <strong className="text-emerald-700 dark:text-emerald-400">
                {formatCurrency(activeMonthStats?.totalPaidValueVnd ?? 0)}
              </strong>
              {(activeMonthStats?.surchargeVnd ?? 0) > 0 && (
                <> (gồm {formatCurrency(activeMonthStats!.surchargeVnd)} phụ thu khách ở thêm)</>
              )}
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
                    style={{ backgroundColor: STAGE_COLORS[s.key] }}
                  />
                  <span className="text-slate-700 dark:text-slate-200 truncate">{s.label}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {s.ordersCount} đơn
                  </span>
                  <span className="text-[11px] text-slate-400 w-12 text-right">
                    ({s.percentage}%)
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
