'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BedDouble,
  CheckCheck,
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  LogIn,
  RefreshCw,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  ordersCheckInApi,
  type OrderCheckInReadinessResponse,
  type ReadinessTicketItem,
} from '@/services/api/orders-checkin.api';

import {
  ArrivingRoomGuests,
  GuestCountFooter,
  useGuestCounts,
} from '@/components/booking/ArrivedGuestCount';

interface OrderBatchCheckInModalProps {
  isOpen: boolean;
  orderId: string;
  orderCode?: string;
  onClose: () => void;
  onCompleted?: (message: string) => void;
}

function extractErrMessage(err: unknown, fallback: string): string {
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

export function OrderBatchCheckInModal({
  isOpen,
  orderId,
  orderCode,
  onClose,
  onCompleted,
}: OrderBatchCheckInModalProps) {
  const [readiness, setReadiness] = useState<OrderCheckInReadinessResponse | null>(null);
  const [selectedUnitsByTicket, setSelectedUnitsByTicket] = useState<Record<string, string>>({});
  const [note, setNote] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const fetchReadiness = useCallback(async () => {
    const data = await ordersCheckInApi.getCheckInReadiness(orderId);
    const initialSelections: Record<string, string> = {};
    for (const tk of data.tickets) {
      if (tk.allocatedUnitId) {
        initialSelections[String(tk.ticketId)] = String(tk.allocatedUnitId);
      } else if (tk.suggestedUnit?.unitId) {
        initialSelections[String(tk.ticketId)] = String(tk.suggestedUnit.unitId);
      }
    }
    return { data, initialSelections };
  }, [orderId]);

  const handleManualReload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, initialSelections } = await fetchReadiness();
      setReadiness(data);
      setSelectedUnitsByTicket(initialSelections);
    } catch (err: unknown) {
      setError(extractErrMessage(err, 'Không thể tải trạng thái sẵn sàng nhận phòng của hóa đơn.'));
    } finally {
      setLoading(false);
    }
  }, [fetchReadiness]);

  useEffect(() => {
    if (!isOpen || !orderId) return;
    let cancelled = false;

    void Promise.resolve()
      .then(async () => {
        if (cancelled) return;
        setLoading(true);
        setError(null);
        setSuccessBanner(null);
        const { data, initialSelections } = await fetchReadiness();
        if (cancelled) return;
        setReadiness(data);
        setSelectedUnitsByTicket(initialSelections);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(extractErrMessage(err, 'Không thể tải dữ liệu check-in đoàn của hóa đơn.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, orderId, fetchReadiness]);

  // Tính xem với lựa chọn số phòng hiện tại trên màn hình, bao nhiêu phòng sẽ nhận ngay và bao nhiêu phòng đang dọn 50 phút
  const livePreviewCounts = useMemo(() => {
    if (!readiness) {
      return { readyToHandoverNow: 0, cleaningWait50m: 0, missingRoom: 0, alreadyCheckedIn: 0 };
    }
    let readyToHandoverNow = 0;
    let cleaningWait50m = 0;
    let missingRoom = 0;
    let alreadyCheckedIn = 0;

    for (const tk of readiness.tickets) {
      if (tk.ticketStatus === 'CANCELLED' || tk.ticketStatus === 'CHECKED_OUT') continue;
      if (tk.ticketStatus === 'CHECKED_IN') {
        alreadyCheckedIn += 1;
        continue;
      }

      const candidates = readiness.candidatesByRoomType[String(tk.roomTypeId)] || [];
      const chosenUnitId = selectedUnitsByTicket[String(tk.ticketId)] || tk.allocatedUnitId;

      if (!chosenUnitId) {
        if (candidates.length === 0 && tk.readinessCategory === 'READY_NOW') {
          readyToHandoverNow += 1;
        } else {
          missingRoom += 1;
        }
        continue;
      }

      if (tk.allocatedUnitId && String(tk.allocatedUnitId) === String(chosenUnitId) && tk.unitReadiness) {
        if (tk.unitReadiness.isReadyForHandover) readyToHandoverNow += 1;
        else cleaningWait50m += 1;
        continue;
      }

      const foundCandidate = candidates.find((c) => String(c.unitId) === String(chosenUnitId));
      if (foundCandidate) {
        if (foundCandidate.isReadyForHandover) readyToHandoverNow += 1;
        else cleaningWait50m += 1;
      } else {
        readyToHandoverNow += 1;
      }
    }

    return { readyToHandoverNow, cleaningWait50m, missingRoom, alreadyCheckedIn };
  }, [readiness, selectedUnitsByTicket]);

  const guests = useGuestCounts({
    bookingId: isOpen && readiness ? String(readiness.orderId) : null,
    rooms: readiness?.tickets || [],
    hotelId: readiness?.hotelId,
    summary: readiness?.summary,
  });

  const handleAutoPickOptimalRooms = () => {
    if (!readiness) return;
    const used = new Set<string>();
    const nextMap: Record<string, string> = {};

    // Giữ các phòng đã check-in cố định
    for (const tk of readiness.tickets) {
      if (tk.ticketStatus === 'CHECKED_IN' && tk.allocatedUnitId) {
        used.add(String(tk.allocatedUnitId));
        nextMap[String(tk.ticketId)] = String(tk.allocatedUnitId);
      }
    }

    for (const tk of readiness.tickets) {
      if (
        tk.ticketStatus === 'CANCELLED' ||
        tk.ticketStatus === 'CHECKED_OUT' ||
        tk.ticketStatus === 'CHECKED_IN'
      ) {
        continue;
      }
      if (tk.allocatedUnitId && !used.has(String(tk.allocatedUnitId))) {
        used.add(String(tk.allocatedUnitId));
        nextMap[String(tk.ticketId)] = String(tk.allocatedUnitId);
        continue;
      }
      const candidates = readiness.candidatesByRoomType[String(tk.roomTypeId)] || [];
      const best = candidates.find((c) => !used.has(String(c.unitId)));
      if (best) {
        used.add(String(best.unitId));
        nextMap[String(tk.ticketId)] = String(best.unitId);
      }
    }
    setSelectedUnitsByTicket(nextMap);
  };

  const handleExecuteBatchCheckIn = async () => {
    if (!readiness) return;
    setSubmitting(true);
    setError(null);
    setSuccessBanner(null);

    try {
      const assignments: Array<{ ticketId: string; unitId: string }> = [];
      for (const tk of readiness.tickets) {
        if (
          tk.ticketStatus === 'CANCELLED' ||
          tk.ticketStatus === 'CHECKED_OUT' ||
          tk.ticketStatus === 'CHECKED_IN'
        ) {
          continue;
        }
        const chosen = selectedUnitsByTicket[String(tk.ticketId)];
        if (chosen) {
          assignments.push({ ticketId: String(tk.ticketId), unitId: String(chosen) });
        }
      }

      const res = await ordersCheckInApi.batchCheckIn(orderId, {
        assignments,
        autoAssignIfUnassigned: true,
        ticketGuestCounts: guests.payload,
        note: note.trim() || undefined,
        commandId: `batch_ci_${orderId}_${Date.now()}`,
      });

      setSuccessBanner(res.message);
      await handleManualReload();
      onCompleted?.(res.message);
    } catch (err: unknown) {
      setError(extractErrMessage(err, 'Không thể thực hiện check-in hàng loạt cho hóa đơn.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleHandoverWaitingRooms = async () => {
    setSubmitting(true);
    setError(null);
    setSuccessBanner(null);
    try {
      const res = await ordersCheckInApi.completeWaitingCheckIn(orderId, {
        ticketGuestCounts: guests.payload,
        note: note.trim() || undefined,
        commandId: `wait_ci_${orderId}_${Date.now()}`,
      });
      setSuccessBanner(res.message);
      await handleManualReload();
      onCompleted?.(res.message);
    } catch (err: unknown) {
      setError(
        extractErrMessage(
          err,
          'Phòng đang chờ vẫn chưa hoàn tất vệ sinh/nghiệm thu 50 phút để bàn giao.',
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReleaseExpiredOrderToVacant = async () => {
    setSubmitting(true);
    setError(null);
    setSuccessBanner(null);
    try {
      const res = await ordersCheckInApi.releaseExpiredOrderToVacant(orderId, {
        note: note.trim() || undefined,
        commandId: `rel_ord_${orderId}_${Date.now()}`,
      });
      setSuccessBanner(res.message);
      await handleManualReload();
      onCompleted?.(res.message);
    } catch (err: unknown) {
      setError(
        extractErrMessage(
          err,
          'Không thể thực hiện thủ tục đóng kỳ quá hạn 12:30 và hoàn trả phòng về trạng thái trống.',
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderTicketStatusBadge = (tk: ReadinessTicketItem) => {
    if (tk.ticketStatus === 'CHECKED_IN') {
      return (
        <Badge variant="success" size="sm">
          Đã nhận phòng {tk.allocatedRoomNumber ? `#${tk.allocatedRoomNumber}` : ''}
        </Badge>
      );
    }
    if (tk.ticketStatus === 'ARRIVED_WAITING_CLEANING') {
      return (
        <Badge variant="warning" size="sm">
          Khách đã đến · Đang chờ dọn phòng 50p
        </Badge>
      );
    }
    if (tk.ticketStatus === 'CHECKED_OUT') {
      return <Badge variant="neutral" size="sm">Đã trả phòng</Badge>;
    }
    if (tk.ticketStatus === 'CANCELLED') {
      return <Badge variant="danger" size="sm">Đã hủy</Badge>;
    }
    return <Badge variant="info" size="sm">Chờ nhận phòng</Badge>;
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !submitting && onClose()}
      title={`Check-in Đoàn Hàng Loạt · Hóa Đơn ${readiness?.orderCode || orderCode || `#${orderId}`}`}
      subtitle="Bàn giao đồng loạt các phòng sẵn sàng; nếu có phòng vừa trả khách trước đang trong 50 phút dọn dẹp vệ sinh thì giữ ở trạng thái khách chờ và giao tiếp ngay khi dọn xong."
      maxWidth="xl"
    >
      <div className="space-y-4 text-xs">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40 p-3 text-rose-800 dark:text-rose-200 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {successBanner && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40 p-3 text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
            <span className="font-semibold">{successBanner}</span>
          </div>
        )}

        {loading || !readiness ? (
          <div className="py-10 text-center text-slate-500">
            Đang kiểm tra danh sách mã vé và tình trạng vệ sinh buồng phòng...
          </div>
        ) : (
          <>
            {/* Summary Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3.5 tabular-nums">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="neutral" size="sm">
                  Đại diện: {readiness.contactName} (đặt {guests.booked} khách)
                </Badge>
                <Badge variant="success" size="sm">
                  Đang ở: {readiness.summary.inHouseGuestCount} khách
                </Badge>
                {readiness.summary.departedGuestCount > 0 && (
                  <Badge variant="neutral" size="sm">
                    Đã rời đi: {readiness.summary.departedGuestCount} khách
                  </Badge>
                )}
                <Badge variant="success" size="sm">
                  Đã giao: {readiness.summary.alreadyCheckedInCount}/{readiness.summary.totalActiveTickets} phòng
                </Badge>
                <Badge variant="info" size="sm">
                  Sẵn sàng giao ngay: {livePreviewCounts.readyToHandoverNow} phòng
                </Badge>
                {livePreviewCounts.cleaningWait50m > 0 && (
                  <Badge variant="warning" size="sm">
                    Đang dọn dẹp (50p): {livePreviewCounts.cleaningWait50m} phòng
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleAutoPickOptimalRooms}
                  leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                >
                  Xếp phòng tự động
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void handleManualReload()}
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                >
                  Làm mới
                </Button>
              </div>
            </div>

            {!readiness.isFinanciallyCommitted && readiness.financialBlockReason && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800 font-semibold">
                Chưa đủ điều kiện tài chính: {readiness.financialBlockReason}
              </div>
            )}

            {!readiness.canActorOperateCheckIn && readiness.operatorBlockReason && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900 font-semibold">
                Quyền nhân sự trực ca: {readiness.operatorBlockReason}
              </div>
            )}

            {readiness.arrivalWindow &&
              readiness.arrivalWindow.phase !== 'ALREADY_CHECKED_IN' &&
              readiness.arrivalWindow.phase !== 'TERMINAL_CLOSED' && (
                <div
                  className={`rounded-xl border p-3.5 flex items-start gap-2.5 ${
                    readiness.arrivalWindow.isCheckInBlockedPastCutoff
                      ? 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/35 dark:text-rose-200'
                      : readiness.arrivalWindow.isLateArrival
                        ? 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200'
                        : 'border-sky-200 bg-sky-50/70 text-sky-950 dark:border-sky-800 dark:bg-sky-950/25 dark:text-sky-200'
                  }`}
                >
                  {readiness.arrivalWindow.isCheckInBlockedPastCutoff ? (
                    <Lock className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                  ) : (
                    <Clock className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                  )}
                  <div className="space-y-0.5">
                    <p className="font-bold">
                      {readiness.arrivalWindow.isCheckInBlockedPastCutoff
                        ? 'Đã quá hạn chót 12:30 ngày lưu trú cuối — Đã tự động khóa nhận phòng'
                        : readiness.arrivalWindow.isLateArrival
                          ? `Chế độ Check-in Trễ / Nhận Phòng Muộn (trễ ${readiness.arrivalWindow.lateMinutes} phút)`
                          : 'Khung thời gian hiệu lực lịch đặt phòng'}
                    </p>
                    <p className="leading-relaxed">{readiness.arrivalWindow.statusBanner}</p>
                  </div>
                </div>
              )}

            {/* Ticket List (VE001, VE002, VE003...) */}
            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {readiness.tickets.map((tk) => {
                const candidates = readiness.candidatesByRoomType[String(tk.roomTypeId)] || [];
                const chosenUnitId = selectedUnitsByTicket[String(tk.ticketId)] || tk.allocatedUnitId || '';
                const chosenCandidate = candidates.find((c) => String(c.unitId) === String(chosenUnitId));
                const isLockedTicket =
                  tk.ticketStatus === 'CHECKED_IN' ||
                  tk.ticketStatus === 'CHECKED_OUT' ||
                  tk.ticketStatus === 'CANCELLED';

                const isCleaningSelected =
                  (tk.allocatedUnitId &&
                    String(tk.allocatedUnitId) === String(chosenUnitId) &&
                    tk.unitReadiness?.isInCleaningBuffer) ||
                  Boolean(chosenCandidate?.isInCleaningBuffer);

                const cleaningReasonText =
                  tk.allocatedUnitId &&
                  String(tk.allocatedUnitId) === String(chosenUnitId) &&
                  tk.unitReadiness?.reason
                    ? tk.unitReadiness.reason
                    : chosenCandidate?.reason || null;

                return (
                  <div
                    key={tk.ticketId}
                    className={`rounded-xl border p-3.5 space-y-2 tabular-nums ${
                      tk.ticketStatus === 'CHECKED_IN'
                        ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                        : isCleaningSelected
                          ? 'border-amber-300 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/25'
                          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-slate-900 text-amber-400 dark:bg-slate-800 font-mono font-bold text-xs">
                          <Ticket className="h-3 w-3" />
                          {tk.ticketLabel}
                        </span>
                        <strong className="text-sm text-slate-900 dark:text-slate-100 flex items-center gap-1">
                          <BedDouble className="h-4 w-4 text-brand-600" />
                          {tk.roomTypeName}
                        </strong>
                        <span className="text-slate-500">
                          ({tk.adultsCount} NL{tk.childrenCount > 0 ? `, ${tk.childrenCount} TE` : ''} ·{' '}
                          {tk.allocatedPayableAmount.toLocaleString('vi-VN')} ₫)
                        </span>
                      </div>

                      {renderTicketStatusBadge(tk)}
                    </div>

                    {isLockedTicket
                      ? tk.ticketStatus !== 'CANCELLED' &&
                        tk.checkedInAt && (
                          <p className="text-slate-600 dark:text-slate-300">
                            {tk.ticketStatus === 'CHECKED_OUT' ? 'Đã rời đi' : 'Đang ở'}:{' '}
                            <strong>
                              {tk.checkedInGuestCount ?? tk.bookedGuestCount}/{tk.bookedGuestCount}{' '}
                              khách
                            </strong>
                          </p>
                        )
                      : (
                          <div className="flex flex-wrap items-start justify-between gap-2 pt-1">
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              Số khách thực tế vào phòng (đặt {tk.bookedGuestCount}):
                            </span>
                            <ArrivingRoomGuests guests={guests} room={tk} disabled={submitting} />
                          </div>
                        )}

                    {/* Physical Room Selector */}
                    {!isLockedTicket && candidates.length > 0 && (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                        <label className="font-semibold text-slate-700 dark:text-slate-300">
                          Số phòng vật lý bàn giao:
                        </label>
                        <select
                          value={chosenUnitId}
                          onChange={(e) =>
                            setSelectedUnitsByTicket((prev) => ({
                              ...prev,
                              [String(tk.ticketId)]: e.target.value,
                            }))
                          }
                          disabled={tk.ticketStatus === 'ARRIVED_WAITING_CLEANING'}
                          className="sm:w-80 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100"
                        >
                          <option value="">-- Chọn số buồng ({tk.roomTypeName}) --</option>
                          {candidates.map((cand) => (
                            <option key={cand.unitId} value={cand.unitId}>
                              Phòng #{cand.roomNumber}
                              {cand.floor ? ` (Tầng ${cand.floor})` : ''} —{' '}
                              {cand.isReadyForHandover
                                ? 'Sẵn sàng nhận ngay (READY)'
                                : `Đang dọn dẹp 50p (còn ~${cand.remainingCleaningMinutes}p)`}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Cleaning 50-minute Buffer Warning on This Ticket */}
                    {!isLockedTicket && isCleaningSelected && (
                      <div className="rounded-lg border border-amber-300/80 bg-amber-100/60 dark:border-amber-800 dark:bg-amber-950/40 px-3 py-2 text-[11px] text-amber-950 dark:text-amber-200 flex items-start gap-2">
                        <Clock className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-700" />
                        <div>
                          <p className="font-bold">
                            Khoảng đệm vệ sinh 50 phút sau khi khách trước trả phòng:
                          </p>
                          <p>
                            {cleaningReasonText ||
                              'Phòng đang được nhân viên buồng phòng dọn dẹp & tân trang vệ sinh (50 phút).'}{' '}
                            Khi bấm Check-in hàng loạt, các phòng đã sạch khác vẫn nhận ngay, riêng vé{' '}
                            <strong>{tk.ticketLabel}</strong> sẽ giữ số phòng này ở trạng thái{' '}
                            <strong>Khách chờ dọn xong</strong>.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {guests.hasArrivingRooms && (
              <div className="tabular-nums text-slate-700 dark:text-slate-300">
                <p>
                  Tổng khách sau khi nhận phòng:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {guests.arrived}/{guests.booked} khách
                  </strong>
                </p>
                <GuestCountFooter guests={guests} disabled={submitting} />
              </div>
            )}

            {/* Live Action Preview Banner */}
            {(livePreviewCounts.readyToHandoverNow > 0 || livePreviewCounts.cleaningWait50m > 0) && (
              <div
                className={`rounded-xl border p-3.5 text-xs ${
                  livePreviewCounts.cleaningWait50m > 0
                    ? 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200'
                }`}
              >
                {livePreviewCounts.cleaningWait50m > 0 && livePreviewCounts.readyToHandoverNow > 0 ? (
                  <p className="font-semibold">
                    Kết quả dự kiến khi bấm Check-in hàng loạt: Giao chìa khóa ngay cho{' '}
                    <strong>{livePreviewCounts.readyToHandoverNow} phòng đã sạch sẵn sàng</strong>; đồng thời giữ{' '}
                    <strong>{livePreviewCounts.cleaningWait50m} phòng đang dọn dẹp (50 phút)</strong> ở trạng thái{' '}
                    <em>&ldquo;Khách đã đến · Chờ dọn phòng&rdquo;</em> để giao nốt ngay khi buồng phòng báo sẵn sàng.
                  </p>
                ) : livePreviewCounts.cleaningWait50m > 0 ? (
                  <p className="font-semibold">
                    Hiện cả <strong>{livePreviewCounts.cleaningWait50m} phòng</strong> chưa nhận đều đang trong khoảng đệm dọn vệ sinh 50 phút. Bạn có thể bấm ghi nhận khách đã đến chờ dọn phòng, hoặc bấm{' '}
                    <strong>&ldquo;Bàn giao nốt phòng vừa dọn xong&rdquo;</strong> sau khi buồng phòng hoàn tất nghiệm thu.
                  </p>
                ) : (
                  <p className="font-semibold">
                    Toàn bộ <strong>{livePreviewCounts.readyToHandoverNow} phòng</strong> đã sạch sẵn sàng (READY) — bấm xác nhận để check-in đồng loạt cả đoàn trong 1 thao tác!
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Ghi chú bàn giao chìa khóa / đón đoàn (tùy chọn)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="VD: Đại diện đoàn nhận trước chìa khóa các phòng sạch, mời khách dùng trà chờ phòng đang dọn..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2">
              {readiness.arrivalWindow?.canReceptionistReleaseToVacant && (
                <Button
                  size="sm"
                  variant="danger"
                  disabled={submitting || !readiness.canActorOperateCheckIn}
                  leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
                  onClick={handleReleaseExpiredOrderToVacant}
                >
                  {submitting
                    ? 'Đang thu hồi & trả trống...'
                    : 'Xác nhận Check-out & Hoàn trả phòng về trạng thái trống'}
                </Button>
              )}

              {!readiness.isStayExpired &&
                readiness.tickets.some((t) => t.ticketStatus === 'ARRIVED_WAITING_CLEANING') && (
                  <Button
                    size="sm"
                    variant="success"
                    disabled={submitting || guests.isInvalid || !readiness.canActorOperateCheckIn}
                    leftIcon={<KeyRound className="h-3.5 w-3.5" />}
                    onClick={handleHandoverWaitingRooms}
                  >
                    {submitting
                      ? 'Đang kiểm tra...'
                      : 'Bàn giao nốt phòng vừa dọn xong'}
                  </Button>
                )}

              {!readiness.isStayExpired &&
                readiness.tickets.some(
                  (t) =>
                    t.ticketStatus === 'ISSUED_PENDING_CHECKIN' ||
                    (t.ticketStatus === 'ARRIVED_WAITING_CLEANING' && livePreviewCounts.readyToHandoverNow > 0),
                ) && (
                  <Button
                    size="sm"
                    variant={readiness.arrivalWindow?.isLateArrival ? 'warning' : 'primary'}
                    disabled={
                      submitting ||
                      guests.isInvalid ||
                      !readiness.isFinanciallyCommitted ||
                      !readiness.canActorOperateCheckIn ||
                      readiness.isStayExpired ||
                      livePreviewCounts.missingRoom > 0
                    }
                    leftIcon={<LogIn className="h-3.5 w-3.5" />}
                    onClick={handleExecuteBatchCheckIn}
                  >
                    {submitting
                      ? 'Đang xử lý...'
                      : livePreviewCounts.missingRoom > 0
                        ? `Chọn thêm ${livePreviewCounts.missingRoom} số phòng trước khi giao`
                        : readiness.arrivalWindow?.isLateArrival
                          ? `Xác nhận Check-in Trễ Hàng Loạt (${
                              livePreviewCounts.readyToHandoverNow + livePreviewCounts.cleaningWait50m
                            } vé)`
                          : `Xác nhận Check-in Hàng Loạt (${
                              livePreviewCounts.readyToHandoverNow + livePreviewCounts.cleaningWait50m
                            } vé)`}
                  </Button>
                )}

              <Button size="sm" variant="outline" disabled={submitting} onClick={onClose}>
                Đóng
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
