'use client';

import React, { useState } from 'react';
import { BellRing, Calendar, Clock, User } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { bookingPresenceApi } from '@/services/api/booking-presence.api';
import { AdminBookingDetail, AdminBookingItem } from '@/services/api/booking.api';
import { evaluateClientArrivalWindow } from '@/utils/late-arrival-window';

interface StaffLateArrivalNoticeDialogProps {
  isOpen: boolean;
  onClose: () => void;
  booking: AdminBookingItem | AdminBookingDetail | null;
  onSavedSuccess: (message: string) => void;
}

function toLocalDatetimeInputValue(dateOrIso?: string | Date | null): string {
  if (!dateOrIso) return '';
  const d = new Date(dateOrIso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

export function StaffLateArrivalNoticeDialog({
  isOpen,
  onClose,
  booking,
  onSavedSuccess,
}: StaffLateArrivalNoticeDialogProps) {
  const [expectedArrivalAt, setExpectedArrivalAt] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!booking) return null;

  const arrivalWin = evaluateClientArrivalWindow(booking);
  const defaultExpected =
    expectedArrivalAt ||
    toLocalDatetimeInputValue(
      booking.lateArrivalExpectedAt ||
        (new Date() > arrivalWin.checkInDate ? new Date() : arrivalWin.checkInDate),
    );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = expectedArrivalAt || defaultExpected;
    if (!chosen) return;

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await bookingPresenceApi.recordLateArrivalNotice(booking.id, {
        expectedArrivalAt: new Date(chosen).toISOString(),
        note: note.trim() || undefined,
      });
      setExpectedArrivalAt('');
      setNote('');
      onSavedSuccess(res.message || 'Đã ghi nhận lịch hẹn khách đến nhận phòng muộn.');
      onClose();
    } catch (err: unknown) {
      const maybeMsg = (
        err as { response?: { data?: { message?: string | string[] } }; message?: string }
      )?.response?.data?.message;
      const parsed = Array.isArray(maybeMsg)
        ? maybeMsg.join(', ')
        : maybeMsg || 'Không thể lưu lịch hẹn nhận phòng muộn.';
      setErrorMsg(parsed);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !submitting && onClose()}
      title={`Ghi Nhận Hẹn Check-in Trễ · ${booking.bookingCode}`}
      subtitle="Bảo lưu phòng cho khách hẹn đến muộn (16:00, 22:00, sáng hôm sau...) cho đến hạn chót 12:30 ngày cuối."
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-800/60 dark:bg-amber-950/30 text-amber-950 dark:text-amber-200 leading-relaxed">
          <p className="font-bold flex items-center gap-1.5">
            <BellRing className="h-4 w-4 text-amber-600 shrink-0" />
            <span>Giữ nguyên suất phòng cho khách tới hạn chót 12:30</span>
          </p>
          <p className="mt-1">
            Khách hàng báo tới trễ vẫn được phép làm thủ tục Check-in muộn bất kỳ lúc nào trước{' '}
            <strong>{arrivalWin.finalCutoffDate.toLocaleString('vi-VN')}</strong>.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50 space-y-1.5 tabular-nums">
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Khách hàng:</span>
            <span className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1">
              <User className="h-3.5 w-3.5 text-brand-600" />
              {booking.contactName} ({booking.contactPhone})
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Hiệu lực nhận phòng gốc:</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              {arrivalWin.checkInDate.toLocaleString('vi-VN')}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Hạn chót bảo lưu (12:30):</span>
            <span className="font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {arrivalWin.finalCutoffDate.toLocaleString('vi-VN')}
            </span>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/30 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        <div>
          <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Thời điểm khách hẹn tới nhận phòng muộn <span className="text-rose-500">*</span>
          </label>
          <input
            type="datetime-local"
            required
            value={defaultExpected}
            min={toLocalDatetimeInputValue(arrivalWin.checkInDate)}
            max={toLocalDatetimeInputValue(arrivalWin.finalCutoffDate)}
            onChange={(e) => setExpectedArrivalAt(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 tabular-nums"
          />
        </div>

        <div>
          <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Ghi chú từ khách / lễ tân trực ca
          </label>
          <Textarea
            rows={2}
            placeholder="VD: Khách gọi báo chuyến bay trễ, dự kiến 22:00 tối nay hoặc 09:00 sáng mai mới tới nhận phòng..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button type="button" variant="outline" size="sm" disabled={submitting} onClick={onClose}>
            Đóng
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            isLoading={submitting}
            disabled={arrivalWin.isBlockedPastCutoff || submitting}
            leftIcon={<Clock className="h-3.5 w-3.5" />}
          >
            Lưu lịch hẹn đến trễ
          </Button>
        </div>
      </form>
    </Modal>
  );
}
