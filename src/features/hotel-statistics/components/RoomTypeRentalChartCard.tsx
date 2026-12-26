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
  BedDouble,
  BarChart3,
  PieChart as PieChartIcon,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import type { HotelRoomTypeRentalComparisonResponse } from '@/services/api/analytics.api';
import { cn } from '@/lib/utils';

const ROOM_CHART_COLORS = [
  '#1E4752',
  '#0284C7',
  '#E8A700',
  '#059669',
  '#4F46E5',
  '#D97706',
  '#E11D48',
  '#0D9488',
];

type PeriodTab = 'CURRENT_MONTH' | 'PREVIOUS_MONTH' | 'COMPARE_BOTH';
type RoomRentalChartMode = 'BAR' | 'DOUGHNUT' | 'HORIZONTAL_BAR' | 'POLAR';
type RoomRentalMetric = 'ROOMS' | 'NIGHTS';

const METRICS = {
  ROOMS: { key: 'totalRentedRoomsCount', unit: 'phòng', label: 'Số phòng được thuê' },
  NIGHTS: { key: 'totalRentedRoomNights', unit: 'đêm', label: 'Số đêm trong tháng' },
} as const;

export interface RoomTypeRentalChartCardProps {
  data: HotelRoomTypeRentalComparisonResponse | null;
  loading: boolean;
}

