'use client';

import React, { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import {
  ExtraGuestSurchargePanel,
  useExtraGuestSurcharge,
} from '@/components/booking/ExtraGuestSurcharge';
import { NeedNewRoomNotice } from '@/components/booking/InStayExtraGuest';
import { RoomGuestSteppers, type RoomGuestCount } from '@/components/booking/RoomGuestSteppers';
import {
  ordersCheckInApi,
  type OrderGuestSummary,
  type TicketGuestInfo,
} from '@/services/api/orders-checkin.api';

export interface GuestCountRoom extends TicketGuestInfo {
  ticketId: string;
  ticketLabel: string;
  roomTypeName: string;
  ticketStatus: string;
}

const isArriving = (room: { ticketStatus: string }) =>
  !['CHECKED_IN', 'CHECKED_OUT', 'CANCELLED'].includes(room.ticketStatus);

const sum = (values: number[]) => values.reduce((total, n) => total + n, 0);

/**
 * Số khách vào từng phòng đang nhận. Mặc định mỗi phòng đủ số đã đặt (hoặc số đã khai trong phiếu
 * phụ thu), lễ tân chỉ sửa phòng nào khác. Khách từ 9 tuổi vượt hóa đơn thì phải có phụ thu đã trả.
 */
export function useGuestCounts({
  bookingId,
  hotelId,
  rooms,
  summary,
}: {
  bookingId: string | null;
  hotelId?: string | null;
  rooms: GuestCountRoom[];
  summary?: Partial<OrderGuestSummary>;
}) {
  const [edits, setEdits] = useState<{
    bookingId: string | null;
    counts: Record<string, RoomGuestCount>;
  }>({ bookingId: null, counts: {} });
  const surcharge = useExtraGuestSurcharge(bookingId);
  const edited = edits.bookingId === bookingId ? edits.counts : {};
  const planned: Record<string, RoomGuestCount> = Object.fromEntries(
    (surcharge.overview?.invoices || [])
      .filter((i) => i.status !== 'CANCELLED')
      .flatMap((i) =>
        i.ticketGuestCounts.map((c) => [
          String(c.ticketId),
          { guests: c.guestCount, children: c.childrenCount ?? 0 },
        ]),
      ),
  );
  const arriving = rooms.filter(isArriving);
  const countOf = (room: GuestCountRoom): RoomGuestCount => {
    const id = String(room.ticketId);
    if (edited[id]) return edited[id];
    if (room.checkedInGuestCount !== null) {
      return { guests: room.checkedInGuestCount, children: room.checkedInChildrenCount ?? 0 };
    }
    return planned[id] ?? { guests: room.bookedGuestCount, children: room.bookedChildrenCount };
  };
  const counts = Object.fromEntries(arriving.map((r) => [String(r.ticketId), countOf(r)]));

  const booked = summary?.bookedGuestCount ?? 0;
  const arrived = (summary?.arrivedGuestCount ?? 0) + sum(Object.values(counts).map((c) => c.guests));
  const arrivedChildren =
    (summary?.arrivedChildrenCount ?? 0) + sum(Object.values(counts).map((c) => c.children));
  const extraAdults = arrived - arrivedChildren - (booked - (summary?.bookedChildrenCount ?? 0));
  const over = Math.max(0, extraAdults - surcharge.paidExtraGuestCount);
  return {
    bookingId,
    hotelId,
    surcharge,
    counts,
    arrived,
    booked,
    over,
    hasArrivingRooms: arriving.length > 0,
    /** Mọi phòng đang nhận đã kín theo sức chứa */
    isFull:
      arriving.length > 0 &&
      arriving.every((r) => counts[String(r.ticketId)].guests >= r.maxGuestCount),
    /** Đang chờ khách trả phiếu thì khóa số khách, tránh lệch với phiếu */
    isLocked: Boolean(surcharge.openInvoice),
    isInvalid:
      arriving.length > 0 &&
      (surcharge.isLoading || arrived < 1 || over > 0 || Boolean(surcharge.openInvoice)),
    payload:
      arriving.length > 0
        ? Object.entries(counts).map(([ticketId, c]) => ({
            ticketId,
            guestCount: c.guests,
            childrenCount: c.children,
          }))
        : undefined,
    setCount: (ticketId: string, value: RoomGuestCount) =>
      setEdits((prev) => ({
        bookingId,
        counts: { ...(prev.bookingId === bookingId ? prev.counts : {}), [ticketId]: value },
      })),
    reset: () => setEdits({ bookingId: null, counts: {} }),
  };
}

/** Dòng nhập số khách của một phòng, dùng chung cho mọi màn hình check-in */
export function ArrivingRoomGuests({
  guests,
  room,
  disabled,
}: {
  guests: ReturnType<typeof useGuestCounts>;
  room: GuestCountRoom;
  disabled?: boolean;
}) {
  const id = String(room.ticketId);
  const value = guests.counts[id];
  if (!value) return null;
  return (
    <div className="space-y-1">
      <RoomGuestSteppers
        label={room.ticketLabel}
        value={value}
        maxAdults={room.maxAdultCount}
        maxGuests={room.maxGuestCount}
        disabled={disabled || guests.isLocked}
        onChange={(next) => guests.setCount(id, next)}
      />
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        {value.guests >= room.maxGuestCount
          ? `Phòng đã đủ ${room.maxGuestCount} người`
          : value.guests - value.children >= room.maxAdultCount
            ? `Chỉ còn ${room.maxGuestCount - value.guests} chỗ cho trẻ em`
            : `Còn ${room.maxGuestCount - value.guests} chỗ`}
      </p>
    </div>
  );
}

/** Dòng tổng khách, cảnh báo và phần phụ thu, dùng chung cho mọi màn hình check-in */
export function GuestCountFooter({
  guests,
  disabled,
}: {
  guests: ReturnType<typeof useGuestCounts>;
  disabled?: boolean;
}) {
  if (!guests.hasArrivingRooms || !guests.bookingId) return null;
  return (
    <>
      {guests.arrived < 1 && (
        <p role="alert" className="mt-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
          Phải có ít nhất 1 khách đến thì mới nhận phòng được.
        </p>
      )}
      {guests.isFull && guests.over === 0 && !guests.isLocked && (
        <div className="mt-2">
          <NeedNewRoomNotice hotelId={guests.hotelId} />
        </div>
      )}
      <ExtraGuestSurchargePanel
        bookingId={guests.bookingId}
        surcharge={guests.surcharge}
        overGuestCount={guests.over}
        ticketGuestCounts={guests.payload || []}
        disabled={disabled}
      />
    </>
  );
}

/** Tải các phòng chờ nhận của đơn để lễ tân ghi số khách thực tế đến */
export function useArrivingGuests(orderId: string | null) {
  const [order, setOrder] = useState<{
    hotelId: string;
    rooms: GuestCountRoom[];
    summary: Partial<OrderGuestSummary>;
  } | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    if (!orderId) return;
    let cancelled = false;
    void Promise.resolve()
      .then(async () => {
        if (cancelled) return;
        setStatus('loading');
        setOrder(null);
        const res = await ordersCheckInApi.getOrderTickets(orderId);
        if (cancelled) return;
        setOrder({
          hotelId: String(res.hotelId),
          rooms: res.tickets.map((t) => ({ ...t, ticketId: String(t.id) })),
          summary: res.summary,
        });
        setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  const guests = useGuestCounts({
    bookingId: orderId,
    hotelId: order?.hotelId,
    rooms: order?.rooms || [],
    summary: order?.summary,
  });
  return { ...guests, rooms: (order?.rooms || []).filter(isArriving), status };
}

export function ArrivedGuestsSection({
  guests,
  disabled,
}: {
  guests: ReturnType<typeof useArrivingGuests>;
  disabled?: boolean;
}) {
  const { rooms, status, booked, arrived } = guests;
  if (status === 'ready' && rooms.length === 0) return null;

  return (
    <div className="rounded-xl border border-slate-200 p-3.5 text-xs dark:border-slate-800">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
          <Users className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
          Số khách thực tế nhận phòng
        </span>
        {status === 'ready' && (
          <strong className="tabular-nums text-slate-900 dark:text-slate-100">
            {arrived}/{booked} khách
          </strong>
        )}
      </div>

      {status === 'loading' && <p className="mt-2 text-slate-500">Đang tải danh sách phòng...</p>}
      {status === 'error' && (
        <p className="mt-2 text-amber-700 dark:text-amber-300">
          Chưa tải được danh sách phòng. Nếu vẫn xác nhận, hệ thống ghi đủ số khách theo hóa đơn.
        </p>
      )}

      {rooms.length > 0 && (
        <ul className="mt-2 max-h-52 space-y-2 overflow-y-auto">
          {rooms.map((r) => (
            <li key={r.ticketId} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
              <span className="min-w-0 text-slate-600 dark:text-slate-300">
                <strong className="text-slate-900 dark:text-slate-100">{r.ticketLabel}</strong> ·{' '}
                {r.roomTypeName}
                <span className="text-slate-500"> (đặt {r.bookedGuestCount} khách)</span>
              </span>
              <ArrivingRoomGuests guests={guests} room={r} disabled={disabled} />
            </li>
          ))}
        </ul>
      )}
      <GuestCountFooter guests={guests} disabled={disabled} />
    </div>
  );
}
