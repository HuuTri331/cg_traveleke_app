'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { shiftsApi, StaffShiftItem, ShiftHandoverItem } from '@/services/api/shifts.api';
import { hotelsApi } from '@/services/api/hotels.api';
import { usersApi } from '@/services/api/users.api';
import { Hotel } from '@/types/hotel';
import { UserProfile } from '@/types/auth';
import { formatCurrency } from '@/lib/utils';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  Clock,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Play,
  Square,
  ArrowRight,
  FileText,
  History,
  RefreshCw,
} from 'lucide-react';

type ShiftTypeKey = 'MORNING' | 'AFTERNOON' | 'NIGHT' | 'CUSTOM';

const SHIFT_TYPE_MAP: Record<ShiftTypeKey, string> = {
  MORNING: 'Ca Sáng (06:00 - 14:00)',
  AFTERNOON: 'Ca Chiều (14:00 - 22:00)',
  NIGHT: 'Ca Đêm (22:00 - 06:00)',
  CUSTOM: 'Ca Tùy Chỉnh',
};

const SHIFT_STATUS_MAP: Record<
  string,
  { label: string; variant: 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'neutral' }
> = {
  SCHEDULED: { label: 'Đã lên lịch', variant: 'info' },
  ACTIVE: { label: 'Đang trực ca', variant: 'brand' },
  COMPLETED: { label: 'Đã hoàn thành', variant: 'success' },
  CANCELLED: { label: 'Đã hủy ca', variant: 'danger' },
  OPEN: { label: 'Đang trực ca', variant: 'brand' },
  HANDOVER_PENDING: { label: 'Chờ tiếp nhận giao ca', variant: 'warning' },
  CLOSED: { label: 'Đã đóng ca', variant: 'success' },
};

function extractErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybeAxios = err as { response?: { data?: { message?: string } }; message?: string };
    if (typeof maybeAxios.response?.data?.message === 'string' && maybeAxios.response.data.message.trim()) {
      return maybeAxios.response.data.message;
    }
    if (typeof maybeAxios.message === 'string' && maybeAxios.message.trim()) {
      return maybeAxios.message;
    }
  }
  return fallback;
}

