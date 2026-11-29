'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Star, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import {
  guestStaffReviewsApi,
  EligibleReviewTarget,
  ReviewStage,
} from '@/services/api/guest-staff-reviews.api';

interface StaffRatingFormProps {
  bookingId: string | number;
  onSuccess?: () => void;
}

const STAGE_LABELS: Record<ReviewStage, string> = {
  PRE_ARRIVAL: 'Chăm sóc trước nhận phòng',
  CHECK_IN: 'Đón tiếp & làm thủ tục nhận phòng',
  IN_STAY: 'Phục vụ dịch vụ trong kỳ lưu trú',
  CHECK_OUT: 'Thủ tục trả phòng & tiễn khách',
};

function extractReviewError(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybe = err as { response?: { data?: { message?: string | string[] } }; message?: string };
    const msg = maybe.response?.data?.message;
    if (Array.isArray(msg) && msg.length > 0) return msg.join(', ');
    if (typeof msg === 'string' && msg.trim()) return msg;
    if (typeof maybe.message === 'string' && maybe.message.trim()) return maybe.message;
  }
  return fallback;
}

export function StaffRatingForm({ bookingId, onSuccess }: StaffRatingFormProps) {
  const [targets, setTargets] = useState<EligibleReviewTarget[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTarget, setSelectedTarget] = useState<EligibleReviewTarget | null>(null);
  const [stars, setStars] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchTargets = useCallback(async () => {
    try {
      setLoading(true);
      const res = await guestStaffReviewsApi.getEligibleTargets(bookingId);
      setTargets(res);
      const firstUnreviewed = res.find((t) => !t.alreadyReviewed);
      if (firstUnreviewed) {
        setSelectedTarget(firstUnreviewed);
      } else if (res.length > 0) {
        setSelectedTarget(res[0]);
      }
    } catch (err: unknown) {
      setErrorMsg(extractReviewError(err, 'Không thể tải danh sách nhân viên phục vụ'));
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    void Promise.resolve().then(fetchTargets);
  }, [fetchTargets]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTarget) return;

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      await guestStaffReviewsApi.submitReview({
        bookingId: String(bookingId),
        staffUserId: selectedTarget.staffUserId,
        stage: selectedTarget.stage,
        stars,
        comment: comment.trim() || undefined,
      });

      setSuccessMsg('Cảm ơn quý khách đã gửi đánh giá chất lượng phục vụ.');
      setComment('');
      await fetchTargets();
      onSuccess?.();
    } catch (err: unknown) {
      setErrorMsg(extractReviewError(err, 'Không thể gửi đánh giá'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-4 space-y-3">
        <div className="h-4 w-48 rounded lux-shimmer" />
        <div className="h-14 w-full rounded-xl lux-shimmer" />
        <div className="h-14 w-full rounded-xl lux-shimmer" />
      </div>
    );
  }

  if (targets.length === 0) {
    return (
      <div className="p-5 bg-[#1E4752]/[0.03] dark:bg-slate-900 border border-[#1E4752]/12 dark:border-slate-800 rounded-xl text-sm text-[#1E4752]/75 dark:text-slate-300 text-center">
        Chưa có dữ liệu nhân sự được phân công phục vụ cho đơn đặt phòng này.
      </div>
    );
  }

  return (
    <div className="p-5 bg-white dark:bg-slate-900 border border-[#1E4752]/12 dark:border-slate-800 rounded-xl space-y-4">
      <div className="border-b border-[#1E4752]/10 dark:border-slate-800 pb-3">
        <h3 className="text-base font-bold text-[#1E4752] dark:text-slate-100">
          Đánh giá chất lượng phục vụ nhân viên
        </h3>
        <p className="text-xs text-[#1E4752]/70 dark:text-slate-400 mt-0.5">
          Ý kiến của quý khách giúp đội ngũ khách sạn không ngừng nâng cao chất lượng đón tiếp.
        </p>
      </div>

      {successMsg && (
        <div className="flex items-center gap-2 p-3 text-xs sm:text-sm text-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-200 rounded-xl border border-emerald-200 dark:border-emerald-800">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 p-3 text-xs sm:text-sm text-red-800 bg-red-50 dark:bg-red-950/40 dark:text-red-200 rounded-xl border border-red-200 dark:border-red-800">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-[#1E4752]/80 dark:text-slate-300 mb-2">
          Chọn giai đoạn phục vụ
        </label>
        <div className="space-y-2">
          {targets.map((t) => {
            const isSelected =
              selectedTarget?.stage === t.stage && selectedTarget?.staffUserId === t.staffUserId;
            const targetWithName = t as EligibleReviewTarget & { staffFullName?: string; staffName?: string };
            const staffLabel =
              targetWithName.staffFullName ||
              targetWithName.staffName ||
              `Nhân viên phụ trách (Mã NV ${t.staffUserId})`;

            return (
              <button
                key={`${t.staffUserId}_${t.stage}`}
                type="button"
                onClick={() => setSelectedTarget(t)}
                className={`w-full flex items-center justify-between p-3 rounded-xl border text-left text-sm transition-all cursor-pointer ${
                  isSelected
                    ? 'border-[#1E4752] bg-[#1E4752]/[0.04] dark:border-brand-400 dark:bg-slate-800 ring-1 ring-[#1E4752] dark:ring-brand-400'
                    : 'border-[#1E4752]/15 dark:border-slate-800 hover:border-[#1E4752]/35'
                }`}
              >
                <div>
                  <div className="font-semibold text-[#1E4752] dark:text-slate-100">
                    {STAGE_LABELS[t.stage]}
                  </div>
                  <div className="tabular-nums text-xs text-[#1E4752]/65 dark:text-slate-400 mt-0.5">
                    {staffLabel}
                  </div>
                </div>
                {t.alreadyReviewed ? (
                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300 px-2.5 py-1 rounded-full border border-emerald-200 dark:border-emerald-800">
                    Đã đánh giá
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-[#1E4752] bg-[#E8A700]/20 px-2.5 py-1 rounded-full">
                    Chờ đánh giá
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {selectedTarget && !selectedTarget.alreadyReviewed && (
        <form onSubmit={handleSubmit} className="space-y-4 pt-3 border-t border-[#1E4752]/10 dark:border-slate-800">
          <div>
            <label className="tabular-nums block text-xs font-semibold text-[#1E4752]/80 dark:text-slate-300 mb-2">
              Mức độ hài lòng ({stars} / 5 sao)
            </label>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((starVal) => (
                <button
                  key={starVal}
                  type="button"
                  onClick={() => setStars(starVal)}
                  aria-label={`${starVal} sao`}
                  className="p-1 hover:scale-110 transition-transform focus:outline-none cursor-pointer"
                >
                  <Star
                    className={`w-7 h-7 ${
                      starVal <= stars ? 'fill-[#E8A700] text-[#E8A700]' : 'text-slate-300 dark:text-slate-700'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1E4752]/80 dark:text-slate-300 mb-1">
              Nhận xét chi tiết (tùy chọn)
            </label>
            <Textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Chia sẻ trải nghiệm của bạn về thái độ phục vụ, tốc độ hỗ trợ của nhân viên..."
              rows={3}
            />
          </div>

          <Button type="submit" disabled={submitting} className="w-full">
            {submitting ? 'Đang gửi đánh giá...' : 'Gửi đánh giá nhân viên'}
          </Button>
        </form>
      )}
    </div>
  );
}
