'use client';

import React, { useState } from 'react';
import {
  LogIn,
  RotateCcw,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  User,
  ArrowRight,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { bookingPresenceApi } from '@/services/api/booking-presence.api';
import { AdminBookingItem, AdminBookingDetail } from '@/services/api/booking.api';

interface LateCheckInDialogProps {
  isOpen: boolean;
  onClose: () => void;
  booking: AdminBookingItem | AdminBookingDetail | null;
  onSuccess: (updatedBooking: AdminBookingItem | AdminBookingDetail) => void;
}

export function LateCheckInDialog({
  isOpen,
  onClose,
  booking,
  onSuccess,
}: LateCheckInDialogProps) {
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!booking) return null;

  const isFromNoShow = booking.status === 'NO_SHOW';
  const now = new Date();
  const checkInDate = new Date(booking.checkInAt);
  const checkOutDate = new Date(booking.checkOutAt);
  const isExpired = now >= checkOutDate;

  const lateMinutes =
    now.getTime() > checkInDate.getTime()
      ? Math.floor((now.getTime() - checkInDate.getTime()) / 60000)
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await bookingPresenceApi.confirmArrival(booking.id, {
        note: note.trim() || undefined,
      });
      onSuccess(res.booking);
      onClose();
    } catch (err: unknown) {
      const maybeMsg = (err as { response?: { data?: { message?: string } } })?.response?.data
        ?.message;
      setErrorMsg(
        maybeMsg || 'Không thể thực hiện xác nhận nhận phòng. Vui lòng kiểm tra và thử lại.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isFromNoShow
          ? `Tiếp Nhận Khách Đến Muộn · ${booking.bookingCode}`
          : `Xác Nhận Nhận Phòng Tại Quầy · ${booking.bookingCode}`
      }
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {isFromNoShow ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-800/60 dark:bg-amber-950/30 text-xs">
            <p className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
              <RotateCcw className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>Khôi phục nhận phòng sau khi đánh dấu vắng mặt</span>
            </p>
            <p className="text-amber-800 dark:text-amber-300/90 mt-1 leading-relaxed">
              Quỹ phòng của đơn đặt này vẫn đang được bảo lưu. Xác nhận tại đây sẽ kích hoạt trạng thái lưu trú
              mà vẫn giữ nguyên biên bản vắng mặt trong lịch sử kiểm toán.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:border-emerald-800/60 dark:bg-emerald-950/30 text-xs">
            <p className="font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Xác nhận khách có mặt thực tế tại quầy lễ tân</span>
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
            <span className="text-slate-500 dark:text-slate-400">Kỳ lưu trú đã đặt:</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span>{checkInDate.toLocaleDateString('vi-VN')}</span>
              <ArrowRight className="h-3 w-3 text-slate-400" />
              <span>{checkOutDate.toLocaleDateString('vi-VN')}</span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Độ trễ hiện tại:</span>
            <span className="font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              <span>{lateMinutes > 0 ? `Trễ ${lateMinutes} phút` : 'Đúng giờ'}</span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Hạn chót bảo lưu:</span>
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {checkOutDate.toLocaleString('vi-VN')}
            </span>
          </div>
        </div>

        {isExpired && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/30 dark:text-rose-300 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Đã quá thời hạn lưu trú</p>
              <p className="mt-0.5">
                Kỳ đặt phòng đã kết thúc lúc {checkOutDate.toLocaleString('vi-VN')}. Không thể nhận phòng cho kỳ
                đã kết thúc; vui lòng hỗ trợ khách tạo đơn đặt phòng mới.
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 text-xs text-rose-700 bg-rose-50 dark:bg-rose-950/30 dark:text-rose-300 rounded-xl border border-rose-200 dark:border-rose-800/60">
            {errorMsg}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Ghi chú vận hành lễ tân
          </label>
          <Textarea
            rows={2}
            placeholder={
              isFromNoShow
                ? 'Khách báo lý do đến muộn (chuyến bay trễ, kẹt xe...), đã đối chiếu giấy tờ tùy thân...'
                : 'Đã đối chiếu CCCD/Hộ chiếu, bàn giao thẻ từ phòng...'
            }
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={submitting}
            onClick={onClose}
          >
            Hủy
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            isLoading={submitting}
            disabled={isExpired || submitting}
            leftIcon={
              isFromNoShow ? <RotateCcw className="h-3.5 w-3.5" /> : <LogIn className="h-3.5 w-3.5" />
            }
          >
            {isFromNoShow ? 'Khôi phục & Nhận phòng' : 'Xác nhận nhận phòng'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
