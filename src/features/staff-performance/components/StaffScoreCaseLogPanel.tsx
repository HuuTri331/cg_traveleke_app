'use client';

import React, { useMemo, useState } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import type { StaffScoreCaseLog, StaffScoreCriterion } from '@/services/api/analytics.api';
import { cn, formatCurrency } from '@/lib/utils';
import { STAFF_SCORE_CRITERIA_META } from '../staff-score-criteria';

const BOOKING_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Đã thanh toán, chờ xác nhận',
  CONFIRMED: 'Đã xác nhận, chờ nhận phòng',
  CHECKED_IN: 'Đang lưu trú',
  COMPLETED: 'Đã trả phòng',
  NO_SHOW: 'Khách chưa đến nhận phòng',
  CLOSED_NO_SHOW: 'Khách không đến',
};

function formatViDateTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export interface StaffScoreCaseLogPanelProps {
  logs: StaffScoreCaseLog[];
  /** Bật khi xem cả đội để biết ca nào của ai. */
  showStaffName?: boolean;
}

/** Nhật ký từng ca được cộng điểm, lọc được theo 4 tiêu chí. */
export function StaffScoreCaseLogPanel({
  logs,
  showStaffName = false,
}: StaffScoreCaseLogPanelProps) {
  const [criterion, setCriterion] = useState<StaffScoreCriterion | 'ALL'>('ALL');
  const visibleLogs = useMemo(
    () => (criterion === 'ALL' ? logs : logs.filter((log) => log.criterion === criterion)),
    [logs, criterion],
  );

  const filters: Array<{ id: StaffScoreCriterion | 'ALL'; label: string; count: number }> = [
    { id: 'ALL', label: 'Tất cả', count: logs.length },
    ...STAFF_SCORE_CRITERIA_META.map((meta) => ({
      id: meta.id,
      label: meta.shortLabel,
      count: logs.filter((log) => log.criterion === meta.id).length,
    })),
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Lọc ca theo tiêu chí">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={criterion === f.id}
            onClick={() => setCriterion(f.id)}
            className={cn(
              'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer tabular-nums',
              criterion === f.id
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300',
            )}
          >
            {f.label} ({f.count})
          </button>
        ))}
      </div>

      <div className="max-h-[420px] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 text-xs tabular-nums">
        {visibleLogs.length === 0 ? (
          <div className="p-6 text-center text-slate-500 dark:text-slate-400">
            Chưa có ca nào được cộng điểm trong kỳ này.
          </div>
        ) : (
          visibleLogs.map((log) => {
            const meta = STAFF_SCORE_CRITERIA_META.find((m) => m.id === log.criterion);
            return (
              <div
                key={`${log.criterion}-${log.staffUserId}-${log.bookingId}`}
                className="p-3.5 space-y-1.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={cn('rounded-md px-2 py-0.5 font-semibold', meta?.chipClass)}>
                      {meta?.shortLabel || log.criterion}
                    </span>
                    {showStaffName && (
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {log.staffName}
                      </span>
                    )}
                    <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                      #{log.bookingCode}
                    </span>
                    {log.ticketCodes.length > 0 && (
                      <span className="text-[11px] text-slate-500">({log.ticketCodes.join(', ')})</span>
                    )}
                    {log.allocatedRoomNumbers.length > 0 && (
                      <Badge variant="default" size="sm">
                        Phòng {log.allocatedRoomNumbers.join(', ')}
                      </Badge>
                    )}
                  </div>
                  <span className={cn('text-sm font-bold', meta?.textClass)}>+{log.points} điểm</span>
                </div>

                <p className="text-slate-700 dark:text-slate-200">
                  Khách: <strong>{log.customerName}</strong>
                  {log.roomSummary && ` • ${log.roomSummary}`} •{' '}
                  <strong>{formatCurrency(log.estimatedTotalVnd)}</strong>
                </p>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{formatViDateTime(log.occurredAt)}</span>
                  <span aria-hidden="true">•</span>
                  <span>{BOOKING_STATUS_LABELS[log.bookingStatus] || log.bookingStatus}</span>
                  <span aria-hidden="true">•</span>
                  <span>{log.actions.join('; ')}</span>
                  {log.isSubstitute && log.initialConsultantStaffName && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 font-medium text-indigo-700 dark:text-indigo-300">
                      <ArrowRightLeft className="h-3 w-3" />
                      Khách do {log.initialConsultantStaffName} tư vấn ban đầu
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
