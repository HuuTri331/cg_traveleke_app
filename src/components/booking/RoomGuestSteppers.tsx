'use client';

import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { CHILD_UNDER_AGE } from '@/utils/room-capacity';

export interface RoomGuestCount {
  /** Tổng số người, tính cả trẻ em */
  guests: number;
  /** Trong đó, số trẻ dưới 9 tuổi */
  children: number;
}

function Stepper({
  label,
  value,
  max,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  const buttonClass =
    'flex h-8 w-8 items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-transparent dark:text-slate-200 dark:hover:bg-slate-800';
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex shrink-0 items-center overflow-hidden rounded-lg border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900"
    >
      <button
        type="button"
        aria-label={`Giảm ${label}`}
        disabled={disabled || value <= 0}
        onClick={() => onChange(value - 1)}
        className={buttonClass}
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span
        aria-live="polite"
        className="min-w-8 text-center text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100"
      >
        {value}
      </span>
      <button
        type="button"
        aria-label={`Tăng ${label}`}
        disabled={disabled || value >= max}
        onClick={() => onChange(value + 1)}
        className={buttonClass}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

/** Số khách của một phòng, tách người từ 9 tuổi và trẻ dưới 9 tuổi; không bấm vượt được sức chứa */
export function RoomGuestSteppers({
  label,
  value,
  maxAdults,
  maxGuests,
  allowChildrenAlone,
  disabled,
  onChange,
}: {
  label: string;
  value: RoomGuestCount;
  maxAdults: number;
  maxGuests: number;
  /** Phòng đã có người lớn ở sẵn nên thêm riêng trẻ em được */
  allowChildrenAlone?: boolean;
  disabled?: boolean;
  onChange: (value: RoomGuestCount) => void;
}) {
  const adults = value.guests - value.children;
  const update = (nextAdults: number, nextChildren: number) => {
    const children = nextAdults > 0 || allowChildrenAlone ? nextChildren : 0;
    onChange({ guests: nextAdults + children, children });
  };
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 text-slate-600 dark:text-slate-300">
      <span className="flex items-center gap-1.5">
        Từ {CHILD_UNDER_AGE} tuổi
        <Stepper
          label={`số khách từ ${CHILD_UNDER_AGE} tuổi vào phòng ${label}`}
          value={adults}
          max={Math.min(maxAdults, maxGuests - value.children)}
          disabled={disabled}
          onChange={(next) => update(next, value.children)}
        />
      </span>
      <span className="flex items-center gap-1.5">
        Dưới {CHILD_UNDER_AGE} tuổi
        <Stepper
          label={`số trẻ dưới ${CHILD_UNDER_AGE} tuổi vào phòng ${label}`}
          value={value.children}
          max={adults > 0 || allowChildrenAlone ? maxGuests - adults : 0}
          disabled={disabled}
          onChange={(next) => update(adults, next)}
        />
      </span>
    </div>
  );
}
