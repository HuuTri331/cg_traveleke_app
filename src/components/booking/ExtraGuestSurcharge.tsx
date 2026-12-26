'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Receipt, UserPlus } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { ArrivedGuestsPayload } from '@/services/api/orders-checkin.api';
import {
  extraGuestSurchargeApi,
  type ExtraGuestInvoice,
  type ExtraGuestOverview,
  type ExtraGuestRefundStatus,
} from '@/services/api/extra-guest-surcharge.api';

const POLL_MS = 5000;
export const vnd = (value: number) => `${value.toLocaleString('vi-VN')} ₫`;

export function errorText(err: unknown, fallback: string): string {
  const message = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data
    ?.message;
  return (Array.isArray(message) ? message.join(', ') : message) || fallback;
}

const hourOf = (value: string) =>
  new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

/** Phiếu đang có trang VNPay mở: chưa hủy được, và khách cũng không mở thêm giao dịch thứ hai */
function OpenPaymentLine({ invoice, isGuest }: { invoice: ExtraGuestInvoice; isGuest?: boolean }) {
  if (invoice.status !== 'AWAITING_PAYMENT' || !invoice.paymentOpenUntil) return null;
  const time = hourOf(invoice.paymentOpenUntil);
  return (
    <p className="font-semibold">
      {isGuest
        ? `Quý khách đã mở thanh toán phiếu này, phiên còn tới ${time}. Nếu đã trả tiền, vui lòng đợi hệ thống xác nhận, không trả lại lần nữa.`
        : `Khách đã mở trang thanh toán VNPay, phiên tới ${time}. Trong lúc này chưa hủy phiếu được.`}
    </p>
  );
}

/** "Phòng 305 (Deluxe): 1 người" */
function describeRooms(invoice: ExtraGuestInvoice): string {
  return invoice.roomAssignments
    .map(
      (a) =>
        `${a.roomNumber ? `Phòng ${a.roomNumber}` : a.ticketLabel} (${a.roomTypeName}): ${a.adults + a.children} người`,
    )
    .join(', ');
}

export function countPaidExtraGuests(invoices?: ExtraGuestInvoice[] | null): number {
  return (invoices || [])
    .filter((i) => i.status === 'PAID' && (i.kind !== 'IN_STAY' || i.admittedAt))
    .reduce((sum, i) => sum + i.extraGuestCount, 0);
}

/** "8 khách", hoặc "9 khách (8 đã đặt + 1 phát sinh, đã phụ thu)" khi khách trả xong phiếu */
export function describeGuests(totalGuests: number, invoices?: ExtraGuestInvoice[] | null): string {
  const extra = countPaidExtraGuests(invoices);
  return extra > 0
    ? `${totalGuests + extra} khách (đặt ban đầu ${totalGuests}, phát sinh ${extra} đã phụ thu)`
    : `${totalGuests} khách`;
}

/** Mức phí và phiếu phụ thu của đơn; tự tải lại trong lúc chờ khách trả tiền */
export function useExtraGuestSurcharge(bookingId: string | null) {
  const [loaded, setLoaded] = useState<{ bookingId: string; data: ExtraGuestOverview | null } | null>(
    null,
  );
  const isCurrent = Boolean(bookingId) && loaded?.bookingId === bookingId;
  const overview = isCurrent ? (loaded?.data ?? null) : null;

  const load = useCallback(async (id: string, isStale: () => boolean = () => false) => {
    try {
      const data = await extraGuestSurchargeApi.getOverview(id);
      if (!isStale()) setLoaded({ bookingId: id, data });
    } catch {
      // Đang chờ khách trả mà rớt mạng thì giữ dữ liệu cũ, lượt sau tải lại
      if (!isStale()) {
        setLoaded((prev) => (prev?.bookingId === id ? prev : { bookingId: id, data: null }));
      }
    }
  }, []);

  useEffect(() => {
    if (!bookingId) return;
    let stale = false;
    void Promise.resolve().then(() => load(bookingId, () => stale));
    return () => {
      stale = true;
    };
  }, [bookingId, load]);

  const isWaitingForPayment = Boolean(overview?.openInvoice);
  useEffect(() => {
    if (!bookingId || !isWaitingForPayment) return;
    let stale = false;
    const timer = setInterval(() => void load(bookingId, () => stale), POLL_MS);
    return () => {
      stale = true;
      clearInterval(timer);
    };
  }, [bookingId, isWaitingForPayment, load]);

  return {
    overview,
    isLoading: Boolean(bookingId) && !isCurrent,
    paidExtraGuestCount: overview?.paidExtraGuestCount ?? 0,
    openInvoice: overview?.openInvoice ?? null,
    reload: useCallback(async () => {
      if (bookingId) await load(bookingId);
    }, [bookingId, load]),
  };
}

