'use client';

import { useState } from 'react';
import { AlertTriangle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { BookingRoomIncidentsResponse } from '@/services/api/booking-presence.api';
import { cancellationApi } from '@/services/api/cancellation.api';

const vnd = (value: number | string | null | undefined) =>
  `${Math.round(Number(value || 0)).toLocaleString('vi-VN')} ₫`;

function errorMessage(err: unknown, fallback: string): string {
  const message = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data
    ?.message;
  return (Array.isArray(message) ? message.join(', ') : message) || fallback;
}

/** Khách xem lý do, số tiền rồi đồng ý hoặc không đồng ý hoàn tiền phòng gặp sự cố. */
export function RoomIncidentRefundConfirm({
  requestId,
  reason,
  refundAmount,
  keepsOtherRooms,
  onAnswered,
}: {
  requestId: string;
  reason?: string | null;
  refundAmount?: number | string | null;
  keepsOtherRooms: boolean;
  onAnswered: (message: string) => void | Promise<void>;
}) {
  const [answering, setAnswering] = useState<'YES' | 'NO' | null>(null);
  const [error, setError] = useState('');

  const answer = async (accept: boolean) => {
    setAnswering(accept ? 'YES' : 'NO');
    setError('');
    try {
      const res = await cancellationApi.answerRoomIncidentRefund(requestId, accept);
      await onAnswered(res.message);
    } catch (err: unknown) {
      setError(errorMessage(err, 'Chưa ghi nhận được câu trả lời, vui lòng thử lại.'));
    } finally {
      setAnswering(null);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-[#E8A700]/55 bg-[#E8A700]/15 p-4 text-xs leading-relaxed text-[#1E4752]">
      <p className="flex items-center gap-1.5 text-sm font-bold">
        <AlertTriangle aria-hidden className="h-4 w-4 shrink-0" />
        <span>Khách sạn đề nghị hoàn tiền cho bạn</span>
      </p>
      {reason && <p>{reason}.</p>}
      <p>
        Số tiền được hoàn: <strong className="text-sm tabular-nums">{vnd(refundAmount)}</strong>.{' '}
        {keepsOtherRooms
          ? 'Chỉ phòng gặp sự cố bị hủy, các phòng còn lại của bạn giữ nguyên.'
          : 'Đơn đặt phòng sẽ được hủy.'}{' '}
        Tiền về lại tài khoản bạn đã dùng để thanh toán.
      </p>
      {error && (
        <p role="alert" className="font-semibold text-rose-700">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={answering !== null}
          onClick={() => void answer(true)}
          className="min-h-11 rounded-xl bg-[#1E4752] px-4 py-2 font-bold text-white transition hover:bg-[#1E4752]/90 disabled:opacity-60"
        >
          {answering === 'YES' ? 'Đang gửi...' : 'Đồng ý hoàn tiền'}
        </button>
        <button
          type="button"
          disabled={answering !== null}
          onClick={() => void answer(false)}
          className="min-h-11 rounded-xl border border-[#1E4752]/30 bg-white px-4 py-2 font-bold transition hover:bg-[#1E4752]/5 disabled:opacity-60"
        >
          {answering === 'NO' ? 'Đang gửi...' : 'Không đồng ý'}
        </button>
      </div>
    </div>
  );
}

/** Lễ tân lập hoặc rút lại yêu cầu hoàn tiền khi không còn phòng cùng hạng nào để đổi. */
export function RoomIncidentRefundPanel({
  incident,
  pendingRefund,
  cleaningRooms,
  onChanged,
}: {
  incident: { id: string; defectiveRoomNumber: string; roomTypeName: string };
  pendingRefund: BookingRoomIncidentsResponse['pendingRefund'];
  cleaningRooms: Array<{ roomNumber: string; expectedReadyAt: string | null }>;
  onChanged: (message: string) => void | Promise<void>;
}) {
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const run = async (work: () => Promise<{ message: string }>) => {
    setSubmitting(true);
    setError('');
    try {
      const res = await work();
      await onChanged(res.message);
    } catch (err: unknown) {
      setError(errorMessage(err, 'Không thực hiện được, vui lòng thử lại.'));
    } finally {
      setSubmitting(false);
    }
  };

  const errorText = error && (
    <p role="alert" className="font-semibold text-rose-700 dark:text-rose-300">
      {error}
    </p>
  );

  if (pendingRefund) {
    return (
      <div className="space-y-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
        <p className="flex items-center gap-1.5 font-bold">
          <Clock aria-hidden className="h-3.5 w-3.5 shrink-0" />
          <span>Chờ khách xác nhận hoàn {vnd(pendingRefund.refundAmount)}</span>
        </p>
        <p>
          Nhờ khách mở đơn trong mục Lịch sử đặt phòng và bấm “Đồng ý hoàn tiền”. Khách đồng ý thì hệ
          thống tự hủy phòng và gửi lệnh hoàn tiền.
        </p>
        {errorText}
        <div className="flex justify-end">
          <Button
            type="button"
            size="sm"
            variant="outline"
            isLoading={submitting}
            onClick={() =>
              void run(() =>
                cancellationApi.reviewPaidBookingCancellation(pendingRefund.requestId, {
                  action: 'REJECT',
                  reviewNote: 'Lễ tân rút lại yêu cầu hoàn tiền',
                }),
              )
            }
          >
            Rút lại yêu cầu
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-slate-700 dark:border-rose-900 dark:bg-rose-950/20 dark:text-slate-300">
      <p className="font-bold text-rose-900 dark:text-rose-200">
        Hạng {incident.roomTypeName} không còn phòng trống để đổi
      </p>
      {cleaningRooms.length > 0 && (
        <p>
          Đang dọn:{' '}
          {cleaningRooms
            .map((room) =>
              room.expectedReadyAt
                ? `phòng ${room.roomNumber} (dự kiến xong ${new Date(room.expectedReadyAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })})`
                : `phòng ${room.roomNumber}`,
            )
            .join(', ')}
          . Nếu khách chịu đợi thì đổi sang phòng này khi dọn xong.
        </p>
      )}
      <p>
        Lập yêu cầu hoàn tiền cho phòng #{incident.defectiveRoomNumber}. Khách xác nhận trên tài khoản
        của mình thì hệ thống mới hủy phòng và hoàn tiền.
      </p>
      <input
        type="text"
        value={note}
        maxLength={500}
        onChange={(e) => setNote(e.target.value)}
        aria-label="Lời nhắn gửi khách"
        placeholder="Lời nhắn gửi khách (không bắt buộc)"
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
      />
      {errorText}
      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          variant="danger"
          isLoading={submitting}
          onClick={() =>
            void run(() =>
              cancellationApi.requestRoomIncidentRefund(incident.id, note.trim() || undefined),
            )
          }
        >
          Lập yêu cầu hoàn tiền
        </Button>
      </div>
    </div>
  );
}
