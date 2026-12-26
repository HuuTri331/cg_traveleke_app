'use client';

import React, { useState } from 'react';
import { AlertCircle, Lock } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { CampaignMutationPayload, PromotionCampaignItem } from '@/services/api/promotions.api';
import {
  addDays,
  BusyPeriod,
  findOverlap,
  formatDateVi,
  localToday,
  suggestPeriod,
} from './promotion-period';
import { validatePromotionName } from './room-rental-promotion-rules';

export type PromotionFormPayload = CampaignMutationPayload & { name: string; discountValue: number };

export interface PromotionFormProps {
  /** null = tạo mới */
  campaign: PromotionCampaignItem | null;
  hasStarted: boolean;
  /** Có giá trị khi chương trình đã khóa sửa */
  lockReason: string | null;
  /** Chỉ được sửa mức giảm, các phần khác giữ nguyên */
  discountEditOnly?: boolean;
  /** Cảnh báo mức giảm vượt ngưỡng do giá phòng đã đổi */
  discountReviewWarning?: string | null;
  /** Các khoảng ngày đã có chương trình cùng loại */
  busyPeriods: BusyPeriod[];
  /** Lưu thất bại thì ném lỗi, form sẽ hiển thị nội dung lỗi */
  onSubmit: (payload: PromotionFormPayload) => Promise<void>;
  onCancel: () => void;
}

export const inputCls =
  'w-full px-3 py-2 rounded-lg border bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/25 disabled:opacity-60 disabled:cursor-not-allowed';
export const labelCls = 'block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1';
export const borderCls = (hasError: boolean) =>
  hasError ? 'border-red-400 dark:border-red-700' : 'border-slate-300 dark:border-slate-700';

export function FieldError({ id, message }: { id: string; message: string | null }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">
      {message}
    </p>
  );
}

/** Phần chung của mọi chương trình: tên, ngày bắt đầu, ngày kết thúc và việc lưu form. */
export function usePromotionForm({
  campaign,
  hasStarted,
  lockReason,
  discountEditOnly = false,
  busyPeriods,
  onSubmit,
}: PromotionFormProps) {
  const isEdit = campaign !== null;
  const isLocked = lockReason !== null;
  const [name, setName] = useState(campaign?.name ?? '');
  const [period, setPeriod] = useState(() =>
    campaign
      ? { start: campaign.stayStartDate, end: addDays(campaign.stayEndExclusiveDate, -1) }
      : suggestPeriod(busyPeriods),
  );
  const [showAllErrors, setShowAllErrors] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const today = localToday();
  const mayChangeStart = !isEdit || !hasStarted;
  const { start, end } = period;
  const nameError = validatePromotionName(name);
  const startError = !start
    ? 'Vui lòng chọn ngày bắt đầu.'
    : mayChangeStart && start < today
      ? 'Ngày bắt đầu không được trước hôm nay.'
      : null;
  const endError = !end
    ? 'Vui lòng chọn ngày kết thúc.'
    : start && end < start
      ? 'Ngày kết thúc không được trước ngày bắt đầu.'
      : end < today
        ? 'Ngày kết thúc không được trước hôm nay.'
        : null;
  const overlap = isLocked || startError || endError ? null : findOverlap(busyPeriods, start, end);
  const overlapError = overlap
    ? `Trùng lịch với chương trình cùng loại "${overlap.name}" (${formatDateVi(overlap.start)} – ${formatDateVi(overlap.end)}). ${
        mayChangeStart
          ? `Hãy bắt đầu từ ${formatDateVi(addDays(overlap.end, 1))} trở đi, hoặc kết thúc trước ${formatDateVi(overlap.start)}.`
          : `Hãy kết thúc trước ${formatDateVi(overlap.start)}.`
      }`
    : null;

  const submit = async (
    hasFieldErrors: boolean,
    payload: Omit<PromotionFormPayload, 'name' | 'stayStartDate' | 'stayEndDate'>,
  ) => {
    if (isLocked || saving) return;
    setShowAllErrors(true);
    setSubmitError(null);
    const hasBasicsErrors = Boolean(nameError || startError || endError || overlapError);
    if (hasFieldErrors || (hasBasicsErrors && !discountEditOnly)) return;
    setSaving(true);
    try {
      await onSubmit(
        (discountEditOnly
          ? { discountType: payload.discountType, discountValue: payload.discountValue }
          : {
              ...payload,
              name: name.normalize('NFC').trim(),
              stayStartDate: mayChangeStart ? start : undefined,
              stayEndDate: end,
            }) as PromotionFormPayload,
      );
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Không thể lưu chương trình giảm giá.');
    } finally {
      setSaving(false);
    }
  };

  return {
    isEdit,
    isLocked,
    lockReason,
    saving,
    submitError,
    showAllErrors,
    submit,
    basics: {
      name,
      setName,
      start,
      end,
      setPeriod,
      today,
      mayChangeStart,
      // Ô còn trống chỉ báo lỗi sau khi bấm lưu; ô đã nhập sai thì báo ngay.
      nameError: name || showAllErrors ? nameError : null,
      startError,
      endError,
      overlapError,
    },
  };
}

