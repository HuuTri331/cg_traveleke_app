import type { HotelPromotionCatalogRoom } from '@/services/api/promotions.api';

export type RoomRentalDiscountType = 'PERCENT' | 'FIXED_AMOUNT';

/** Phải khớp với backend/src/promotions/room-rental-promotion-policy.ts */
export const ROOM_RENTAL_MAX_PERCENT = 70;
const PROMOTION_NAME_PATTERN = /^(?:(?=\p{L})\p{Script=Latin}|[0-9 ])+$/u;

export const formatVnd = (value: number) => `${value.toLocaleString('vi-VN')} ₫`;

export function maxFixedDiscountForRoomPrice(pricePerNight: number): number {
  return Math.floor((Math.max(0, pricePerNight) * 3) / 4);
}

export function findLowestPricedRoom(
  rooms: HotelPromotionCatalogRoom[],
): HotelPromotionCatalogRoom | null {
  return rooms.reduce<HotelPromotionCatalogRoom | null>(
    (lowest, room) =>
      !lowest || Number(room.pricePerNight) < Number(lowest.pricePerNight) ? room : lowest,
    null,
  );
}

export function validatePromotionName(rawName: string): string | null {
  const name = rawName.normalize('NFC').trim();
  if (!name) return 'Vui lòng nhập tên chương trình.';
  if (!PROMOTION_NAME_PATTERN.test(name)) {
    return 'Tên chương trình chỉ được gồm chữ và số, không chứa ký tự đặc biệt.';
  }
  if (!/\p{L}/u.test(name)) return 'Tên chương trình phải có ít nhất 1 chữ cái.';
  return null;
}

export function validateRoomRentalDiscount(
  type: RoomRentalDiscountType,
  value: number,
  lowestRoom: HotelPromotionCatalogRoom | null,
): string | null {
  if (!Number.isFinite(value) || value <= 0) return 'Vui lòng nhập mức giảm lớn hơn 0.';
  if (type === 'PERCENT') {
    return value < 1 || value > ROOM_RENTAL_MAX_PERCENT
      ? `Mức giảm phần trăm phải từ 1% đến ${ROOM_RENTAL_MAX_PERCENT}%.`
      : null;
  }
  if (!lowestRoom) return null;
  const maxAmount = maxFixedDiscountForRoomPrice(Number(lowestRoom.pricePerNight));
  return value > maxAmount
    ? `Mức giảm không được lớn hơn 3/4 giá của hạng phòng thấp nhất (${lowestRoom.name}: ${formatVnd(Number(lowestRoom.pricePerNight))}/đêm). Tối đa ${formatVnd(maxAmount)}.`
    : null;
}

export function priceAfterDiscount(
  pricePerNight: number,
  type: RoomRentalDiscountType,
  value: number,
): number {
  const discount = type === 'PERCENT' ? Math.round((pricePerNight * value) / 100) : value;
  return Math.max(0, pricePerNight - discount);
}