/** Phần phụ thu trong màn hình check-in của lễ tân */
export function ExtraGuestSurchargePanel({
  bookingId,
  surcharge,
  overGuestCount,
  ticketGuestCounts,
  disabled,
}: {
  bookingId: string;
  surcharge: ReturnType<typeof useExtraGuestSurcharge>;
  /** Số khách vượt hóa đơn mà chưa trả phụ thu */
  overGuestCount: number;
  ticketGuestCounts: NonNullable<ArrivedGuestsPayload['ticketGuestCounts']>;
  disabled?: boolean;
}) {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { overview, openInvoice, paidExtraGuestCount, reload } = surcharge;

  const run = async (action: () => Promise<unknown>, fallback: string) => {
    setIsBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorText(err, fallback));
    } finally {
      await reload();
      setIsBusy(false);
    }
  };

  if (openInvoice) {
    return (
      <div className="mt-3 space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-slate-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-slate-200">
        <p className="font-bold">
          Chờ khách trả phụ thu {openInvoice.extraGuestCount} người: {vnd(openInvoice.totalAmount)}
        </p>
        <p>
          Phiếu #{openInvoice.invoiceCode} đã gửi vào mục Lịch sử đặt phòng và email của khách. Khách
          trả xong, màn hình này tự cập nhật và cho nhận phòng.
        </p>
        <OpenPaymentLine invoice={openInvoice} />
        <CancelInvoiceForm
          invoice={openInvoice}
          isBusy={isBusy}
          onCancel={(reason) =>
            run(
              () => extraGuestSurchargeApi.cancelInvoice(openInvoice.id, reason),
              'Chưa hủy được phiếu phụ thu.',
            )
          }
        />
        <ErrorLine text={error} />
      </div>
    );
  }

  if (overGuestCount > 0) {
    const fee = overview?.fee;
    return (
      <div className="mt-3 space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-slate-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-slate-200">
        <p className="flex items-center gap-1.5 font-bold">
          <UserPlus className="h-4 w-4" />
          Vượt {overGuestCount} khách so với hóa đơn, cần phụ thu trước khi nhận phòng
        </p>
        {fee ? (
          <>
            <p className="tabular-nums">
              Phí 1 khách: {vnd(fee.pricePerNight)} ({fee.baseRoomName}, giá thấp nhất) × {fee.nights}{' '}
              đêm ÷ 3 = <strong>{vnd(fee.feePerGuest)}</strong>
            </p>
            <p className="tabular-nums">
              Tổng phụ thu: <strong>{vnd(fee.feePerGuest * overGuestCount)}</strong>
            </p>
            <Button
              type="button"
              size="sm"
              variant="warning"
              isLoading={isBusy}
              disabled={disabled || isBusy}
              leftIcon={<Receipt className="h-3.5 w-3.5" />}
              onClick={() =>
                run(
                  () => extraGuestSurchargeApi.createInvoice(bookingId, { ticketGuestCounts }),
                  'Chưa lập được phiếu phụ thu.',
                )
              }
            >
              Lập phiếu và gửi cho khách
            </Button>
          </>
        ) : (
          <p>
            Chưa tải được mức phí của đơn này.{' '}
            <button type="button" className="font-bold underline" onClick={() => void reload()}>
              Tải lại
            </button>
          </p>
        )}
        <ErrorLine text={error} />
      </div>
    );
  }

  if (paidExtraGuestCount > 0) {
    return (
      <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">
        Khách đã trả phụ thu cho {paidExtraGuestCount} người phát sinh.
      </p>
    );
  }
  return null;
}

