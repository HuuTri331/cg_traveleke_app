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
  Trophy,
  Calendar,
  Building2,
  RefreshCw,
  Lock,
  BarChart3,
  PieChart as PieChartIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  analyticsApi,
  type PersonalStaffPerformanceResponse,
  type StaffDailyScorePoint,
  type StaffScoreCriterion,
  type StaffScoreSummary,
} from '@/services/api/analytics.api';
import { cn } from '@/lib/utils';
import { STAFF_SCORE_CRITERIA_META } from '../staff-score-criteria';
import { StaffCriterionScoreCards } from './StaffCriterionScoreCards';
import { StaffScoreCaseLogPanel } from './StaffScoreCaseLogPanel';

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
    const casesOf = (score: StaffScoreSummary, id: StaffScoreCriterion) =>
      score.criteria.find((c) => c.criterion === id)?.casesCount ?? 0;
    return STAFF_SCORE_CRITERIA_META.map((meta) => ({
      metric: meta.shortLabel,
      previousCount: casesOf(perfData.previousMonth.score, meta.id),
      currentCount: casesOf(perfData.currentMonth.score, meta.id),
    }));
  }, [perfData]);

  const doughnutData = useMemo(
    () => ({
      labels: STAFF_SCORE_CRITERIA_META.map((meta) => meta.shortLabel),
      datasets: [
        {
          data: STAFF_SCORE_CRITERIA_META.map(
            (meta) =>
              activeMonthStats?.score.criteria.find((c) => c.criterion === meta.id)?.points ?? 0,
          ),
          backgroundColor: STAFF_SCORE_CRITERIA_META.map((meta) => meta.color),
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

  const activeScore = activeMonthStats?.score;

  return (
    <section
      id="my-performance"
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden"
    >
      {/* Header thống kê điểm cá nhân */}
      <div className="border-b border-slate-200 dark:border-slate-800 px-6 py-4 space-y-3 bg-slate-50/60 dark:bg-slate-800/40">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600 text-[#E8A700]">
                <Trophy className="h-4 w-4" />
              </span>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Điểm hiệu suất làm việc cá nhân
              </h2>
              <Badge variant="brand" size="sm">
                <Lock className="h-3 w-3 mr-1 inline" />
                Chỉ riêng tài khoản của bạn
              </Badge>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Điểm cộng dồn từ những việc chính bạn đã làm theo 4 tiêu chí. Đơn bị khách hủy sẽ không
              còn được tính điểm.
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
                {perfData?.currentMonth.score.totalPoints ?? 0} điểm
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
                {perfData?.previousMonth.score.totalPoints ?? 0} điểm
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
                <span>Tỷ trọng điểm</span>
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

        <div className="flex flex-wrap items-end justify-between gap-3 tabular-nums">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Tổng điểm {activeMonthStats?.periodLabel || '—'}
            </p>
            {loading ? (
              <div className="mt-1 h-10 w-32 rounded ops-skeleton" />
            ) : (
              <p className="text-4xl font-bold text-slate-900 dark:text-slate-100">
                {activeScore?.totalPoints ?? 0}{' '}
                <span className="text-sm font-semibold text-slate-500">điểm</span>
              </p>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {activeScore?.totalCases ?? 0} ca đã thực hiện • Tháng trước:{' '}
            <strong>{perfData?.previousMonth.score.totalPoints ?? 0} điểm</strong>
          </p>
        </div>

        <StaffCriterionScoreCards
          score={activeScore}
          previousScore={
            activePeriodTab === 'PREVIOUS_MONTH' ? undefined : perfData?.previousMonth.score
          }
          loading={loading}
        />

        {/* Số ca theo từng ngày của riêng nhân viên */}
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
                {STAFF_SCORE_CRITERIA_META.map((meta) => (
                  <Bar
                    key={meta.id}
                    dataKey={(day: StaffDailyScorePoint) => day.casesByCriterion[meta.id]}
                    name={meta.shortLabel}
                    stackId="personal"
                    fill={meta.color}
                    maxBarSize={20}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Chi tiết từng ca được cộng điểm ({activeMonthStats?.periodLabel || '—'})
          </h3>
          <StaffScoreCaseLogPanel logs={activeMonthStats?.caseLogs || []} />
        </div>
      </div>
    </section>
  );
}
