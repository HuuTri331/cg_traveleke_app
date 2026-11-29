'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PaginationMeta } from '@/types/common';
import { cn } from '@/lib/utils';

export interface PaginationProps {
  meta: PaginationMeta;
  onPageChange: (page: number) => void;
}

export function Pagination({ meta, onPageChange }: PaginationProps) {
  const { page, perPage, total, totalPages } = meta;

  const startItem = total === 0 ? 0 : (page - 1) * perPage + 1;
  const endItem = Math.min(page * perPage, total);

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 5) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else if (page <= 3) {
      pages.push(1, 2, 3, 4, '...', totalPages);
    } else if (page >= totalPages - 2) {
      pages.push(1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
    } else {
      pages.push(1, '...', page - 1, page, page + 1, '...', totalPages);
    }
    return pages;
  };

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-200 px-5 py-3.5 dark:border-slate-800">
      <div className="text-xs text-slate-500 dark:text-slate-400 font-medium tabular-nums">
        Hiển thị <span className="font-semibold text-slate-900 dark:text-slate-100">{startItem}</span>–
        <span className="font-semibold text-slate-900 dark:text-slate-100">{endItem}</span> trên tổng{' '}
        <span className="font-semibold text-slate-900 dark:text-slate-100">{total}</span> bản ghi
      </div>

      <div className="flex items-center gap-1.5 tabular-nums">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Trang trước"
          className="flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-1">
          {getPageNumbers().map((p, index) =>
            typeof p === 'number' ? (
              <button
                type="button"
                key={index}
                onClick={() => onPageChange(p)}
                className={cn(
                  'flex h-8.5 min-w-8.5 items-center justify-center rounded-lg px-2.5 text-xs font-semibold transition-colors cursor-pointer',
                  p === page
                    ? 'bg-brand-600 text-white dark:bg-brand-500'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800',
                )}
              >
                {p}
              </button>
            ) : (
              <span
                key={index}
                className="flex h-8.5 w-7 items-center justify-center text-xs text-slate-400 dark:text-slate-600"
              >
                …
              </span>
            ),
          )}
        </div>

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages || totalPages === 0}
          aria-label="Trang tiếp theo"
          className="flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
