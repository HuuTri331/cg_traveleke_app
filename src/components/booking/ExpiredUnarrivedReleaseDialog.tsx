'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BedDouble,
  Calendar,
  CheckCheck,
  Clock,
  Lock,
  User,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { Badge } from '@/components/ui/Badge';
import { bookingPresenceApi } from '@/services/api/booking-presence.api';
import { AdminBookingDetail, AdminBookingItem } from '@/services/api/booking.api';
import { evaluateClientArrivalWindow } from '@/utils/late-arrival-window';

interface ExpiredUnarrivedReleaseDialogProps {
  isOpen: boolean;
  onClose: () => void;
  booking: AdminBookingItem | AdminBookingDetail | null;
  onReleasedSuccess: (message: string) => void;
}

export function ExpiredUnarrivedReleaseDialog({
  isOpen,
  onClose,
  booking,
  onReleasedSuccess,
}: ExpiredUnarrivedReleaseDialogProps) {
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!booking) return null;

  const arrivalWin = evaluateClientArrivalWindow(booking);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await bookingPresenceApi.releaseExpiredToVacant(booking.id, {
        note: note.trim() || undefined,
        commandId: `rel_vac_${booking.id}_${Date.now()}`,
      });
      setNote('');
      onReleasedSuccess(res.message);
      onClose();
    } catch (err: unknown) {
      const maybeMsg = (
        err as { response?: { data?: { message?: string | string[] } }; message?: string }
      )?.response?.data?.message;
      const parsed = Array.isArray(maybeMsg)
        ? maybeMsg.join(', ')
        : maybeMsg ||
          'Không thể thực hiện thủ tục đóng kỳ quá hạn và hoàn trả phòng về trạng thái trống.';
      setErrorMsg(parsed);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !submitting && onClose()}
      title={`Check-out Thu Hồi & Hoàn Trả Phòng Về Trạng Thái Trống · ${booking.bookingCode}`}
      subtitle="Thủ tục dành cho lễ tân khi đã qua hạn chót 12:30 của ngày lưu trú cuối mà khách vẫn không đến nhận phòng."
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 dark:border-rose-800/70 dark:bg-rose-950/35 space-y-1.5">
          <p className="font-bold text-rose-900 dark:text-rose-200 flex items-center gap-1.5">
            <Lock className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>Đã tự động khóa nhận phòng do quá hạn chót 12:30 ngày cuối</span>
          </p>
          <p className="text-rose-800 dark:text-rose-300/90 leading-relaxed">
            Khi xác nhận thủ tục này, hệ thống sẽ đóng kỳ lưu trú vắng mặt (<strong>CLOSED_NO_SHOW</strong>),
            giải phóng toàn bộ phân buồng & giữ chỗ của hóa đơn và đưa{' '}
            <strong>{booking.requestedRoomCount} phòng</strong> trở lại ngay{' '}
            <strong>trạng thái trống sẵn sàng (READY)</strong>.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-800/60 space-y-2 tabular-nums">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Khách đặt phòng:</span>
            <span className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1">
              <User className="h-3.5 w-3.5 text-brand-600" />
              <span>
                {booking.contactName} ({booking.contactPhone})
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500 dark:text-slate-400">Quy mô phòng hoàn trả:</span>
            <span className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1">
              <BedDouble className="h-3.5 w-3.5 text-brand-600" />
              <span>
                {booking.requestedRoomCount} phòng {booking.roomSummaryLabel ? `(${booking.roomSummaryLabel})` : ''}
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
            <span className="text-slate-500 dark:text-slate-400">Hạn chót nhận phòng (12:30):</span>
            <Badge variant="danger" size="sm">
              <Clock className="h-3 w-3 mr-1 inline" />
              {arrivalWin.finalCutoffDate.toLocaleString('vi-VN')}
            </Badge>
          </div>
        </div>

        {!arrivalWin.canReleaseToVacant && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              Chưa qua hạn chót {arrivalWin.finalCutoffDate.toLocaleString('vi-VN')} — hệ thống đang bảo lưu
              phòng để khách vẫn có thể đến làm thủ tục Check-in trễ.
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/30 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Ghi chú biên bản lễ tân hoàn trả phòng trống
          </label>
          <Textarea
            rows={2}
            placeholder="VD: Đã quá 12:30 ngày lưu trú hạn chót khách không đến nhận phòng, lễ tân chốt đóng đơn và hoàn trả phòng về trạng thái trống..."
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
            Đóng
          </Button>
          <Button
            type="submit"
            variant="danger"
            size="sm"
            isLoading={submitting}
            disabled={!arrivalWin.canReleaseToVacant || submitting}
            leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
          >
            Xác nhận Check-out & Trả phòng về trống
          </Button>
        </div>
      </form>
    </Modal>
  );
}
