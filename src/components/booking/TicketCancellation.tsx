'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, SearchCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import {
  cancellationApi,
  type CancellationRequestItem,
  type PaidCancellationPreview,
  type RefundProgress,
  type TicketCancellationItem,
} from '@/services/api/cancellation.api';
import { cn } from '@/lib/utils';
import { REFUND_PROGRESS_LABEL } from '@/utils/refund-progress';

const vnd = (value: string | number | null | undefined) =>
  `${Math.round(Number(value || 0)).toLocaleString('vi-VN')} ₫`;

function errorMessage(err: unknown, fallback: string): string {
  const message = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data
    ?.message;
  return (Array.isArray(message) ? message.join(', ') : message) || fallback;
}

export interface TicketSelection {
  /** Bỏ trống = hủy toàn bộ vé còn hiệu lực. */
  ticketIds?: string[];
  refundAmount: number;
  isValid: boolean;
}

export const EMPTY_TICKET_SELECTION: TicketSelection = { refundAmount: 0, isValid: false };

/**
 * Chọn hủy toàn bộ hay chỉ một số vé (VE001..VE00N), kèm số tiền hoàn của từng vé do máy chủ tính.
 * Đặt `key={bookingId}` ở nơi dùng để mở đơn khác thì bắt đầu lại từ đầu.
 */
export function TicketCancellationPicker({
  bookingId,
  disabled,
  onChange,
}: {
  bookingId: string;
  disabled?: boolean;
  onChange: (selection: TicketSelection) => void;
}) {
  const [preview, setPreview] = useState<PaidCancellationPreview | null>(null);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'ALL' | 'SOME'>('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    cancellationApi
      .previewPaidBookingCancellation(bookingId)
      .then((data) => {
        if (!active) return;
        setPreview(data);
        onChange({ refundAmount: data.refundableAmount, isValid: data.canCancel });
      })
      .catch((err: unknown) => {
        if (active) setError(errorMessage(err, 'Không tải được danh sách vé. Vui lòng thử lại.'));
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ tải lại khi đổi đơn
  }, [bookingId]);

  if (error) {
    return (
      <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
        {error}
      </p>
    );
  }
  if (!preview) {
    return (
      <p role="status" className="py-3 text-xs opacity-70">
        Đang tính số tiền hoàn của từng vé...
      </p>
    );
  }
  if (!preview.canCancel) {
    return (
      <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
        {preview.message || 'Đơn này hiện không thể hủy.'}
      </p>
    );
  }

  const activeTickets = preview.tickets.filter((t) => t.canSelect);
  const isSelected = (id: string) => mode === 'ALL' || selectedIds.includes(id);
  const cancelled = activeTickets.filter((t) => isSelected(t.id));
  const kept = activeTickets.filter((t) => !isSelected(t.id));
  const refundAmount =
    kept.length === 0
      ? preview.refundableAmount
      : cancelled.reduce((total, t) => total + t.refundAmount, 0);

  const apply = (nextMode: 'ALL' | 'SOME', ids: string[]) => {
    setMode(nextMode);
    setSelectedIds(ids);
    const all = nextMode === 'ALL' || ids.length === activeTickets.length;
    onChange(
      all
        ? { refundAmount: preview.refundableAmount, isValid: true }
        : {
            ticketIds: ids,
            refundAmount: activeTickets
              .filter((t) => ids.includes(t.id))
              .reduce((total, t) => total + t.refundAmount, 0),
            isValid: ids.length > 0,
          },
    );
  };

  return (
    <fieldset disabled={disabled} className="space-y-3 text-xs">
      <legend className="mb-2 font-bold">Bạn muốn hủy những vé nào?</legend>

      {activeTickets.length > 1 && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(
            [
              ['ALL', `Hủy toàn bộ ${activeTickets.length} vé`],
              ['SOME', 'Chỉ hủy một số vé'],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className={cn(
                'flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 font-semibold',
                mode === value ? 'border-current bg-current/5' : 'border-current/20',
              )}
            >
              <input
                type="radio"
                name={`cancel-scope-${bookingId}`}
                checked={mode === value}
                onChange={() => apply(value, [])}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      )}

      <ul className="divide-y divide-current/10 rounded-xl border border-current/15">
        {activeTickets.map((ticket) => (
          <li key={ticket.id}>
            <label
              className={cn(
                'flex min-h-11 items-center gap-3 px-3 py-2',
                mode === 'SOME' && 'cursor-pointer',
              )}
            >
              {mode === 'SOME' && (
                <input
                  type="checkbox"
                  checked={isSelected(ticket.id)}
                  onChange={() =>
                    apply(
                      'SOME',
                      isSelected(ticket.id)
                        ? selectedIds.filter((id) => id !== ticket.id)
                        : [...selectedIds, ticket.id],
                    )
                  }
                />
              )}
              <span className="min-w-0 flex-1">
                <strong className="font-mono">{ticket.ticketLabel}</strong>
                <span className="ml-2 opacity-75">{ticket.roomTypeName}</span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums">{vnd(ticket.refundAmount)}</span>
            </label>
          </li>
        ))}
      </ul>

      <dl aria-live="polite" className="space-y-1 rounded-xl bg-current/5 p-3">
        <div className="flex justify-between gap-3">
          <dt>Số tiền được hoàn</dt>
          <dd className="text-sm font-extrabold tabular-nums">{vnd(refundAmount)}</dd>
        </div>
        {Number(preview.walletReturnAmount) > 0 && cancelled.length > 0 && (
          <div>
            {kept.length === 0
              ? `Ngoài ra ${vnd(Number(preview.walletReturnAmount))} đã trừ từ ví sẽ về lại số dư ví.`
              : 'Phần đã trừ từ ví cũng về lại số dư ví, theo đúng tỉ lệ tiền của các vé hủy.'}
          </div>
        )}
        {kept.length > 0 && cancelled.length > 0 && (
          <div className="flex justify-between gap-3">
            <dt className="shrink-0">Vé giữ lại</dt>
            <dd className="text-right">
              {kept.map((t) => t.ticketLabel).join(', ')} (vẫn nhận phòng bình thường)
            </dd>
          </div>
        )}
        {cancelled.length === 0 && <div>Chọn ít nhất 1 vé cần hủy.</div>}
      </dl>
    </fieldset>
  );
}

export function RefundProgressNote({ progress }: { progress: RefundProgress | null | undefined }) {
  if (!progress) return null;
  const received = progress === 'RECEIVED';
  const Icon = received ? CheckCircle2 : progress === 'NEEDS_STAFF' ? SearchCheck : Clock;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-[11px] font-semibold',
        received ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-800 dark:text-amber-300',
      )}
    >
      <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" />
      <span>{REFUND_PROGRESS_LABEL[progress]}</span>
    </span>
  );
}