export function RoomTypeRentalChartCard({ data, loading }: RoomTypeRentalChartCardProps) {
  // Mặc định hiển thị Tháng hiện tại trước; Quản lý click Tab Badge để chuyển xem Tháng trước
  const [activePeriodTab, setActivePeriodTab] = useState<PeriodTab>('CURRENT_MONTH');
  const [chartMode, setChartMode] = useState<RoomRentalChartMode>('BAR');
  const [metric, setMetric] = useState<RoomRentalMetric>('ROOMS');
  const { key: metricKey, unit: metricUnit, label: metricLabel } = METRICS[metric];

  const activeMonthStats = useMemo(() => {
    if (!data) return null;
    return activePeriodTab === 'PREVIOUS_MONTH' ? data.previousMonth : data.currentMonth;
  }, [data, activePeriodTab]);

  const prevByRoomId = useMemo(
    () => new Map((data?.previousMonth.roomTypes || []).map((r) => [r.roomTypeId, r])),
    [data?.previousMonth.roomTypes],
  );

  const comparisonRows = useMemo(
    () =>
      (data?.currentMonth.roomTypes || []).map((r) => ({
        roomTypeName: r.roomTypeName,
        currentCount: r[metricKey],
        previousCount: prevByRoomId.get(r.roomTypeId)?.[metricKey] ?? 0,
      })),
    [data?.currentMonth.roomTypes, prevByRoomId, metricKey],
  );

  const activeRoomTypes = useMemo(
    () => activeMonthStats?.roomTypes || [],
    [activeMonthStats?.roomTypes],
  );

  const activeTotal = activeMonthStats?.[metricKey] ?? 0;

  const circleData = useMemo(
    () => ({
      labels: activeRoomTypes.map((r) => r.roomTypeName),
      datasets: [
        {
          label: metricLabel,
          data: activeRoomTypes.map((r) => r[metricKey]),
          backgroundColor: activeRoomTypes.map(
            (_, idx) => ROOM_CHART_COLORS[idx % ROOM_CHART_COLORS.length],
          ),
          borderColor: '#ffffff',
          borderWidth: 2,
          hoverOffset: 8,
        },
      ],
    }),
    [activeRoomTypes, metricKey, metricLabel],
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
              return ` ${ctx.label}: ${val} ${metricUnit} (${pct}%)`;
            },
          },
        },
      },
    }),
    [activeTotal, metricUnit],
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
        r: { ticks: { precision: 0, font: { size: 10 } } },
      },
    }),
    [],
  );

  const horizontalBarData = useMemo(
    () => ({
      labels: activeRoomTypes.map((r) => r.roomTypeName),
      datasets: [
        {
          label: metricLabel,
          data: activeRoomTypes.map((r) => r[metricKey]),
          backgroundColor: '#1E4752',
          borderRadius: 5,
          barThickness: 18,
        },
      ],
    }),
    [activeRoomTypes, metricKey, metricLabel],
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
          ticks: { precision: 0 },
          grid: { color: 'rgba(148, 163, 184, 0.16)' },
        },
        y: {
          grid: { display: false },
        },
      },
    }),
    [],
  );

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs flex flex-col overflow-hidden h-full">
      {/* Header + Period Tab Badges */}
      <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-600 text-white text-xs font-bold">
                3
              </span>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                Số lượng đặt thuê cho mỗi loại phòng
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Tính mọi phòng khách đã đặt và không hủy: cộng khi khách check-in, hoặc khi hết lịch trả phòng
              mà khách <strong className="text-slate-700 dark:text-slate-200">không đến</strong>. Khách
              ở qua 2 tháng thì mỗi tháng tính đúng số đêm của tháng đó.
            </p>
          </div>
          <BedDouble className="h-5 w-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
        </div>

        {/* TAB BADGES: Mặc định Tháng hiện tại + Click xem Tháng trước + Đối sánh */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Chọn tháng xem thống kê loại phòng"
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
                  ? 'bg-brand-600 text-white border-brand-600 shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-brand-400',
              )}
            >
              <span>Tháng hiện tại ({data?.currentMonth.periodLabel || '...'})</span>
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.2 text-[10px]',
                  activePeriodTab === 'CURRENT_MONTH'
                    ? 'bg-[#E8A700] text-slate-950 font-extrabold'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300',
                )}
              >
                {data?.currentMonth[metricKey] ?? 0} {metricUnit}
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
                  ? 'bg-sky-600 text-white border-sky-600 shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-sky-400',
              )}
            >
              <span>Tháng trước ({data?.previousMonth.periodLabel || '...'})</span>
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.2 text-[10px]',
                  activePeriodTab === 'PREVIOUS_MONTH'
                    ? 'bg-white text-sky-900 font-extrabold'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300',
                )}
              >
                {data?.previousMonth[metricKey] ?? 0} {metricUnit}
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
                { id: 'ROOMS', label: 'Số phòng' },
                { id: 'NIGHTS', label: 'Số đêm' },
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
                    ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 shadow-2xs'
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
                  { id: 'BAR', label: 'Cột', icon: BarChart3 },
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
                        ? 'bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 shadow-2xs'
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
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={comparisonRows}
                      margin={{ top: 8, right: 16, left: -10, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                      <XAxis dataKey="roomTypeName" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <RechartsTooltip
                        formatter={(val: unknown, name: unknown) => [
                          `${Number(val || 0)} ${metricUnit}`,
                          String(name || ''),
                        ]}
                      />
                      <RechartsLegend wrapperStyle={{ fontSize: 11 }} />
                      <Bar
                        dataKey="previousCount"
                        name={`Tháng trước (${data?.previousMonth.periodLabel || ''})`}
                        fill="#94A3B8"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={36}
                      />
                      <Bar
                        dataKey="currentCount"
                        name={`Tháng hiện tại (${data?.currentMonth.periodLabel || ''})`}
                        fill="#1E4752"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={36}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : activeRoomTypes.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">
                    Khách sạn chưa khai báo danh mục loại phòng.
                  </div>
                ) : (
                  <>
                    {chartMode === 'BAR' && (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={activeRoomTypes}
                          margin={{ top: 8, right: 16, left: -10, bottom: 4 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                          <XAxis dataKey="roomTypeName" tick={{ fontSize: 11 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <RechartsTooltip
                            formatter={(val: unknown, name: unknown) => [
                              `${Number(val || 0)} ${metricUnit}`,
                              String(name || ''),
                            ]}
                          />
                          <RechartsLegend wrapperStyle={{ fontSize: 11 }} />
                          <Bar
                            dataKey={metricKey}
                            name={metricLabel}
                            fill="#1E4752"
                            radius={[5, 5, 0, 0]}
                            maxBarSize={44}
                          />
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
                            <span className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
                              {activeTotal}
                            </span>
                            <span className="text-[10px] font-semibold text-sky-600">
                              {metric === 'ROOMS' ? 'phòng được thuê' : 'đêm được thuê'}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="h-full flex items-center justify-center text-xs text-slate-500 text-center px-4">
                          Chưa có {metricUnit} nào được ghi nhận trong{' '}
                          {activeMonthStats?.periodLabel}.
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
                          Chưa có {metricUnit} nào được ghi nhận trong {activeMonthStats?.periodLabel}.
                        </div>
                      ))}
                  </>
                )}
              </div>
            </div>

            {/* Bảng thống kê rõ ràng từng loại phòng (Standard, Deluxe, Suite...) */}
            <div className="space-y-2.5 tabular-nums">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto max-h-52 overflow-y-auto custom-scrollbar">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold sticky top-0">
                    <tr>
                      <th className="px-3.5 py-2.5">Loại phòng</th>
                      <th className="px-3 py-2.5 text-right">Phòng được thuê</th>
                      <th className="px-3 py-2.5 text-right">Trễ / No-show</th>
                      <th className="px-3.5 py-2.5 text-right">
                        Số đêm ({activeMonthStats?.periodLabel})
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {activeRoomTypes.map((rt, idx) => {
                      const prevVal = prevByRoomId.get(rt.roomTypeId)?.totalRentedRoomsCount ?? 0;
                      const diff = rt.totalRentedRoomsCount - prevVal;
                      const showDiff = activePeriodTab !== 'PREVIOUS_MONTH';
                      return (
                        <tr
                          key={rt.roomTypeId}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                        >
                          <td className="px-3.5 py-2.5">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{
                                  backgroundColor:
                                    ROOM_CHART_COLORS[idx % ROOM_CHART_COLORS.length],
                                }}
                              />
                              <span className="font-bold text-slate-900 dark:text-slate-100">
                                {rt.roomTypeName}
                              </span>
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <span className="font-extrabold text-slate-900 dark:text-slate-100">
                                {rt.totalRentedRoomsCount} phòng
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
                          <td className="px-3 py-2.5 text-right font-semibold text-slate-700 dark:text-slate-300">
                            {rt.lateRoomsCount} / {rt.noShowRoomsCount}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-semibold text-slate-700 dark:text-slate-300">
                            {rt.totalRentedRoomNights} đêm
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                <strong>Trễ</strong>: tới giờ nhận mà khách chưa đến, chưa cộng vào cột “Phòng được thuê”.{' '}
                <strong>No-show</strong>: hết lịch trả phòng khách vẫn không đến, đã cộng.
              </p>

              <div className="rounded-xl bg-sky-600/10 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-800/60 px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-medium text-sky-900 dark:text-sky-200">
                    Tổng phòng được thuê ({activeMonthStats?.periodLabel} •{' '}
                    {activeMonthStats?.qualifyingInvoicesCount ?? 0} hóa đơn)
                  </p>
                  <p className="text-lg font-extrabold text-sky-800 dark:text-sky-300">
                    {activeMonthStats?.totalRentedRoomsCount ?? 0} phòng •{' '}
                    {activeMonthStats?.totalRentedRoomNights ?? 0} đêm
                  </p>
                  {(activeMonthStats?.noShowRoomsCount ?? 0) > 0 && (
                    <p className="text-[11px] text-sky-900 dark:text-sky-200">
                      Trong đó {activeMonthStats?.noShowRoomsCount} phòng khách đặt nhưng không đến ở.
                    </p>
                  )}
                </div>
                <Badge variant="info" size="sm">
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
