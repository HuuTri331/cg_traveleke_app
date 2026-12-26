/** Trẻ dưới tuổi này ở cùng người lớn, miễn phí; từ tuổi này trở lên tính như một khách người lớn. */
export const CHILD_UNDER_AGE = 9;

interface RoomCapacity {
  maxAdults?: number | string | null;
  maxChildren?: number | string | null;
  /** Bỏ trống ở hạng phòng cũ = người lớn + trẻ em */
  maxGuests?: number | string | null;
}

export function maxGuestsOf(room: RoomCapacity): number {
  return (
    Number(room.maxGuests) ||
    Math.max(1, Number(room.maxAdults) || 2) + Math.max(0, Number(room.maxChildren) || 0)
  );
}

/** Tổng số người tối đa của một dòng đặt. Phòng không có người lớn thì không xếp trẻ em vào được. */
export function maxPeopleFor(room: RoomCapacity, roomCount: number, adults: number): number {
  return Math.min(Math.max(1, adults), roomCount) * maxGuestsOf(room);
}

/** Đưa số khách của một dòng đặt về trong sức chứa: ít nhất mỗi phòng 1 người lớn. */
export function fitGuests(
  room: RoomCapacity,
  roomCount: number,
  adults: number,
  children: number,
): { adultsCount: number; childrenCount: number } {
  const maxAdults = Math.max(1, Number(room.maxAdults) || 2) * roomCount;
  const adultsCount = Math.min(maxAdults, Math.max(roomCount, adults));
  const childrenCount = Math.min(
    Math.max(0, children),
    maxPeopleFor(room, roomCount, adultsCount) - adultsCount,
  );
  return { adultsCount, childrenCount };
}

/** "Tối đa 3 người (2 người lớn, 1 trẻ em)" */
export function describeCapacity(room: RoomCapacity): string {
  const children = Number(room.maxChildren) || 0;
  return `Tối đa ${maxGuestsOf(room)} người (${Number(room.maxAdults) || 2} người lớn${
    children > 0 ? `, ${children} trẻ em` : ''
  })`;
}