/** Các lần hủy vé của một đơn: vé nào, bao nhiêu tiền, tiền đã về hay chưa. */
export function TicketCancellationList({
  items,
  className,
}: {
  items?: TicketCancellationItem[];
  className?: string;
}) {
  const visible = (items || []).filter((item) => item.tickets.length > 0);
  if (visible.length === 0) return null;
  return (
    <ul className={cn('space-y-2 text-xs', className)}>
      {visible.map((item) => (
        <li key={item.requestId} className="rounded-xl border border-current/15 p-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <strong>
              {item.status !== 'PENDING'
                ? 'Đã hủy'
                : item.roomIncidentId
                  ? 'Chờ khách xác nhận hoàn tiền'
                  : 'Chờ lễ tân xác nhận hủy'}{' '}
              {item.tickets.map((t) => t.ticketLabel).join(', ')}
            </strong>
            <span className="font-bold tabular-nums">{vnd(item.refundAmount)}</span>
          </div>
          {item.status === 'APPROVED' && (
            <div className="mt-1">
              <RefundProgressNote progress={item.refundProgress} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Lễ tân đọc lại đúng những gì sắp hủy trước khi xác nhận. */
export function CancellationTicketBreakdown({ request }: { request: CancellationRequestItem }) {
  if (!request.tickets?.length) return null;
  const kept = request.keptTickets || [];
  return (
    <div className="rounded-lg border border-slate-200 text-slate-700 dark:border-slate-800 dark:text-slate-300">
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {request.tickets.map((t) => (
          <li key={t.ticketId} className="flex justify-between gap-3 px-3 py-2">
            <span>
              <strong className="font-mono">{t.ticketLabel}</strong> {t.roomTypeName}
            </span>
            <span className="font-semibold tabular-nums">{vnd(t.refundAmount)}</span>
          </li>
        ))}
        <li className="flex justify-between gap-3 bg-slate-50 px-3 py-2 font-bold dark:bg-slate-800/60">
          <span>Tổng hoàn cho khách</span>
          <span className="tabular-nums">{vnd(request.refundAmount)}</span>
        </li>
      </ul>
      <p className="border-t border-slate-200 px-3 py-2 dark:border-slate-800">
        {kept.length > 0
          ? `Giữ lại ${kept.map((t) => t.ticketLabel).join(', ')}: không hoàn tiền, khách vẫn nhận phòng.`
          : 'Đây là toàn bộ vé còn hiệu lực, hóa đơn sẽ chuyển sang Đã hủy bỏ.'}
      </p>
    </div>
  );
}

/**
 * Nhân viên chốt kết quả sau khi tra cứu trên trang quản trị VNPay, dùng khi VNPay không tự báo về.
 * Không chuyển tiền tại đây: "đã về" chỉ ghi nhận, "chưa hoàn" thì hệ thống gửi lại lệnh.
 */
export function RefundOutcomeModal({
  request,
  onClose,
  onDone,
}: {
  request: CancellationRequestItem;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const openOrders = (request.refundOrders || []).filter((o) => o.status !== 'SETTLED');
  const [orderId, setOrderId] = useState(
    (openOrders.find((o) => o.needsStaff) || openOrders[0])?.id || '',
  );
  const [outcome, setOutcome] = useState<'RECEIVED' | 'NOT_RECEIVED'>('RECEIVED');
  const [providerRef, setProviderRef] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const order = openOrders.find((o) => o.id === orderId);
  // VNPay đã nhận lệnh thì không cho gửi lại, tránh khách được hoàn 2 lần
  const canResend = order?.status === 'UNKNOWN' || order?.status === 'REJECTED';
  const isSending = order?.status === 'QUEUED' || order?.status === 'SENDING';
  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

  const submit = async () => {
    setSubmitting(true);
    setError('');
    try {
      const res = await cancellationApi.confirmRefundOutcome(request.id, {
        refundOrderId: orderId,
        outcome,
        providerRef: outcome === 'RECEIVED' ? providerRef.trim() : undefined,
        note: note.trim() || undefined,
      });
      onDone(res.message);
    } catch (err: unknown) {
      setError(errorMessage(err, 'Không ghi nhận được kết quả hoàn tiền.'));
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={() => !submitting && onClose()}
      title="Xác nhận kết quả hoàn tiền"
      subtitle={`Đơn ${request.bookingCode || request.bookingId}`}
      maxWidth="md"
    >
      <div className="space-y-4 text-xs text-slate-700 dark:text-slate-300">
        <p>
          Tra cứu giao dịch hoàn trên trang quản trị VNPay trước khi xác nhận. Sau khi ghi nhận tiền đã
          về, khách nhận email và khoản này không hoàn thêm được nữa.
        </p>

        {openOrders.length > 1 && (
          <label className="block space-y-1">
            <span className="font-semibold">Lệnh hoàn</span>
            <select
              value={orderId}
              onChange={(e) => {
                setOrderId(e.target.value);
                setOutcome('RECEIVED');
              }}
              className={inputClass}
            >
              {openOrders.map((o) => (
                <option key={o.id} value={o.id}>
                  #{o.id}: {vnd(o.amount)}
                </option>
              ))}
            </select>
          </label>
        )}

        {order && (
          <p>
            Số tiền: <strong className="tabular-nums">{vnd(order.amount)}</strong>
            {order.providerRef ? ` (mã hoàn VNPay: ${order.providerRef})` : ''}
            {order.lastError && <span className="mt-1 block text-rose-700 dark:text-rose-300">{order.lastError}</span>}
          </p>
        )}

        {isSending ? (
          <p role="status">Hệ thống đang gửi lệnh này sang VNPay, vui lòng đợi có kết quả.</p>
        ) : (
          <>
            <fieldset className="space-y-2">
              <legend className="mb-1 font-semibold">Kết quả tra cứu</legend>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="refund-outcome"
                  checked={outcome === 'RECEIVED'}
                  onChange={() => setOutcome('RECEIVED')}
                />
                Tiền đã về tài khoản khách
              </label>
              <label className={cn('flex items-center gap-2', !canResend && 'opacity-60')}>
                <input
                  type="radio"
                  name="refund-outcome"
                  disabled={!canResend}
                  checked={outcome === 'NOT_RECEIVED'}
                  onChange={() => setOutcome('NOT_RECEIVED')}
                />
                VNPay không có giao dịch hoàn này, gửi lại lệnh
              </label>
              {!canResend && <p>VNPay đã nhận lệnh nên không thể gửi lại, tránh hoàn 2 lần.</p>}
            </fieldset>

            {outcome === 'RECEIVED' && (
              <label className="block space-y-1">
                <span className="font-semibold">Mã giao dịch hoàn trên VNPay (bắt buộc)</span>
                <input
                  value={providerRef}
                  maxLength={100}
                  onChange={(e) => setProviderRef(e.target.value)}
                  className={inputClass}
                />
              </label>
            )}
            <label className="block space-y-1">
              <span className="font-semibold">Ghi chú</span>
              <textarea
                rows={2}
                value={note}
                maxLength={400}
                onChange={(e) => setNote(e.target.value)}
                className={inputClass}
              />
            </label>
          </>
        )}

        {error && (
          <p role="alert" className="rounded-lg bg-rose-50 p-2.5 text-rose-800">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <Button variant="outline" size="sm" disabled={submitting} onClick={onClose}>
            Đóng
          </Button>
          <Button
            size="sm"
            isLoading={submitting}
            disabled={!order || isSending || (outcome === 'RECEIVED' && !providerRef.trim())}
            onClick={submit}
          >
            {outcome === 'RECEIVED' ? 'Xác nhận tiền đã về' : 'Gửi lại lệnh hoàn'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
