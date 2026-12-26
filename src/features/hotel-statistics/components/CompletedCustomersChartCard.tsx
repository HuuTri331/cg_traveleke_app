'use client';

import React, { useState, useMemo } from 'react';
import { Doughnut, Radar as ChartJsRadar } from 'react-chartjs-2';
import type { ChartOptions } from 'chart.js';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  AreaChart,
  Bar,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend as RechartsLegend,
} from 'recharts';
import {
  BarChart3,
  PieChart as PieChartIcon,
  Layers,
  TrendingUp,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import type { HotelMonthlyStatisticsResponse } from '@/services/api/analytics.api';
import { cn } from '@/lib/utils';

type CustomerChartMode =
  | 'DAILY_COMPOSED'
  | 'PATTERN_DOUGHNUT'
  | 'ROOM_TYPE_BAR'
  | 'ROOM_RADAR_AREA';

function formatViDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export interface CompletedCustomersChartCardProps {
  periodLabel: string;
  data: HotelMonthlyStatisticsResponse['completedCustomers'] | null;
  loading: boolean;
}

export function CompletedCustomersChartCard({
  periodLabel,
  data,
  loading,
}: CompletedCustomersChartCardProps) {
  const [chartMode, setChartMode] = useState<CustomerChartMode>('DAILY_COMPOSED');
  const [showCustomersTable, setShowCustomersTable] = useState(false);

  const doughnutData = useMemo(() => {
    const slices = data?.byBookingPattern || [];
    return {
      labels: slices.map((s) => s.label),
      datasets: [
        {
          label: 'Số khách đã ở',
          data: slices.map((s) => s.stayedGuestsCount),
          backgroundColor: ['#1E4752', '#0284C7', '#E8A700'],
          borderColor: '#ffffff',
          borderWidth: 2,
          hoverOffset: 8,
        },
      ],
    };
  }, [data?.byBookingPattern]);

  const doughnutOptions: ChartOptions<'doughnut'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      cutout: '64%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: { boxWidth: 11, padding: 12, font: { size: 11 } },
        },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const val = Number(ctx.parsed || 0);
              const total = data?.totalStayedGuests || 0;
              const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
              return ` ${ctx.label}: ${val} khách (${pct}%)`;
            },
          },
        },
      },
    }),
    [data?.totalStayedGuests],
  );

  const guestsOf = (key: 'SINGLE_ROOM' | 'MULTI_ROOM_SAME_TYPE' | 'MULTI_TYPE_OR_REPEAT') =>
    data?.byBookingPattern.find((s) => s.key === key)?.stayedGuestsCount ?? 0;

  const radarData = useMemo(() => {
    const rt = data?.byRoomType || [];
    return {
      labels: rt.map((r) => r.roomTypeName),
      datasets: [
        {
          label: 'Số khách đã ở',
          data: rt.map((r) => r.stayedGuestsCount),
          backgroundColor: 'rgba(30, 71, 82, 0.22)',
          borderColor: '#1E4752',
          pointBackgroundColor: '#1E4752',
          borderWidth: 2,
        },
        {
          label: 'Số phòng hoàn tất check-out',
          data: rt.map((r) => r.completedRoomsCount),
          backgroundColor: 'rgba(232, 167, 0, 0.20)',
          borderColor: '#E8A700',
          pointBackgroundColor: '#E8A700',
          borderWidth: 2,
        },
      ],
    };
  }, [data?.byRoomType]);

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs flex flex-col overflow-hidden h-full">
      {/* Header */}
      <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-600 text-[#E8A700] text-xs font-bold">
                1
              </span>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                Khách hàng hoàn tất lưu trú ({periodLabel})
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Đếm{' '}
              <strong className="text-slate-700 dark:text-slate-200">
                số người thực tế đã check-in ở từng phòng
              </strong>
              , của các hóa đơn đã trả phòng xong và qua giờ trả phòng. Một hóa đơn 4 phòng có 7 người
              đến ở thì tính 7 khách.
            </p>
          </div>
          <Badge variant="brand" size="sm">
            Theo số người ở
          </Badge>
        </div>

        {/* Multi-chart mode tabs */}
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs">
          {(
            [
              { id: 'DAILY_COMPOSED', label: 'Cột & Lũy kế', icon: BarChart3 },
              { id: 'PATTERN_DOUGHNUT', label: 'Vành khuyên', icon: PieChartIcon },
              { id: 'ROOM_TYPE_BAR', label: 'Thanh ngang', icon: Layers },
              { id: 'ROOM_RADAR_AREA', label: 'Radar & Miền', icon: TrendingUp },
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
                  'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold transition-all cursor-pointer',
                  active
                    ? 'bg-white dark:bg-slate-900 text-brand-700 dark:text-brand-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200',
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Body */}
      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        {loading ? (
          <div className="h-[290px] w-full rounded-xl ops-skeleton" />
        ) : (
          <>
            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40 p-3.5">
              <div className="h-[280px] w-full">
                {chartMode === 'DAILY_COMPOSED' && (
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={data?.dailyTimeline || []}
                      margin={{ top: 8, right: 12, left: -10, bottom: 2 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                      <XAxis dataKey="dayLabel" tick={{ fontSize: 10 }} interval={2} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <RechartsTooltip
                        formatter={(val: unknown, name: unknown) => [
                          `${Number(val || 0)}`,
                          String(name || ''),
                        ]}
                      />
                      <RechartsLegend wrapperStyle={{ fontSize: 11 }} />
                      <Bar
                        dataKey="stayedGuestsCount"
                        name="Khách trả phòng xong"
                        fill="#1E4752"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={22}
                      />
                      <Bar
                        dataKey="completedInvoicesCount"
                        name="Hóa đơn hoàn tất"
                        fill="#94A3B8"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={16}
                      />
                      <Line
                        type="monotone"
                        dataKey="cumulativeStayedGuests"
                        name="Lũy kế số khách"
                        stroke="#E8A700"
                        strokeWidth={2.5}
                        dot={false}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                )}

                {chartMode === 'PATTERN_DOUGHNUT' && (
                  <div className="relative h-full w-full flex items-center justify-center">
                    {(data?.totalStayedGuests ?? 0) > 0 ? (
                      <>
                        <Doughnut data={doughnutData} options={doughnutOptions} />
                        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-12">
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            Tổng số khách
                          </span>
                          <span className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
                            {data?.totalStayedGuests ?? 0}
                          </span>
                        </div>
                      </>
                    ) : (
                      <p className="text-center text-xs text-slate-500 dark:text-slate-400 px-4">
                        Chưa có khách hàng nào hoàn tất hóa đơn và qua thời gian check-out trong kỳ
                        này.
                      </p>
                    )}
                  </div>
                )}

                {chartMode === 'ROOM_TYPE_BAR' && (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      layout="vertical"
                      data={data?.byRoomType || []}
                      margin={{ top: 6, right: 18, left: 10, bottom: 6 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                      <YAxis
                        type="category"
                        dataKey="roomTypeName"
                        width={118}
                        tick={{ fontSize: 11 }}
                      />
                      <RechartsTooltip />
                      <RechartsLegend wrapperStyle={{ fontSize: 11 }} />
                      <Bar
                        dataKey="stayedGuestsCount"
                        name="Số khách đã ở"
                        fill="#1E4752"
                        radius={[0, 4, 4, 0]}
                        barSize={14}
                      />
                      <Bar
                        dataKey="completedRoomsCount"
                        name="Tổng phòng hoàn tất"
                        fill="#E8A700"
                        radius={[0, 4, 4, 0]}
                        barSize={14}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}

                {chartMode === 'ROOM_RADAR_AREA' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 h-full">
                    <div className="h-full">
                      {(data?.byRoomType.length ?? 0) >= 3 ? (
                        <ChartJsRadar
                          data={radarData}
                          options={{
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: {
                              legend: {
                                position: 'bottom',
                                labels: { boxWidth: 10, font: { size: 10 } },
                              },
                            },
                            scales: { r: { ticks: { stepSize: 1, font: { size: 9 } } } },
                          }}
                        />
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={data?.byRoomType || []}>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                            <XAxis dataKey="roomTypeName" tick={{ fontSize: 10 }} />
                            <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                            <RechartsTooltip />
                            <Bar
                              dataKey="stayedGuestsCount"
                              name="Số khách đã ở"
                              fill="#1E4752"
                              radius={[4, 4, 0, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      )}
                    </div>
                    <div className="h-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={data?.dailyTimeline || []}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                          <XAxis dataKey="dayLabel" tick={{ fontSize: 10 }} interval={4} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                          <RechartsTooltip />
                          <Area
                            type="monotone"
                            dataKey="cumulativeStayedGuests"
                            name="Lũy kế số khách"
                            stroke="#1E4752"
                            fill="rgba(30, 71, 82, 0.18)"
                            strokeWidth={2}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Compact Pattern Breakdown + Summary Footer */}
            <div className="space-y-2.5 tabular-nums">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-2.5">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Đặt 1 phòng
                  </span>
                  <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {guestsOf('SINGLE_ROOM')} khách
                  </span>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-2.5">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Nhiều phòng cùng loại
                  </span>
                  <span className="text-sm font-bold text-sky-700 dark:text-sky-300">
                    {guestsOf('MULTI_ROOM_SAME_TYPE')} khách
                  </span>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-2.5">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    Nhiều loại phòng / nhiều đơn
                  </span>
                  <span className="text-sm font-bold text-amber-700 dark:text-amber-300">
                    {guestsOf('MULTI_TYPE_OR_REPEAT')} khách
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-brand-600 text-white px-4 py-3 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] text-white/80">
                    Tổng khách hoàn tất lưu trú ({data?.totalCompletedInvoices ?? 0} đơn •{' '}
                    {data?.totalCompletedRooms ?? 0} phòng • {data?.totalUniqueCustomers ?? 0} tài
                    khoản đặt)
                  </p>
                  <p className="text-lg font-extrabold text-[#F5C451]">
                    {data?.totalStayedGuests ?? 0} khách
                    {(data?.totalBookedGuests ?? 0) !== (data?.totalStayedGuests ?? 0) && (
                      <span className="ml-1.5 text-[11px] font-medium text-white/80">
                        (đã đặt {data?.totalBookedGuests ?? 0})
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {(data?.customers.length ?? 0) > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowCustomersTable((prev) => !prev)}
                      className="rounded-lg bg-white/15 hover:bg-white/25 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors cursor-pointer"
                    >
                      {showCustomersTable ? 'Ẩn danh sách' : 'Xem chi tiết'}
                    </button>
                  )}
                  <CheckCircle2 className="h-6 w-6 text-[#F5C451] shrink-0" />
                </div>
              </div>

              {showCustomersTable && (data?.customers.length ?? 0) > 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto max-h-56 overflow-y-auto custom-scrollbar">
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold sticky top-0">
                      <tr>
                        <th className="px-3 py-2">Người đặt</th>
                        <th className="px-3 py-2 text-center">Đơn / Phòng</th>
                        <th className="px-3 py-2">Check-out</th>
                        <th className="px-3 py-2 text-right">Khách ở / đặt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {data!.customers.slice(0, 12).map((c) => (
                        <tr key={c.customerKey}>
                          <td className="px-3 py-2">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {c.fullName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {c.roomTypeNames.join(', ')}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-center text-slate-700 dark:text-slate-300">
                            {c.completedInvoicesCount} đơn / {c.totalRoomsRented} phòng
                          </td>
                          <td className="px-3 py-2 text-[11px] text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3 text-emerald-600" />
                              {formatViDateTime(c.latestCheckOutAt)}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <Badge variant="success" size="sm">
                              {c.stayedGuestsCount}/{c.bookedGuestsCount} khách
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
