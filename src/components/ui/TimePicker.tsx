'use client';

import React, { useRef } from 'react';
import { Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TimePickerProps {
  label?: string;
  value?: string;
  onChange: (val: string) => void;
  helperText?: string;
  className?: string;
}

export function TimePicker({
  label = 'Thời gian',
  value = '14:00:00',
  onChange,
  helperText,
  className,
}: TimePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const timeValue = value ? value.substring(0, 5) : '14:00';

  const handleTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (val) {
      onChange(`${val}:00`);
    }
  };

  const openPicker = () => {
    try {
      if (inputRef.current) {
        if (typeof inputRef.current.showPicker === 'function') {
          inputRef.current.showPicker();
        } else {
          inputRef.current.focus();
        }
      }
    } catch {
      inputRef.current?.focus();
    }
  };

  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
          {label}
        </label>
      )}

      <div onClick={openPicker} className="relative flex items-center w-full cursor-pointer group">
        <span className="absolute left-3.5 text-brand-600 dark:text-[#E8A700] pointer-events-none">
          <Clock className="h-4 w-4" />
        </span>

        <input
          ref={inputRef}
          type="time"
          value={timeValue}
          onChange={handleTimeChange}
          onClick={(e) => {
            e.stopPropagation();
            openPicker();
          }}
          className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 py-2 text-sm font-semibold tabular-nums text-slate-900 transition-colors duration-150 hover:border-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-600 cursor-pointer"
        />
      </div>

      {helperText && (
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{helperText}</p>
      )}
    </div>
  );
}
