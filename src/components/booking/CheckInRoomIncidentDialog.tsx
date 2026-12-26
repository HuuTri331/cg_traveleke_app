'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Textarea } from '@/components/ui/Textarea';
import {
  bookingPresenceApi,
  type BookingRoomIncidentsResponse,
  type CheckInRoomIncidentDto,
} from '@/services/api/booking-presence.api';
import { RoomIncidentRefundPanel } from '@/components/booking/RoomIncidentRefund';
import { AdminBookingDetail, AdminBookingItem } from '@/services/api/booking.api';

interface CheckInRoomIncidentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  booking: AdminBookingItem | AdminBookingDetail | null;
  onUpdated: (message: string) => void;
}

const INCIDENT_CATEGORY_LABELS: Record<string, string> = {
  AC_ELECTRICAL: 'Điều hòa / Hệ thống điện',
  PLUMBING_WATER: 'Ống nước / Phòng tắm rò rỉ',
  FURNITURE_EQUIPMENT: 'Nội thất / Thiết bị hỏng',
  HYGIENE_ODOR: 'Sự cố vệ sinh / Mùi phòng',
  SAFETY_LOCK: 'Khóa từ / An toàn cửa phòng',
  OTHER: 'Sự cố kỹ thuật khác',
};

function parseIncidentErr(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybe = err as {
      userMessage?: string;
      response?: { data?: { message?: string | string[] } };
      message?: string;
    };
    if (typeof maybe.userMessage === 'string' && maybe.userMessage.trim()) return maybe.userMessage;
    const msg = maybe.response?.data?.message;
    if (Array.isArray(msg) && msg.length > 0) return msg.join(', ');
    if (typeof msg === 'string' && msg.trim()) return msg;
    if (typeof maybe.message === 'string' && maybe.message.trim()) return maybe.message;
  }
  return fallback;
}

function makeIncidentCommandId(prefix: string, refId: string | number): string {
  return `${prefix}_${refId}_${new Date().getTime()}`;
}

