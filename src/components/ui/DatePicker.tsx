'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DatePickerProps {
  value?: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  maxDate?: string; // YYYY-MM-DD
  minDate?: string; // YYYY-MM-DD
  className?: string;
}

const MONTH_NAMES = [
  'Tháng 1',
  'Tháng 2',
  'Tháng 3',
  'Tháng 4',
  'Tháng 5',
  'Tháng 6',
  'Tháng 7',
  'Tháng 8',
  'Tháng 9',
  'Tháng 10',
  'Tháng 11',
  'Tháng 12',
];

const WEEK_DAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export function DatePicker({
  value,
  onChange,
  placeholder = 'dd/mm/yyyy',
  disabled = false,
  maxDate,
  minDate,
  className = '',
}: DatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedDate = value ? new Date(`${value}T00:00:00`) : null;
  const fallbackYear = selectedDate && !isNaN(selectedDate.getTime()) ? selectedDate.getFullYear() : 2000;
  const fallbackMonth = selectedDate && !isNaN(selectedDate.getTime()) ? selectedDate.getMonth() : 0;

  const [navOverride, setNavOverride] = useState<{ baseValue?: string; year: number; month: number } | null>(null);
  const viewYear = navOverride && navOverride.baseValue === value ? navOverride.year : fallbackYear;
  const viewMonth = navOverride && navOverride.baseValue === value ? navOverride.month : fallbackMonth;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscape);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const currentYear = new Date().getFullYear();
  const years: number[] = [];
  for (let y = currentYear + 2; y >= 1940; y--) {
    years.push(y);
  }

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const rawFirstDay = new Date(viewYear, viewMonth, 1).getDay();
  const firstDay = rawFirstDay === 0 ? 6 : rawFirstDay - 1;

  const prevMonth = () => {
    if (viewMonth === 0) {
      setNavOverride({ baseValue: value, year: viewYear - 1, month: 11 });
    } else {
      setNavOverride({ baseValue: value, year: viewYear, month: viewMonth - 1 });
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setNavOverride({ baseValue: value, year: viewYear + 1, month: 0 });
    } else {
      setNavOverride({ baseValue: value, year: viewYear, month: viewMonth + 1 });
    }
  };

  const handleSelectDay = (day: number) => {
    const monthStr = String(viewMonth + 1).padStart(2, '0');
    const dayStr = String(day).padStart(2, '0');
    onChange(`${viewYear}-${monthStr}-${dayStr}`);
    setIsOpen(false);
  };

  const isDayDisabled = (day: number) => {
    const date = new Date(viewYear, viewMonth, day);
    if (maxDate) {
      const max = new Date(`${maxDate}T23:59:59`);
      if (date > max) return true;
    }
    if (minDate) {
      const min = new Date(`${minDate}T00:00:00`);
      if (date < min) return true;
    }
    return false;
  };

  const isDaySelected = (day: number) => {
    if (!selectedDate || isNaN(selectedDate.getTime())) return false;
    return (
      selectedDate.getFullYear() === viewYear &&
      selectedDate.getMonth() === viewMonth &&
      selectedDate.getDate() === day
    );
  };

  const formatDisplay = (val?: string) => {
    if (!val) return '';
    const parts = val.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return val;
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={cn(
          'w-full flex items-center justify-between rounded-xl border border-[#1E4752]/20 dark:border-slate-700 px-3.5 py-2.5 text-sm text-left transition-colors focus:outline-none focus:border-[#1E4752] focus:ring-2 focus:ring-[#E8A700]/25',
          disabled
            ? 'bg-slate-100 dark:bg-slate-800/60 cursor-not-allowed opacity-60 text-slate-400'
            : 'bg-white dark:bg-slate-900 hover:border-[#1E4752]/40 dark:hover:border-slate-600 text-[#1E4752] dark:text-slate-100 cursor-pointer',
          className,
        )}
      >
        <div className="flex items-center gap-2.5 truncate tabular-nums">
          <CalendarIcon className="h-4 w-4 text-[#1E4752] dark:text-[#E8A700] shrink-0" />
          <span
            className={
              value
                ? 'font-semibold text-[#1E4752] dark:text-slate-100'
                : 'text-[#1E4752]/50 dark:text-slate-500'
            }
          >
            {value ? formatDisplay(value) : placeholder}
          </span>
        </div>
        {value && !disabled && (
          <span
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            className="rounded-md p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition"
            title="Xóa ngày"
          >
            <X className="h-3.5 w-3.5" />
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-2 z-50 w-80 rounded-2xl border border-[#1E4752]/15 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-[0_20px_44px_-12px_rgba(30,71,82,0.18)] lux-scale-in">
          <div className="flex items-center justify-between gap-1 mb-3">
            <button
              type="button"
              onClick={prevMonth}
              className="rounded-lg p-1.5 text-[#1E4752]/70 dark:text-slate-400 hover:bg-[#1E4752]/8 dark:hover:bg-slate-800 hover:text-[#1E4752] dark:hover:text-white transition cursor-pointer"
              title="Tháng trước"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-1.5">
              <select
                value={viewMonth}
                onChange={(e) =>
                  setNavOverride({ baseValue: value, year: viewYear, month: Number(e.target.value) })
                }
                className="rounded-lg border border-[#1E4752]/20 dark:border-slate-700 bg-[#1E4752]/4 dark:bg-slate-800 px-2 py-1 text-xs font-bold text-[#1E4752] dark:text-slate-100 focus:border-[#1E4752] focus:outline-none cursor-pointer"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                value={viewYear}
                onChange={(e) =>
                  setNavOverride({ baseValue: value, year: Number(e.target.value), month: viewMonth })
                }
                className="rounded-lg border border-[#1E4752]/20 dark:border-slate-700 bg-[#1E4752]/4 dark:bg-slate-800 px-2 py-1 text-xs font-bold tabular-nums text-[#1E4752] dark:text-slate-100 focus:border-[#1E4752] focus:outline-none max-h-40 cursor-pointer"
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={nextMonth}
              className="rounded-lg p-1.5 text-[#1E4752]/70 dark:text-slate-400 hover:bg-[#1E4752]/8 dark:hover:bg-slate-800 hover:text-[#1E4752] dark:hover:text-white transition cursor-pointer"
              title="Tháng sau"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center mb-1">
            {WEEK_DAYS.map((wd) => (
              <span
                key={wd}
                className="text-xs-plus font-bold text-[#1E4752]/55 dark:text-slate-400 py-1"
              >
                {wd}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center tabular-nums">
            {Array.from({ length: firstDay }).map((_, idx) => (
              <div key={`empty-${idx}`} className="h-8.5 w-8.5" />
            ))}

            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const disabledDay = isDayDisabled(day);
              const selected = isDaySelected(day);

              return (
                <button
                  key={day}
                  type="button"
                  disabled={disabledDay}
                  onClick={() => handleSelectDay(day)}
                  className={cn(
                    'h-8.5 w-8.5 mx-auto flex items-center justify-center rounded-lg text-xs font-semibold transition cursor-pointer',
                    selected
                      ? 'bg-[#1E4752] text-[#E8A700] font-bold shadow-xs dark:bg-[#E8A700] dark:text-[#1E4752]'
                      : disabledDay
                        ? 'text-slate-300 dark:text-slate-700 cursor-not-allowed'
                        : 'text-[#1E4752] dark:text-slate-200 hover:bg-[#E8A700]/18 dark:hover:bg-slate-800',
                  )}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div className="mt-3.5 pt-2.5 border-t border-[#1E4752]/10 dark:border-slate-800 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                const today = new Date();
                const yr = today.getFullYear();
                const mo = String(today.getMonth() + 1).padStart(2, '0');
                const dy = String(today.getDate()).padStart(2, '0');
                onChange(`${yr}-${mo}-${dy}`);
                setIsOpen(false);
              }}
              className="text-[#1E4752] dark:text-[#E8A700] font-bold hover:underline cursor-pointer"
            >
              Hôm nay
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-[#1E4752]/70 dark:text-slate-400 font-semibold hover:text-[#1E4752] dark:hover:text-white cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
