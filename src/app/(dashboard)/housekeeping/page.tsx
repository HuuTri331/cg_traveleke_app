'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Building2, Play, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { hotelsApi } from '@/services/api/hotels.api';
import { Hotel } from '@/types/hotel';
import { deskBoardApi } from '@/services/api/desk-board.api';

interface HousekeepingTaskItem {
  id: string | number;
  unitId?: string | number;
  roomNumber?: string;
  kind?: string;
  status?: string;
  dueAt?: string | null;
  expectedReadyAt?: string | null;
  remainingCleaningMinutes?: number;
  elapsedCleaningMinutes?: number;
  isOverdue50Minutes?: boolean;
  isOverdue70Minutes?: boolean;
  waitingGuestLabels?: string[];
}

function extractErrMsg(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybe = err as { userMessage?: string; message?: string };
    if (typeof maybe.userMessage === 'string' && maybe.userMessage.trim()) return maybe.userMessage;
    if (typeof maybe.message === 'string' && maybe.message.trim()) return maybe.message;
  }
  return fallback;
}

export default function HousekeepingBoardPage() {
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [hotelId, setHotelId] = useState<string>('1');
  const [tasks, setTasks] = useState<HousekeepingTaskItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    hotelsApi
      .getAll({ perPage: 50 })
      .then((res) => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          setHotels(res.data);
          setHotelId(String(res.data[0].id));
        }
      })
      .catch(() => {});
  }, []);

  const loadTasks = useCallback(async (targetHotelId: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await deskBoardApi.listHousekeepingTasks(targetHotelId);
      setTasks(Array.isArray(data) ? (data as HousekeepingTaskItem[]) : []);
    } catch (err: unknown) {
      setError(extractErrMsg(err, 'Không thể tải bảng công việc buồng phòng.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (hotelId) {
      void Promise.resolve().then(() => loadTasks(hotelId));
    }
  }, [hotelId, loadTasks]);

  const handleAction = async (taskId: string, action: 'start' | 'complete' | 'inspect') => {
    setError(null);
    const cmdId = `hk_${action}_${taskId}_${Date.now()}`;
    try {
      if (action === 'start') {
        await deskBoardApi.startHousekeepingTask(taskId, cmdId);
      } else if (action === 'complete') {
        await deskBoardApi.completeHousekeepingTask(taskId, cmdId, { towelsReplaced: true });
      } else {
        await deskBoardApi.inspectHousekeepingTask(taskId, {
          approved: true,
          commandId: cmdId,
        });
      }
      await loadTasks(hotelId);
    } catch (err: unknown) {
      setError(
        extractErrMsg(
          err,
          'Thao tác buồng phòng bị từ chối (vui lòng kiểm tra quy tắc nghiệm thu chéo hoặc trạng thái phòng).',
        ),
      );
    }
  };

  const getStatusBadge = (task: HousekeepingTaskItem) => {
    const status = task.status;
    if (status === 'INSPECTED_READY' || status === 'INSPECTED' || status === 'READY') {
      return <Badge variant="success" size="sm">Sẵn sàng đón khách (READY)</Badge>;
    }
    if (status === 'CLEANED') {
      return <Badge variant="info" size="sm">Đã dọn xong (Chờ nghiệm thu)</Badge>;
    }
    if (status === 'IN_PROGRESS') {
      if (task.isOverdue70Minutes) {
        return <Badge variant="danger" size="sm">Quá hạn &gt;70 phút (Đã báo Quản lý)</Badge>;
      }
      if (task.isOverdue50Minutes) {
        return <Badge variant="warning" size="sm">Đã qua 50 phút dự kiến · Đang hoàn tất</Badge>;
      }
      return (
        <Badge variant="warning" size="sm">
          Đang dọn dẹp (Đệm 50p · còn ~{task.remainingCleaningMinutes ?? 50} phút)
        </Badge>
      );
    }
    return <Badge variant="default" size="sm">{status || 'Chờ nhân viên bắt đầu'}</Badge>;
  };

  return (
    <div className="space-y-6">
      <Breadcrumb
        pageTitle="Điều phối buồng phòng & vệ sinh"
        description="Quy trình chuẩn hóa: Cần dọn → Đang dọn → Đã dọn sạch → Nghiệm thu độc lập (Sẵn sàng đón khách)."
        actions={
          <>
            {hotels.length > 0 ? (
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-slate-400" />
                <select
                  value={hotelId}
                  onChange={(e) => setHotelId(e.target.value)}
                  className="h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500/25"
                >
                  {hotels.map((h) => (
                    <option key={h.id} value={String(h.id)}>
                      {h.name} (#{h.id})
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <Button
              size="sm"
              variant="outline"
              onClick={() => loadTasks(hotelId)}
              disabled={loading}
              leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />}
            >
              Tải lại
            </Button>
          </>
        }
      />

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3.5 text-xs sm:text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between"
            >
              <div className="space-y-2">
                <div className="h-5 w-56 rounded ops-skeleton" />
                <div className="h-4 w-40 rounded ops-skeleton" />
              </div>
              <div className="h-8 w-28 rounded-lg ops-skeleton" />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {tasks.map((task) => (
            <div
              key={task.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-slate-100">
                    Phiếu #{task.id} — Phòng #{task.roomNumber || task.unitId}
                  </span>
                  {task.kind && (
                    <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                      {task.kind}
                    </span>
                  )}
                  {getStatusBadge(task)}
                  {Array.isArray(task.waitingGuestLabels) && task.waitingGuestLabels.length > 0 && (
                    <Badge variant="danger" size="sm">
                      Khách đoàn đang chờ nhận phòng: {task.waitingGuestLabels.join(', ')}
                    </Badge>
                  )}
                </div>
                <div className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                  Dự kiến hoàn tất đệm 50 phút:{' '}
                  <strong className="text-slate-700 dark:text-slate-300">
                    {(task.expectedReadyAt || task.dueAt)
                      ? new Date((task.expectedReadyAt || task.dueAt)!).toLocaleString('vi-VN')
                      : '—'}
                  </strong>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {task.status === 'OPEN' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    leftIcon={<Play className="h-3.5 w-3.5" />}
                    onClick={() => handleAction(String(task.id), 'start')}
                  >
                    Bắt đầu dọn
                  </Button>
                )}
                {task.status === 'IN_PROGRESS' && (
                  <Button
                    size="sm"
                    leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                    onClick={() => handleAction(String(task.id), 'complete')}
                  >
                    Báo dọn xong
                  </Button>
                )}
                {task.status === 'CLEANED' && (
                  <Button
                    size="sm"
                    variant="success"
                    leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                    onClick={() => handleAction(String(task.id), 'inspect')}
                  >
                    Nghiệm thu sẵn sàng
                  </Button>
                )}
              </div>
            </div>
          ))}
          {tasks.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Hiện không có công việc dọn phòng nào đang mở.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
