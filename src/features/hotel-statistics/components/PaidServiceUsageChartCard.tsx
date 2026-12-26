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
  Sparkles,
  BarChart3,
  PieChart as PieChartIcon,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import type { HotelPaidServiceUsageComparisonResponse } from '@/services/api/analytics.api';
import { formatCurrency, cn } from '@/lib/utils';

const SERVICE_CHART_COLORS = [
  '#059669',
  '#1E4752',
  '#E8A700',
  '#0284C7',
  '#D97706',
  '#4F46E5',
  '#E11D48',
  '#0D9488',
];

type PeriodTab = 'CURRENT_MONTH' | 'PREVIOUS_MONTH' | 'COMPARE_BOTH';
type ServiceUsageChartMode = 'STACKED_BAR' | 'DOUGHNUT' | 'HORIZONTAL_BAR' | 'POLAR';
type ServiceUsageMetric = 'UNITS' | 'MONEY';

/** Lượt dùng tách theo nguồn; tiền tách phần khách trả và phần được giảm (cộng lại là giá gốc). */
const METRICS = {
  UNITS: {
    totalKey: 'totalUnitsOrdered',
    totalLabel: 'lượt dùng',
    format: (value: number) => `${value} lượt`,
    formatAxis: (value: number) => String(value),
    series: [
      { key: 'preBookedUnitsCount', name: 'Mua kèm lúc đặt phòng', color: '#1E4752' },
      { key: 'includedFreeUnitsCount', name: 'Tặng kèm hạng phòng', color: '#E8A700' },
      { key: 'inStayUnitsCount', name: 'Mua thêm lúc đang ở', color: '#059669' },
    ],
  },
  MONEY: {
    totalKey: 'paidAmountVnd',
    totalLabel: 'khách đã trả',
    format: formatCurrency,
    formatAxis: (value: number) =>
      new Intl.NumberFormat('vi-VN', { notation: 'compact' }).format(value),
    series: [
      { key: 'paidAmountVnd', name: 'Khách đã trả', color: '#059669' },
      { key: 'discountAmountVnd', name: 'Được chương trình giảm', color: '#E8A700' },
    ],
  },
} as const;

export interface PaidServiceUsageChartCardProps {
  data: HotelPaidServiceUsageComparisonResponse | null;
  loading: boolean;
}