type PromotionFormState = ReturnType<typeof usePromotionForm>;

export function PromotionBasicsFields({
  form,
  namePlaceholder,
  periodHint,
}: {
  form: PromotionFormState;
  namePlaceholder: string;
  periodHint: string;
}) {
  const b = form.basics;
  return (
    <>
      <div>
        <label htmlFor="promo-name" className={labelCls}>
          Tên chương trình
        </label>
        <input
          id="promo-name"
          type="text"
          maxLength={200}
          value={b.name}
          onChange={(e) => b.setName(e.target.value)}
          placeholder={namePlaceholder}
          aria-invalid={Boolean(b.nameError)}
          aria-describedby="promo-name-error"
          className={`${inputCls} ${borderCls(Boolean(b.nameError))}`}
        />
        <FieldError id="promo-name-error" message={b.nameError} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="promo-start" className={labelCls}>
            Ngày bắt đầu
          </label>
          <input
            id="promo-start"
            type="date"
            min={b.mayChangeStart ? b.today : undefined}
            disabled={!b.mayChangeStart}
            value={b.start}
            onChange={(e) => b.setPeriod((prev) => ({ ...prev, start: e.target.value }))}
            aria-invalid={Boolean(b.startError || b.overlapError)}
            aria-describedby="promo-start-error promo-period-error"
            className={`${inputCls} tabular-nums ${borderCls(Boolean(b.startError || b.overlapError))}`}
          />
          <FieldError id="promo-start-error" message={b.startError} />
        </div>
        <div>
          <label htmlFor="promo-end" className={labelCls}>
            Ngày kết thúc
          </label>
          <input
            id="promo-end"
            type="date"
            min={b.start > b.today ? b.start : b.today}
            value={b.end}
            onChange={(e) => b.setPeriod((prev) => ({ ...prev, end: e.target.value }))}
            aria-invalid={Boolean(b.endError || b.overlapError)}
            aria-describedby="promo-end-error promo-period-error"
            className={`${inputCls} tabular-nums ${borderCls(Boolean(b.endError || b.overlapError))}`}
          />
          <FieldError id="promo-end-error" message={b.endError} />
        </div>
        <div className="sm:col-span-2">
          <FieldError id="promo-period-error" message={b.overlapError} />
          <p className="text-xs text-slate-500 dark:text-slate-400">{periodHint}</p>
        </div>
      </div>
    </>
  );
}

export function PromotionLockNotice({ reason }: { reason: string | null }) {
  if (!reason) return null;
  return (
    <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-900 dark:text-red-200 flex items-start gap-2">
      <Lock className="w-4 h-4 shrink-0 mt-0.5" />
      <span>{reason}</span>
    </div>
  );
}

export function PromotionFormFooter({
  form,
  onCancel,
}: {
  form: PromotionFormState;
  onCancel: () => void;
}) {
  return (
    <>
      {form.submitError && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-200 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{form.submitError}</span>
        </div>
      )}
      <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
        <Button type="button" variant="outline" onClick={onCancel}>
          {form.isLocked ? 'Đóng' : 'Hủy'}
        </Button>
        {!form.isLocked && (
          <Button type="submit" isLoading={form.saving}>
            {form.isEdit ? 'Lưu thay đổi' : 'Tạo chương trình'}
          </Button>
        )}
      </div>
    </>
  );
}