export function CheckInRoomIncidentDialog({
  isOpen,
  onClose,
  booking,
  onUpdated,
}: CheckInRoomIncidentDialogProps) {
  const [data, setData] = useState<BookingRoomIncidentsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Form Bước 1: Nhân viên báo cáo sự cố phòng cho Quản lý
  const [defectiveUnitId, setDefectiveUnitId] = useState<string>('');
  const [incidentCategory, setIncidentCategory] = useState<string>('AC_ELECTRICAL');
  const [severity, setSeverity] = useState<'MEDIUM' | 'HIGH' | 'CRITICAL'>('HIGH');
  const [incidentDescription, setIncidentDescription] = useState<string>('');

  // Form Bước 2 & 3 theo từng incidentId
  const [managerNoteByIncident, setManagerNoteByIncident] = useState<Record<string, string>>({});
  const [substituteByIncident, setSubstituteByIncident] = useState<Record<string, string>>({});
  const [swapNoteByIncident, setSwapNoteByIncident] = useState<Record<string, string>>({});
  const [guestCountByIncident, setGuestCountByIncident] = useState<Record<string, string>>({});

  const bookingId = booking?.id ? String(booking.id) : '';

  const fetchIncidentContext = useCallback(async () => {
    if (!bookingId) return null;
    const res = await bookingPresenceApi.getBookingRoomIncidents(bookingId);
    const defaultDefective =
      res.assignedUnits[0]?.unitId || res.selectableHotelUnits[0]?.unitId || '';
    const subInit: Record<string, string> = {};
    for (const inc of res.incidents) {
      const cands = res.substituteCandidatesBySourceType[String(inc.roomTypeId)] || [];
      if (cands[0]) subInit[String(inc.id)] = String(cands[0].unitId);
    }
    return { res, defaultDefective, subInit };
  }, [bookingId]);

  const reloadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const loaded = await fetchIncidentContext();
      if (loaded) {
        setData(loaded.res);
        setDefectiveUnitId((prev) => prev || loaded.defaultDefective);
        setSubstituteByIncident(loaded.subInit);
      }
    } catch (err: unknown) {
      setErrorMsg(parseIncidentErr(err, 'Không thể tải dữ liệu sự cố phòng.'));
    } finally {
      setLoading(false);
    }
  }, [fetchIncidentContext]);

  useEffect(() => {
    if (!isOpen || !bookingId) return;
    let cancelled = false;

    void Promise.resolve()
      .then(async () => {
        if (cancelled) return;
        setLoading(true);
        setErrorMsg(null);
        setSuccessMsg(null);
        const loaded = await fetchIncidentContext();
        if (cancelled || !loaded) return;
        setData(loaded.res);
        setDefectiveUnitId(loaded.defaultDefective);
        setSubstituteByIncident(loaded.subInit);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMsg(parseIncidentErr(err, 'Không thể tải danh sách sự cố phòng.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, bookingId, fetchIncidentContext]);

  const handleReportToManager = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking || !defectiveUnitId || !incidentDescription.trim()) return;
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const matchedAssigned = data?.assignedUnits.find(
        (u) => String(u.unitId) === String(defectiveUnitId),
      );
      const res = await bookingPresenceApi.reportRoomIncident(booking.id, {
        defectiveUnitId,
        ticketId: matchedAssigned?.ticketId || undefined,
        incidentCategory,
        severity,
        incidentDescription: incidentDescription.trim(),
        commandId: makeIncidentCommandId('rep_inc', booking.id),
      });
      setIncidentDescription('');
      setSuccessMsg(res.message);
      onUpdated(res.message);
      await reloadData();
    } catch (err: unknown) {
      setErrorMsg(parseIncidentErr(err, 'Không thể gửi báo cáo sự cố phòng cho Quản lý.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleManagerHoldAndRemediate = async (inc: CheckInRoomIncidentDto) => {
    const directive =
      managerNoteByIncident[String(inc.id)]?.trim() ||
      `Đình chỉ khai thác phòng #${inc.defectiveRoomNumber}, giao kỹ thuật & buồng phòng xử lý triệt để; duyệt đổi phòng cùng hạng cho khách.`;
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await bookingPresenceApi.managerHoldRoomIncident(inc.id, {
        managerRemediationNote: directive,
        commandId: makeIncidentCommandId('mgr_hold', inc.id),
      });
      setSuccessMsg(res.message);
      onUpdated(res.message);
      await reloadData();
    } catch (err: unknown) {
      setErrorMsg(parseIncidentErr(err, 'Chỉ Quản lý khách sạn mới được xác nhận tạm hoãn phòng lỗi.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompensateSwapAndCheckIn = async (inc: CheckInRoomIncidentDto) => {
    const chosenSubId = substituteByIncident[String(inc.id)];
    if (!chosenSubId) {
      setErrorMsg('Vui lòng chọn số phòng trống cùng hạng để đổi và Check-in cho khách.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await bookingPresenceApi.compensateSwapAndCheckIn(inc.id, {
        substituteUnitId: chosenSubId,
        managerRemediationNote: managerNoteByIncident[String(inc.id)]?.trim() || undefined,
        arrivedGuestCount: Number(guestCountByIncident[String(inc.id)]) || undefined,
        note: swapNoteByIncident[String(inc.id)]?.trim() || undefined,
        commandId: makeIncidentCommandId('swap_ci', inc.id),
      });
      setSuccessMsg(res.message);
      onUpdated(res.message);
      await reloadData();
    } catch (err: unknown) {
      setErrorMsg(parseIncidentErr(err, 'Không thể đổi phòng và Check-in cho khách.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolveDefectiveRoom = async (inc: CheckInRoomIncidentDto) => {
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await bookingPresenceApi.resolveDefectiveRoom(inc.id, {
        resolutionNote: `Đã sửa chữa & tổng vệ sinh nghiệm thu triệt để phòng #${inc.defectiveRoomNumber}.`,
        commandId: makeIncidentCommandId('res_def', inc.id),
      });
      setSuccessMsg(res.message);
      onUpdated(res.message);
      await reloadData();
    } catch (err: unknown) {
      setErrorMsg(parseIncidentErr(err, 'Không thể mở lại phòng sự cố.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (!booking) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !submitting && onClose()}
      title={`Báo Sự Cố Phòng Khi Check-in & Đổi Phòng Cùng Hạng · ${booking.bookingCode}`}
      subtitle="Quy trình 3 bước chuẩn: (1) Lễ tân báo Quản lý tạm khóa phòng lỗi -> (2) Quản lý đình chỉ để xử lý triệt để -> (3) Đổi sang phòng khác đúng cùng hạng (0đ phụ thu) & Check-in ngay cho khách. Hết phòng cùng hạng thì lập yêu cầu hoàn tiền để khách xác nhận."
      maxWidth="2xl"
    >
      <div className="space-y-4 text-xs">
        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40 p-3 text-rose-800 dark:text-rose-200 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40 p-3 text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
            <span className="font-semibold">{successMsg}</span>
          </div>
        )}

        {loading || !data ? (
          <div className="py-8 text-center text-slate-500">
            Đang tải hồ sơ sự cố phòng và danh sách phòng trống cùng hạng...
          </div>
        ) : (
          <>
            {/* BƯỚC 1: FORM NHÂN VIÊN BÁO SỰ CỐ PHÒNG CHO QUẢN LÝ */}
            <form
              onSubmit={handleReportToManager}
              className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/50 dark:bg-amber-950/20 p-4 space-y-3"
            >
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h4 className="font-bold text-amber-950 dark:text-amber-200 flex items-center gap-1.5 text-xs">
                  <ShieldAlert className="h-4 w-4 text-amber-600" />
                  <span>Bước 1 · Nhân viên báo cáo sự cố phòng cho Quản lý (Tạm hoãn Check-in phòng lỗi)</span>
                </h4>
                <Badge variant="neutral" size="sm">
                  Vai trò hiện tại: {data.actorStaffRole}
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Phòng gặp sự cố <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={defectiveUnitId}
                    onChange={(e) => setDefectiveUnitId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100"
                  >
                    <option value="">-- Chọn số phòng lỗi --</option>
                    {(data.assignedUnits.length > 0
                      ? data.assignedUnits
                      : data.selectableHotelUnits
                    ).map((u) => (
                      <option key={u.unitId} value={u.unitId}>
                        Phòng #{u.roomNumber} ({u.roomTypeName})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nhóm sự cố
                  </label>
                  <select
                    value={incidentCategory}
                    onChange={(e) => setIncidentCategory(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {Object.entries(INCIDENT_CATEGORY_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Mức độ nghiêm trọng
                  </label>
                  <select
                    value={severity}
                    onChange={(e) =>
                      setSeverity(e.target.value as 'MEDIUM' | 'HIGH' | 'CRITICAL')
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                  >
                    <option value="HIGH">Nghiêm trọng (Cần đổi phòng)</option>
                    <option value="CRITICAL">Khẩn cấp (Khóa kỹ thuật ngay)</option>
                    <option value="MEDIUM">Trung bình</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Mô tả hiện trạng sự cố báo Quản lý <span className="text-rose-500">*</span>
                </label>
                <Textarea
                  rows={2}
                  required
                  value={incidentDescription}
                  onChange={(e) => setIncidentDescription(e.target.value)}
                  placeholder="VD: Khách tới đúng giờ nhận phòng nhưng phòng #301 bị hỏng máy lạnh / rò nước phòng tắm, đề nghị Quản lý tạm hoãn xử lý triệt để phòng #301 và đổi phòng cùng hạng cho khách..."
                />
              </div>

              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  variant="warning"
                  isLoading={submitting}
                  disabled={submitting || !defectiveUnitId || !incidentDescription.trim()}
                  leftIcon={<ShieldAlert className="h-3.5 w-3.5" />}
                >
                  Báo cáo Quản lý & Tạm hoãn Check-in phòng lỗi
                </Button>
              </div>
            </form>

            {/* BƯỚC 2 & BƯỚC 3: DANH SÁCH SỰ CỐ ĐÃ BÁO -> QUẢN LÝ TẠM HOÃN XỬ LÝ TRIỆT ĐỂ & ĐỔI PHÒNG CÙNG HẠNG CHECK-IN */}
            <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
              {data.incidents.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-slate-500">
                  Đơn đặt phòng này hiện chưa có báo cáo sự cố phòng nào.
                </div>
              ) : (
                data.incidents.map((inc) => {
                  const candidates =
                    data.substituteCandidatesBySourceType[String(inc.roomTypeId)] || [];
                  const isUnresolved =
                    inc.status === 'MANAGER_PAUSED_REMEDIATING' ||
                    inc.status === 'REPORTED_AWAITING_MANAGER';
                  const pendingRefund =
                    data.pendingRefund?.incidentId === String(inc.id) ? data.pendingRefund : null;
                  const needsRefund = isUnresolved && (pendingRefund || candidates.length === 0);
                  const canExecuteSwap =
                    inc.status === 'MANAGER_PAUSED_REMEDIATING' ||
                    (inc.status === 'REPORTED_AWAITING_MANAGER' && data.isActorManagerOrAdmin);

                  return (
                    <div
                      key={inc.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 tabular-nums"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                        <div>
                          <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                            Phòng lỗi #{inc.defectiveRoomNumber} ({inc.roomTypeName})
                          </span>
                          {inc.ticketLabel && (
                            <span className="ml-2 px-2 py-0.5 rounded bg-slate-900 text-amber-400 font-mono font-bold text-[11px]">
                              {inc.ticketLabel}
                            </span>
                          )}
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {INCIDENT_CATEGORY_LABELS[inc.incidentCategory] || inc.incidentCategory} · Báo lúc{' '}
                            {new Date(inc.reportedAt).toLocaleString('vi-VN')}
                          </p>
                        </div>

                        {inc.status === 'REPORTED_AWAITING_MANAGER' && (
                          <Badge variant="warning" size="sm">
                            Đã tạm khóa phòng · Chờ Quản lý duyệt xử lý
                          </Badge>
                        )}
                        {inc.status === 'MANAGER_PAUSED_REMEDIATING' && (
                          <Badge variant="info" size="sm">
                            Quản lý đã đình chỉ sửa triệt để · Cho đổi phòng
                          </Badge>
                        )}
                        {inc.status === 'COMPENSATED_SWAPPED_CHECKED_IN' && (
                          <Badge variant="success" size="sm">
                            Đã đổi sang P.#{inc.substituteRoomNumber} & Check-in (0đ)
                          </Badge>
                        )}
                        {inc.status === 'REFUNDED_NO_ROOM' && (
                          <Badge variant="neutral" size="sm">
                            Hết phòng cùng hạng · Khách đã nhận hoàn tiền
                          </Badge>
                        )}
                        {inc.status === 'DEFECTIVE_ROOM_RESOLVED' && (
                          <Badge variant="neutral" size="sm">
                            Phòng #{inc.defectiveRoomNumber} đã sửa triệt để & mở lại
                          </Badge>
                        )}
                      </div>

                      <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-2.5 text-slate-700 dark:text-slate-300">
                        <strong>Hiện trạng:</strong> {inc.incidentDescription}
                      </div>

                      {/* BƯỚC 2: QUẢN LÝ TẠM HOÃN & CHỈ ĐẠO XỬ LÝ TRIỆT ĐỂ */}
                      {inc.status === 'REPORTED_AWAITING_MANAGER' && (
                        <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 dark:border-indigo-900 dark:bg-indigo-950/30 p-3 space-y-2">
                          <p className="font-bold text-indigo-950 dark:text-indigo-200 flex items-center gap-1.5">
                            <Wrench className="h-3.5 w-3.5 text-indigo-600" />
                            <span>Bước 2 · Quản lý tạm hoãn phòng #{inc.defectiveRoomNumber} & chỉ đạo xử lý triệt để</span>
                          </p>
                          {data.isActorManagerOrAdmin ? (
                            <>
                              <input
                                type="text"
                                value={managerNoteByIncident[String(inc.id)] || ''}
                                onChange={(e) =>
                                  setManagerNoteByIncident((prev) => ({
                                    ...prev,
                                    [String(inc.id)]: e.target.value,
                                  }))
                                }
                                placeholder="Nhập chỉ đạo kỹ thuật sửa chữa triệt để phòng lỗi & mở quyền đổi phòng cùng hạng cho khách..."
                                className="w-full rounded-lg border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                              />
                              <div className="flex justify-end">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="primary"
                                  isLoading={submitting}
                                  onClick={() => void handleManagerHoldAndRemediate(inc)}
                                >
                                  Quản lý xác nhận tạm hoãn & Chỉ đạo xử lý triệt để
                                </Button>
                              </div>
                            </>
                          ) : (
                            <p className="text-indigo-900 dark:text-indigo-300">
                              Đã gửi thông báo khẩn cho Quản lý khách sạn. Ngay khi Quản lý xác nhận đình chỉ phòng lỗi để xử lý triệt để, lễ tân sẽ thực hiện đổi phòng cùng hạng bên dưới cho khách.
                            </p>
                          )}
                        </div>
                      )}

                      {inc.managerRemediationNote && (
                        <div className="rounded-lg border border-indigo-200/80 bg-indigo-50/40 dark:border-indigo-900 dark:bg-indigo-950/20 px-3 py-2 text-indigo-950 dark:text-indigo-200">
                          <strong>Chỉ đạo của Quản lý:</strong> {inc.managerRemediationNote}
                        </div>
                      )}

                      {needsRefund && (
                        <RoomIncidentRefundPanel
                          incident={inc}
                          pendingRefund={pendingRefund}
                          cleaningRooms={
                            data.cleaningRoomsBySourceType[String(inc.roomTypeId)] || []
                          }
                          onChanged={async (message) => {
                            setSuccessMsg(message);
                            onUpdated(message);
                            await reloadData();
                          }}
                        />
                      )}

                      {/* BƯỚC 3: ĐỔI PHÒNG ĐÚNG CÙNG HẠNG & HOÀN TẤT CHECK-IN CHO KHÁCH */}
                      {isUnresolved && !needsRefund && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/20 p-3 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-bold text-emerald-950 dark:text-emerald-200 flex items-center gap-1.5">
                              <ArrowRightLeft className="h-3.5 w-3.5 text-emerald-600" />
                              <span>
                                Bước 3 · Đổi sang phòng khác đúng cùng hạng (0đ phụ thu) & Check-in ngay cho khách
                              </span>
                            </p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <select
                              value={substituteByIncident[String(inc.id)] || ''}
                              onChange={(e) =>
                                setSubstituteByIncident((prev) => ({
                                  ...prev,
                                  [String(inc.id)]: e.target.value,
                                }))
                              }
                              disabled={!canExecuteSwap}
                              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
                            >
                              <option value="">
                                -- Chọn phòng trống sẵn sàng thay thế ({candidates.length} phòng) --
                              </option>
                              {candidates.map((cand) => (
                                <option key={cand.unitId} value={cand.unitId}>
                                  Phòng #{cand.roomNumber} — {cand.roomTypeName} (0đ)
                                </option>
                              ))}
                            </select>

                            <input
                              type="text"
                              disabled={!canExecuteSwap}
                              value={swapNoteByIncident[String(inc.id)] || ''}
                              onChange={(e) =>
                                setSwapNoteByIncident((prev) => ({
                                  ...prev,
                                  [String(inc.id)]: e.target.value,
                                }))
                              }
                              placeholder="Ghi chú bàn giao chìa khóa phòng mới cho khách..."
                              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                            />

                            <input
                              type="number"
                              min={1}
                              step={1}
                              disabled={!canExecuteSwap}
                              value={guestCountByIncident[String(inc.id)] || ''}
                              onChange={(e) =>
                                setGuestCountByIncident((prev) => ({
                                  ...prev,
                                  [String(inc.id)]: e.target.value,
                                }))
                              }
                              aria-label="Số khách thực tế vào phòng mới"
                              placeholder="Số khách thực tế vào phòng (để trống = đủ như đã đặt)"
                              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                            />
                          </div>

                          <div className="flex justify-end">
                            <Button
                              type="button"
                              size="sm"
                              variant="success"
                              isLoading={submitting}
                              disabled={
                                submitting ||
                                !canExecuteSwap ||
                                !substituteByIncident[String(inc.id)]
                              }
                              leftIcon={<ArrowRightLeft className="h-3.5 w-3.5" />}
                              onClick={() => void handleCompensateSwapAndCheckIn(inc)}
                            >
                              Đổi sang phòng mới & Hoàn tất Check-in cho khách (0đ)
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* BƯỚC 4: QUẢN LÝ NGHIỆM THU MỞ LẠI PHÒNG LỖI CŨ SAU KHI ĐÃ XỬ LÝ TRIỆT ĐỂ */}
                      {['COMPENSATED_SWAPPED_CHECKED_IN', 'REFUNDED_NO_ROOM'].includes(inc.status) && data.isActorManagerOrAdmin && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 px-3 py-2">
                          <span className="text-slate-600 dark:text-slate-300">
                            Phòng lỗi <strong>#{inc.defectiveRoomNumber}</strong> vẫn đang khóa{' '}
                            <code>OUT_OF_ORDER</code>. Sau khi kỹ thuật xử lý triệt để xong:
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            isLoading={submitting}
                            leftIcon={<Wrench className="h-3.5 w-3.5" />}
                            onClick={() => void handleResolveDefectiveRoom(inc)}
                          >
                            Nghiệm thu xong & Mở lại phòng #{inc.defectiveRoomNumber}
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <Button type="button" variant="outline" size="sm" disabled={submitting} onClick={onClose}>
                Đóng
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
