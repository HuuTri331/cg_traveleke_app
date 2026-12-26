import React from 'react';
import { AlertTriangle } from 'lucide-react';

/** Cảnh báo quản lý: giá phòng vừa đổi làm mức giảm của chương trình vượt ngưỡng cho phép. */
export function DiscountReviewNotice({
  warnings,
  action,
}: {
  warnings: string[];
  action?: React.ReactNode;
}) {
  if (warnings.length === 0) return null;
  return (
    <div
      role="alert"
      className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs sm:text-sm text-amber-900 dark:text-amber-200 flex items-start gap-2"
    >
      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0 space-y-1">
        {warnings.map((warning) => (
          <p key={warning}>{warning}</p>
        ))}
        {action}
      </div>
    </div>
  );
}
