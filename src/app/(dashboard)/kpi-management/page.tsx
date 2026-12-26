'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  RotateCcw,
  Calendar,
  Building2,
  User,
  RefreshCw,
} from 'lucide-react';
import {
  staffKpiApi,
  StaffKpiPeriodScoreItem,
} from '@/services/api/staff-kpi.api';
import { hotelsApi } from '@/services/api/hotels.api';
import { hotelStaffApi } from '@/services/api/hotel-staff.api';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { STAFF_SCORE_CRITERIA_META } from '@/features/staff-performance/staff-score-criteria';

interface StaffAssignmentEntry {
  staffUserId?: string | number;
  hotelId?: string | number;
  hotelName?: string;
  staffRole?: string;
  status?: string;
}

function extractErrMsg(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybe = err as { response?: { data?: { message?: string | string[] } }; message?: string };
    const msg = maybe.response?.data?.message;
    if (Array.isArray(msg) && msg.length > 0) return msg.join(', ');
    if (typeof msg === 'string' && msg.trim()) return msg;
    if (typeof maybe.message === 'string' && maybe.message.trim()) return maybe.message;
  }
  return fallback;
}

export default function KpiManagementPage() {
  const { user, isAdmin } = useAuth();
  const [hotelId, setHotelId] = useState<string>('');
  const [hotelOptions, setHotelOptions] = useState<Array<{ id: string; name: string }>>([]);
  const [periodKey, setPeriodKey] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [scores, setScores] = useState<StaffKpiPeriodScoreItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const loadManagedHotels = async () => {
      try {
        if (isAdmin) {
          const res = await hotelsApi.getAll({ perPage: 100 });
          if (res.data && res.data.length > 0) {
            const list = res.data.map((h) => ({ id: String(h.id), name: h.name }));
            setHotelOptions(list);
            setHotelId(list[0].id);
            return;
          }
        }
        const staffRes = await hotelStaffApi.getAll();
        if (staffRes.data && Array.isArray(staffRes.data)) {
          const typedList = staffRes.data as StaffAssignmentEntry[];
          const myManaged = typedList.filter(
            (s) =>
              String(s.staffUserId) === String(user?.id) &&
              s.status === 'ACTIVE' &&
              (isAdmin || s.staffRole === 'MANAGER'),
          );
          const listSource =
            myManaged.length > 0
              ? myManaged
              : typedList.filter((s) => String(s.staffUserId) === String(user?.id));
          if (listSource.length > 0) {
            const list = listSource.map((s) => ({
              id: String(s.hotelId),
              name: s.hotelName || `Khách sạn #${s.hotelId}`,
            }));
            setHotelOptions(list);
            setHotelId(list[0].id);
            return;
          }
        }
      } catch {
        // Fallback
      }
      setHotelId('');
      setLoading(false);
    };
    void loadManagedHotels();
  }, [user?.id, isAdmin]);

  const fetchScores = useCallback(async () => {
    if (!hotelId) return;
    try {
      setLoading(true);
      setActionError(null);
      const res = await staffKpiApi.getHotelKpis(hotelId, periodKey);
      setScores(res);
    } catch (err: unknown) {
      setActionError(extractErrMsg(err, 'Không thể tải danh sách KPI khách sạn'));
    } finally {
      setLoading(false);
    }
  }, [hotelId, periodKey]);

  useEffect(() => {
    if (hotelId) {
      void Promise.resolve().then(fetchScores);
    }
  }, [hotelId, fetchScores]);

  const handleRecalculate = async (staff?: StaffKpiPeriodScoreItem) => {
    try {
      setActionError(null);
      setActionSuccess(null);
      await staffKpiApi.recalculateKpi(hotelId, periodKey, staff?.staffUserId);
      setActionSuccess(
        staff
          ? `Đã tính lại điểm KPI cho ${staff.staffName}`
          : `Đã tính toán lại toàn bộ điểm KPI cho kỳ ${periodKey}`,
      );
      await fetchScores();
    } catch (err: unknown) {
      setActionError(extractErrMsg(err, 'Không thể tính lại điểm KPI'));
    }
  };

  const handleApprovePeriod = async () => {
    const confirmApprove = window.confirm(
      `Bạn có chắc chắn muốn phê duyệt toàn bộ bảng điểm KPI kỳ ${periodKey} của khách sạn này không?`,
    );
    if (!confirmApprove) return;

    try {
      setActionError(null);
      setActionSuccess(null);
      const res = await staffKpiApi.approvePeriod(hotelId, periodKey, 'Phê duyệt định kỳ hàng tháng');
      setActionSuccess(res.message);
      await fetchScores();
    } catch (err: unknown) {
      setActionError(extractErrMsg(err, 'Không thể phê duyệt kỳ KPI'));
    }
  };

  return (
    <div className="space-y-6">
      <Breadcrumb
        pageTitle="Quản lý & phê duyệt KPI nhân sự"
        description="Bảng điểm tháng theo 4 tiêu chí, cộng dồn từ những việc từng nhân viên đã làm."
        actions={
          <>
            {hotelOptions.length > 0 && (
              <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 h-9 text-xs">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={hotelId}
                  onChange={(e) => setHotelId(e.target.value)}
                  className="outline-none font-medium text-slate-800 dark:text-slate-100 bg-transparent"
                >
                  {hotelOptions.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} (#{h.id})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 h-9 text-xs">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="month"
                value={periodKey}
                onChange={(e) => setPeriodKey(e.target.value)}
                className="tabular-nums outline-none font-medium text-slate-800 dark:text-slate-100 bg-transparent"
              />
            </div>

            <Button
              onClick={() => handleRecalculate()}
              variant="outline"
              size="sm"
              disabled={!hotelId}
              leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
            >
              Tính lại kỳ này
            </Button>

            <Button
              onClick={handleApprovePeriod}
              variant="success"
              size="sm"
              disabled={!hotelId}
              leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
            >
              Phê duyệt kỳ KPI
            </Button>
          </>
        }
      />

      {actionSuccess && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm rounded-xl">
          {actionSuccess}
        </div>
      )}

      {actionError && (
        <div className="p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs sm:text-sm rounded-xl">
          {actionError}
        </div>
      )}

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
          <span className="tabular-nums text-sm font-bold text-slate-900 dark:text-slate-100">
            Danh sách điểm nhân sự kỳ {periodKey} ({scores.length} nhân viên)
          </span>
          <Button onClick={fetchScores} variant="ghost" size="sm" aria-label="Làm mới bảng KPI">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        {loading ? (
          <div className="p-5 space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-14 w-full rounded-lg ops-skeleton" />
            ))}
          </div>
        ) : scores.length === 0 ? (
          <div className="p-12 text-center text-slate-500 dark:text-slate-400 text-sm">
            Chưa có nhân viên nào phát sinh dữ liệu KPI trong kỳ này.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3">Nhân sự</th>
                  {STAFF_SCORE_CRITERIA_META.map((meta) => (
                    <th key={meta.id} className="px-3 py-3 text-center" title={meta.label}>
                      {meta.shortLabel}
                    </th>
                  ))}
                  <th className="px-3 py-3 text-center">Tổng điểm</th>
                  <th className="px-3 py-3 text-center">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {scores.map((sc) => (
                  <tr
                    key={sc.staffUserId}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                        <User className="w-4 h-4 text-slate-400" />
                        <span>{sc.staffName}</span>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {sc.sampleCount} ca trong kỳ
                      </div>
                    </td>
                    {STAFF_SCORE_CRITERIA_META.map((meta) => {
                      const metric = sc.metrics.find((m) => m.metricCode === meta.id);
                      return (
                        <td key={meta.id} className="px-3 py-3.5 text-center">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {metric?.score ?? 0}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {metric?.evidenceCount ?? 0} ca
                          </div>
                        </td>
                      );
                    })}
                    <td className="px-3 py-3.5 text-center text-lg font-bold text-brand-600 dark:text-brand-300">
                      {sc.totalScore}
                    </td>
                    <td className="px-3 py-3.5 text-center">
                      {sc.status !== 'DRAFT' ? (
                        <Badge variant="success" dot>
                          {sc.status === 'LOCKED' ? 'Đã khóa' : 'Đã duyệt'}
                        </Badge>
                      ) : (
                        <Badge variant="default">Dự thảo</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRecalculate(sc)}
                        aria-label={`Tính lại điểm cho ${sc.staffName}`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
