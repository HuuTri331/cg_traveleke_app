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
  Trophy,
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
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  analyticsApi,
  type AccessibleStatisticsHotelItem,
  type HotelTeamStaffPerformanceResponse,
  type StaffScoreCriterion,
  type TeamStaffRankingRow,
} from '@/services/api/analytics.api';
import { StaffCriterionScoreCards } from '@/features/staff-performance/components/StaffCriterionScoreCards';
import { StaffScoreCaseLogPanel } from '@/features/staff-performance/components/StaffScoreCaseLogPanel';
import { TopSevenStaffChartCard } from '@/features/staff-performance/components/TopSevenStaffChartCard';
import { STAFF_SCORE_CRITERIA_META } from '@/features/staff-performance/staff-score-criteria';
import { cn } from '@/lib/utils';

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
type LeaderboardSortBy = 'TOTAL_POINTS' | StaffScoreCriterion;

function criterionScore(row: TeamStaffRankingRow, criterion: StaffScoreCriterion) {
  const item = row.score.criteria.find((c) => c.criterion === criterion);
  return { cases: item?.casesCount ?? 0, points: item?.points ?? 0 };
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
  const [sortBy, setSortBy] = useState<LeaderboardSortBy>('TOTAL_POINTS');
  const [selectedStaffFilterId, setSelectedStaffFilterId] = useState<string>('ALL');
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

  // Mặc định theo tổng điểm; chọn một tiêu chí thì xếp theo điểm của tiêu chí đó, bằng điểm thì xét tổng.
  const sortedLeaderboard = useMemo(() => {
    const rows = [...(activeMonthStats?.staffLeaderboard || [])];
    if (sortBy === 'TOTAL_POINTS') return rows;
    return rows.sort(
      (a, b) =>
        criterionScore(b, sortBy).points - criterionScore(a, sortBy).points ||
        b.score.totalPoints - a.score.totalPoints,
    );
  }, [activeMonthStats, sortBy]);

  const maxTotalPoints = useMemo(
    () => Math.max(1, ...sortedLeaderboard.map((r) => r.score.totalPoints)),
    [sortedLeaderboard],
  );

  const filteredCaseLogs = useMemo(() => {
    const kw = searchKeyword.trim().toLowerCase();
    return (activeMonthStats?.caseLogs || []).filter((log) => {
      if (selectedStaffFilterId !== 'ALL' && log.staffUserId !== selectedStaffFilterId) {
        return false;
      }
      if (!kw) return true;
      return [
        log.bookingCode,
        log.staffName,
        log.customerName,
        log.initialConsultantStaffName || '',
        ...log.ticketCodes,
      ].some((text) => text.toLowerCase().includes(kw));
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
        description="Điểm của từng nhân viên theo 4 tiêu chí, cộng dồn từ những việc chính họ đã làm."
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

      {/* Tổng quan đội ngũ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 tabular-nums">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Tổng điểm toàn đội ({activeMonthStats?.periodLabel || '—'})
            </span>
            <Trophy className="h-4.5 w-4.5 text-brand-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {activeMonthStats?.score.totalPoints ?? 0}{' '}
            <span className="text-xs font-semibold text-slate-500">
              điểm từ {activeMonthStats?.score.totalCases ?? 0} ca
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Nhân sự có ca trong kỳ</span>
            <Users className="h-4.5 w-4.5 text-brand-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {activeMonthStats?.activeParticipatingStaffCount ?? 0}{' '}
            <span className="text-xs font-semibold text-slate-500">
              / {activeMonthStats?.totalStaffCount ?? 0} nhân viên
            </span>
          </div>
        </div>
      </div>

      <StaffCriterionScoreCards
        score={activeMonthStats?.score}
        previousScore={
          activePeriodTab === 'PREVIOUS_MONTH' ? undefined : teamData?.previousMonth.score
        }
        loading={isBusy}
      />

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
                Nhấn vào một nhân viên để xem riêng các ca đã được cộng điểm của người đó.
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
              {[
                { id: 'TOTAL_POINTS' as const, label: 'Tổng điểm' },
                ...STAFF_SCORE_CRITERIA_META.map((m) => ({ id: m.id, label: m.shortLabel })),
              ].map((opt) => (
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
                  {STAFF_SCORE_CRITERIA_META.map((meta) => (
                    <th key={meta.id} className="px-3 py-3 text-center" title={meta.label}>
                      {meta.shortLabel}
                    </th>
                  ))}
                  <th className="px-4 py-3 min-w-[210px]">Tổng điểm</th>
                  <th className="px-4 py-3 text-right">Tra cứu chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {sortedLeaderboard.map((staff, index) => {
                  const isSelected = selectedStaffFilterId === staff.staffUserId;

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
                          {staff.email}
                        </div>
                      </td>
                      {STAFF_SCORE_CRITERIA_META.map((meta) => {
                        const { cases, points } = criterionScore(staff, meta.id);
                        return (
                          <td key={meta.id} className="px-3 py-3 text-center">
                            <div className={cn('font-bold', cases > 0 ? meta.textClass : 'text-slate-400')}>
                              {points} điểm
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">{cases} ca</div>
                          </td>
                        );
                      })}
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            {staff.score.totalPoints} điểm
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {staff.pointsSharePercent}% toàn đội
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                          {STAFF_SCORE_CRITERIA_META.map((meta) => {
                            const { cases, points } = criterionScore(staff, meta.id);
                            return (
                              <div
                                key={meta.id}
                                className="h-full"
                                style={{
                                  width: `${(points / maxTotalPoints) * 100}%`,
                                  backgroundColor: meta.color,
                                }}
                                title={`${meta.shortLabel}: ${cases} ca, ${points} điểm`}
                              />
                            );
                          })}
                        </div>
                        {activePeriodTab === 'CURRENT_MONTH' && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                            Tháng trước: {staff.previousMonthTotalPoints} điểm
                          </div>
                        )}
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
                          {isSelected ? 'Đang xem' : 'Xem ca'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Nhật ký từng ca được cộng điểm */}
        <div className="p-6 space-y-4 bg-slate-50/30 dark:bg-slate-950/20">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Chi tiết từng ca được cộng điểm ({activeMonthStats?.periodLabel || '—'})
            </h3>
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
                    {s.fullName} ({s.score.totalPoints} điểm)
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

          <StaffScoreCaseLogPanel logs={filteredCaseLogs} showStaffName />
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
        {STAFF_SCORE_CRITERIA_META.map((meta) => (
          <TopSevenStaffChartCard key={meta.id} criterion={meta} data={teamData} loading={isBusy} />
        ))}
      </div>
    </div>
  );
}