export function ErrorLine({ text }: { text: string | null }) {
  return text ? (
    <p role="alert" className="font-semibold text-rose-700 dark:text-rose-300">
      {text}
    </p>
  ) : null;
}

function CancelInvoiceForm({
  invoice,
  isBusy,
  onCancel,
}: {
  invoice: ExtraGuestInvoice;
  isBusy: boolean;
  onCancel: (reason: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState('');
  if (!isOpen) {
    return (
      <Button type="button" size="sm" variant="outline" disabled={isBusy} onClick={() => setIsOpen(true)}>
        Hủy phiếu phụ thu
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="text"
        value={reason}
        maxLength={500}
        onChange={(e) => setReason(e.target.value)}
        aria-label={`Lý do hủy phiếu ${invoice.invoiceCode}`}
        placeholder="Lý do hủy, ví dụ: khách phát sinh không ở lại"
        className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
      />
      <Button
        type="button"
        size="sm"
        variant="danger"
        isLoading={isBusy}
        disabled={isBusy || !reason.trim()}
        onClick={() => onCancel(reason.trim())}
      >
        {invoice.status === 'PAID' ? `Hủy và hoàn ${vnd(invoice.totalAmount)}` : 'Xác nhận hủy'}
      </Button>
      <Button type="button" size="sm" variant="outline" disabled={isBusy} onClick={() => setIsOpen(false)}>
        Giữ lại
      </Button>
    </div>
  );
}

const REFUND_TEXT: Record<ExtraGuestRefundStatus, string> = {
  PENDING: 'Đang chờ gửi lệnh hoàn',
  SENDING: 'Đang gửi lệnh hoàn sang VNPay',
  ACCEPTED: 'VNPay đã nhận lệnh hoàn, tiền chưa về tài khoản khách',
  DONE: 'Tiền đã hoàn về tài khoản khách',
  FAILED: 'VNPay từ chối lệnh hoàn, nhân viên cần gửi lại',
  UNKNOWN: 'Đang đối soát lệnh hoàn với VNPay',
};

function InvoiceStatusBadge({ status }: { status: ExtraGuestInvoice['status'] }) {
  if (status === 'PAID') return <Badge variant="success" size="sm">Đã thanh toán</Badge>;
  if (status === 'CANCELLED') return <Badge variant="neutral" size="sm">Đã hủy</Badge>;
  return <Badge variant="warning" size="sm">Chờ khách thanh toán</Badge>;
}

/** Các phiếu phụ thu đính kèm bên dưới hóa đơn gốc. Khách thấy nút trả tiền, nhân viên thấy nút hủy. */
export function ExtraGuestInvoiceList({
  invoices,
  viewer,
  onChanged,
}: {
  invoices?: ExtraGuestInvoice[] | null;
  viewer: 'guest' | 'staff';
  onChanged?: () => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);
  if (!invoices || invoices.length === 0) return null;

  const run = async (id: string, action: () => Promise<unknown>, fallback: string) => {
    setBusyId(id);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError({ id, text: errorText(err, fallback) });
    } finally {
      setBusyId(null);
      onChanged?.();
    }
  };

  const isGuest = viewer === 'guest';
  const lineClass = isGuest ? 'border-[#1E4752]/15' : 'border-slate-200 dark:border-slate-700';
  return (
    <section
      className={`space-y-2.5 text-xs tabular-nums ${
        isGuest ? 'text-[#1E4752]' : 'text-slate-700 dark:text-slate-300'
      }`}
    >
      <h5 className="flex items-center gap-1.5 text-sm font-bold">
        <Receipt className="h-4 w-4" />
        Phụ thu khách ở thêm, đính kèm hóa đơn này ({invoices.length})
      </h5>
      {invoices.map((inv) => (
        <div
          key={inv.id}
          className={`space-y-2 rounded-xl border bg-white p-3.5 ${lineClass} ${isGuest ? '' : 'dark:bg-slate-900'}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono font-bold">#{inv.invoiceCode}</span>
            <InvoiceStatusBadge status={inv.status} />
          </div>
          <p>
            Đặt ban đầu {inv.bookedGuestCount} người, lưu trú thực tế {inv.arrivedGuestCount} người. Phụ thu{' '}
            <strong>{inv.extraGuestCount} khách</strong>
            {inv.createdByName && ` · Lễ tân lập: ${inv.createdByName}`}
          </p>
          <p>
            {vnd(inv.pricePerNight)} ({inv.baseRoomName}) × {inv.nights} đêm ÷ 3 = {vnd(inv.feePerGuest)}
            /khách
          </p>
          <div className={`flex flex-wrap items-center justify-between gap-2 border-t pt-2 ${lineClass}`}>
            <span className="text-sm font-bold">{vnd(inv.totalAmount)}</span>
            {inv.vnpTransactionNo && <span>Mã GD VNPay: #{inv.vnpTransactionNo}</span>}
          </div>
          {inv.roomAssignments.length > 0 && <p>Khách ở thêm vào {describeRooms(inv)}</p>}
          <OpenPaymentLine invoice={inv} isGuest={isGuest} />
          {inv.kind === 'IN_STAY' && inv.status === 'PAID' && (
            <p className="font-semibold">
              {inv.admittedAt
                ? `Khách đã vào phòng lúc ${new Date(inv.admittedAt).toLocaleString('vi-VN')}`
                : isGuest
                  ? 'Đã thanh toán, mời khách gặp lễ tân để vào phòng'
                  : 'Đã thu tiền. Khách vào phòng thì bấm xác nhận để ghi nhận thêm người'}
            </p>
          )}
          {!isGuest && inv.kind === 'IN_STAY' && inv.status === 'PAID' && !inv.admittedAt && (
            <Button
              type="button"
              size="sm"
              variant="success"
              isLoading={busyId === inv.id}
              onClick={() =>
                run(
                  inv.id,
                  () => extraGuestSurchargeApi.admitGuests(inv.id),
                  'Chưa xác nhận được khách vào phòng.',
                )
              }
            >
              Xác nhận khách đã vào phòng
            </Button>
          )}
          {inv.cancelReason && <p>Lý do hủy: {inv.cancelReason}</p>}
          {inv.refunds.map((refund, i) => (
            <p key={i} className="font-semibold">
              Hoàn {vnd(refund.amount)}: {REFUND_TEXT[refund.status]}
            </p>
          ))}

          {isGuest && inv.status === 'AWAITING_PAYMENT' && (
            <button
              type="button"
              disabled={busyId === inv.id}
              onClick={() =>
                run(
                  inv.id,
                  async () => {
                    const { paymentUrl } = await extraGuestSurchargeApi.startPayment(inv.id);
                    window.location.assign(paymentUrl);
                  },
                  'Chưa mở được cổng thanh toán. Vui lòng thử lại.',
                )
              }
              className="w-full cursor-pointer rounded-xl bg-[#E8A700] px-4 py-2.5 text-sm font-bold text-[#1E4752] transition hover:bg-[#d99b00] disabled:opacity-50"
            >
              {busyId === inv.id ? 'Đang mở VNPay...' : `Thanh toán ${vnd(inv.totalAmount)}`}
            </button>
          )}
          {!isGuest && inv.status !== 'CANCELLED' && !inv.admittedAt && (
            <CancelInvoiceForm
              invoice={inv}
              isBusy={busyId === inv.id}
              onCancel={(reason) =>
                run(
                  inv.id,
                  () => extraGuestSurchargeApi.cancelInvoice(inv.id, reason),
                  'Chưa hủy được phiếu phụ thu.',
                )
              }
            />
          )}
          {!isGuest && inv.refunds.some((r) => r.status === 'FAILED') && (
            <Button
              type="button"
              size="sm"
              variant="warning"
              isLoading={busyId === inv.id}
              onClick={() =>
                run(
                  inv.id,
                  () => extraGuestSurchargeApi.retryRefund(inv.id),
                  'Chưa gửi lại được lệnh hoàn.',
                )
              }
            >
              Gửi lại lệnh hoàn
            </Button>
          )}
          <ErrorLine text={error?.id === inv.id ? error.text : null} />
        </div>
      ))}
    </section>
  );
}
