'use client';

import React, { useState } from 'react';
import { Clock, AlertCircle } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import {
  bookingCoverageApi,
  CoverageTaskType,
} from '@/services/api/booking-coverage.api';

interface TemporaryCoverageDialogProps {
  isOpen: boolean;
  onClose: () => void;
  bookingId: string | number;
  hotelId: string | number;
  availableStaffList: Array<{ id: string | number; fullName: string; role?: string }>;
  onSuccess: () => void;
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybeErr = err as { response?: { data?: { message?: string } }; message?: string };
    if (typeof maybeErr.response?.data?.message === 'string' && maybeErr.response.data.message.trim()) {
      return maybeErr.response.data.message;
    }
    if (typeof maybeErr.message === 'string' && maybeErr.message.trim()) {
      return maybeErr.message;
    }
  }
  return fallback;
}

export function TemporaryCoverageDialog({
  isOpen,
  onClose,
  bookingId,
  availableStaffList,
  onSuccess,
}: TemporaryCoverageDialogProps) {
  const [delegateStaffId, setDelegateStaffId] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(120);
  const [taskType, setTaskType] = useState<CoverageTaskType>('CHECK_IN');
  const [reason, setReason] = useState('');
  const [commandId] = useState(() => `cov_${bookingId}_${Date.now()}`);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!delegateStaffId) {
      setErrorMsg('Vui lòng chọn nhân viên nhận ủy quyền hỗ trợ.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const now = new Date();
    const endAt = new Date(now.getTime() + durationMinutes * 60 * 1000);
    // Never silently add CHECK_IN when the manager selects a service scope.
    const allowedTaskTypes: CoverageTaskType[] = [taskType];

    try {
      await bookingCoverageApi.createTemporary(bookingId, {
        delegateStaffUserId: delegateStaffId,
        startAt: now.toISOString(),
        endAt: endAt.toISOString(),
        allowedTaskTypes,
        reason: reason.trim() || 'Hỗ trợ nghiệp vụ tạm thời theo khoảng thời gian',
        commandId,
      });
      onSuccess();
      onClose();
    } catch (err: unknown) {
      setErrorMsg(extractErrorMessage(err, 'Không thể thiết lập ủy quyền hỗ trợ tạm thời.'));
    } finally {
      setSubmitting(false);
    }
  };

  const controlClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Ủy Quyền Hỗ Trợ Tạm Thời" maxWidth="lg">
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {errorMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/30 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="rounded-lg border border-brand-200/70 bg-brand-50/60 p-3 text-xs text-slate-700 dark:border-brand-800/50 dark:bg-brand-950/30 dark:text-slate-300">
          <p className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
            Quy định ủy quyền hỗ trợ tạm thời:
          </p>
          <ul className="list-disc list-inside space-y-0.5 text-[11px]">
            <li>Thời lượng ủy quyền từ 15 phút đến tối đa 24 giờ.</li>
            <li>Nhân viên nhận hỗ trợ không nằm trong khung giờ nghỉ phép hoặc đi muộn đã duyệt.</li>
            <li>Khi hết hạn, quyền thao tác tự động thu hồi về người phụ trách chính.</li>
          </ul>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Chọn nhân sự hỗ trợ <span className="text-rose-500">*</span>
          </label>
          <select
            value={delegateStaffId}
            onChange={(e) => setDelegateStaffId(e.target.value)}
            required
            className={controlClass}
          >
            <option value="">-- Chọn nhân viên trong khách sạn --</option>
            {availableStaffList.map((st) => (
              <option key={st.id} value={st.id}>
                {st.fullName} {st.role ? `(${st.role})` : ''} · #{st.id}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Thời lượng ủy quyền
          </label>
          <div className="grid grid-cols-4 gap-2">
            {[
              { label: '30 phút', mins: 30 },
              { label: '1 giờ', mins: 60 },
              { label: '2 giờ', mins: 120 },
              { label: '4 giờ', mins: 240 },
            ].map((preset) => (
              <button
                key={preset.mins}
                type="button"
                onClick={() => setDurationMinutes(preset.mins)}
                className={`py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer tabular-nums ${
                  durationMinutes === preset.mins
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700 dark:hover:bg-slate-800'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Clock className="h-3.5 w-3.5" />
            <span>Thời lượng tùy chỉnh (phút, tối đa 1440):</span>
            <input
              type="number"
              min={15}
              max={1440}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-mono tabular-nums text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Phạm vi công việc được ủy quyền
          </label>
          <select
            value={taskType}
            onChange={(e) => setTaskType(e.target.value as CoverageTaskType)}
            className={controlClass}
          >
            <option value="ALL_SERVICE_TASKS">Toàn bộ tác vụ phục vụ lưu trú</option>
            <option value="CHECK_IN">Chỉ hỗ trợ đón tiếp & nhận phòng</option>
            <option value="CHECK_OUT">Chỉ hỗ trợ làm thủ tục trả phòng</option>
            <option value="SERVICE_RESPONSE">Chỉ hỗ trợ xử lý yêu cầu dịch vụ</option>
            <option value="COMPLAINT_HANDLE">Chỉ hỗ trợ giải quyết phản ánh</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Lý do ủy quyền
          </label>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ví dụ: Đang đón đoàn khách lớn tại sảnh, nhờ đồng nghiệp hỗ trợ nhận phòng..."
            rows={2}
          />
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={submitting}>
            Hủy
          </Button>
          <Button type="submit" size="sm" isLoading={submitting} disabled={submitting}>
            Kích hoạt ủy quyền
          </Button>
        </div>
      </form>
    </Modal>
  );
}
