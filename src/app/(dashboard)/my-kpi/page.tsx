'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Award,
  AlertCircle,
  Calendar,
  Layers,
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

const METRIC_NAMES: Record<string, string> = {
  FIRST_RESPONSE_SLA: 'Tốc độ phản hồi ban đầu (First Response SLA)',
  PRE_ARRIVAL_PREP: 'Liên hệ chuẩn bị trước nhận phòng (Pre-Arrival)',
  CHECKIN_CHECKOUT_PROCESS: 'Chuẩn hóa quy trình nhận & trả phòng',
  SERVICE_REQUEST_SLA: 'Thời gian xử lý dịch vụ phòng (Service SLA)',
  COMPLAINT_RESOLUTION: 'Giải quyết phản ánh & khiếu nại',
  COMPLIANCE_ACCURACY: 'Tuân thủ quy trình & bằng chứng xác thực',
  GUEST_RATING: 'Điểm đánh giá từ khách lưu trú',
  MANAGER_EVALUATION: 'Đánh giá & điều chỉnh của quản lý',
};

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

  const getScoreColor = (score: number) => {
    if (score >= 85)
      return 'text-emerald-700 bg-emerald-50/70 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-950/30 dark:border-emerald-800';
    if (score >= 70)
      return 'text-sky-700 bg-sky-50/70 border-sky-200 dark:text-sky-300 dark:bg-sky-950/30 dark:border-sky-800';
    if (score >= 50)
      return 'text-amber-700 bg-amber-50/70 border-amber-200 dark:text-amber-300 dark:bg-amber-950/30 dark:border-amber-800';
    return 'text-red-700 bg-red-50/70 border-red-200 dark:text-red-300 dark:bg-red-950/30 dark:border-red-800';
  };

  return (
    <div className="space-y-6">
      <Breadcrumb
        pageTitle="Bảng điểm KPI & chất lượng phục vụ"
        description="Đo lường công bằng theo thang 100 điểm, tự động tái cân bằng trọng số khi tiêu chí không phát sinh mẫu."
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[0, 1, 2].map((i) => (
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
            Hệ thống tự động tổng hợp khi có dữ liệu nhiệm vụ hoặc đánh giá từ khách lưu trú.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
            <div
              className={`p-5 rounded-xl border shadow-2xs flex flex-col justify-between ${
                kpiData.sampleCount === 0
                  ? 'text-slate-600 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 dark:text-slate-300'
                  : getScoreColor(Number(kpiData.totalScore))
              }`}
            >
              <div className="flex justify-between items-center">
                <span className="text-xs font-semibold">Tổng điểm chuẩn hóa</span>
                <Award className="w-4.5 h-4.5" />
              </div>
              <div className="mt-3">
                {kpiData.sampleCount === 0 ? (
                  <>
                    <div className="text-lg font-bold text-slate-800 dark:text-slate-100">
                      Chưa đủ dữ liệu
                    </div>
                    <div className="text-xs mt-1 text-slate-500 dark:text-slate-400">
                      Chưa phát sinh tác vụ hoặc đánh giá có chứng cứ trong kỳ
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-3xl font-bold">
                      {kpiData.totalScore} <span className="text-sm font-semibold">/ 100</span>
                    </div>
                    <div className="text-xs mt-1 font-medium opacity-85">
                      Trạng thái kỳ:{' '}
                      {kpiData.status === 'APPROVED'
                        ? 'Đã duyệt'
                        : kpiData.sampleCount < 3
                        ? 'Tạm tính (mẫu < 3)'
                        : 'Dự thảo'}
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs flex flex-col justify-between">
              <div className="flex justify-between items-center text-slate-500 dark:text-slate-400">
                <span className="text-xs font-semibold">Độ phủ dữ liệu</span>
                <Layers className="w-4.5 h-4.5" />
              </div>
              <div className="mt-3">
                <div className="text-3xl font-bold text-slate-900 dark:text-slate-100">
                  {kpiData.coverageRatio}%
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Tỷ trọng các tiêu chí có phát sinh nghiệp vụ thực tế
                </div>
              </div>
            </div>

            <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs flex flex-col justify-between">
              <div className="flex justify-between items-center text-slate-500 dark:text-slate-400">
                <span className="text-xs font-semibold">Tổng số mẫu đánh giá</span>
                <FileText className="w-4.5 h-4.5" />
              </div>
              <div className="mt-3">
                <div className="flex items-center gap-2">
                  <span className="text-3xl font-bold text-slate-900 dark:text-slate-100">
                    {kpiData.sampleCount}
                  </span>
                  {kpiData.sampleCount < 3 && (
                    <Badge variant="warning" size="sm">Mẫu nhỏ (&lt;3)</Badge>
                  )}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Nhiệm vụ, sự kiện và phản hồi của khách
                </div>
              </div>
            </div>
          </div>

          {/* Breakdown Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex flex-wrap justify-between items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Phân rã chi tiết 8 tiêu chí năng lực
              </h2>
              <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                Chính sách: {kpiData.policyVersion}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Tiêu chí đánh giá</th>
                    <th className="px-3 py-3 text-center">Trọng số</th>
                    <th className="px-3 py-3 text-center">Đạt được</th>
                    <th className="px-3 py-3 text-center">Tỷ lệ mẫu</th>
                    <th className="px-4 py-3">Trạng thái dữ liệu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {kpiData.metrics?.map((metric) => (
                    <tr
                      key={metric.id || metric.metricCode}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {METRIC_NAMES[metric.metricCode] || metric.metricCode}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">{metric.metricCode}</div>
                      </td>
                      <td className="tabular-nums px-3 py-3.5 text-center font-semibold text-slate-700 dark:text-slate-300">
                        {metric.weight} đ
                      </td>
                      <td className="tabular-nums px-3 py-3.5 text-center">
                        {metric.eligible ? (
                          <span className="font-bold text-brand-600 dark:text-brand-300">
                            {metric.score} đ
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">N/A</span>
                        )}
                      </td>
                      <td className="tabular-nums px-3 py-3.5 text-center text-xs text-slate-600 dark:text-slate-400">
                        {metric.eligible ? `${metric.numerator} / ${metric.denominator}` : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        {metric.eligible ? (
                          <span className="tabular-nums inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Đủ dữ liệu ({metric.evidenceCount} chứng cứ)
                          </span>
                        ) : (
                          <span className="text-slate-500 dark:text-slate-400">
                            {metric.noDataReason || 'Không phát sinh nghiệp vụ trong kỳ (tái cân bằng trọng số)'}
                          </span>
                        )}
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
