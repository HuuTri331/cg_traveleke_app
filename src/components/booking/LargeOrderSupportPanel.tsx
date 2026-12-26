'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Users } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  largeOrderSupportApi,
  type LargeOrderSupportOverview,
  type SupportPerson,
} from '@/services/api/large-order-support.api';
import { ordersCheckInApi } from '@/services/api/orders-checkin.api';

interface LargeOrderSupportPanelProps {
  bookingId: string;
  /** Đổi giá trị để tải lại sau khi đơn vừa check-in / check-out. */
  refreshKey?: string;
  onChanged?: () => void;
}

function errorMessage(err: unknown, fallback: string): string {
  const maybe = err as {
    userMessage?: string;
    response?: { data?: { message?: string | string[] } };
  } | null;
  const msg = maybe?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(', ');
  return msg || maybe?.userMessage || fallback;
}

function formatTime(value: string | null): string {
  if (!value) return '';
  return new Date(value).toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
  });
}

function StaffCell({ person, at }: { person: SupportPerson | null; at: string | null }) {
  if (!person) return <span className="text-slate-400 dark:text-slate-500">Chưa làm</span>;
  return (
    <span className="block">
      <span className="font-medium text-slate-800 dark:text-slate-200">{person.name}</span>
      {at && (
        <span className="block text-[11px] text-slate-500 dark:text-slate-400">{formatTime(at)}</span>
      )}
    </span>
  );
}