export function PaidServiceUsageChartCard({ data, loading }: PaidServiceUsageChartCardProps) {
  // Mặc định hiển thị Tháng hiện tại trước; Quản lý click Tab Badge để xem Tháng trước
  const [activePeriodTab, setActivePeriodTab] = useState<PeriodTab>('CURRENT_MONTH');
  const [chartMode, setChartMode] = useState<ServiceUsageChartMode>('STACKED_BAR');
  const [metric, setMetric] = useState<ServiceUsageMetric>('UNITS');
  const view = METRICS[metric];

  const activeMonthStats = useMemo(() => {
    if (!data) return null;
    return activePeriodTab === 'PREVIOUS_MONTH' ? data.previousMonth : data.currentMonth;
  }, [data, activePeriodTab]);

  const prevByServiceId = useMemo(
    () => new Map((data?.previousMonth.services || []).map((s) => [s.serviceId, s])),
    [data],
  );

  const comparisonRows = useMemo(() => {
    const current = new Map((data?.currentMonth.services || []).map((s) => [s.serviceId, s]));
    return [...new Map([...prevByServiceId, ...current]).values()].map((s) => ({
      serviceName: s.serviceName,
      currentValue: current.get(s.serviceId)?.[view.totalKey] ?? 0,
      previousValue: prevByServiceId.get(s.serviceId)?.[view.totalKey] ?? 0,
    }));
  }, [data, prevByServiceId, view]);

  const activeServices = useMemo(
    () => activeMonthStats?.services || [],
    [activeMonthStats?.services],
  );

  const activeTotal = activeMonthStats?.[view.totalKey] ?? 0;

  const circleData = useMemo(
    () => ({
      labels: activeServices.map((s) => s.serviceName),
      datasets: [
        {
          label: view.totalLabel,
          data: activeServices.map((s) => s[view.totalKey]),
          backgroundColor: activeServices.map(
            (_, idx) => SERVICE_CHART_COLORS[idx % SERVICE_CHART_COLORS.length],
          ),
          borderColor: '#ffffff',
          borderWidth: 2,
          hoverOffset: 8,
        },
      ],
    }),
    [activeServices, view],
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
              const pct = activeTotal > 0 ? ((val / activeTotal) * 100).toFixed(1) : '0.0';
              return ` ${ctx.label}: ${view.format(val)} (${pct}%)`;
            },
          },
        },
      },
    }),
    [activeTotal, view],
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
        tooltip: {
          callbacks: { label: (ctx) => ` ${ctx.label}: ${view.format(Number(ctx.raw || 0))}` },
        },
      },
      scales: {
        r: {
          ticks: {
            precision: 0,
            font: { size: 10 },
            callback: (value) => view.formatAxis(Number(value)),
          },
        },
      },
    }),
    [view],
  );

  const horizontalBarData = useMemo(
    () => ({
      labels: activeServices.map((s) => s.serviceName),
      datasets: view.series.map((series) => ({
        label: series.name,
        data: activeServices.map((s) => s[series.key as keyof typeof s] as number),
        backgroundColor: series.color,
        borderRadius: 5,
        barThickness: 18,
      })),
    }),
    [activeServices, view],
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
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.dataset.label}: ${view.format(Number(ctx.raw || 0))}`,
          },
        },
      },
      scales: {
        x: {
          stacked: true,
          ticks: { precision: 0, callback: (value) => view.formatAxis(Number(value)) },
          grid: { color: 'rgba(148, 163, 184, 0.16)' },
        },
        y: {
          stacked: true,
          grid: { display: false },
        },
      },
    }),
    [view],
  );

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs flex flex-col overflow-hidden h-full">
      {/* Header + Period Tab Badges */}
      <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-emerald-600 text-white text-xs font-bold">
                4
              </span>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                Lượt dùng & tiền dịch vụ trả phí
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Lượt dùng gồm suất khách{' '}
              <strong className="text-slate-700 dark:text-slate-200">mua kèm lúc đặt phòng</strong>,
              suất{' '}
              <strong className="text-slate-700 dark:text-slate-200">tặng kèm hạng phòng</strong> và
              suất <strong className="text-slate-700 dark:text-slate-200">mua thêm lúc đang ở</strong>
              . Tính ngay khi khách đã thanh toán online, dù chưa dùng tới, và xếp vào tháng khách đặt
              mua. Không tính đơn đã hủy, đã hoàn tiền và dịch vụ miễn phí chung của khách sạn.
            </p>
          </div>
          <Sparkles className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        </div>

        {/* TAB BADGES: Mặc định Tháng hiện tại + Click xem Tháng trước + Đối sánh */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Chọn tháng xem thống kê dịch vụ trả phí"
            className="inline-flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activePeriodTab === 'CURRENT_MONTH'}
              onClick={() => setActivePeriodTab('CURRENT_MONTH')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border transition-all cursor-pointer tabular-nums',
                activePeriodTab === 'CURRENT_MONTH'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400',
              )}
            >
              <span>Tháng hiện tại ({data?.currentMonth.periodLabel || '...'})</span>
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.2 text-[10px]',
                  activePeriodTab === 'CURRENT_MONTH'
                    ? 'bg-white text-emerald-900 font-extrabold'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300',
                )}
              >
                {view.format(data?.currentMonth[view.totalKey] ?? 0)}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activePeriodTab === 'PREVIOUS_MONTH'}
              onClick={() => setActivePeriodTab('PREVIOUS_MONTH')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border transition-all cursor-pointer tabular-nums',
                activePeriodTab === 'PREVIOUS_MONTH'
                  ? 'bg-brand-600 text-white border-brand-600 shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-brand-400',
              )}
            >
              <span>Tháng trước ({data?.previousMonth.periodLabel || '...'})</span>
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.2 text-[10px]',
                  activePeriodTab === 'PREVIOUS_MONTH'
                    ? 'bg-[#E8A700] text-slate-950 font-extrabold'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300',
                )}
              >
                {view.format(data?.previousMonth[view.totalKey] ?? 0)}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activePeriodTab === 'COMPARE_BOTH'}
              onClick={() => setActivePeriodTab('COMPARE_BOTH')}
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold border transition-all cursor-pointer',
                activePeriodTab === 'COMPARE_BOTH'
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-slate-400',
              )}
            >
              Đối sánh 2 tháng
            </button>
          </div>

          <div
            role="group"
            aria-label="Chọn số liệu trên biểu đồ"
            className="inline-flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs"
          >
            {(
              [
                { id: 'UNITS', label: 'Lượt dùng' },
                { id: 'MONEY', label: 'Số tiền' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={metric === m.id}
                onClick={() => setMetric(m.id)}
                className={cn(
                  'rounded-lg px-2 py-1 font-semibold transition-all cursor-pointer',
                  metric === m.id
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200',
                )}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Bộ chuyển đổi kiểu biểu đồ */}
          {activePeriodTab !== 'COMPARE_BOTH' && (
            <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs">
              {(
                [
                  { id: 'STACKED_BAR', label: 'Cột', icon: BarChart3 },
                  { id: 'DOUGHNUT', label: 'Vành khuyên', icon: PieChartIcon },
                  { id: 'HORIZONTAL_BAR', label: 'Thanh ngang', icon: Layers },
                  { id: 'POLAR', label: 'Cực', icon: PieChartIcon },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = chartMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setChartMode(m.id)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-lg px-2 py-1 font-semibold transition-all cursor-pointer',
                      active
                        ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        {loading ? (
          <div className="h-[285px] w-full rounded-xl ops-skeleton" />
        ) : (
          <>
            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40 p-3.5">
              <div className="h-[260px] w-full">
                {activePeriodTab === 'COMPARE_BOTH' ? (
                  comparisonRows.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={comparisonRows}
                        margin={{ top: 8, right: 16, left: -10, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                        <XAxis dataKey="serviceName" tick={{ fontSize: 11 }} />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 11 }}
                          tickFormatter={view.formatAxis}
                        />
                        <RechartsTooltip
                          formatter={(val: unknown, name: unknown) => [
                            view.format(Number(val || 0)),
                            String(name || ''),
                          ]}
                        />
                        <RechartsLegend wrapperStyle={{ fontSize: 11 }} />
                        <Bar
                          dataKey="previousValue"
                          name={`Tháng trước (${data?.previousMonth.periodLabel || ''})`}
                          fill="#94A3B8"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={36}
                        />
                        <Bar
                          dataKey="currentValue"
                          name={`Tháng hiện tại (${data?.currentMonth.periodLabel || ''})`}
                          fill="#059669"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={36}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-xs text-slate-500">
                      Chưa có dịch vụ trả phí nào trên cơ sở này.
                    </div>
                  )
                ) : activeServices.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">
                    Khách sạn chưa khai báo dịch vụ trả phí nào cho các hạng phòng.
                  </div>
                ) : (
                  <>
                    {chartMode === 'STACKED_BAR' && (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={activeServices}
                          margin={{ top: 8, right: 16, left: -10, bottom: 4 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                          <XAxis dataKey="serviceName" tick={{ fontSize: 11 }} />
                          <YAxis
                            allowDecimals={false}
                            tick={{ fontSize: 11 }}
                            tickFormatter={view.formatAxis}
                          />
                          <RechartsTooltip
                            formatter={(val: unknown, name: unknown) => [
                              view.format(Number(val || 0)),
                              String(name || ''),
                            ]}
                          />
                          <RechartsLegend wrapperStyle={{ fontSize: 11 }} />
                          {view.series.map((series, idx) => (
                            <Bar
                              key={series.key}
                              dataKey={series.key}
                              stackId="service"
                              name={series.name}
                              fill={series.color}
                              radius={idx === view.series.length - 1 ? [5, 5, 0, 0] : undefined}
                              maxBarSize={44}
                            />
                          ))}
                        </BarChart>
                      </ResponsiveContainer>
                    )}

                    {chartMode === 'DOUGHNUT' &&
                      (activeTotal > 0 ? (
                        <div className="relative h-full w-full flex items-center justify-center">
                          <Doughnut data={circleData} options={doughnutOptions} />
                          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-10">
                            <span className="text-[10px] font-medium text-slate-500">
                              {activeMonthStats?.periodLabel}
                            </span>
                            <span className="text-xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
                              {metric === 'UNITS' ? activeTotal : formatCurrency(activeTotal)}
                            </span>
                            <span className="text-[10px] font-semibold text-emerald-600">
                              {view.totalLabel}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="h-full flex items-center justify-center text-xs text-slate-500 text-center px-4">
                          Chưa có khách dùng dịch vụ trả phí trong {activeMonthStats?.periodLabel}.
                        </div>
                      ))}

                    {chartMode === 'HORIZONTAL_BAR' && (
                      <ChartJsBar data={horizontalBarData} options={horizontalBarOptions} />
                    )}

                    {chartMode === 'POLAR' &&
                      (activeTotal > 0 ? (
                        <PolarArea data={circleData} options={polarOptions} />
                      ) : (
                        <div className="h-full flex items-center justify-center text-xs text-slate-500 text-center px-4">
                          Chưa có khách dùng dịch vụ trả phí trong {activeMonthStats?.periodLabel}.
                        </div>
                      ))}
                  </>
                )}
              </div>
            </div>

            {/* Bảng chi tiết từng dịch vụ trả phí */}
            <div className="space-y-2.5 tabular-nums">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto max-h-52 overflow-y-auto custom-scrollbar">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold sticky top-0">
                    <tr>
                      <th className="px-3.5 py-2.5">Dịch vụ trả phí</th>
                      <th className="px-3 py-2.5 text-right">Lượt dùng</th>
                      <th className="px-3 py-2.5 text-right">Được giảm</th>
                      <th className="px-3.5 py-2.5 text-right">Khách đã trả</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {activeServices.map((svc, idx) => {
                      const prevVal = prevByServiceId.get(svc.serviceId)?.totalUnitsOrdered ?? 0;
                      const diff = svc.totalUnitsOrdered - prevVal;
                      const showDiff = activePeriodTab !== 'PREVIOUS_MONTH';
                      return (
                        <tr
                          key={svc.serviceId}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                        >
                          <td className="px-3.5 py-2.5">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{
                                  backgroundColor:
                                    SERVICE_CHART_COLORS[idx % SERVICE_CHART_COLORS.length],
                                }}
                              />
                              <div>
                                <div className="font-bold text-slate-900 dark:text-slate-100">
                                  {svc.serviceName}
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {svc.preBookedUnitsCount} mua kèm • {svc.includedFreeUnitsCount} tặng
                                  • {svc.inStayUnitsCount} mua lúc ở
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <span className="font-extrabold text-slate-900 dark:text-slate-100">
                                {svc.totalUnitsOrdered} {svc.unit}
                              </span>
                              {showDiff && (
                                <span
                                  className={cn(
                                    'inline-flex items-center text-[10px] font-bold px-1.5 py-0.5 rounded-md',
                                    diff > 0
                                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                      : diff < 0
                                        ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                                        : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
                                  )}
                                  title="So với tháng trước"
                                >
                                  {diff > 0 ? (
                                    <>
                                      <ArrowUpRight className="h-3 w-3" />+{diff}
                                    </>
                                  ) : diff < 0 ? (
                                    <>
                                      <ArrowDownRight className="h-3 w-3" />
                                      {diff}
                                    </>
                                  ) : (
                                    <>
                                      <Minus className="h-2.5 w-2.5" />0
                                    </>
                                  )}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap">
                            {formatCurrency(svc.discountAmountVnd)}
                            {svc.compensatedAmountVnd > 0 && (
                              <div className="text-[10px] font-medium text-slate-500">
                                + {formatCurrency(svc.compensatedAmountVnd)} bù vào số dư
                              </div>
                            )}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-extrabold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                            {formatCurrency(svc.paidAmountVnd)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="rounded-xl bg-emerald-600/10 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-800/60 px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-medium text-emerald-900 dark:text-emerald-200">
                    Tổng tiền khách đã trả cho dịch vụ ({activeMonthStats?.periodLabel} •{' '}
                    {activeMonthStats?.totalOrdersCount ?? 0} hóa đơn)
                  </p>
                  <p className="text-lg font-extrabold text-emerald-800 dark:text-emerald-300">
                    {formatCurrency(activeMonthStats?.paidAmountVnd ?? 0)} •{' '}
                    {activeMonthStats?.totalUnitsOrdered ?? 0} lượt dùng
                  </p>
                  <p className="text-[11px] text-emerald-900/80 dark:text-emerald-200/80">
                    Giá gốc {formatCurrency(activeMonthStats?.grossAmountVnd ?? 0)}, được giảm{' '}
                    {formatCurrency(activeMonthStats?.discountAmountVnd ?? 0)}
                    {(activeMonthStats?.compensatedAmountVnd ?? 0) > 0 && (
                      <>
                        . Bù thêm vào số dư khách{' '}
                        {formatCurrency(activeMonthStats?.compensatedAmountVnd ?? 0)}
                      </>
                    )}
                  </p>
                </div>
                <Badge variant="success" size="sm" className="shrink-0">
                  {activePeriodTab === 'PREVIOUS_MONTH' ? 'Tháng trước' : 'Tháng hiện tại'}
                </Badge>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
