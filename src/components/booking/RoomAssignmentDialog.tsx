'use client';

import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { AlertCircle, BedDouble } from 'lucide-react';
import {
  AllocateUnitsPayload,
  AllocationReceipt,
  roomUnitsApi,
  RoomUnitDto,
} from '@/services/api/room-units.api';

interface RoomAssignmentDialogProps {
  bookingId: string;
  expectedBookingVersion?: number;
  requiredCount?: number;
  allowedToAssign?: boolean;
  onSuccess?: (receipt?: AllocationReceipt) => void;
  onClose: () => void;
}

export default function RoomAssignmentDialog({
  bookingId,
  expectedBookingVersion = 1,
  requiredCount = 1,
  allowedToAssign = true,
  onSuccess,
  onClose,
}: RoomAssignmentDialogProps) {
  const [candidates, setCandidates] = useState<RoomUnitDto[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [commandId, setCommandId] = useState<string>(() => `alloc_${bookingId}_${Date.now()}`);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reloadBookingAndRoomCandidates = useCallback(async () => {
    setLoading(true);
    try {
      const list = await roomUnitsApi.getBookingCandidates(bookingId);
      setCandidates(Array.isArray(list) ? list : []);
    } catch (err: unknown) {
      const maybeUserMsg = (err as { userMessage?: string })?.userMessage;
      setError(maybeUserMsg || 'Không thể tải danh sách phòng vật lý khả dụng.');
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    void Promise.resolve().then(reloadBookingAndRoomCandidates);
  }, [reloadBookingAndRoomCandidates]);

  const toggleUnit = (unitId: string) => {
    setSelectedIds((prev) => {
      const next = prev.includes(unitId) ? prev.filter((id) => id !== unitId) : [...prev, unitId];
      setCommandId(`alloc_${bookingId}_${next.slice().sort().join('-')}_${Date.now()}`);
      return next;
    });
  };

  const saveAllocation = async (payload: AllocateUnitsPayload) => {
    setSaving(true);
    setError(null);
    try {
      const receipt = await roomUnitsApi.allocate(bookingId, payload);
      await reloadBookingAndRoomCandidates();
      onSuccess?.(receipt);
      onClose();
    } catch (err: unknown) {
      if (axios.isAxiosError(err) && err.response?.status === 409) {
        await reloadBookingAndRoomCandidates();
        setError('Phòng vừa được người khác nhận hoặc đơn đặt đã thay đổi. Vui lòng chọn lại.');
      } else {
        setError('Không thể gán phòng vật lý. Vui lòng kiểm tra dữ liệu rồi thử lại.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAssign = async () => {
    if (!allowedToAssign || selectedIds.length !== requiredCount) return;
    await saveAllocation({
      unitIds: selectedIds,
      commandId,
      expectedBookingVersion,
    });
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title={`Gán Phòng Vật Lý · Đơn #${bookingId}`}
      subtitle={`Cần chọn đủ ${requiredCount} phòng vật lý sạch sẵn sàng đón khách`}
      maxWidth="lg"
    >
      <div className="space-y-4 text-xs">
        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/60 tabular-nums">
          <span className="text-slate-600 dark:text-slate-300">
            Số lượng phòng vật lý yêu cầu: <strong className="text-slate-900 dark:text-slate-100">{requiredCount}</strong>
          </span>
          <Badge variant={selectedIds.length === requiredCount ? 'success' : 'warning'}>
            Đã chọn {selectedIds.length}/{requiredCount}
          </Badge>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/30 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="h-14 w-full rounded-lg ops-skeleton" />
            ))}
          </div>
        ) : candidates.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 py-8 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
            <BedDouble className="mx-auto mb-2 h-6 w-6 text-slate-400" />
            Không có phòng vật lý trống cho kỳ lưu trú này.
          </div>
        ) : (
          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {candidates.map((unit) => {
              const checked = selectedIds.includes(String(unit.id));
              return (
                <label
                  key={unit.id}
                  className={`flex cursor-pointer items-center justify-between rounded-lg border p-3 transition-colors ${
                    checked
                      ? 'border-brand-600 bg-brand-50/60 dark:border-brand-500 dark:bg-brand-950/30'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      Phòng #{unit.roomNumber} {unit.floor ? `(Tầng ${unit.floor})` : ''}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      Buồng phòng: <strong className="font-mono">{unit.housekeepingState}</strong> · Vận hành:{' '}
                      <strong className="font-mono">{unit.operationalStatus}</strong>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleUnit(String(unit.id))}
                    className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 dark:border-slate-700 dark:bg-slate-900"
                  />
                </label>
              );
            })}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            isLoading={saving}
            disabled={!allowedToAssign || saving || selectedIds.length !== requiredCount}
            onClick={handleAssign}
          >
            Xác nhận phân phòng
          </Button>
        </div>
      </div>
    </Modal>
  );
}
