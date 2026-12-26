'use client';

import React, { useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { RoomGuestSteppers } from '@/components/booking/RoomGuestSteppers';
import { ErrorLine, errorText, vnd } from '@/components/booking/ExtraGuestSurcharge';
import { Button } from '@/components/ui/Button';
import { extraGuestSurchargeApi, type InStayRooms } from '@/services/api/extra-guest-surcharge.api';
import { CHILD_UNDER_AGE } from '@/utils/room-capacity';

const NOBODY = { guests: 0, children: 0 };

/** Khách tới sau, khi phòng của đơn đã có người ở. Tách riêng với màn hình nhận phòng. */
export function InStayExtraGuest({
  bookingId,
  hotelId,
  onChanged,
}: {
  bookingId: string;
  hotelId: string;
  onChanged: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [data, setData] = useState<InStayRooms | null>(null);
  const [ticketId, setTicketId] = useState('');
  const [people, setPeople] = useState(NOBODY);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let stale = false;
    void Promise.resolve().then(async () => {
      if (stale) return;
      setError(null);
      setData(null);
      try {
        const loaded = await extraGuestSurchargeApi.getInStayRooms(bookingId);
        if (stale) return;
        setData(loaded);
        setTicketId(loaded.rooms.find((r) => r.freeTotal > 0)?.ticketId || '');
        setPeople(NOBODY);
      } catch (err) {
        if (!stale) setError(errorText(err, 'Chưa tải được các phòng đang ở.'));
      }
    });
    return () => {
      stale = true;
    };
  }, [isOpen, bookingId]);

  if (!isOpen) {
    return (
      <Button
        type="button"
        size="sm"
        variant="outline"
        leftIcon={<UserPlus className="h-3.5 w-3.5" />}
        onClick={() => setIsOpen(true)}
      >
        Có khách tới sau
      </Button>
    );
  }

  const room = data?.rooms.find((r) => r.ticketId === ticketId);
  const adults = people.guests - people.children;
  const chargeable = Math.max(0, adults - (data?.freeAdultSlots ?? 0));
  const isFull = Boolean(data) && data!.rooms.every((r) => r.freeTotal === 0);
  // Ngày trả phòng: người còn thiếu của hóa đơn vẫn vào được, chỉ khách phát sinh là không còn đêm để ở
  const isTooLate = chargeable > 0 && data?.fee?.nights === 0;
  const enterNow = adults - chargeable;

  const submit = async () => {
    setIsBusy(true);
    setError(null);
    try {
      await extraGuestSurchargeApi.addInStayGuests(bookingId, {
        ticketId,
        adults,
        children: people.children,
      });
      setIsOpen(false);
      onChanged();
    } catch (err) {
      setError(errorText(err, 'Chưa thêm được khách.'));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 p-3.5 text-xs dark:border-slate-700">
      <p className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100">
        <UserPlus className="h-4 w-4" />
        Khách tới sau khi đã nhận phòng
      </p>
      {!data && !error && <p className="text-slate-500">Đang xem các phòng còn chỗ...</p>}
      {isFull && <NeedNewRoomNotice hotelId={hotelId} />}

      {data && !isFull && (
        <>
          <p>
            {data.freeAdultSlots > 0
              ? `Hóa đơn còn thiếu ${data.freeAdultSlots} khách chưa tới: ${data.freeAdultSlots} người tới sau đầu tiên vào luôn, không phụ thu.`
              : 'Khách của hóa đơn đã tới đủ: người tới thêm (từ 9 tuổi) phải trả phụ thu rồi mới vào phòng.'}
          </p>
          <ul className="space-y-1.5">
            {data.rooms.map((r) => (
              <li key={r.ticketId}>
                <label
                  className={`flex items-center gap-2 ${r.freeTotal === 0 ? 'opacity-60' : 'cursor-pointer'}`}
                >
                  <input
                    type="radio"
                    name={`in-stay-room-${bookingId}`}
                    checked={ticketId === r.ticketId}
                    disabled={r.freeTotal === 0 || isBusy}
                    onChange={() => {
                      setTicketId(r.ticketId);
                      setPeople(NOBODY);
                    }}
                  />
                  <span className="tabular-nums">
                    <strong>{r.roomNumber ? `Phòng ${r.roomNumber}` : r.ticketLabel}</strong> ·{' '}
                    {r.roomTypeName} · đang {r.guestCount}/{r.maxGuestCount} người ·{' '}
                    {describeSpace(r)}
                  </span>
                </label>
              </li>
            ))}
          </ul>

          {room && (
            <RoomGuestSteppers
              label={room.ticketLabel}
              value={people}
              maxAdults={room.freeAdults}
              maxGuests={room.freeTotal}
              allowChildrenAlone
              disabled={isBusy}
              onChange={setPeople}
            />
          )}

          {enterNow > 0 && chargeable > 0 && (
            <p>{enterNow} khách còn thiếu của hóa đơn vào phòng luôn, không phụ thu.</p>
          )}
          {isTooLate && (
            <p className="font-semibold">
              Hôm nay là ngày trả phòng, không còn đêm nào để khách phát sinh ở thêm.
            </p>
          )}
          {chargeable > 0 && !isTooLate && data.fee && (
            <p className="tabular-nums">
              Phụ thu {chargeable} người: {vnd(data.fee.pricePerNight)} ({data.fee.baseRoomName}) ×{' '}
              {data.fee.nights} đêm còn lại ÷ 3 × {chargeable} ={' '}
              <strong>{vnd(data.fee.feePerGuest * chargeable)}</strong>. Khách trả xong mới vào phòng.
            </p>
          )}
          {people.guests > 0 && chargeable === 0 && (
            <p>
              Không phụ thu:{' '}
              {adults > 0 ? 'đây là khách còn thiếu của hóa đơn, chỉ ghi nhận vào phòng' : `trẻ dưới ${CHILD_UNDER_AGE} tuổi ở cùng bố mẹ`}
              .
            </p>
          )}
        </>
      )}

      <div className="flex flex-wrap gap-2">
        {data && !isFull && (
          <Button
            type="button"
            size="sm"
            variant={chargeable > 0 ? 'warning' : 'success'}
            isLoading={isBusy}
            disabled={isBusy || people.guests < 1 || isTooLate}
            onClick={() => void submit()}
          >
            {chargeable > 0 ? 'Lập phiếu và gửi cho khách' : 'Ghi nhận khách vào phòng'}
          </Button>
        )}
        <Button type="button" size="sm" variant="outline" disabled={isBusy} onClick={() => setIsOpen(false)}>
          Đóng
        </Button>
      </div>
      <ErrorLine text={error} />
    </div>
  );
}

function describeSpace(room: InStayRooms['rooms'][number]): string {
  if (room.freeTotal === 0) return 'đã đủ người';
  if (room.freeAdults === 0) return `chỉ còn ${room.freeTotal} chỗ cho trẻ dưới ${CHILD_UNDER_AGE} tuổi`;
  return `còn ${room.freeTotal} chỗ`;
}

/** Không phòng nào của đơn còn chỗ: đặt thêm phòng, không đi luồng phụ thu */
export function NeedNewRoomNotice({ hotelId }: { hotelId?: string | null }) {
  return (
    <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-slate-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-slate-200">
      <strong>Các phòng của đơn đã đủ người.</strong> Nếu có thêm người, khách tự đặt và tự thanh
      toán một phòng mới, không lập phụ thu.
      {hotelId && (
        <>
          {' '}
          <a href={`/hotels_home/${hotelId}`} target="_blank" rel="noreferrer" className="font-bold underline">
            Mở trang đặt phòng của khách sạn
          </a>
        </>
      )}
    </p>
  );
}