export default function ShiftsPage() {
  const { user } = useAuth();

  const [activeShift, setActiveShift] = useState<StaffShiftItem | null>(null);
  const [myShifts, setMyShifts] = useState<StaffShiftItem[]>([]);
  const [handovers, setHandovers] = useState<ShiftHandoverItem[]>([]);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [staffUsers, setStaffUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modals
  const [isStartModalOpen, setIsStartModalOpen] = useState(false);
  const [startForm, setStartForm] = useState<{
    hotelId: string;
    staffUserId: string;
    shiftType: ShiftTypeKey;
    shiftDate: string;
    plannedStartTime: string;
    plannedEndTime: string;
    openingCashFloat: number;
    notes: string;
  }>({
    hotelId: '',
    staffUserId: '',
    shiftType: 'MORNING',
    shiftDate: new Date().toISOString().split('T')[0],
    plannedStartTime: '06:00',
    plannedEndTime: '14:00',
    openingCashFloat: 1000000,
    notes: '',
  });

  const [isEndModalOpen, setIsEndModalOpen] = useState(false);
  const [endForm, setEndForm] = useState({
    closingCashActual: 1000000,
    notes: '',
  });

  const [isHandoverModalOpen, setIsHandoverModalOpen] = useState(false);
  const [handoverForm, setHandoverForm] = useState({
    receiverStaffId: '',
    handoverNotes: '',
    pendingItems: '',
  });

  const [submitting, setSubmitting] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [activeRes, myShiftsRes, hotelsRes, usersRes] = await Promise.all([
        shiftsApi.getActiveShift().catch(() => ({ data: null })),
        shiftsApi.getMyShifts().catch(() => ({ data: [] })),
        hotelsApi.getAll({ perPage: 100 }).catch(() => ({ data: [] })),
        usersApi.getAllStaff().catch(() => []),
      ]);

      setActiveShift(activeRes.data);
      setMyShifts(myShiftsRes.data || []);
      setHotels(hotelsRes.data || []);
      setStaffUsers(usersRes || []);

      if (hotelsRes.data?.length > 0 && !startForm.hotelId) {
        const defaultHotelId = String(hotelsRes.data[0].id);
        setStartForm((prev) => ({ ...prev, hotelId: defaultHotelId }));
        shiftsApi
          .getHotelHandovers(defaultHotelId)
          .then((res) => setHandovers(res.data || []))
          .catch(() => setHandovers([]));
      } else if (startForm.hotelId) {
        shiftsApi
          .getHotelHandovers(startForm.hotelId)
          .then((res) => setHandovers(res.data || []))
          .catch(() => setHandovers([]));
      }
    } catch (err: unknown) {
      console.error('Lỗi tải dữ liệu ca trực:', err);
    } finally {
      setLoading(false);
    }
  }, [startForm.hotelId]);

  useEffect(() => {
    void Promise.resolve().then(fetchData);
  }, [fetchData]);

  // Xếp ca mới (POST /shifts) hoặc mở ca SCHEDULED đã có (POST /shifts/:id/start)
  const handleStartShift = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const shiftDate = startForm.shiftDate || new Date().toISOString().split('T')[0];
      const startDateObj = new Date(`${shiftDate}T${startForm.plannedStartTime}:00`);
      let endDateObj = new Date(`${shiftDate}T${startForm.plannedEndTime}:00`);
      if (endDateObj <= startDateObj) {
        endDateObj = new Date(endDateObj.getTime() + 24 * 3600 * 1000);
      }

      const scheduledCandidate = myShifts.find((s) => s.status === 'SCHEDULED');
      if (scheduledCandidate && !startForm.staffUserId) {
        await shiftsApi.startShift(scheduledCandidate.id, {
          openingCashFloat: Number(startForm.openingCashFloat),
        });
        setNotice({ type: 'success', message: 'Điểm danh mở ca trực đã xếp thành công.' });
      } else {
        const created = await shiftsApi.createShift({
          hotelId: startForm.hotelId,
          staffUserId: startForm.staffUserId || String(user?.id || ''),
          shiftName: SHIFT_TYPE_MAP[startForm.shiftType] || startForm.shiftType,
          shiftDate,
          plannedStartAt: startDateObj.toISOString(),
          plannedEndAt: endDateObj.toISOString(),
          openingCashFloat: Number(startForm.openingCashFloat),
        });
        if (!startForm.staffUserId || String(startForm.staffUserId) === String(user?.id)) {
          await shiftsApi.startShift(created.data.id, {
            openingCashFloat: Number(startForm.openingCashFloat),
          });
          setNotice({ type: 'success', message: 'Đã tạo lịch ca và bắt đầu ca trực thành công.' });
        } else {
          setNotice({ type: 'success', message: 'Đã xếp ca làm việc mới cho nhân sự thành công.' });
        }
      }
      setIsStartModalOpen(false);
      fetchData();
    } catch (err: unknown) {
      setNotice({ type: 'error', message: extractErrorMessage(err, 'Không thể xử lý ca trực.') });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenScheduledShift = async (shift: StaffShiftItem) => {
    try {
      setSubmitting(true);
      await shiftsApi.startShift(shift.id, {
        openingCashFloat: Number(shift.openingCashFloat || 0),
      });
      setNotice({ type: 'success', message: `Đã mở ca trực #${shift.id} thành công.` });
      fetchData();
    } catch (err: unknown) {
      setNotice({ type: 'error', message: extractErrorMessage(err, 'Không thể mở ca trực.') });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptHandover = async (handoverId: string) => {
    try {
      setSubmitting(true);
      await shiftsApi.acceptHandover(handoverId);
      setNotice({
        type: 'success',
        message:
          'Đã ký xác nhận biên bản bàn giao ca. Các đơn đặt phòng ủy quyền cần nhận riêng tại màn hình Đặt phòng.',
      });
      fetchData();
    } catch (err: unknown) {
      setNotice({ type: 'error', message: extractErrorMessage(err, 'Không thể nhận bàn giao ca.') });
    } finally {
      setSubmitting(false);
    }
  };

  // Đóng ca
  const handleEndShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShift) return;
    try {
      setSubmitting(true);
      await shiftsApi.endShift(activeShift.id, {
        closingCashCounted: Number(endForm.closingCashActual),
        closingCashActual: Number(endForm.closingCashActual),
        handoverNote: endForm.notes || undefined,
        notes: endForm.notes || undefined,
      });

      setNotice({ type: 'success', message: 'Đóng ca trực và chốt sổ quỹ thành công.' });
      setIsEndModalOpen(false);
      fetchData();
    } catch (err: unknown) {
      setNotice({ type: 'error', message: extractErrorMessage(err, 'Không thể đóng ca trực.') });
    } finally {
      setSubmitting(false);
    }
  };

  // Bàn giao ca
  const handleHandoverShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShift) return;
    try {
      setSubmitting(true);
      await shiftsApi.handoverShift(activeShift.id, {
        toStaffId: handoverForm.receiverStaffId,
        receiverStaffId: handoverForm.receiverStaffId,
        specialNotes: handoverForm.handoverNotes,
        handoverNotes: handoverForm.handoverNotes,
        pendingTasks: handoverForm.pendingItems || undefined,
      });

      setNotice({ type: 'success', message: 'Đã gửi biên bản bàn giao ca cho nhân viên tiếp nhận.' });
      setIsHandoverModalOpen(false);
      fetchData();
    } catch (err: unknown) {
      setNotice({ type: 'error', message: extractErrorMessage(err, 'Không thể tạo biên bản bàn giao ca.') });
    } finally {
      setSubmitting(false);
    }
  };

  const controlClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

  return (
    <div className="space-y-5">
      <Breadcrumb
        pageTitle="Ca Làm Việc & Bàn Giao Quỹ"
        description="Điểm danh mở ca, đối soát tiền mặt két lễ tân và ký nhận biên bản bàn giao giữa các ca trực"
        items={[{ label: 'Vận hành lễ tân' }, { label: 'Ca trực & bàn giao' }]}
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={fetchData}
          >
            Làm mới
          </Button>
        }
      />

      {/* Notice */}
      {notice && (
        <div
          className={`flex items-center justify-between rounded-xl px-4 py-3 text-xs font-medium border ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800/60 dark:text-emerald-300'
              : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800/60 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            )}
            <span>{notice.message}</span>
          </div>
          <button
            onClick={() => setNotice(null)}
            className="text-xs font-semibold underline hover:opacity-80 cursor-pointer ml-3"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Active Shift Banner */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                activeShift
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {activeShift ? 'Ca trực hiện tại của bạn' : 'Chưa có ca trực đang mở'}
                </h2>
                {activeShift && (
                  <Badge variant={SHIFT_STATUS_MAP[activeShift.status]?.variant || 'neutral'} dot>
                    {SHIFT_STATUS_MAP[activeShift.status]?.label || activeShift.status}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {activeShift
                  ? `Cơ sở: ${activeShift.hotelName || `#${activeShift.hotelId}`} · ${
                      activeShift.shiftName ||
                      (activeShift.shiftType && SHIFT_TYPE_MAP[activeShift.shiftType as ShiftTypeKey]) ||
                      activeShift.shiftType ||
                      'Ca trực'
                    }`
                  : 'Mở ca trực để ghi nhận điểm danh, khởi tạo quỹ tiền mặt đầu ca và phục vụ khách lưu trú.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeShift ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  onClick={() => setIsHandoverModalOpen(true)}
                >
                  Bàn giao ca
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  leftIcon={<Square className="h-3.5 w-3.5" />}
                  onClick={() => setIsEndModalOpen(true)}
                >
                  Kết thúc ca
                </Button>
              </>
            ) : (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Play className="h-3.5 w-3.5" />}
                onClick={() => setIsStartModalOpen(true)}
              >
                Xếp ca / Mở ca trực
              </Button>
            )}
          </div>
        </div>

        {activeShift && (
          <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
            <div className="rounded-lg border border-slate-200/70 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-800/50">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Giờ vào ca thực tế
              </span>
              <p className="text-xs font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                {activeShift.actualClockInAt || activeShift.startTime || activeShift.actualStartTime
                  ? new Date(
                      (activeShift.actualClockInAt ||
                        activeShift.startTime ||
                        activeShift.actualStartTime) as string
                    ).toLocaleTimeString('vi-VN')
                  : '—'}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200/70 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-800/50">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Quỹ tiền mặt đầu ca
              </span>
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 mt-1 font-mono tabular-nums">
                {formatCurrency(Number(activeShift.openingCashFloat || 0))}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200/70 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-800/50">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Giờ kết thúc dự kiến
              </span>
              <p className="text-xs font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                {activeShift.plannedEndAt || activeShift.plannedEndTime
                  ? new Date((activeShift.plannedEndAt || activeShift.plannedEndTime) as string).toLocaleTimeString(
                      'vi-VN'
                    )
                  : '—'}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200/70 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-800/50">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Ghi chú ca</span>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mt-1 truncate">
                {activeShift.handoverNote || activeShift.notes || 'Không có ghi chú'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Pending Handovers List */}
      {handovers.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-800/60 dark:bg-amber-950/20 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
            <h3 className="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-2">
              <FileText className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <span>Biên bản bàn giao ca tại khách sạn ({handovers.length})</span>
            </h3>
            <span className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
              Ký nhận biên bản ca không tự động chuyển chủ sở hữu đơn đặt phòng; từng đơn cần nhận ủy quyền riêng.
            </span>
          </div>
          <div className="space-y-2">
            {handovers.slice(0, 5).map((ho) => {
              const targetTo = ho.toStaffId || ho.receiverStaffId;
              const canAccept = ho.status === 'PENDING' && String(targetTo) === String(user?.id);
              return (
                <div
                  key={ho.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200/80 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums flex items-center flex-wrap gap-1">
                      <span>
                        Biên bản #{ho.id} (Ca #{ho.shiftId}): Giao từ #{ho.fromStaffId || ho.giverStaffId}
                      </span>
                      <ArrowRight className="h-3 w-3 text-slate-400" />
                      <span>Nhận #{targetTo}</span>
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                      {ho.specialNotes || ho.handoverNotes || 'Không có ghi chú đặc biệt'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={
                        ho.status === 'ACCEPTED' ? 'success' : ho.status === 'PENDING' ? 'warning' : 'danger'
                      }
                    >
                      {ho.status === 'ACCEPTED'
                        ? 'Đã ký nhận'
                        : ho.status === 'PENDING'
                          ? 'Chờ ký nhận'
                          : ho.status}
                    </Badge>
                    {canAccept && (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => handleAcceptHandover(String(ho.id))}
                        isLoading={submitting}
                      >
                        Ký nhận biên bản ca
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* My Shifts History Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-brand-600 dark:text-brand-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Lịch sử ca trực của bạn</h2>
          </div>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {myShifts.length} ca làm việc
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 text-slate-600 dark:bg-slate-800/60 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 font-semibold">Khách sạn</th>
                <th className="py-3 px-4 font-semibold">Loại ca</th>
                <th className="py-3 px-4 font-semibold">Trạng thái</th>
                <th className="py-3 px-4 font-semibold">Bắt đầu</th>
                <th className="py-3 px-4 font-semibold">Kết thúc</th>
                <th className="py-3 px-4 font-semibold text-right">Quỹ đầu ca</th>
                <th className="py-3 px-4 font-semibold text-right">Quỹ cuối ca</th>
                <th className="py-3 px-4 font-semibold text-right">Chênh lệch</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx}>
                    {Array.from({ length: 8 }).map((__, colIdx) => (
                      <td key={colIdx} className="py-3.5 px-4">
                        <div className="h-4 w-full max-w-[120px] rounded ops-skeleton" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : myShifts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    Bạn chưa có lịch sử ca trực nào được ghi nhận.
                  </td>
                </tr>
              ) : (
                myShifts.map((s) => (
                  <tr
                    key={s.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                      {s.hotelName || `#${s.hotelId}`}
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                      {s.shiftName ||
                        (s.shiftType && SHIFT_TYPE_MAP[s.shiftType as ShiftTypeKey]) ||
                        s.shiftType ||
                        'Ca trực'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <Badge variant={SHIFT_STATUS_MAP[s.status]?.variant || 'neutral'}>
                          {SHIFT_STATUS_MAP[s.status]?.label || s.status}
                        </Badge>
                        {s.status === 'SCHEDULED' && (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => handleOpenScheduledShift(s)}
                            isLoading={submitting}
                          >
                            Mở ca
                          </Button>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400 tabular-nums">
                      {s.actualClockInAt || s.startTime || s.actualStartTime
                        ? new Date(
                            (s.actualClockInAt || s.startTime || s.actualStartTime) as string
                          ).toLocaleString('vi-VN')
                        : s.plannedStartAt
                          ? `Dự kiến: ${new Date(s.plannedStartAt).toLocaleString('vi-VN')}`
                          : '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400 tabular-nums">
                      {s.actualClockOutAt || s.endTime || s.actualEndTime
                        ? new Date(
                            (s.actualClockOutAt || s.endTime || s.actualEndTime) as string
                          ).toLocaleString('vi-VN')
                        : s.plannedEndAt
                          ? `Dự kiến: ${new Date(s.plannedEndAt).toLocaleString('vi-VN')}`
                          : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {formatCurrency(Number(s.openingCashFloat || 0))}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {s.closingCashCounted || s.closingCashActual
                        ? formatCurrency(Number(s.closingCashCounted || s.closingCashActual))
                        : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">
                      {s.cashVariance !== undefined && s.cashVariance !== null ? (
                        <span
                          className={
                            Number(s.cashVariance) === 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }
                        >
                          {Number(s.cashVariance) > 0 ? '+' : ''}
                          {formatCurrency(Number(s.cashVariance))}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Start Shift Modal */}
      <Modal
        isOpen={isStartModalOpen}
        onClose={() => setIsStartModalOpen(false)}
        title="Bắt Đầu Ca Trực Mới"
        maxWidth="lg"
      >
        <form onSubmit={handleStartShift} className="space-y-4 text-xs">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Khách sạn trực ca <span className="text-rose-500">*</span>
            </label>
            <select
              required
              value={startForm.hotelId}
              onChange={(e) => setStartForm((prev) => ({ ...prev, hotelId: e.target.value }))}
              className={controlClass}
            >
              <option value="">-- Chọn khách sạn --</option>
              {hotels.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Loại ca làm việc
            </label>
            <select
              value={startForm.shiftType}
              onChange={(e) =>
                setStartForm((prev) => ({
                  ...prev,
                  shiftType: e.target.value as ShiftTypeKey,
                }))
              }
              className={controlClass}
            >
              <option value="MORNING">Ca Sáng (06:00 - 14:00)</option>
              <option value="AFTERNOON">Ca Chiều (14:00 - 22:00)</option>
              <option value="NIGHT">Ca Đêm (22:00 - 06:00)</option>
              <option value="CUSTOM">Ca Tùy Chỉnh</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Giờ bắt đầu dự kiến
              </label>
              <input
                type="time"
                value={startForm.plannedStartTime}
                onChange={(e) => setStartForm((prev) => ({ ...prev, plannedStartTime: e.target.value }))}
                className={`${controlClass} tabular-nums`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Giờ kết thúc dự kiến
              </label>
              <input
                type="time"
                value={startForm.plannedEndTime}
                onChange={(e) => setStartForm((prev) => ({ ...prev, plannedEndTime: e.target.value }))}
                className={`${controlClass} tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Quỹ tiền mặt đầu ca (VNĐ) <span className="text-rose-500">*</span>
            </label>
            <input
              required
              type="number"
              min={0}
              step={10000}
              value={startForm.openingCashFloat}
              onChange={(e) => setStartForm((prev) => ({ ...prev, openingCashFloat: Number(e.target.value) }))}
              className={`${controlClass} font-mono tabular-nums`}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Ghi chú
            </label>
            <textarea
              rows={2}
              value={startForm.notes}
              onChange={(e) => setStartForm((prev) => ({ ...prev, notes: e.target.value }))}
              placeholder="Ghi chú khi mở ca..."
              className={controlClass}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button variant="outline" size="sm" onClick={() => setIsStartModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" size="sm" type="submit" isLoading={submitting}>
              Bắt đầu ca
            </Button>
          </div>
        </form>
      </Modal>

      {/* End Shift Modal */}
      <Modal
        isOpen={isEndModalOpen}
        onClose={() => setIsEndModalOpen(false)}
        title="Kết Thúc Ca Trực & Đối Soát Quỹ"
        maxWidth="md"
      >
        <form onSubmit={handleEndShift} className="space-y-4 text-xs">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Tiền mặt thực tế cuối ca (Kiểm đếm két) <span className="text-rose-500">*</span>
            </label>
            <input
              required
              type="number"
              min={0}
              step={10000}
              value={endForm.closingCashActual}
              onChange={(e) => setEndForm((prev) => ({ ...prev, closingCashActual: Number(e.target.value) }))}
              className={`${controlClass} font-mono tabular-nums`}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Ghi chú bàn giao / Giải trình chênh lệch
            </label>
            <textarea
              rows={3}
              value={endForm.notes}
              onChange={(e) => setEndForm((prev) => ({ ...prev, notes: e.target.value }))}
              placeholder="Ghi chú bàn giao két, công việc tồn đọng..."
              className={controlClass}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button variant="outline" size="sm" onClick={() => setIsEndModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="danger" size="sm" type="submit" isLoading={submitting}>
              Đóng ca trực
            </Button>
          </div>
        </form>
      </Modal>

      {/* Handover Modal */}
      <Modal
        isOpen={isHandoverModalOpen}
        onClose={() => setIsHandoverModalOpen(false)}
        title="Lập Biên Bản Bàn Giao Ca Trực"
        maxWidth="lg"
      >
        <form onSubmit={handleHandoverShift} className="space-y-4 text-xs">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nhân viên nhận ca tiếp theo <span className="text-rose-500">*</span>
            </label>
            <select
              required
              value={handoverForm.receiverStaffId}
              onChange={(e) => setHandoverForm((prev) => ({ ...prev, receiverStaffId: e.target.value }))}
              className={controlClass}
            >
              <option value="">-- Chọn nhân viên lễ tân ca sau --</option>
              {staffUsers
                .filter((u) => String(u.id) !== String(user?.id))
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} ({u.email})
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nội dung bàn giao ca <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={3}
              value={handoverForm.handoverNotes}
              onChange={(e) => setHandoverForm((prev) => ({ ...prev, handoverNotes: e.target.value }))}
              placeholder="Tình hình khách lưu trú, khách sắp nhận phòng, tiền mặt còn lại..."
              className={controlClass}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Công việc & quyền lợi khuyến mãi tồn đọng cần ca sau xử lý
            </label>
            <textarea
              rows={2}
              value={handoverForm.pendingItems}
              onChange={(e) => setHandoverForm((prev) => ({ ...prev, pendingItems: e.target.value }))}
              placeholder="VD: Phòng 204 yêu cầu dọn bù, đơn BK-102 còn số dư giảm giá phòng chờ đối soát/cấn trừ..."
              className={controlClass}
            />
            <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-1.5">
              Hệ thống tự động đính kèm bản chụp sổ quyền lợi khuyến mãi đang mở của khách sạn vào biên bản bàn
              giao ca mà không thay đổi chủ sở hữu đơn đặt phòng gốc.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button variant="outline" size="sm" onClick={() => setIsHandoverModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" size="sm" type="submit" isLoading={submitting}>
              Gửi biên bản bàn giao
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
