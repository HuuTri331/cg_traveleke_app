'use client';

import React, { useId, useRef, useState } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface MultiSelectOption {
  value: string;
  label: string;
  /** Thông tin phụ nằm bên phải, ví dụ đơn giá */
  hint?: string;
}

interface MultiSelectProps {
  id: string;
  options: MultiSelectOption[];
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  emptyText?: string;
  disabled?: boolean;
  invalid?: boolean;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
}

/** Bỏ dấu tiếng Việt để gõ "buffet sang" vẫn tìm ra "Buffet sáng". */
const searchKey = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();

/** Ô chọn nhiều có tìm kiếm: mục đã chọn hiện thành thẻ ngay trong ô. */
export function MultiSelect({
  id,
  options,
  value,
  onChange,
  placeholder = 'Chọn...',
  emptyText = 'Không tìm thấy mục nào.',
  disabled = false,
  invalid = false,
  'aria-labelledby': labelledBy,
  'aria-describedby': describedBy,
}: MultiSelectProps) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const keyword = searchKey(query.trim());
  const visible = options.filter((o) => searchKey(o.label).includes(keyword));
  const selected = options.filter((o) => value.includes(o.value));
  const active = visible[Math.min(activeIndex, visible.length - 1)];
  const optionId = (optionValue: string) => `${listId}-${optionValue}`;

  const close = () => {
    setOpen(false);
    setQuery('');
    setActiveIndex(0);
  };

  const toggle = (optionValue: string) => {
    onChange(
      value.includes(optionValue)
        ? value.filter((v) => v !== optionValue)
        : [...value, optionValue],
    );
    setQuery('');
    inputRef.current?.focus();
  };

  const move = (step: number) => {
    if (!open) {
      setOpen(true);
      return;
    }
    if (visible.length === 0) return;
    const current = Math.min(activeIndex, visible.length - 1);
    const next = (current + step + visible.length) % visible.length;
    setActiveIndex(next);
    document.getElementById(optionId(visible[next].value))?.scrollIntoView({ block: 'nearest' });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      move(e.key === 'ArrowDown' ? 1 : -1);
    } else if (e.key === 'Enter') {
      // Không để Enter gửi cả form khi đang chọn
      e.preventDefault();
      if (!open) setOpen(true);
      else if (active) toggle(active.value);
    } else if (e.key === 'Escape' && open) {
      // Chỉ đóng danh sách, không đóng luôn hộp thoại đang chứa ô này
      e.stopPropagation();
      close();
    } else if (e.key === 'Backspace' && !query && selected.length > 0) {
      onChange(value.filter((v) => v !== selected[selected.length - 1].value));
    }
  };

  return (
    <div
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close();
      }}
    >
      <div
        onMouseDown={(e) => {
          if (disabled || (e.target as HTMLElement).closest('button')) return;
          if (e.target !== inputRef.current) e.preventDefault();
          inputRef.current?.focus();
          setOpen(true);
        }}
        className={cn(
          'flex min-h-10 flex-wrap items-center gap-1.5 rounded-lg border bg-white dark:bg-slate-900 py-1.5 pl-2 pr-9 text-sm focus-within:ring-2 focus-within:ring-brand-500/25',
          invalid ? 'border-red-400 dark:border-red-700' : 'border-slate-300 dark:border-slate-700',
          disabled ? 'cursor-not-allowed opacity-60' : 'cursor-text',
        )}
      >
        {selected.map((o) => (
          <span
            key={o.value}
            className="inline-flex max-w-full items-center gap-1 rounded-md bg-brand-50 dark:bg-brand-950/40 border border-brand-200 dark:border-brand-800 py-0.5 pl-2 pr-1 text-xs font-medium text-slate-900 dark:text-slate-100"
          >
            <span className="truncate">{o.label}</span>
            {!disabled && (
              <button
                type="button"
                onClick={() => toggle(o.value)}
                aria-label={`Bỏ chọn ${o.label}`}
                className="rounded p-0.5 text-slate-500 hover:bg-brand-100 hover:text-slate-900 dark:hover:bg-brand-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </span>
        ))}
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          disabled={disabled}
          value={query}
          placeholder={selected.length === 0 ? placeholder : ''}
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && active ? optionId(active.value) : undefined}
          aria-invalid={invalid}
          aria-labelledby={labelledBy}
          aria-describedby={describedBy}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          className="min-w-24 flex-1 bg-transparent px-1 py-0.5 text-slate-900 dark:text-slate-100 outline-none placeholder:text-slate-400 disabled:cursor-not-allowed"
        />
        <ChevronDown
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute right-3 top-3 h-4 w-4 text-slate-400 transition-transform',
            open && 'rotate-180',
          )}
        />
      </div>

      {open && !disabled && (
        <ul
          id={listId}
          role="listbox"
          aria-multiselectable="true"
          aria-labelledby={labelledBy}
          onMouseDown={(e) => e.preventDefault()}
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-1 shadow-lg"
        >
          {visible.length === 0 ? (
            <li role="presentation" className="px-3 py-2 text-xs text-slate-500 dark:text-slate-400">
              {emptyText}
            </li>
          ) : (
            visible.map((o, index) => {
              const checked = value.includes(o.value);
              return (
                <li
                  key={o.value}
                  id={optionId(o.value)}
                  role="option"
                  aria-selected={checked}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => toggle(o.value)}
                  className={cn(
                    'flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm text-slate-900 dark:text-slate-100',
                    o === active && 'bg-slate-100 dark:bg-slate-800',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                      checked
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : 'border-slate-300 dark:border-slate-600',
                    )}
                  >
                    {checked && <Check className="h-3 w-3" />}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  {o.hint && (
                    <span className="shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {o.hint}
                    </span>
                  )}
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
