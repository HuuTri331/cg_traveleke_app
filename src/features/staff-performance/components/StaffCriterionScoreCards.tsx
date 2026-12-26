import React from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import type { StaffScoreSummary } from '@/services/api/analytics.api';
import { cn } from '@/lib/utils';
import { STAFF_SCORE_CRITERIA_META } from '../staff-score-criteria';

export interface StaffCriterionScoreCardsProps {
  score: StaffScoreSummary | undefined;
  /** Truyền vào khi muốn so sánh với tháng liền trước. */
  previousScore?: StaffScoreSummary;
  loading?: boolean;
}

/** 4 thẻ điểm, mỗi thẻ là một tiêu chí: số ca × điểm mỗi ca. */
export function StaffCriterionScoreCards({
  score,
  previousScore,
  loading = false,
}: StaffCriterionScoreCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums">
      {STAFF_SCORE_CRITERIA_META.map((meta) => {
        const Icon = meta.icon;
        const item = score?.criteria.find((c) => c.criterion === meta.id);
        const previous = previousScore?.criteria.find((c) => c.criterion === meta.id);
        const cases = item?.casesCount ?? 0;
        const delta = previous ? cases - previous.casesCount : 0;
        return (
          <div key={meta.id} className={cn('rounded-xl border p-4', meta.cardClass)}>
            <div className="flex items-start justify-between gap-2">
              <span
                className={cn('inline-flex items-start gap-1.5 text-xs font-semibold', meta.textClass)}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {meta.label}
              </span>
              {delta !== 0 && !loading && (
                <span
                  className={cn(
                    'inline-flex shrink-0 items-center text-xs font-bold',
                    delta > 0 ? 'text-emerald-600' : 'text-rose-600',
                  )}
                >
                  {delta > 0 ? (
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  ) : (
                    <ArrowDownRight className="h-3.5 w-3.5" />
                  )}
                  {Math.abs(delta)} ca
                </span>
              )}
            </div>
            {loading ? (
              <div className="mt-2 h-8 w-24 rounded ops-skeleton" />
            ) : (
              <div className={cn('mt-2 text-2xl font-bold', meta.textClass)}>
                {item?.points ?? 0} <span className="text-xs font-semibold text-slate-500">điểm</span>
              </div>
            )}
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {cases} ca × {item?.pointsPerCase ?? 0} điểm
              {previous && ` • Tháng trước: ${previous.casesCount} ca`}
            </p>
          </div>
        );
      })}
    </div>
  );
}