/** Đơn trên 3 vé: ai phụ trách chính, ai hỗ trợ, và từng vé do ai check-in / phục vụ / check-out. */
export function LargeOrderSupportPanel({
  bookingId,
  refreshKey,
  onChanged,
}: LargeOrderSupportPanelProps) {
  const [overview, setOverview] = useState<LargeOrderSupportOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [staffId, setStaffId] = useState('');
  const [ticketIds, setTicketIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const data = await largeOrderSupportApi.getOverview(bookingId);
    if (!data.isSupportRequired || data.tickets.length > 0) return data;
    // Đơn vừa thanh toán có thể chưa sinh mã vé: mở danh sách vé để tạo rồi đọc lại.
    await ordersCheckInApi.getOrderTickets(bookingId);
    return largeOrderSupportApi.getOverview(bookingId);
  }, [bookingId]);

  useEffect(() => {
    let cancelled = false;
    load()
      .then((data) => {
        if (cancelled) return;
        setOverview(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorMessage(err, 'Không tải được phân công theo vé.'));
      });
    return () => {
      cancelled = true;
    };
  }, [load, refreshKey]);

  if (error && !overview) {
    return (
      <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
        {error}
      </p>
    );
  }
  if (!overview || (!overview.isSupportRequired && !overview.supportStaff)) return null;

  const { supportStaff, primaryStaff, tickets, candidates, canManage } = overview;

  const startEditing = () => {
    const served = tickets.filter((t) => t.isServedBySupport).map((t) => t.ticketId);
    setStaffId(supportStaff?.id || '');
    setTicketIds(
      served.length > 0
        ? served
        : tickets.slice(Math.ceil(tickets.length / 2)).map((t) => t.ticketId),
    );
    setError(null);
    setIsEditing(true);
  };

  const toggleTicket = (ticketId: string) =>
    setTicketIds((prev) =>
      prev.includes(ticketId) ? prev.filter((id) => id !== ticketId) : [...prev, ticketId],
    );

  const isSplitValid =
    tickets.length === 0 || (ticketIds.length > 0 && ticketIds.length < tickets.length);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const data = await largeOrderSupportApi.assign(bookingId, {
        staffUserId: staffId,
        ...(tickets.length > 0 ? { ticketIds } : {}),
      });
      setOverview(data);
      setIsEditing(false);
      onChanged?.();
    } catch (err: unknown) {
      setError(errorMessage(err, 'Không lưu được nhân viên hỗ trợ.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-labelledby={`large-order-support-${bookingId}`}
      className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-700"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h5
            id={`large-order-support-${bookingId}`}
            className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100"
          >
            <Users className="h-4 w-4 text-brand-600 dark:text-brand-400" aria-hidden="true" />
            Phân công theo từng vé ({overview.ticketCount} vé)
          </h5>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Phụ trách chính: <strong>{primaryStaff?.name || 'Chưa có'}</strong>. Hỗ trợ:{' '}
            <strong>{supportStaff?.name || 'Chưa có'}</strong>
            {supportStaff && (supportStaff.assignedBy ? ` (${supportStaff.assignedBy.name} chỉ định)` : ' (hệ thống tự cử)')}
          </p>
        </div>
        {canManage && !isEditing && (
          <Button size="sm" variant="outline" onClick={startEditing}>
            {supportStaff ? 'Đổi người hoặc chia lại vé' : 'Cử người hỗ trợ'}
          </Button>
        )}
      </div>

      {!supportStaff && overview.isSupportRequired && (
        <p className="flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            Đơn trên {overview.threshold} vé phải có thêm một nhân viên hỗ trợ.{' '}
            {canManage
              ? 'Hệ thống chưa tìm được người khả dụng, hãy chỉ định thủ công.'
              : 'Đang chờ hệ thống hoặc quản lý cử người.'}
          </span>
        </p>
      )}

      {isEditing && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label
            htmlFor={`support-staff-${bookingId}`}
            className="text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Nhân viên hỗ trợ
          </label>
          <select
            id={`support-staff-${bookingId}`}
            value={staffId}
            onChange={(e) => setStaffId(e.target.value)}
            className="min-h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="">Chọn nhân viên</option>
            {candidates.map((c) => (
              <option key={c.id} value={c.id} disabled={c.isAbsent && c.id !== supportStaff?.id}>
                {c.name}
                {c.isManager ? ' (Quản lý)' : ''}
                {c.isAbsent ? ' (đang nghỉ)' : ''}
              </option>
            ))}
          </select>
        </div>
      )}

      {tickets.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
          <table className="w-full min-w-[620px] text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">Vé</th>
                <th scope="col" className="px-3 py-2 font-semibold">Check-in</th>
                <th scope="col" className="px-3 py-2 font-semibold">Phục vụ lưu trú</th>
                <th scope="col" className="px-3 py-2 font-semibold">Check-out</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {tickets.map((t) => {
                const isFinished = t.ticketStatus === 'CHECKED_OUT';
                return (
                  <tr key={t.ticketId} className="align-top">
                    <th scope="row" className="px-3 py-2 font-normal">
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                        {t.ticketLabel}
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        {t.roomTypeName}
                        {t.roomNumber ? ` · P.${t.roomNumber}` : ''}
                      </span>
                    </th>
                    <td className="px-3 py-2">
                      <StaffCell person={t.checkInStaff} at={t.checkedInAt} />
                    </td>
                    <td className="px-3 py-2">
                      {isEditing ? (
                        <label className="flex min-h-6 items-center gap-2 text-slate-700 dark:text-slate-300">
                          <input
                            type="checkbox"
                            checked={ticketIds.includes(t.ticketId)}
                            disabled={isFinished}
                            onChange={() => toggleTicket(t.ticketId)}
                            className="h-4 w-4 accent-brand-600"
                          />
                          {isFinished ? 'Đã trả phòng' : 'Giao người hỗ trợ'}
                        </label>
                      ) : (
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {t.inStayStaff?.name || 'Chưa có'}
                          </span>
                          {t.isServedBySupport && (
                            <Badge size="sm" variant="info">
                              Hỗ trợ
                            </Badge>
                          )}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <StaffCell person={t.checkOutStaff} at={t.checkedOutAt} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}

      {isEditing && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {!isSplitValid && (
            <span className="mr-auto text-xs text-amber-800 dark:text-amber-300">
              Mỗi người phải phục vụ ít nhất 1 vé.
            </span>
          )}
          <Button size="sm" variant="outline" disabled={saving} onClick={() => setIsEditing(false)}>
            Hủy
          </Button>
          <Button size="sm" disabled={saving || !staffId || !isSplitValid} onClick={save}>
            {saving ? 'Đang lưu' : 'Lưu phân công'}
          </Button>
        </div>
      )}

      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Cả hai người đều check-in và check-out hàng loạt được cho mọi vé. Điểm tính cho đúng người thực hiện.
      </p>
    </section>
  );
}
