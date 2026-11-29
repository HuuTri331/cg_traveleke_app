'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Building2 } from 'lucide-react';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { hotelsApi } from '@/services/api/hotels.api';
import { Hotel } from '@/types/hotel';
import {
  deskBoardApi,
  TodayBoardCardDto,
  TodayDeskBoardResponse,
} from '@/services/api/desk-board.api';

function extractErrMsg(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybe = err as { userMessage?: string; message?: string };
    if (typeof maybe.userMessage === 'string' && maybe.userMessage.trim()) return maybe.userMessage;
    if (typeof maybe.message === 'string' && maybe.message.trim()) return maybe.message;
  }
  return fallback;
}

export default function TodayFrontDeskPage() {
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [hotelId, setHotelId] = useState<string>('1');
  const [board, setBoard] = useState<TodayDeskBoardResponse | null>(null);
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

  const loadBoard = useCallback(async (targetHotelId: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await deskBoardApi.getTodayBoard(targetHotelId);
      setBoard(data);
    } catch (err: unknown) {
      setError(extractErrMsg(err, 'Không thể tải bảng điều hành lễ tân trong ngày.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (hotelId) {
      void Promise.resolve().then(() => loadBoard(hotelId));
    }
  }, [hotelId, loadBoard]);

  const getReadinessBadge = (readiness?: string) => {
    if (readiness === 'READY') return <Badge variant="success" size="sm">Sẵn sàng</Badge>;
    if (readiness === 'CLEAN') return <Badge variant="info" size="sm">Đã dọn</Badge>;
    return <Badge variant="warning" size="sm">{readiness || 'Chờ chuẩn bị'}</Badge>;
  };

  const renderSection = (
    title: string,
    accentCls: string,
    items: TodayBoardCardDto[],
  ) => (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs flex flex-col">
      <div className="mb-3 flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${accentCls}`} />
          <span>{title}</span>
        </h2>
        <span className="tabular-nums rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
          {items.length}
        </span>
      </div>

      <div className="space-y-2.5 flex-1">
        {items.map((item) => (
          <div
            key={`${title}-${item.bookingId}`}
            className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-3 text-xs space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2 font-semibold text-slate-900 dark:text-slate-100">
              <span className="font-mono tabular-nums">Đơn #{item.bookingId}</span>
              {getReadinessBadge(item.roomReadiness)}
            </div>
            <div className="tabular-nums text-slate-600 dark:text-slate-400 leading-relaxed">
              <div>
                Phòng:{' '}
                <strong className="text-slate-800 dark:text-slate-200">
                  {item.assignedRoomNumbers.join(', ') || 'Chưa gán'}
                </strong>
              </div>
              <div>
                Phụ trách:{' '}
                <strong className="text-slate-800 dark:text-slate-200">
                  {item.currentEffectiveExecutorId ? `NV #${item.currentEffectiveExecutorId}` : 'Chưa phân công'}
                </strong>
              </div>
            </div>
          </div>
        ))}
        {items.length === 0 && (
          <div className="py-8 text-center text-xs text-slate-400 dark:text-slate-500">
            Không có đơn trong nhóm này
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <Breadcrumb
        pageTitle="Bảng điều hành lễ tân hôm nay"
        description={`Ngày nghiệp vụ khách sạn: ${board?.businessDate || '—'} (${board?.ianaTimezone || 'Asia/Ho_Chi_Minh'})`}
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
            ) : (
              <input
                type="text"
                value={hotelId}
                onChange={(e) => setHotelId(e.target.value)}
                placeholder="Mã khách sạn"
                className="tabular-nums h-9 w-28 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-slate-100"
              />
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => loadBoard(hotelId)}
              disabled={loading}
              leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />}
            >
              Làm mới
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
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
            >
              <div className="h-5 w-36 rounded ops-skeleton" />
              <div className="h-16 w-full rounded-lg ops-skeleton" />
              <div className="h-16 w-full rounded-lg ops-skeleton" />
            </div>
          ))}
        </div>
      ) : (
        board && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {renderSection('Khách sắp đến', 'bg-brand-500', board.arrivals)}
            {renderSection('Khách đang lưu trú', 'bg-emerald-500', board.inHouse)}
            {renderSection('Khách sắp trả phòng', 'bg-amber-500', board.departures)}
            {renderSection('Ngoại lệ & cảnh báo', 'bg-red-500', board.exceptions)}
          </div>
        )
      )}
    </div>
  );
}
