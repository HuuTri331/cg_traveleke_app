'use client';

import React, { useState, useEffect } from 'react';
import { AlertTriangle, AlertCircle } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { bookingCoverageApi, TaskHandoverDecisionPayload } from '@/services/api/booking-coverage.api';
import { guestWorkApi, GuestWorkTaskItem } from '@/services/api/guest-work.api';
import {
  translateRoleVi,
  translateWorkTaskStatusVi,
} from '@/utils/status-labels-vi';

interface PermanentTransferDialogProps {
  isOpen: boolean;
  onClose: () => void;
  bookingId: string | number;
  currentHandlerId?: string | number | null;
  expectedAssignmentVersion?: number;
  availableStaffList: Array<{ id: string | number; fullName: string; role?: string }>;
  onSuccess: () => void;
}

const REASON_CODE_OPTIONS = [
  { value: 'EMPLOYMENT_ENDED', label: 'Nhân sự nghỉ việc / rời biên chế khách sạn' },
  { value: 'ROLE_CHANGED', label: 'Nhân sự chuyển bộ phận / đổi vai trò' },
  { value: 'ADMIN_OVERRIDE', label: 'Điều chuyển bởi quản trị viên' },
];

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

export function PermanentTransferDialog({
  isOpen,
  onClose,
  bookingId,
  currentHandlerId,
  expectedAssignmentVersion,
  availableStaffList,
  onSuccess,
}: PermanentTransferDialogProps) {
  const [toStaffUserId, setToStaffUserId] = useState('');
  const [reasonCode, setReasonCode] = useState('EMPLOYMENT_ENDED');
  const [reason, setReason] = useState('');
  const [commandId] = useState(() => `trans_${bookingId}_${Date.now()}`);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [openTasks, setOpenTasks] = useState<GuestWorkTaskItem[]>([]);
  const [taskDecisionsMap, setTaskDecisionsMap] = useState<
    Record<string, { action: 'HANDOVER' | 'CONTINUE'; leaseUntil: string; reason: string }>
  >({});

  useEffect(() => {
    if (!isOpen || !bookingId) return;
    let mounted = true;
    guestWorkApi
      .getTasksForBooking(bookingId)
      .then((tasks) => {
        if (!mounted) return;
        const inProgress = (Array.isArray(tasks) ? tasks : []).filter((t) =>
          ['ACCEPTED', 'IN_PROGRESS'].includes(t.status),
        );
        setOpenTasks(inProgress);
        const defaults: Record<
          string,
          { action: 'HANDOVER' | 'CONTINUE'; leaseUntil: string; reason: string }
        > = {};
        const defaultLease = new Date(Date.now() + 2 * 3600 * 1000).toISOString().slice(0, 16);
        for (const t of inProgress) {
          defaults[String(t.id)] = {
            action: 'HANDOVER',
            leaseUntil: defaultLease,
            reason: 'Bàn giao sang người phụ trách mới khi chuyển chủ đơn',
          };
        }
        setTaskDecisionsMap(defaults);
      })
      .catch(() => {
        if (mounted) setOpenTasks([]);
      });
    return () => {
      mounted = false;
    };
  }, [isOpen, bookingId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toStaffUserId) {
      setErrorMsg('Vui lòng chọn nhân viên tiếp nhận trách nhiệm chính.');
      return;
    }
    if (!reasonCode) {
      setErrorMsg('Vui lòng chọn phân loại lý do bàn giao.');
      return;
    }
    if (!reason.trim()) {
      setErrorMsg('Bắt buộc nhập lý do bàn giao trách nhiệm chính.');
      return;
    }

    const taskDecisions: TaskHandoverDecisionPayload[] = [];
    for (const t of openTasks) {
      const dec = taskDecisionsMap[String(t.id)];
      if (!dec || !dec.reason.trim()) {
        setErrorMsg(`Vui lòng nhập phương án xử lý và lý do cho nhiệm vụ đang mở #${t.id}.`);
        return;
      }
      taskDecisions.push({
        taskId: String(t.id),
        action: dec.action,
        leaseUntil:
          dec.action === 'CONTINUE' && dec.leaseUntil
            ? new Date(dec.leaseUntil).toISOString()
            : undefined,
        reason: dec.reason.trim(),
      });
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      await bookingCoverageApi.permanentTransfer(bookingId, {
        toStaffUserId,
        reasonCode,
        reason: reason.trim(),
        expectedAssignmentVersion,
        commandId,
        taskDecisions: taskDecisions.length > 0 ? taskDecisions : undefined,
      });
      onSuccess();
      onClose();
    } catch (err: unknown) {
      setErrorMsg(extractErrorMessage(err, 'Không thể bàn giao trách nhiệm chính đơn đặt phòng.'));
    } finally {
      setSubmitting(false);
    }
  };

  const controlClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Bàn Giao Trách Nhiệm Chính Đơn Đặt Phòng"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {errorMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/30 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
          <div className="flex items-center gap-1.5 font-semibold mb-1">
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>Lưu ý khi chuyển giao người phụ trách chính:</span>
          </div>
          <p className="text-[11px] leading-relaxed">
            Thao tác này cập nhật chủ sở hữu chính thức của đơn đặt phòng và kết thúc các ủy quyền tạm thời
            đang mở. Lịch sử phục vụ cùng chỉ số KPI trước đó của nhân sự cũ vẫn được bảo lưu nguyên vẹn.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Nhân sự tiếp nhận phụ trách chính <span className="text-rose-500">*</span>
          </label>
          <select
            value={toStaffUserId}
            onChange={(e) => setToStaffUserId(e.target.value)}
            required
            className={controlClass}
          >
            <option value="">-- Chọn nhân sự tiếp quản --</option>
            {availableStaffList
              .filter((st) => String(st.id) !== String(currentHandlerId))
              .map((st) => (
                <option key={st.id} value={st.id}>
                  {st.fullName} {st.role ? `(${translateRoleVi(st.role)})` : ''} · #{st.id}
                </option>
              ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Phân loại lý do bàn giao <span className="text-rose-500">*</span>
          </label>
          <select
            value={reasonCode}
            onChange={(e) => setReasonCode(e.target.value)}
            required
            className={controlClass}
          >
            {REASON_CODE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Lý do bàn giao chi tiết <span className="text-rose-500">*</span>
          </label>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            placeholder="Ví dụ: Nhân sự chuyển bộ phận công tác hoặc điều phối lại khối lượng trực ca..."
            rows={3}
          />
        </div>

        {openTasks.length > 0 && (
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              Phương án xử lý {openTasks.length} nhiệm vụ đang thực hiện:
            </p>
            {openTasks.map((t) => {
              const dec = taskDecisionsMap[String(t.id)] || {
                action: 'HANDOVER' as const,
                leaseUntil: '',
                reason: '',
              };
              return (
                <div
                  key={t.id}
                  className="rounded-lg border border-slate-200 bg-white p-3 space-y-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <div className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                    #{t.id} — {t.title || 'Nhiệm vụ phục vụ'} (
                    {translateWorkTaskStatusVi(t.status)})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={dec.action}
                      onChange={(e) =>
                        setTaskDecisionsMap((prev) => ({
                          ...prev,
                          [String(t.id)]: {
                            ...dec,
                            action: e.target.value as 'HANDOVER' | 'CONTINUE',
                          },
                        }))
                      }
                      className={controlClass}
                    >
                      <option value="HANDOVER">Bàn giao sang người phụ trách mới</option>
                      <option value="CONTINUE">Người đang làm tiếp tục hoàn tất</option>
                    </select>
                    {dec.action === 'CONTINUE' && (
                      <input
                        type="datetime-local"
                        value={dec.leaseUntil}
                        onChange={(e) =>
                          setTaskDecisionsMap((prev) => ({
                            ...prev,
                            [String(t.id)]: { ...dec, leaseUntil: e.target.value },
                          }))
                        }
                        className={`${controlClass} tabular-nums`}
                      />
                    )}
                  </div>
                  <input
                    type="text"
                    value={dec.reason}
                    onChange={(e) =>
                      setTaskDecisionsMap((prev) => ({
                        ...prev,
                        [String(t.id)]: { ...dec, reason: e.target.value },
                      }))
                    }
                    placeholder="Ghi chú xử lý nhiệm vụ này..."
                    className={controlClass}
                  />
                </div>
              );
            })}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={submitting}>
            Hủy
          </Button>
          <Button type="submit" size="sm" isLoading={submitting} disabled={submitting}>
            Xác nhận bàn giao
          </Button>
        </div>
      </form>
    </Modal>
  );
}
