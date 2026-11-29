'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Building2, CheckCircle2 } from 'lucide-react';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { hotelsApi } from '@/services/api/hotels.api';
import { Hotel } from '@/types/hotel';
import { roomUnitsApi, RoomUnitDto } from '@/services/api/room-units.api';

function extractErrMsg(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybe = err as { userMessage?: string; message?: string };
    if (typeof maybe.userMessage === 'string' && maybe.userMessage.trim()) return maybe.userMessage;
    if (typeof maybe.message === 'string' && maybe.message.trim()) return maybe.message;
  }
  return fallback;
}

export default function RoomBoardPage() {
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [hotelId, setHotelId] = useState<string>('1');
  const [units, setUnits] = useState<RoomUnitDto[]>([]);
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

  const loadUnits = useCallback(async (targetHotelId: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await roomUnitsApi.listHotelRoomUnits(targetHotelId);
      setUnits(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      setError(extractErrMsg(err, 'Không thể tải sơ đồ phòng vật lý.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (hotelId) {
      void Promise.resolve().then(() => loadUnits(hotelId));
    }
  }, [hotelId, loadUnits]);

  const getHousekeepingBadge = (state?: string) => {
    if (state === 'READY') return <Badge variant="success" size="sm">Sẵn sàng (READY)</Badge>;
    if (state === 'CLEAN') return <Badge variant="info" size="sm">Đã dọn (CLEAN)</Badge>;
    return <Badge variant="warning" size="sm">{state || 'Cần dọn'}</Badge>;
  };

  return (
    <div className="space-y-6">
      <Breadcrumb
        pageTitle="Sơ đồ phòng vật lý"
        description="Quản lý từng phòng vật lý thực tế (#101, #102...), trạng thái buồng phòng và xác minh kiểm định."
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
              onClick={() => loadUnits(hotelId)}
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
            >
              <div className="h-6 w-28 rounded ops-skeleton" />
              <div className="h-4 w-full rounded ops-skeleton" />
              <div className="h-4 w-2/3 rounded ops-skeleton" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {units.map((u) => (
            <div
              key={u.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-slate-100">
                    Phòng #{u.roomNumber}
                  </span>
                  {getHousekeepingBadge(u.housekeepingState)}
                </div>

                <div className="tabular-nums mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                  <div className="flex justify-between">
                    <span>Loại phòng:</span>
                    <strong className="text-slate-800 dark:text-slate-200">#{u.roomTypeId}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Tầng:</span>
                    <strong className="text-slate-800 dark:text-slate-200">{u.floor || '—'}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Trạng thái vận hành:</span>
                    <strong className="text-slate-800 dark:text-slate-200">{u.operationalStatus}</strong>
                  </div>
                </div>
              </div>

              <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  Kiểm định:{' '}
                  <strong
                    className={
                      u.verificationStatus === 'VERIFIED'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }
                  >
                    {u.verificationStatus === 'VERIFIED' ? 'Đã xác minh' : u.verificationStatus || 'Chưa xác minh'}
                  </strong>
                </span>
                {u.verificationStatus !== 'VERIFIED' && (
                  <Button
                    size="sm"
                    variant="success"
                    leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                    onClick={async () => {
                      try {
                        await roomUnitsApi.verifyRoomUnit(u.id);
                        await loadUnits(hotelId);
                      } catch (err: unknown) {
                        setError(extractErrMsg(err, 'Không thể xác minh phòng vật lý.'));
                      }
                    }}
                  >
                    Xác minh
                  </Button>
                )}
              </div>
            </div>
          ))}
          {units.length === 0 && (
            <div className="col-span-full rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Khách sạn hiện chưa khai báo phòng vật lý thực tế.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
