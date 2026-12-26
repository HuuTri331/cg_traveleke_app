'use client';

import { Users } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { CHILD_UNDER_AGE } from '@/utils/room-capacity';

interface CapacityValue {
  maxAdults?: number;
  maxChildren?: number;
  maxGuests?: number;
}

/** Lỗi khi tổng số người không khớp số người lớn và trẻ em, hoặc null khi hợp lệ */
export function findCapacityError({ maxAdults = 0, maxChildren = 0, maxGuests = 0 }: CapacityValue) {
  if (maxAdults < 1) return 'Phòng phải nhận được ít nhất 1 người lớn.';
  if (maxGuests < maxAdults || maxGuests > maxAdults + maxChildren) {
    return maxChildren > 0
      ? `Tổng số người phải từ ${maxAdults} đến ${maxAdults + maxChildren}.`
      : `Phòng không nhận trẻ em nên tổng số người phải là ${maxAdults}.`;
  }
  return null;
}

/** Ba số quyết định phòng chứa được ai, dùng chung cho form tạo và form sửa hạng phòng */
export function RoomCapacityFields({
  value,
  onChange,
}: {
  value: CapacityValue;
  onChange: (next: Required<CapacityValue>) => void;
}) {
  const current = {
    maxAdults: value.maxAdults ?? 2,
    maxChildren: value.maxChildren ?? 0,
    maxGuests: value.maxGuests ?? 2,
  };
  // Đổi số người lớn hoặc trẻ em thì tổng tự về mức cao nhất, quản lý vẫn hạ xuống được
  const changePart = (patch: Partial<typeof current>) => {
    const next = { ...current, ...patch };
    onChange({ ...next, maxGuests: next.maxAdults + next.maxChildren });
  };
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <Input
        label="Người lớn tối đa"
        type="number"
        min={1}
        max={50}
        required
        value={current.maxAdults}
        onChange={(e) => changePart({ maxAdults: Number(e.target.value) })}
        leftIcon={<Users className="h-4 w-4" />}
        helperText={`Tính cả khách từ ${CHILD_UNDER_AGE} tuổi`}
      />
      <Input
        label="Trẻ em tối đa"
        type="number"
        min={0}
        max={50}
        required
        value={current.maxChildren}
        onChange={(e) => changePart({ maxChildren: Number(e.target.value) })}
        helperText={`Dưới ${CHILD_UNDER_AGE} tuổi, ở cùng bố mẹ`}
      />
      <Input
        label="Tổng số người tối đa"
        type="number"
        min={1}
        max={100}
        required
        value={current.maxGuests}
        onChange={(e) => onChange({ ...current, maxGuests: Number(e.target.value) })}
        error={findCapacityError(current) || undefined}
        helperText="Cả người lớn và trẻ em trong 1 phòng"
      />
    </div>
  );
}
