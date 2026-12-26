'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BedDouble,
  CheckCircle2,
  Clock,
  Coins,
  Lock,
  LogIn,
  RefreshCw,
  Settings,
  Sparkles,
  Ticket,
  UserCheck,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { ArrivedGuestsSection, useArrivingGuests } from '@/components/booking/ArrivedGuestCount';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Textarea } from '@/components/ui/Textarea';
import { EarlyCheckInFeePolicyModal } from './EarlyCheckInFeePolicyModal';
import {
  bookingPresenceApi,
  type EarlyCheckInReadinessResponse,
  type EarlyCheckInUnitEvaluationDto,
} from '@/services/api/booking-presence.api';
import { AdminBookingDetail, AdminBookingItem } from '@/services/api/booking.api';

interface EarlyCheckInDialogProps {
  isOpen: boolean;
  onClose: () => void;
  booking: AdminBookingItem | AdminBookingDetail | null;
  onCompleted: (message: string) => void;
}

function makeEarlyCmdId(prefix: string, id: string | number): string {
  return `${prefix}_${id}_${new Date().getTime()}`;
}

function parseErrMessage(err: unknown, fallback: string): string {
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

export function EarlyCheckInDialog({
  isOpen,
  onClose,
  booking,
  onCompleted,
}: EarlyCheckInDialogProps) {
  const [readiness, setReadiness] = useState<EarlyCheckInReadinessResponse | null>(null);
  const [selectedByTicket, setSelectedByTicket] = useState<Record<string, string>>({});
  const [singleUnitId, setSingleUnitId] = useState<string>('');
  const [acknowledgeFeeCollected, setAcknowledgeFeeCollected] = useState<boolean>(false);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'BANK_TRANSFER' | 'CARD'>('CASH');
  const [receiptRef, setReceiptRef] = useState<string>('');
  const [waiveByManager, setWaiveByManager] = useState<boolean>(false);
  const [policyModalOpen, setPolicyModalOpen] = useState<boolean>(false);
  const [note, setNote] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const bookingId = booking?.id ? String(booking.id) : '';
  const guests = useArrivingGuests(isOpen && bookingId ? bookingId : null);

  const loadReadiness = useCallback(async () => {
    if (!bookingId) return null;
    const data = await bookingPresenceApi.getEarlyCheckInStatus(bookingId);
    const nextByTicket: Record<string, string> = {};
    for (const tk of data.tickets) {
      if (tk.allocatedUnitId) {
        nextByTicket[String(tk.ticketId)] = String(tk.allocatedUnitId);
      } else {
        const candidates = data.candidatesByRoomType[String(tk.roomTypeId)] || [];
        const firstReady = candidates.find((c) => c.canEarlyCheckInNow) || candidates[0];
        if (firstReady) {
          nextByTicket[String(tk.ticketId)] = String(firstReady.unitId);
        }
      }
    }

    let initialSingle = '';
    if (data.assignedUnits.length > 0) {
      initialSingle = String(data.assignedUnits[0].unitId);
    } else {
      const firstTypeCandidates = Object.values(data.candidatesByRoomType)[0] || [];
      const pick = firstTypeCandidates.find((c) => c.canEarlyCheckInNow) || firstTypeCandidates[0];
      if (pick) initialSingle = String(pick.unitId);
    }

    return { data, nextByTicket, initialSingle };
  }, [bookingId]);

  const handleReload = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await loadReadiness();
      if (res) {
        setReadiness(res.data);
        setSelectedByTicket(res.nextByTicket);
        setSingleUnitId(res.initialSingle);
      }
    } catch (err: unknown) {
      setErrorMsg(parseErrMessage(err, 'Không thể kiểm tra điều kiện Check-in sớm của phòng.'));
    } finally {
      setLoading(false);
    }
  }, [loadReadiness]);

  useEffect(() => {
    if (!isOpen || !bookingId) return;
    let cancelled = false;

    void Promise.resolve()
      .then(async () => {
        if (cancelled) return;
        setLoading(true);
        setErrorMsg(null);
        setAcknowledgeFeeCollected(false);
        setWaiveByManager(false);
        setReceiptRef('');
        const res = await loadReadiness();
        if (cancelled || !res) return;
        setReadiness(res.data);
        setSelectedByTicket(res.nextByTicket);
        setSingleUnitId(res.initialSingle);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMsg(parseErrMessage(err, 'Không thể tải dữ liệu Check-in sớm.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, bookingId, loadReadiness]);

  const selectedEvaluations = useMemo<EarlyCheckInUnitEvaluationDto[]>(() => {
    if (!readiness) return [];
    const allUnitsMap = new Map<string, EarlyCheckInUnitEvaluationDto>();
    for (const u of readiness.assignedUnits) {
      allUnitsMap.set(String(u.unitId), u);
    }
    for (const list of Object.values(readiness.candidatesByRoomType)) {
      for (const u of list) {
        allUnitsMap.set(String(u.unitId), u);
      }
    }

    const activeTickets = readiness.tickets.filter((t) => t.ticketStatus !== 'CANCELLED');
    if (activeTickets.length > 0) {
      return activeTickets
        .map((t) => {
          const uid = selectedByTicket[String(t.ticketId)] || t.allocatedUnitId;
          return uid ? allUnitsMap.get(String(uid)) || null : null;
        })
        .filter((x): x is EarlyCheckInUnitEvaluationDto => Boolean(x));
    }

    if (singleUnitId && allUnitsMap.has(singleUnitId)) {
      return [allUnitsMap.get(singleUnitId)!];
    }
    return readiness.assignedUnits;
  }, [readiness, selectedByTicket, singleUnitId]);

  const hasDeclaredUnits = useMemo(() => {
    if (!readiness) return false;
    return Object.values(readiness.candidatesByRoomType).some((arr) => arr.length > 0);
  }, [readiness]);

  const canOperatorExecute = readiness?.operatorAuthority
    ? readiness.operatorAuthority.canActorExecute
    : true;
  const totalEarlyFeeVnd = Number(readiness?.feeQuote?.totalEarlyCheckInFeeVnd || 0);
  const isFeeRequirementSatisfied =
    totalEarlyFeeVnd === 0 || acknowledgeFeeCollected || waiveByManager;

  const allSelectedReadyForEarlyCheckIn = useMemo(() => {
    if (!readiness || !readiness.isEarlyWindow) return false;
    if (!hasDeclaredUnits) return true;
    if (selectedEvaluations.length === 0) return false;
    return selectedEvaluations.every((ev) => ev.canEarlyCheckInNow);
  }, [readiness, hasDeclaredUnits, selectedEvaluations]);

  const waiting50mEvaluations = useMemo(
    () =>
      selectedEvaluations.filter(
        (ev) =>
          ev.outcome === 'WAIT_50M_POST_CHECKOUT_CLEANING' ||
          ev.outcome === 'WAIT_HOUSEKEEPING_FINISH_AFTER_50M',
      ),
    [selectedEvaluations],
  );

  const handleConfirmEarlyCheckIn = async () => {
    if (!booking || !readiness) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const activeTickets = readiness.tickets.filter((t) => t.ticketStatus !== 'CANCELLED');
      const assignments =
        activeTickets.length > 0
          ? activeTickets
              .map((t) => {
                const uid = selectedByTicket[String(t.ticketId)] || t.allocatedUnitId;
                return uid ? { ticketId: String(t.ticketId), unitId: String(uid) } : null;
              })
              .filter((x): x is { ticketId: string; unitId: string } => Boolean(x))
          : undefined;

      const res = await bookingPresenceApi.confirmEarlyCheckIn(booking.id, {
        unitId: !assignments?.length && singleUnitId ? singleUnitId : undefined,
        assignments,
        ticketGuestCounts: guests.payload,
        acknowledgeEarlyFeeCollected: totalEarlyFeeVnd > 0 && !waiveByManager ? acknowledgeFeeCollected : undefined,
        earlyFeePaymentMethod: totalEarlyFeeVnd > 0 && !waiveByManager ? paymentMethod : undefined,
        earlyFeeReceiptRef: receiptRef.trim() || undefined,
        waiveEarlyFeeByManager: waiveByManager || undefined,
        note: note.trim() || undefined,
        commandId: makeEarlyCmdId('early_ci', booking.id),
      });
      setNote('');
      onCompleted(res.message);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(
        parseErrMessage(
          err,
          'Chưa thể hoàn tất Check-in sớm — vui lòng kiểm tra quyền lễ tân phụ trách, lệ phí và khoảng đệm vệ sinh 50 phút.',
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordWaiting50m = async () => {
    if (!booking) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const targetWaitUnit = waiting50mEvaluations[0]?.unitId || singleUnitId || undefined;
      const res = await bookingPresenceApi.recordEarlyWaitingCleaning(booking.id, {
        unitId: targetWaitUnit,
        note: note.trim() || undefined,
        commandId: makeEarlyCmdId('early_wait', booking.id),
      });
      setNote('');
      onCompleted(res.message);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(parseErrMessage(err, 'Không thể ghi nhận khách đến sớm chờ dọn phòng 50 phút.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (!booking) return null;

  const renderUnitOutcomeBadge = (ev: EarlyCheckInUnitEvaluationDto) => {
    if (ev.outcome === 'ALLOWED_EARLY_VACANT_NO_PRIOR_CHECKOUT') {
      return (
        <Badge variant="success" size="sm">
          Phòng luôn trống · Nhận sớm ngay (0p chờ)
        </Badge>
      );
    }
    if (ev.outcome === 'ALLOWED_EARLY_AFTER_50M_CLEANING_COMPLETED') {
      return (
        <Badge variant="success" size="sm">
          Đã qua 50p dọn vệ sinh · Nhận sớm ngay
        </Badge>
      );
    }
    if (ev.outcome === 'WAIT_50M_POST_CHECKOUT_CLEANING') {
      return (
        <Badge variant="warning" size="sm">
          Vừa trả phòng · Phải chờ {ev.remainingWaitMinutes}p vệ sinh
        </Badge>
      );
    }
    return (
      <Badge variant="danger" size="sm">
        Chưa sẵn sàng nhận sớm
      </Badge>
    );
  };

  const opAuth = readiness?.operatorAuthority;
  const resolvedHotelId = String(readiness?.hotelId || booking.hotelId || '');

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={() => !submitting && onClose()}
        title={`Thủ Tục Check-in Sớm Trước Giờ Hiệu Lực · ${booking.bookingCode}`}
        subtitle="Do nhân viên lễ tân phục vụ hóa đơn thực hiện (Quản lý vẫn hỗ trợ được khi cần). Hạng Standard miễn phí 0đ; từ Deluxe, Suite trở lên áp dụng mức phí vừa phải theo quy định của Quản lý khách sạn."
        maxWidth="xl"
      >
        <div className="space-y-4 text-xs">
          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40 p-3 text-rose-800 dark:text-rose-200 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {loading || !readiness ? (
            <div className="py-8 text-center text-slate-500">
              Đang kiểm tra lễ tân phụ trách hóa đơn, mức lệ phí theo hạng phòng và khoảng đệm vệ sinh 50 phút...
            </div>
          ) : (
            <>
              {/* KHỐI 1: PHÂN QUYỀN NHÂN VIÊN LỄ TÂN PHỤ TRÁCH PHỤC VỤ HÓA ĐƠN */}
              {opAuth && (
                <div
                  className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-2 ${
                    !opAuth.canActorExecute
                      ? 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/35 dark:text-rose-200'
                      : opAuth.isPrimaryAssignedReceptionist
                        ? 'border-emerald-300 bg-emerald-50/70 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/25 dark:text-emerald-200'
                        : 'border-indigo-200 bg-indigo-50/70 text-indigo-950 dark:border-indigo-800 dark:bg-indigo-950/25 dark:text-indigo-200'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {!opAuth.canActorExecute ? (
                      <Lock className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                    ) : (
                      <UserCheck className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
                    )}
                    <div>
                      <p className="font-bold">
                        {!opAuth.canActorExecute
                          ? 'Chặn thao tác: Không phải nhân viên lễ tân phục vụ hóa đơn này'
                          : opAuth.operatorRoleMode === 'ASSIGNED_RECEPTIONIST'
                            ? `Nhân viên lễ tân phụ trách hóa đơn đang thực hiện (${
                                opAuth.assignedReceptionistName || booking.handledByName || 'Đúng phụ trách'
                              })`
                            : opAuth.operatorRoleMode === 'DELEGATED_RECEPTIONIST'
                              ? 'Lễ tân nhận hỗ trợ trực thay hợp lệ đang thực hiện thủ tục'
                              : `Quản lý khách sạn đang thực hiện (Lễ tân phụ trách hóa đơn: ${
                                  opAuth.assignedReceptionistName || booking.handledByName || 'Chưa gán'
                                })`}
                      </p>
                      <p className="mt-0.5 text-[11px] opacity-90">
                        {!opAuth.canActorExecute
                          ? opAuth.blockedReason
                          : 'Thủ tục Check-in sớm được giao cho chính lễ tân phục vụ hóa đơn đặt vé thực hiện; Quản lý khách sạn quy định mức phí và hỗ trợ khi cần.'}
                      </p>
                    </div>
                  </div>

                  {opAuth.isManagerOrAdmin && resolvedHotelId && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      leftIcon={<Settings className="h-3.5 w-3.5" />}
                      onClick={() => setPolicyModalOpen(true)}
                    >
                      Quy định mức phí
                    </Button>
                  )}
                </div>
              )}

              {/* KHỐI 2: THỜI GIAN ĐẾN SỚM & GIÃN CÁCH 50 PHÚT */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3.5 tabular-nums">
                <div className="space-y-0.5">
                  <p className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-brand-600" />
                    <span>
                      Khách đến sớm{' '}
                      {readiness.earlyMinutesBeforeSchedule >= 60
                        ? `${Math.floor(readiness.earlyMinutesBeforeSchedule / 60)} giờ ${
                            readiness.earlyMinutesBeforeSchedule % 60
                          } phút`
                        : `${readiness.earlyMinutesBeforeSchedule} phút`}{' '}
                      so với giờ hiệu lực ({new Date(readiness.checkInAt).toLocaleString('vi-VN')})
                    </span>
                  </p>
                  <p className="text-slate-500">
                    Giãn cách vệ sinh sau khi khách trước Check-out:{' '}
                    <strong>{readiness.cleaningBufferMinutes} phút</strong>.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void handleReload()}
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                >
                  Kiểm tra lại
                </Button>
              </div>

              {/* KHỐI 3: BẢNG LỆ PHÍ CHECK-IN SỚM THEO HẠNG PHÒNG DO QUẢN LÝ KHÁCH SẠN QUY ĐỊNH */}
              {readiness.feeQuote && readiness.feeQuote.lines.length > 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2.5 tabular-nums">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <Coins className="h-4 w-4 text-amber-600" />
                      <span>Lệ phí Check-in sớm theo hạng phòng (Quản lý khách sạn quy định)</span>
                    </p>
                    {totalEarlyFeeVnd === 0 ? (
                      <Badge variant="success" size="sm">
                        Miễn thu lệ phí (0 ₫)
                      </Badge>
                    ) : (
                      <Badge variant="warning" size="sm">
                        Tổng lệ phí: {totalEarlyFeeVnd.toLocaleString('vi-VN')} ₫
                      </Badge>
                    )}
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {readiness.feeQuote.lines.map((ln, idx) => (
                      <div
                        key={`${ln.ticketId || ln.roomTypeId}-${idx}`}
                        className="py-1.5 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          {ln.ticketLabel && (
                            <span className="mr-1.5 px-1.5 py-0.5 rounded bg-slate-900 text-amber-400 font-mono font-bold text-[10px]">
                              {ln.ticketLabel}
                            </span>
                          )}
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {ln.roomTypeName}
                          </span>
                          {ln.quantity > 1 && (
                            <span className="ml-1 text-slate-500">x{ln.quantity}</span>
                          )}
                          <span className="block text-[11px] text-slate-500">
                            {ln.feeRuleSummary}
                          </span>
                        </div>

                        <span
                          className={`font-mono font-bold ${
                            ln.lineEarlyFeeVnd === 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {ln.lineEarlyFeeVnd === 0
                            ? '0 ₫ (Miễn phí)'
                            : `${ln.lineEarlyFeeVnd.toLocaleString('vi-VN')} ₫`}
                        </span>
                      </div>
                    ))}
                  </div>

                  {totalEarlyFeeVnd > 0 && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50/70 dark:border-amber-800/70 dark:bg-amber-950/30 p-3 space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Hình thức thu lệ phí tại quầy
                          </label>
                          <select
                            disabled={waiveByManager}
                            value={paymentMethod}
                            onChange={(e) =>
                              setPaymentMethod(
                                e.target.value as 'CASH' | 'BANK_TRANSFER' | 'CARD',
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold"
                          >
                            <option value="CASH">Tiền mặt tại quầy lễ tân</option>
                            <option value="BANK_TRANSFER">Chuyển khoản QR khách sạn</option>
                            <option value="CARD">Quẹt thẻ POS</option>
                          </select>
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Mã phiếu thu / tham chiếu (tùy chọn)
                          </label>
                          <input
                            type="text"
                            disabled={waiveByManager}
                            value={receiptRef}
                            onChange={(e) => setReceiptRef(e.target.value)}
                            placeholder="VD: PT-EARLY-001"
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono"
                          />
                        </div>
                      </div>

                      {!waiveByManager && (
                        <label className="flex items-start gap-2 font-semibold text-amber-950 dark:text-amber-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={acknowledgeFeeCollected}
                            onChange={(e) => setAcknowledgeFeeCollected(e.target.checked)}
                            className="mt-0.5"
                          />
                          <span>
                            Xác nhận nhân viên lễ tân phục vụ hóa đơn đã thu đủ lệ phí Check-in sớm{' '}
                            <strong>{totalEarlyFeeVnd.toLocaleString('vi-VN')} ₫</strong> theo quy định của Quản lý khách sạn.
                          </span>
                        </label>
                      )}

                      {opAuth?.isManagerOrAdmin && (
                        <label className="flex items-start gap-2 text-[11px] font-semibold text-indigo-800 dark:text-indigo-300 cursor-pointer pt-1 border-t border-amber-200/70 dark:border-amber-800/50">
                          <input
                            type="checkbox"
                            checked={waiveByManager}
                            onChange={(e) => {
                              setWaiveByManager(e.target.checked);
                              if (e.target.checked) setAcknowledgeFeeCollected(false);
                            }}
                            className="mt-0.5"
                          />
                          <span>
                            Đặc quyền Quản lý khách sạn: Duyệt miễn thu lệ phí Check-in sớm cho hóa đơn này (0 ₫).
                          </span>
                        </label>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* KHỐI 4: DANH SÁCH VÉ & CHỌN PHÒNG VẬT LÝ KIỂM TRA 50 PHÚT */}
              {readiness.tickets.filter((t) => t.ticketStatus !== 'CANCELLED').length > 0 ? (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {readiness.tickets
                    .filter((t) => t.ticketStatus !== 'CANCELLED')
                    .map((tk) => {
                      const candidates = readiness.candidatesByRoomType[String(tk.roomTypeId)] || [];
                      const chosenUid =
                        selectedByTicket[String(tk.ticketId)] || tk.allocatedUnitId || '';
                      const chosenEval =
                        candidates.find((c) => String(c.unitId) === String(chosenUid)) ||
                        tk.earlyEvaluation ||
                        null;

                      return (
                        <div
                          key={tk.ticketId}
                          className={`rounded-xl border p-3.5 space-y-2 tabular-nums ${
                            chosenEval?.canEarlyCheckInNow
                              ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                              : 'border-amber-300 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/25'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 text-amber-400 font-mono font-bold">
                                <Ticket className="h-3 w-3" />
                                {tk.ticketLabel}
                              </span>
                              <strong className="text-sm text-slate-900 dark:text-slate-100 flex items-center gap-1">
                                <BedDouble className="h-4 w-4 text-brand-600" />
                                {tk.roomTypeName}
                              </strong>
                            </div>
                            {chosenEval && renderUnitOutcomeBadge(chosenEval)}
                          </div>

                          {candidates.length > 0 && (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <span className="font-semibold text-slate-700 dark:text-slate-300">
                                Chọn phòng vật lý nhận sớm:
                              </span>
                              <select
                                value={chosenUid}
                                onChange={(e) =>
                                  setSelectedByTicket((prev) => ({
                                    ...prev,
                                    [String(tk.ticketId)]: e.target.value,
                                  }))
                                }
                                className="sm:w-96 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100"
                              >
                                <option value="">-- Chọn số phòng ({tk.roomTypeName}) --</option>
                                {candidates.map((c) => (
                                  <option key={c.unitId} value={c.unitId}>
                                    Phòng #{c.roomNumber} —{' '}
                                    {c.outcome === 'ALLOWED_EARLY_VACANT_NO_PRIOR_CHECKOUT'
                                      ? 'Trống sẵn từ trước (Nhận sớm ngay)'
                                      : c.outcome === 'ALLOWED_EARLY_AFTER_50M_CLEANING_COMPLETED'
                                        ? 'Đã xong 50p vệ sinh (Nhận sớm ngay)'
                                        : c.outcome === 'WAIT_50M_POST_CHECKOUT_CLEANING'
                                          ? `Vừa trả phòng · Chờ ${c.remainingWaitMinutes}p (tới ${
                                              c.earliestEarlyCheckInAtIso
                                                ? new Date(
                                                    c.earliestEarlyCheckInAtIso,
                                                  ).toLocaleTimeString('vi-VN', {
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                  })
                                                : '50p'
                                            })`
                                          : c.housekeepingState}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}

                          {chosenEval && (
                            <div
                              className={`rounded-lg px-3 py-2 text-[11px] flex items-start gap-2 ${
                                chosenEval.canEarlyCheckInNow
                                  ? 'bg-emerald-100/70 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-200'
                                  : 'bg-amber-100/70 text-amber-950 dark:bg-amber-950/40 dark:text-amber-200'
                              }`}
                            >
                              {chosenEval.canEarlyCheckInNow ? (
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-700" />
                              ) : (
                                <Clock className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-700" />
                              )}
                              <span>{chosenEval.reason}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              ) : (
                hasDeclaredUnits && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                    <label className="block font-semibold text-slate-700 dark:text-slate-300">
                      Chọn số phòng vật lý để Check-in sớm:
                    </label>
                    <select
                      value={singleUnitId}
                      onChange={(e) => setSingleUnitId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100"
                    >
                      <option value="">-- Chọn số phòng --</option>
                      {Object.values(readiness.candidatesByRoomType)
                        .flat()
                        .map((c) => (
                          <option key={c.unitId} value={c.unitId}>
                            Phòng #{c.roomNumber} —{' '}
                            {c.canEarlyCheckInNow
                              ? 'Sẵn sàng Check-in sớm ngay'
                              : `Đang chờ dọn 50p (còn ${c.remainingWaitMinutes}p)`}
                          </option>
                        ))}
                    </select>
                  </div>
                )
              )}

              <ArrivedGuestsSection guests={guests} disabled={submitting} />

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Ghi chú lễ tân phụ trách (tùy chọn)
                </label>
                <Textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="VD: Lễ tân phụ trách hóa đơn đã đối chiếu giấy tờ, kiểm tra phòng trống sẵn / đã xong 50p vệ sinh và bàn giao chìa khóa nhận sớm..."
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2">
                {waiting50mEvaluations.length > 0 && canOperatorExecute && (
                  <Button
                    type="button"
                    variant="warning"
                    size="sm"
                    isLoading={submitting}
                    disabled={submitting}
                    leftIcon={<Clock className="h-3.5 w-3.5" />}
                    onClick={handleRecordWaiting50m}
                  >
                    Ghi nhận khách đến sớm · Đợi 50 phút dọn phòng
                  </Button>
                )}

                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  isLoading={submitting}
                  disabled={
                    submitting ||
                    guests.status === 'loading' ||
                    guests.isInvalid ||
                    !canOperatorExecute ||
                    !allSelectedReadyForEarlyCheckIn ||
                    !isFeeRequirementSatisfied
                  }
                  leftIcon={<LogIn className="h-3.5 w-3.5" />}
                  onClick={handleConfirmEarlyCheckIn}
                >
                  {!canOperatorExecute
                    ? 'Chỉ lễ tân phụ trách hóa đơn (hoặc Quản lý) thực hiện'
                    : allSelectedReadyForEarlyCheckIn
                      ? totalEarlyFeeVnd > 0 && !waiveByManager
                        ? `Xác nhận Thu ${totalEarlyFeeVnd.toLocaleString('vi-VN')} ₫ & Check-in Sớm`
                        : 'Xác nhận Check-in Sớm & Giao phòng ngay (0 ₫)'
                      : waiting50mEvaluations[0]?.earliestEarlyCheckInAtIso
                        ? `Chờ xong 50p vệ sinh (mở lúc ${new Date(
                            waiting50mEvaluations[0].earliestEarlyCheckInAtIso,
                          ).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })})`
                        : 'Chưa đủ điều kiện Check-in sớm'}
                </Button>

                <Button type="button" variant="outline" size="sm" disabled={submitting} onClick={onClose}>
                  Đóng
                </Button>
              </div>
            </>
          )}
        </div>
      </Modal>

      {resolvedHotelId && (
        <EarlyCheckInFeePolicyModal
          isOpen={policyModalOpen}
          onClose={() => setPolicyModalOpen(false)}
          hotelId={resolvedHotelId}
          hotelName={booking.hotelName}
          onSaved={() => {
            void handleReload();
          }}
        />
      )}
    </>
  );
}
