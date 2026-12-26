'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCheck,
  CheckCircle2,
  Clock,
  LogIn,
  RotateCcw,
  User,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { bookingPresenceApi } from '@/services/api/booking-presence.api';
import { AdminBookingDetail, AdminBookingItem } from '@/services/api/booking.api';
import { evaluateClientArrivalWindow } from '@/utils/late-arrival-window';
import { ArrivedGuestsSection, useArrivingGuests } from '@/components/booking/ArrivedGuestCount';

interface LateCheckInDialogProps {
  isOpen: boolean;
  onClose: () => void;
  booking: AdminBookingItem | AdminBookingDetail | null;
  onSuccess: (updatedBooking: AdminBookingItem | AdminBookingDetail) => void;
  onSwitchToReleaseVacant?: (booking: AdminBookingItem | AdminBookingDetail) => void;
}

export function LateCheckInDialog({
  isOpen,
  onClose,
  booking,
  onSuccess,
  onSwitchToReleaseVacant,
}: LateCheckInDialogProps) {
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const guests = useArrivingGuests(isOpen && booking ? String(booking.id) : null);

  if (!booking) return null;

  const isFromNoShow = booking.status === 'NO_SHOW';
  const arrivalWin = evaluateClientArrivalWindow(booking);
  const isLateFlow = arrivalWin.isLateArrival || isFromNoShow;
  const isBlockedPastCutoff = arrivalWin.isBlockedPastCutoff;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBlockedPastCutoff) return;

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = isLateFlow
        ? await bookingPresenceApi.confirmLateCheckIn(booking.id, {
            ticketGuestCounts: guests.payload,
            note: note.trim() || undefined,
            commandId: `late_ci_${booking.id}_${Date.now()}`,
          })
        : await bookingPresenceApi.confirmArrival(booking.id, {
            ticketGuestCounts: guests.payload,
            note: note.trim() || undefined,
            commandId: `std_ci_${booking.id}_${Date.now()}`,
          });

      setNote('');
      onSuccess(res.booking);
      onClose();
    } catch (err: unknown) {
      const maybeMsg = (
        err as { response?: { data?: { message?: string | string[] } } }
      )?.response?.data?.message;
      const parsed = Array.isArray(maybeMsg)
        ? maybeMsg.join(', ')
        : maybeMsg || 'Không thể thực hiện xác nhận nhận phòng. Vui lòng kiểm tra và thử lại.';
      setErrorMsg(parsed);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !submitting && onClose()}
      title={
        isBlockedPastCutoff
          ? `Đã Quá Hạn Chót 12:30 · ${booking.bookingCode}`
          : isLateFlow
            ? `Thủ Tục Check-in Trễ & Nhận Phòng Muộn · ${booking.bookingCode}`
            : `Xác Nhận Nhận Phòng Tại Quầy · ${booking.bookingCode}`
      }
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {isBlockedPastCutoff ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/35 dark:text-rose-200 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
            <div>
              <p className="font-bold">
                Đã quá hạn chót 12:30 của ngày lưu trú cuối — Hệ thống đã tự động khóa nhận phòng
              </p>
              <p className="mt-1 leading-relaxed">
                Hạn chót nhận phòng muộn ({arrivalWin.finalCutoffDate.toLocaleString('vi-VN')}) đã kết thúc mà
                khách vẫn chưa đến. Vui lòng chuyển sang thủ tục Check-out hoàn trả phòng về trạng thái trống.
              </p>
            </div>
          </div>
        ) : isFromNoShow ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-800/60 dark:bg-amber-950/30 text-xs">
            <p className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
              <RotateCcw className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>Khôi phục nhận phòng trễ sau khi đánh dấu vắng mặt</span>
            </p>
            <p className="text-amber-800 dark:text-amber-300/90 mt-1 leading-relaxed">
              Quỹ phòng của khách vẫn được giữ tới hạn chót{' '}
              <strong>{arrivalWin.finalCutoffDate.toLocaleString('vi-VN')}</strong>. Xác nhận tại đây sẽ bàn giao
              phòng lưu trú ngay cho khách đến muộn.
            </p>
          </div>
        ) : arrivalWin.isLateArrival ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-800/60 dark:bg-amber-950/30 text-xs">
            <p className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>Khách đến sau giờ hiệu lực (+{arrivalWin.formattedDelay}) — Cho phép Check-in trễ</span>
            </p>
            <p className="text-amber-800 dark:text-amber-300/90 mt-1 leading-relaxed">
              Đã qua giờ nhận phòng tiêu chuẩn ({arrivalWin.checkInDate.toLocaleString('vi-VN')}), hệ thống đang
              tính giờ đến muộn nhưng vẫn bảo đảm nhận phòng bình thường cho tới{' '}
              <strong>{arrivalWin.finalCutoffDate.toLocaleString('vi-VN')}</strong>.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-800/60 dark:bg-emerald-950/30 text-xs">
            <p className="font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {arrivalWin.isBeforeCheckInTime
                  ? 'Chưa tới giờ nhận phòng tiêu chuẩn — Đang giữ nguyên lịch đặt'
                  : 'Đúng khung giờ nhận phòng tiêu chuẩn tại quầy'}
              </span>
            </p>
            <p className="text-emerald-800 dark:text-emerald-300/90 mt-1 leading-relaxed">
              Thời điểm nhận phòng thực tế sẽ được ghi nhận ngay và đồng bộ vào dòng thời gian hiện diện.
            </p>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/60 space-y-2 text-xs tabular-nums">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Khách hàng:</span>
            <span className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1">
              <User className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
              <span>
                {booking.contactName} ({booking.contactPhone})
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Hiệu lực vé đã đặt:</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span>{arrivalWin.checkInDate.toLocaleString('vi-VN')}</span>
              <ArrowRight className="h-3 w-3 text-slate-400" />
              <span>{arrivalWin.checkOutDate.toLocaleString('vi-VN')}</span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Tình trạng giờ đến:</span>
            <span
              className={`font-bold flex items-center gap-1 ${
                arrivalWin.isLateArrival
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              <span>
                {arrivalWin.isBeforeCheckInTime
                  ? 'Trước giờ hiệu lực (Giữ lịch)'
                  : arrivalWin.lateMinutes > 0
                    ? `Đến muộn +${arrivalWin.formattedDelay} (${arrivalWin.lateMinutes} phút)`
                    : 'Đúng giờ hiệu lực'}
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Hạn chót cho phép Check-in trễ:</span>
            <span className="font-bold text-slate-900 dark:text-slate-100">
              {arrivalWin.finalCutoffDate.toLocaleString('vi-VN')}
            </span>
          </div>
        </div>

        {!isBlockedPastCutoff && <ArrivedGuestsSection guests={guests} disabled={submitting} />}

        {errorMsg && (
          <div className="p-3 text-xs text-rose-700 bg-rose-50 dark:bg-rose-950/30 dark:text-rose-300 rounded-xl border border-rose-200 dark:border-rose-800/60">
            {errorMsg}
          </div>
        )}

        {!isBlockedPastCutoff && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Ghi chú vận hành lễ tân
            </label>
            <Textarea
              rows={2}
              placeholder={
                isLateFlow
                  ? 'VD: Khách đến muộn lúc 16:00 / 22:00 / sáng hôm sau, đã đối chiếu CCCD và bàn giao chìa khóa phòng...'
                  : 'Đã đối chiếu CCCD/Hộ chiếu, bàn giao thẻ từ phòng...'
              }
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={submitting}
            onClick={onClose}
          >
            Đóng
          </Button>

          {isBlockedPastCutoff && onSwitchToReleaseVacant ? (
            <Button
              type="button"
              variant="danger"
              size="sm"
              leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
              onClick={() => {
                onClose();
                onSwitchToReleaseVacant(booking);
              }}
            >
              Chuyển qua Check-out trả phòng trống
            </Button>
          ) : (
            <Button
              type="submit"
              variant={isLateFlow ? 'warning' : 'primary'}
              size="sm"
              isLoading={submitting}
              disabled={
                isBlockedPastCutoff || submitting || guests.status === 'loading' || guests.isInvalid
              }
              leftIcon={
                isFromNoShow ? (
                  <RotateCcw className="h-3.5 w-3.5" />
                ) : (
                  <LogIn className="h-3.5 w-3.5" />
                )
              }
            >
              {isFromNoShow
                ? 'Khôi phục & Nhận phòng muộn'
                : isLateFlow
                  ? 'Xác nhận Check-in trễ & Giao phòng'
                  : 'Xác nhận nhận phòng'}
            </Button>
          )}
        </div>
      </form>
    </Modal>
  );
}
