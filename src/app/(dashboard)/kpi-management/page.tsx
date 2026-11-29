'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2,
  RotateCcw,
  Calendar,
  Building2,
  User,
  Sliders,
  RefreshCw,
} from 'lucide-react';
import {
  staffKpiApi,
  StaffKpiPeriodScoreItem,
} from '@/services/api/staff-kpi.api';
import { hotelsApi } from '@/services/api/hotels.api';
import { hotelStaffApi } from '@/services/api/hotel-staff.api';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useToast } from '@/components/ui/Toast';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Textarea } from '@/components/ui/Textarea';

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
  const toast = useToast();
  const [hotelId, setHotelId] = useState<string>('');
  const [hotelOptions, setHotelOptions] = useState<Array<{ id: string; name: string }>>([]);
  const [periodKey, setPeriodKey] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [scores, setScores] = useState<StaffKpiPeriodScoreItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [metricCode, setMetricCode] = useState<string>('MANAGER_EVALUATION');
  const [delta, setDelta] = useState<number>(1);
  const [adjustReason, setAdjustReason] = useState<string>('');
  const [evidenceRef, setEvidenceRef] = useState<string>('');
  const [adjusting, setAdjusting] = useState(false);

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

  const handleRecalculate = async (staffId?: string) => {
    try {
      setActionError(null);
      setActionSuccess(null);
      await staffKpiApi.recalculateKpi(hotelId, periodKey, staffId);
      setActionSuccess(
        staffId
          ? `Đã tính toán lại điểm KPI cho nhân sự #${staffId}`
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

  const handleOpenAdjustModal = (staffId: string) => {
    setSelectedStaffId(staffId);
    setDelta(1);
    setAdjustReason('');
    setEvidenceRef('');
    setAdjustModalOpen(true);
  };

  const handleSubmitAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustReason.trim()) {
      toast.warning('Thiếu lý do', 'Vui lòng nhập lý do điều chỉnh điểm.');
      return;
    }
    if (!evidenceRef.trim()) {
      toast.warning('Thiếu chứng cứ', 'Bắt buộc đính kèm mã tham chiếu / liên kết bằng chứng xác minh.');
      return;
    }

    try {
      setAdjusting(true);
      const res = await staffKpiApi.requestAdjustment(hotelId, {
        staffUserId: selectedStaffId,
        periodKey,
        metricCode,
        delta: Number(delta),
        reason: adjustReason.trim(),
        evidenceRef: evidenceRef.trim(),
      });
      const isPending4Eyes = res?.status === 'REQUESTED' || metricCode !== 'MANAGER_EVALUATION';
      setActionSuccess(
        isPending4Eyes
          ? `Đã gửi đề xuất điều chỉnh (${delta > 0 ? '+' : ''}${delta} đ) cho nhân sự #${selectedStaffId} — chờ quản lý thứ hai duyệt đối chiếu.`
          : `Đã ghi nhận điểm đánh giá quản lý (${delta} đ) cho nhân sự #${selectedStaffId}.`,
      );
      setAdjustModalOpen(false);
      await fetchScores();
    } catch (err: unknown) {
      toast.error('Không thể điều chỉnh điểm', extractErrMsg(err, 'Không thể điều chỉnh điểm'));
    } finally {
      setAdjusting(false);
    }
  };

  const fieldCls =
    'w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/25';

  return (
    <div className="space-y-6">
      <Breadcrumb
        pageTitle="Quản lý & phê duyệt KPI nhân sự"
        description="Đánh giá năng lực định kỳ, phê duyệt bảng điểm tháng và điều chỉnh điểm kèm minh chứng kiểm toán."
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
                  <th className="px-3 py-3 text-center">Tổng điểm (100 đ)</th>
                  <th className="px-3 py-3 text-center">Độ phủ dữ liệu</th>
                  <th className="px-3 py-3 text-center">Số mẫu đánh giá</th>
                  <th className="px-3 py-3 text-center">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {scores.map((sc) => (
                  <tr
                    key={sc.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                        <User className="w-4 h-4 text-slate-400" />
                        <span>Nhân viên #{sc.staffUserId}</span>
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Tính lúc: {new Date(sc.calculatedAt).toLocaleString('vi-VN')}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-center">
                      {sc.sampleCount === 0 ? (
                        <Badge variant="default" size="sm">Chưa đủ dữ liệu</Badge>
                      ) : (
                        <>
                          <span className="text-lg font-bold text-brand-600 dark:text-brand-300">
                            {sc.totalScore}
                          </span>
                          <span className="text-xs text-slate-400 ml-1">/ 100</span>
                        </>
                      )}
                    </td>
                    <td className="px-3 py-3.5 text-center text-sm font-semibold text-slate-700 dark:text-slate-300">
                      {sc.sampleCount === 0 ? '—' : `${sc.coverageRatio}%`}
                    </td>
                    <td className="px-3 py-3.5 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {sc.sampleCount}
                        </span>
                        {sc.sampleCount === 0 ? (
                          <Badge variant="default" size="sm">0 mẫu</Badge>
                        ) : sc.sampleCount < 3 ? (
                          <Badge variant="warning" size="sm">Tạm tính (&lt;3)</Badge>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-center">
                      {sc.status === 'APPROVED' ? (
                        <Badge variant="success" dot>Đã duyệt</Badge>
                      ) : (
                        <Badge variant="default">Dự thảo</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleRecalculate(sc.staffUserId)}
                          title="Tính lại cho nhân sự này"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenAdjustModal(sc.staffUserId)}
                          leftIcon={<Sliders className="w-3.5 h-3.5" />}
                        >
                          Điều chỉnh
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal điều chỉnh điểm */}
      <Modal
        isOpen={adjustModalOpen}
        onClose={() => setAdjustModalOpen(false)}
        title={`Điều chỉnh điểm KPI nhân viên #${selectedStaffId}`}
      >
        <form onSubmit={handleSubmitAdjustment} className="space-y-4">
          <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            <strong>Quy tắc khách quan:</strong> Quản lý đánh giá trong phạm vi Rubric 10 điểm hoặc xác minh ngoại lệ có bằng chứng; không ghi đè trực tiếp 70% điểm hệ thống hay 20% điểm khách hàng.
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Hạng mục xác minh / Rubric quản lý (10 điểm)
            </label>
            <select
              value={metricCode}
              onChange={(e) => setMetricCode(e.target.value)}
              className={fieldCls}
            >
              <option value="MANAGER_EVALUATION">Rubric đánh giá của quản lý (tối đa 10 đ)</option>
              <option value="COMPLIANCE_ACCURACY">Xác minh tuân thủ quy trình kèm chứng cứ</option>
              <option value="COMPLAINT_RESOLUTION">Xác minh sự cố khách quan ngoài tầm kiểm soát</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Mức điểm điều chỉnh
            </label>
            <div className="tabular-nums flex flex-wrap items-center gap-2">
              {[-3, -2, -1, 1, 2, 3, 5].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setDelta(val)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    delta === val
                      ? val > 0
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-red-600 text-white border-red-600'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {val > 0 ? `+${val}` : val}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Mã tham chiếu / liên kết bằng chứng xác minh *
            </label>
            <input
              type="text"
              value={evidenceRef}
              onChange={(e) => setEvidenceRef(e.target.value)}
              required
              placeholder="Ví dụ: DOC-2026-11-089 hoặc liên kết biên bản..."
              className={fieldCls}
            />
          </div>

          <Textarea
            label="Lý do & căn cứ điều chỉnh *"
            value={adjustReason}
            onChange={(e) => setAdjustReason(e.target.value)}
            required
            placeholder="Ví dụ: Nhân viên hỗ trợ xuất sắc ca khẩn cấp hoặc được khách gửi thư khen thưởng..."
            rows={3}
          />

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAdjustModalOpen(false)}
              disabled={adjusting}
            >
              Hủy
            </Button>
            <Button type="submit" isLoading={adjusting}>
              Lưu điều chỉnh
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
