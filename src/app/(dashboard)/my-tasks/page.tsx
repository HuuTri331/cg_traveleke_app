'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Play,
  CheckCircle,
  FileCheck,
  RefreshCw,
} from 'lucide-react';
import {
  guestWorkApi,
  GuestWorkTaskItem,
  WorkTaskStatus,
  WorkTaskPriority,
  WorkTaskType,
} from '@/services/api/guest-work.api';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Textarea } from '@/components/ui/Textarea';

type OfflineChannel = 'PHONE' | 'FRONT_DESK' | 'OFFLINE_OTHER';

function extractErrMsg(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybe = err as { response?: { data?: { message?: string | string[] } }; message?: string };
    const msg = maybe.response?.data?.message;
    if (Array.isArray(msg) && msg.length > 0) return msg.join(', ');
    if (typeof msg === 'string' && msg.trim()) return msg;
    if (typeof maybe.message === 'string' && maybe.message.trim()) return maybe.message;
  }
  return fallback;
}

export default function MyTasksPage() {
  const [tasks, setTasks] = useState<GuestWorkTaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Modal hoàn tất nhiệm vụ kèm minh chứng
  const [completeModalTask, setCompleteModalTask] = useState<GuestWorkTaskItem | null>(null);
  const [evidenceNote, setEvidenceNote] = useState('');

  // Modal ghi nhận nhật ký công việc ngoài hệ thống (Điện thoại / Quầy)
  const [offlineModalOpen, setOfflineModalOpen] = useState(false);
  const [offlineBookingId, setOfflineBookingId] = useState('');
  const [offlineType, setOfflineType] = useState<WorkTaskType>('PRE_ARRIVAL_CONTACT');
  const [offlineChannel, setOfflineChannel] = useState<OfflineChannel>('PHONE');
  const [offlineClaimedAt, setOfflineClaimedAt] = useState('');
  const [offlineSummary, setOfflineSummary] = useState('');
  const [offlineEvidence, setOfflineEvidence] = useState('');
  const [submittingOffline, setSubmittingOffline] = useState(false);

  const fetchTasks = useCallback(async () => {
    try {
      setLoading(true);
      const statusParam = filterStatus === 'ALL' ? undefined : (filterStatus as WorkTaskStatus);
      const res = await guestWorkApi.getMyTasks(statusParam);
      setTasks(res);
    } catch (err: unknown) {
      setActionError(extractErrMsg(err, 'Không thể tải danh sách nhiệm vụ'));
    } finally {
      setLoading(false);
    }
  }, [filterStatus]);

  useEffect(() => {
    void Promise.resolve().then(fetchTasks);
  }, [fetchTasks]);

  const handleSubmitOfflineLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offlineBookingId.trim() || !offlineClaimedAt || !offlineSummary.trim()) {
      setActionError('Vui lòng nhập đầy đủ mã đơn đặt phòng, thời điểm xảy ra và nội dung sự việc.');
      return;
    }
    try {
      setSubmittingOffline(true);
      setActionError(null);
      await guestWorkApi.createOfflineLog({
        bookingId: offlineBookingId.trim(),
        type: offlineType,
        channel: offlineChannel,
        claimedOccurredAt: new Date(offlineClaimedAt).toISOString(),
        summary: offlineSummary.trim(),
        evidenceRef: offlineEvidence.trim() || undefined,
      });
      setOfflineModalOpen(false);
      setOfflineBookingId('');
      setOfflineSummary('');
      setOfflineEvidence('');
      setActionSuccess(
        'Đã ghi nhận nhật ký công việc ngoài hệ thống (tách biệt thời điểm tự khai và thời điểm máy chủ ghi nhận).',
      );
      await fetchTasks();
    } catch (err: unknown) {
      setActionError(extractErrMsg(err, 'Không thể lưu nhật ký công việc ngoài hệ thống.'));
    } finally {
      setSubmittingOffline(false);
    }
  };

  const handleAccept = async (task: GuestWorkTaskItem) => {
    setActionLoading(task.id);
    setActionError(null);
    setActionSuccess(null);
    try {
      await guestWorkApi.acceptTask(task.id, {
        expectedVersion: task.version,
        commandId: `accept_${task.id}_v${task.version}`,
      });
      setActionSuccess(`Đã tiếp nhận nhiệm vụ #${task.id}`);
      await fetchTasks();
    } catch (err: unknown) {
      setActionError(extractErrMsg(err, 'Không thể tiếp nhận nhiệm vụ'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleStart = async (task: GuestWorkTaskItem) => {
    setActionLoading(task.id);
    setActionError(null);
    setActionSuccess(null);
    try {
      await guestWorkApi.startTask(task.id, {
        expectedVersion: task.version,
        commandId: `start_${task.id}_v${task.version}`,
      });
      setActionSuccess(`Bắt đầu thực hiện nhiệm vụ #${task.id}`);
      await fetchTasks();
    } catch (err: unknown) {
      setActionError(extractErrMsg(err, 'Không thể bắt đầu nhiệm vụ'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleConfirmComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeModalTask) return;
    setActionLoading(completeModalTask.id);
    setActionError(null);
    setActionSuccess(null);
    try {
      await guestWorkApi.completeTask(completeModalTask.id, {
        evidenceRef: evidenceNote.trim() || 'Hoàn tất trên Dashboard',
        expectedVersion: completeModalTask.version,
        commandId: `complete_${completeModalTask.id}_v${completeModalTask.version}`,
      });
      setActionSuccess(`Nhiệm vụ #${completeModalTask.id} đã được đánh dấu hoàn thành`);
      setCompleteModalTask(null);
      setEvidenceNote('');
      await fetchTasks();
    } catch (err: unknown) {
      setActionError(extractErrMsg(err, 'Không thể hoàn tất nhiệm vụ'));
    } finally {
      setActionLoading(null);
    }
  };

  const getPriorityBadge = (priority: WorkTaskPriority) => {
    switch (priority) {
      case 'URGENT':
        return <Badge variant="danger" size="sm">Khẩn cấp</Badge>;
      case 'HIGH':
        return <Badge variant="warning" size="sm">Cao</Badge>;
      case 'NORMAL':
        return <Badge variant="info" size="sm">Bình thường</Badge>;
      default:
        return <Badge variant="default" size="sm">Thấp</Badge>;
    }
  };

  const getStatusBadge = (status: WorkTaskStatus) => {
    switch (status) {
      case 'CREATED':
        return <Badge variant="default" size="sm">Mới tạo</Badge>;
      case 'ASSIGNED':
        return <Badge variant="brand" size="sm">Được phân công</Badge>;
      case 'ACCEPTED':
        return <Badge variant="info" size="sm">Đã nhận việc</Badge>;
      case 'IN_PROGRESS':
        return <Badge variant="warning" size="sm">Đang thực hiện</Badge>;
      case 'COMPLETED':
        return <Badge variant="success" size="sm">Chờ nghiệm thu</Badge>;
      case 'VERIFIED':
        return <Badge variant="success" size="sm" dot>Đã nghiệm thu</Badge>;
      default:
        return <Badge variant="danger" size="sm">{status}</Badge>;
    }
  };

  const fieldCls =
    'w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/25';

  return (
    <div className="space-y-6">
      <Breadcrumb
        pageTitle="Nhiệm vụ phục vụ của tôi"
        description="Điều phối và theo dõi các nhiệm vụ phục vụ khách lưu trú, cam kết thời hạn SLA và minh chứng nghiệm thu."
        actions={
          <>
            <Button
              size="sm"
              onClick={() => setOfflineModalOpen(true)}
              leftIcon={<FileCheck className="w-4 h-4" />}
            >
              Ghi nhận việc tại quầy / điện thoại
            </Button>
            <Button
              size="sm"
              onClick={fetchTasks}
              variant="outline"
              disabled={loading}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            >
              Làm mới
            </Button>
          </>
        }
      />

      {actionSuccess && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs sm:text-sm rounded-xl">
          {actionSuccess}
        </div>
      )}

      {actionError && (
        <div className="p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs sm:text-sm rounded-xl">
          {actionError}
        </div>
      )}

      {/* Bộ lọc trạng thái */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { label: 'Tất cả', value: 'ALL' },
          { label: 'Cần nhận việc', value: 'ASSIGNED' },
          { label: 'Đang thực hiện', value: 'IN_PROGRESS' },
          { label: 'Chờ nghiệm thu', value: 'COMPLETED' },
          { label: 'Đã nghiệm thu', value: 'VERIFIED' },
        ].map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setFilterStatus(tab.value)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              filterStatus === tab.value
                ? 'bg-brand-600 text-white shadow-2xs'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Danh sách nhiệm vụ */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="h-5 w-28 rounded ops-skeleton" />
              <div className="h-5 w-3/4 rounded ops-skeleton" />
              <div className="h-14 w-full rounded-lg ops-skeleton" />
            </div>
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl">
          <p className="text-sm text-slate-700 dark:text-slate-200 font-semibold">
            Hiện tại bạn không có nhiệm vụ nào trong danh sách này.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Các yêu cầu từ khách lưu trú sẽ tự động được gán theo lượt phân công.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tasks.map((task) => {
            const isAssigned = task.status === 'ASSIGNED';
            const isAccepted = task.status === 'ACCEPTED';
            const isInProgress = task.status === 'IN_PROGRESS';
            const isCompleted = task.status === 'COMPLETED';

            const now = new Date();
            const resDue = task.responseSlaDueAt ? new Date(task.responseSlaDueAt) : null;
            const isResponseLate = resDue && now > resDue && !task.firstResponseAt;

            return (
              <div
                key={task.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-colors flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono tabular-nums text-xs font-semibold text-slate-500 dark:text-slate-400">
                      #{task.id}
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      {getPriorityBadge(task.priority)}
                      {getStatusBadge(task.status)}
                    </div>
                  </div>

                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
                      {task.title || `Nhiệm vụ: ${task.type}`}
                    </h3>
                    {task.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                        {task.description}
                      </p>
                    )}
                  </div>

                  <div className="tabular-nums pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
                    <div className="flex justify-between">
                      <span>Đơn đặt phòng:</span>
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        #{task.bookingId}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Phụ trách:</span>
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {task.assignedStaffId ? `NV #${task.assignedStaffId}` : 'Chưa gán'}
                        {task.activeExecutorId && task.activeExecutorId !== task.assignedStaffId
                          ? ` • Hỗ trợ: NV #${task.activeExecutorId}`
                          : ''}
                      </span>
                    </div>
                    {task.responseSlaDueAt && (
                      <div className="flex justify-between items-center">
                        <span>Hạn phản hồi (SLA):</span>
                        <span
                          className={`font-semibold ${
                            isResponseLate
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {new Date(task.responseSlaDueAt).toLocaleTimeString('vi-VN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                  {isAssigned && (
                    <Button
                      size="sm"
                      onClick={() => handleAccept(task)}
                      isLoading={actionLoading === task.id}
                    >
                      Nhận việc
                    </Button>
                  )}

                  {isAccepted && (
                    <Button
                      size="sm"
                      variant="warning"
                      leftIcon={<Play className="w-3.5 h-3.5" />}
                      onClick={() => handleStart(task)}
                      isLoading={actionLoading === task.id}
                    >
                      Bắt đầu làm
                    </Button>
                  )}

                  {isInProgress && (
                    <Button
                      size="sm"
                      variant="success"
                      leftIcon={<CheckCircle className="w-3.5 h-3.5" />}
                      onClick={() => {
                        setCompleteModalTask(task);
                        setEvidenceNote('');
                      }}
                      disabled={actionLoading === task.id}
                    >
                      Báo hoàn tất
                    </Button>
                  )}

                  {isCompleted && (
                    <span className="text-xs text-slate-500 dark:text-slate-400 italic">
                      Đang chờ quản lý nghiệm thu
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Báo Hoàn Tất Nhiệm Vụ */}
      <Modal
        isOpen={Boolean(completeModalTask)}
        onClose={() => setCompleteModalTask(null)}
        title={`Báo hoàn tất nhiệm vụ #${completeModalTask?.id || ''}`}
        subtitle="Nhập ghi chú hoặc mã minh chứng để quản lý đối chiếu nghiệm thu."
        maxWidth="md"
      >
        <form onSubmit={handleConfirmComplete} className="space-y-4">
          <Textarea
            label="Minh chứng / ghi chú hoàn tất"
            rows={3}
            value={evidenceNote}
            onChange={(e) => setEvidenceNote(e.target.value)}
            placeholder="Ví dụ: Đã bàn giao thêm khăn tắm tại phòng 302, khách xác nhận hài lòng..."
          />
          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => setCompleteModalTask(null)}>
              Hủy
            </Button>
            <Button
              type="submit"
              variant="success"
              isLoading={Boolean(completeModalTask && actionLoading === completeModalTask.id)}
            >
              Xác nhận hoàn tất
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Ghi nhận công việc ngoài hệ thống */}
      <Modal
        isOpen={offlineModalOpen}
        onClose={() => setOfflineModalOpen(false)}
        title="Ghi nhận nhật ký công việc tại quầy / điện thoại"
      >
        <form onSubmit={handleSubmitOfflineLog} className="space-y-4 text-xs">
          <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 rounded-lg text-amber-900 dark:text-amber-200 leading-relaxed">
            Hệ thống lưu tách biệt <strong>thời gian sự việc diễn ra (khai báo)</strong> và{' '}
            <strong>thời gian máy chủ ghi nhận</strong> để chờ quản lý xác minh minh chứng.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Mã đơn đặt phòng (Booking ID) *
              </label>
              <input
                type="text"
                required
                value={offlineBookingId}
                onChange={(e) => setOfflineBookingId(e.target.value)}
                placeholder="VD: 1024"
                className={`tabular-nums ${fieldCls}`}
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Kênh tiếp nhận *
              </label>
              <select
                value={offlineChannel}
                onChange={(e) => setOfflineChannel(e.target.value as OfflineChannel)}
                className={fieldCls}
              >
                <option value="PHONE">Cuộc gọi điện thoại</option>
                <option value="FRONT_DESK">Trực tiếp tại quầy lễ tân</option>
                <option value="OFFLINE_OTHER">Kênh trực tiếp khác</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Loại nghiệp vụ
              </label>
              <select
                value={offlineType}
                onChange={(e) => setOfflineType(e.target.value as WorkTaskType)}
                className={fieldCls}
              >
                <option value="PRE_ARRIVAL_CONTACT">Tư vấn / chuẩn bị trước nhận phòng</option>
                <option value="SERVICE_REQUEST">Hỗ trợ dịch vụ trong lưu trú</option>
                <option value="COMPLAINT_HANDLE">Xử lý phản ánh / sự cố trực tiếp</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Thời điểm diễn ra (khai báo) *
              </label>
              <input
                type="datetime-local"
                required
                value={offlineClaimedAt}
                onChange={(e) => setOfflineClaimedAt(e.target.value)}
                className={`tabular-nums ${fieldCls}`}
              />
            </div>
          </div>

          <Textarea
            label="Nội dung công việc đã thực hiện *"
            required
            rows={3}
            value={offlineSummary}
            onChange={(e) => setOfflineSummary(e.target.value)}
            placeholder="Mô tả rõ sự việc: Khách liên hệ lúc mấy giờ, yêu cầu gì, nhân sự đã xử lý ra sao..."
          />

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Mã tham chiếu chứng cứ (mã cuộc gọi / phiếu xác nhận quầy)
            </label>
            <input
              type="text"
              value={offlineEvidence}
              onChange={(e) => setOfflineEvidence(e.target.value)}
              placeholder="VD: CALL-LOG-8821 hoặc Phiếu ký nhận phòng 302..."
              className={fieldCls}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => setOfflineModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" isLoading={submittingOffline}>
              Lưu nhật ký
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
