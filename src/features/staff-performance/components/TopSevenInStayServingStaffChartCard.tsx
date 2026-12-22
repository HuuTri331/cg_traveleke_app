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
  ConciergeBell,
  Trophy,
  BarChart3,
  PieChart as PieChartIcon,
  Layers,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import type { HotelTeamStaffPerformanceResponse } from '@/services/api/analytics.api';
import { cn } from '@/lib/utils';

const TOP7_SERVE_COLORS = [
  '#059669',
  '#1E4752',
  '#0D9488',
  '#E8A700',
  '#0284C7',
  '#4F46E5',
  '#64748B',
];

type PeriodTab = 'CURRENT_MONTH' | 'PREVIOUS_MONTH' | 'COMPARE_BOTH';
type TopChartMode = 'RANKED_BAR' | 'HORIZONTAL_BAR' | 'DOUGHNUT' | 'POLAR';

export interface TopSevenInStayServingStaffChartCardProps {
  data: HotelTeamStaffPerformanceResponse | null;
  loading: boolean;
}

export function TopSevenInStayServingStaffChartCard({
  data,
  loading,
}: TopSevenInStayServingStaffChartCardProps) {
  const [activePeriodTab, setActivePeriodTab] = useState<PeriodTab>('CURRENT_MONTH');
  const [chartMode, setChartMode] = useState<TopChartMode>('HORIZONTAL_BAR');

  const activeMonthStats = useMemo(() => {
    if (!data) return null;
    return activePeriodTab === 'PREVIOUS_MONTH' ? data.previousMonth : data.currentMonth;
  }, [data, activePeriodTab]);

  const top7List = useMemo(
    () => activeMonthStats?.top7InStayServingStaff || [],
    [activeMonthStats],
  );

  const compareRows = useMemo(() => {
    if (!data) return [];
    return data.currentMonth.top7InStayServingStaff.map((item) => ({
      shortName: item.shortName,
      fullName: item.fullName,
      currentCases: item.casesCount,
      previousCases: item.previousMonthCasesCount,
    }));
  }, [data]);

  const circleData = useMemo(
    () => ({
      labels: top7List.map((s) => `#${s.rank} ${s.fullName}`),
      datasets: [
        {
          label: 'Số ca phục vụ lưu trú',
          data: top7List.map((s) => s.casesCount),
          backgroundColor: top7List.map(
            (_, idx) => TOP7_SERVE_COLORS[idx % TOP7_SERVE_COLORS.length],
          ),
          borderColor: '#ffffff',
          borderWidth: 2,
          hoverOffset: 8,
        },
      ],
    }),
    [top7List],
  );

  const doughnutOptions: ChartOptions<'doughnut'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      cutout: '60%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: { boxWidth: 11, padding: 10, font: { size: 11 } },
        },
      },
    }),
    [],
  );

  const polarOptions: ChartOptions<'polarArea'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { boxWidth: 11, padding: 10, font: { size: 10 } },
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
      labels: top7List.map((s) => `#${s.rank} ${s.shortName}`),
      datasets: [
        {
          label: 'Số ca phục vụ khách trong kỳ lưu trú',
          data: top7List.map((s) => s.casesCount),
          backgroundColor: top7List.map(
            (_, idx) => TOP7_SERVE_COLORS[idx % TOP7_SERVE_COLORS.length],
          ),
          borderRadius: 6,
          barThickness: 20,
        },
      ],
    }),
    [top7List],
  );

  const horizontalBarOptions: ChartOptions<'bar'> = useMemo(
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
          ticks: { font: { size: 11, weight: 'bold' } },
        },
      },
    }),
    [],
  );

  const hasNonZeroTop = top7List.some((x) => x.casesCount > 0);

  return (
    <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs flex flex-col overflow-hidden h-full">
      <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-emerald-600 text-white">
                <Trophy className="h-3.5 w-3.5" />
              </span>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                Top 7 nhân viên Phục vụ khách lưu trú nhiều nhất
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Độc lập hoàn toàn với luồng Tư vấn: lấy tối đa{' '}
              <strong className="text-slate-700 dark:text-slate-200">7 nhân viên cao nhất</strong>{' '}
              sắp xếp từ lớn về bé theo số hóa đơn thực tế làm Check-in, phục vụ lưu trú, Check-out hoặc nhận thay ca khi đồng nghiệp nghỉ ốm.
            </p>
          </div>
          <Badge variant="success" size="sm" className="shrink-0">
            Top 7 Phục vụ
          </Badge>
        </div>

        {/* Tab Badges */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div
            role="tablist"
            aria-label="Chọn kỳ xem Top 7 nhân viên phục vụ lưu trú"
            className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activePeriodTab === 'CURRENT_MONTH'}
              onClick={() => setActivePeriodTab('CURRENT_MONTH')}
              className={cn(
                'rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer tabular-nums',
                activePeriodTab === 'CURRENT_MONTH'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300',
              )}
            >
              Tháng này ({data?.currentMonth.periodLabel || '—'})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activePeriodTab === 'PREVIOUS_MONTH'}
              onClick={() => setActivePeriodTab('PREVIOUS_MONTH')}
              className={cn(
                'rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer tabular-nums',
                activePeriodTab === 'PREVIOUS_MONTH'
                  ? 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300',
              )}
            >
              Tháng trước ({data?.previousMonth.periodLabel || '—'})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activePeriodTab === 'COMPARE_BOTH'}
              onClick={() => setActivePeriodTab('COMPARE_BOTH')}
              className={cn(
                'rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer',
                activePeriodTab === 'COMPARE_BOTH'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300',
              )}
            >
              So sánh 2 tháng
            </button>
          </div>

          {activePeriodTab !== 'COMPARE_BOTH' && (
            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 p-0.5 text-xs">
              {(
                [
                  { id: 'HORIZONTAL_BAR', label: 'Xếp hạng ngang', icon: BarChart3 },
                  { id: 'RANKED_BAR', label: 'Cột dọc', icon: ConciergeBell },
                  { id: 'DOUGHNUT', label: 'Vòng tròn', icon: PieChartIcon },
                  { id: 'POLAR', label: 'Polar', icon: Layers },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setChartMode(m.id)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium cursor-pointer',
                      chartMode === m.id
                        ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                        : 'text-slate-500',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{m.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col gap-4">
        <div className="h-[290px] w-full rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30 p-3">
          {loading ? (
            <div className="h-full w-full rounded-lg ops-skeleton" />
          ) : activePeriodTab === 'COMPARE_BOTH' ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={compareRows}
                margin={{ top: 10, right: 12, left: -12, bottom: 12 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="shortName" tick={{ fontSize: 11 }} interval={0} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <RechartsTooltip
                  formatter={(val, name) => [`${Number(val || 0)} ca phục vụ`, String(name)]}
                />
                <RechartsLegend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="previousCases"
                  name={`Tháng trước (${data?.previousMonth.periodLabel || ''})`}
                  fill="#94A3B8"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="currentCases"
                  name={`Tháng này (${data?.currentMonth.periodLabel || ''})`}
                  fill="#059669"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : !hasNonZeroTop ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4">
              <ConciergeBell className="h-9 w-9 text-slate-300 dark:text-slate-600 mb-2" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Chưa phát sinh ca phục vụ lưu trú trong {activeMonthStats?.periodLabel || 'kỳ này'}
              </p>
            </div>
          ) : chartMode === 'HORIZONTAL_BAR' ? (
            <ChartJsBar data={horizontalBarData} options={horizontalBarOptions} />
          ) : chartMode === 'RANKED_BAR' ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={top7List}
                margin={{ top: 10, right: 12, left: -12, bottom: 12 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="shortName" tick={{ fontSize: 11 }} interval={0} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <RechartsTooltip
                  formatter={(val) => [`${Number(val || 0)} ca phục vụ`, 'Số ca phục vụ lưu trú']}
                />
                <Bar
                  dataKey="casesCount"
                  name="Số ca phục vụ lưu trú"
                  fill="#059669"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : chartMode === 'DOUGHNUT' ? (
            <Doughnut data={circleData} options={doughnutOptions} />
          ) : (
            <PolarArea data={circleData} options={polarOptions} />
          )}
        </div>

        {/* Bảng mini Top 7 từ lớn về bé */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Bảng xếp hạng Top 7 Phục vụ lưu trú ({activeMonthStats?.periodLabel || '—'})
            </span>
            <span className="text-[11px] text-slate-500">Từ lớn về bé</span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs tabular-nums">
            {top7List.length === 0 ? (
              <div className="px-3.5 py-4 text-center text-slate-400">Chưa có nhân sự.</div>
            ) : (
              top7List.map((item) => (
                <div
                  key={`top7-serve-${item.staffUserId}`}
                  className="px-3.5 py-2 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={cn(
                        'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
                        item.rank === 1
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                          : item.rank <= 3
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
                      )}
                    >
                      {item.rank}
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {item.fullName}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                      {item.casesCount} ca phục vụ
                    </span>
                    <span className="text-[11px] text-slate-400">
                      ({item.otherFlowCasesCount} ca tư vấn)
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
