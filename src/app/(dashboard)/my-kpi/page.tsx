'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Award,
  AlertCircle,
  Calendar,
  FileText,
  RefreshCw,
  Building2,
} from 'lucide-react';
import { staffKpiApi, StaffKpiPeriodScoreItem } from '@/services/api/staff-kpi.api';
import { hotelStaffApi } from '@/services/api/hotel-staff.api';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

interface StaffHotelMatch {
  staffUserId?: string | number;
  hotelId?: string | number;
  hotelName?: string;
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

export default function MyKpiPage() {
  const { user } = useAuth();
  const [periodKey, setPeriodKey] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [hotelId, setHotelId] = useState<string>('');
  const [myHotels, setMyHotels] = useState<Array<{ hotelId: string; hotelName: string }>>([]);
  const [kpiData, setKpiData] = useState<StaffKpiPeriodScoreItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const loadUserHotels = async () => {
      try {
        const res = await hotelStaffApi.getAll();
        if (res.data && Array.isArray(res.data)) {
          const matched = (res.data as StaffHotelMatch[]).filter(
            (s) => String(s.staffUserId) === String(user?.id) && s.status === 'ACTIVE',
          );
          if (matched.length > 0) {
            const list = matched.map((m) => ({
              hotelId: String(m.hotelId),
              hotelName: m.hotelName || `Khách sạn #${m.hotelId}`,
            }));
            setMyHotels(list);
            setHotelId(list[0].hotelId);
            return;
          }
        }
      } catch {
        // Fallback
      }
      setHotelId('');
      setLoading(false);
    };
    void loadUserHotels();
  }, [user?.id]);

  const fetchKpi = useCallback(async () => {
    if (!hotelId) return;
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await staffKpiApi.getMyKpi(hotelId, periodKey);
      setKpiData(res);
    } catch (err: unknown) {
      setErrorMsg(extractErrMsg(err, 'Không thể tải dữ liệu điểm KPI'));
      setKpiData(null);
    } finally {
      setLoading(false);
    }
  }, [hotelId, periodKey]);

  useEffect(() => {
    if (hotelId) {
      void Promise.resolve().then(fetchKpi);
    }
  }, [hotelId, fetchKpi]);

  return (
    <div className="space-y-6">
      <Breadcrumb
        pageTitle="Bảng điểm KPI của tôi"
        description="Điểm cộng dồn từ những việc chính bạn đã làm theo 4 tiêu chí, không giới hạn điểm tối đa."
        actions={
          <>
            {myHotels.length > 1 && (
              <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 h-9 text-xs">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={hotelId}
                  onChange={(e) => setHotelId(e.target.value)}
                  className="outline-none font-medium text-slate-800 dark:text-slate-100 bg-transparent"
                >
                  {myHotels.map((h) => (
                    <option key={h.hotelId} value={h.hotelId}>
                      {h.hotelName}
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
              onClick={fetchKpi}
              variant="outline"
              size="sm"
              disabled={loading || !hotelId}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            >
              Tải lại
            </Button>
          </>
        }
      />

      {errorMsg && (
        <div className="flex items-center gap-2 p-3.5 text-xs sm:text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/30 rounded-xl border border-red-200 dark:border-red-900/60">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[0, 1].map((i) => (
              <div key={i} className="h-28 rounded-xl ops-skeleton" />
            ))}
          </div>
          <div className="h-64 rounded-xl ops-skeleton" />
        </div>
      ) : !kpiData ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
          <p className="text-sm text-slate-700 dark:text-slate-200 font-semibold">
            Chưa có bản ghi điểm KPI cho chu kỳ {periodKey}.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Điểm tự động được cộng khi bạn hoàn thành một trong 4 tiêu chí.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 tabular-nums">
            <div className="p-5 rounded-xl border border-brand-200 dark:border-brand-800 bg-brand-50/60 dark:bg-brand-950/30 shadow-2xs">
              <div className="flex justify-between items-center text-brand-700 dark:text-brand-300">
                <span className="text-xs font-semibold">Tổng điểm kỳ {kpiData.periodKey}</span>
                <Award className="w-4.5 h-4.5" />
              </div>
              <div className="mt-3 text-3xl font-bold text-slate-900 dark:text-slate-100">
                {kpiData.totalScore} <span className="text-sm font-semibold">điểm</span>
              </div>
              <div className="mt-2">
                {kpiData.status === 'DRAFT' ? (
                  <Badge variant="default" size="sm">Tạm tính, chờ quản lý duyệt</Badge>
                ) : (
                  <Badge variant="success" size="sm">
                    {kpiData.status === 'LOCKED' ? 'Đã khóa' : 'Đã duyệt'}
                  </Badge>
                )}
              </div>
            </div>

            <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs">
              <div className="flex justify-between items-center text-slate-500 dark:text-slate-400">
                <span className="text-xs font-semibold">Số ca đã thực hiện</span>
                <FileText className="w-4.5 h-4.5" />
              </div>
              <div className="mt-3 text-3xl font-bold text-slate-900 dark:text-slate-100">
                {kpiData.sampleCount}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                Đơn bị khách hủy không được tính
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Điểm theo 4 tiêu chí
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Tiêu chí</th>
                    <th className="px-3 py-3 text-center">Số ca</th>
                    <th className="px-3 py-3 text-center">Điểm mỗi ca</th>
                    <th className="px-4 py-3 text-right">Điểm đạt được</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                  {kpiData.metrics.map((metric) => (
                    <tr key={metric.metricCode}>
                      <td className="px-4 py-3.5 font-semibold text-slate-900 dark:text-slate-100">
                        {metric.metricName}
                      </td>
                      <td className="px-3 py-3.5 text-center text-slate-700 dark:text-slate-300">
                        {metric.evidenceCount}
                      </td>
                      <td className="px-3 py-3.5 text-center text-slate-700 dark:text-slate-300">
                        {metric.weight}
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold text-brand-600 dark:text-brand-300">
                        {metric.score}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
