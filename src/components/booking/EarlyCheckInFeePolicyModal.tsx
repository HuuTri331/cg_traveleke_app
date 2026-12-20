'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Coins, Lock, RefreshCw, ShieldCheck } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  bookingPresenceApi,
  type RoomTypeEarlyFeePolicyItemDto,
} from '@/services/api/booking-presence.api';

interface EarlyCheckInFeePolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  hotelId: string;
  hotelName?: string;
  onSaved?: (message: string) => void;
}

interface DraftRowState {
  chargeEarlyFee: boolean;
  earlyFeeVnd: number;
  policyNote: string;
}

function extractPolicyErr(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybe = err as {
      userMessage?: string;
      response?: { data?: { message?: string | string[] } };
      message?: string;
    };
    if (typeof maybe.userMessage === 'string' && maybe.userMessage.trim()) return maybe.userMessage;
    const msg = maybe.response?.data?.message;
    if (Array.isArray(msg) && msg.length > 0) return msg.join(', ');
    if (typeof msg === 'string' && msg.trim()) return msg;
    if (typeof maybe.message === 'string' && maybe.message.trim()) return maybe.message;
  }
  return fallback;
}

const MODEST_PRESET_AMOUNTS = [100_000, 150_000, 200_000, 250_000, 300_000];

export function EarlyCheckInFeePolicyModal({
  isOpen,
  onClose,
  hotelId,
  hotelName,
  onSaved,
}: EarlyCheckInFeePolicyModalProps) {
  const [items, setItems] = useState<RoomTypeEarlyFeePolicyItemDto[]>([]);
  const [drafts, setDrafts] = useState<Record<string, DraftRowState>>({});
  const [canEdit, setCanEdit] = useState<boolean>(false);
  const [maxRatioPercent, setMaxRatioPercent] = useState<number>(35);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadPolicies = useCallback(async () => {
    if (!hotelId) return null;
    const res = await bookingPresenceApi.getHotelEarlyFeePolicies(hotelId);
    const nextDrafts: Record<string, DraftRowState> = {};
    for (const it of res.items) {
      nextDrafts[it.roomTypeId] = {
        chargeEarlyFee: it.isStandardFreeTier ? false : it.chargeEarlyFee,
        earlyFeeVnd: it.isStandardFreeTier ? 0 : it.earlyFeeVnd,
        policyNote: it.policyNote || '',
      };
    }
    return { res, nextDrafts };
  }, [hotelId]);

  const handleReload = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const loaded = await loadPolicies();
      if (loaded) {
        setItems(loaded.res.items);
        setCanEdit(loaded.res.canEditPolicy);
        setMaxRatioPercent(loaded.res.maxRatioPercent);
        setDrafts(loaded.nextDrafts);
      }
    } catch (err: unknown) {
      setErrorMsg(extractPolicyErr(err, 'Không thể tải cấu hình lệ phí Check-in sớm.'));
    } finally {
      setLoading(false);
    }
  }, [loadPolicies]);

  useEffect(() => {
    if (!isOpen || !hotelId) return;
    let cancelled = false;

    void Promise.resolve()
      .then(async () => {
        if (cancelled) return;
        setLoading(true);
        setErrorMsg(null);
        setSuccessMsg(null);
        const loaded = await loadPolicies();
        if (cancelled || !loaded) return;
        setItems(loaded.res.items);
        setCanEdit(loaded.res.canEditPolicy);
        setMaxRatioPercent(loaded.res.maxRatioPercent);
        setDrafts(loaded.nextDrafts);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMsg(extractPolicyErr(err, 'Không thể tải quy định lệ phí Check-in sớm.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, hotelId, loadPolicies]);

  const handleSavePolicies = async () => {
    if (!hotelId || !canEdit) return;
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const payload = items.map((it) => {
        const d = drafts[it.roomTypeId];
        return {
          roomTypeId: it.roomTypeId,
          chargeEarlyFee: it.isStandardFreeTier ? false : Boolean(d?.chargeEarlyFee),
          earlyFeeVnd:
            it.isStandardFreeTier || !d?.chargeEarlyFee
              ? 0
              : Math.max(0, Math.round(Number(d.earlyFeeVnd || 0))),
          policyNote: d?.policyNote?.trim() || undefined,
        };
      });
      const res = await bookingPresenceApi.upsertHotelEarlyFeePolicies(hotelId, payload);
      setSuccessMsg(res.message);
      onSaved?.(res.message);
      await handleReload();
    } catch (err: unknown) {
      setErrorMsg(extractPolicyErr(err, 'Không thể lưu quy định lệ phí Check-in sớm.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !saving && onClose()}
      title={`Quy Định Lệ Phí Check-in Sớm Theo Hạng Phòng${hotelName ? ` · ${hotelName}` : ''}`}
      subtitle="Do Quản lý khách sạn thiết lập: Hạng Standard miễn phí (0đ); từ hạng Deluxe, Suite trở lên có thể thu mức lệ phí vừa phải khi nhân viên lễ tân phục vụ hóa đơn làm thủ tục Check-in sớm."
      maxWidth="2xl"
    >
      <div className="space-y-4 text-xs">
        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40 p-3 text-rose-800 dark:text-rose-200 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40 p-3 text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
            <span className="font-semibold">{successMsg}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/60 dark:border-indigo-900 dark:bg-indigo-950/30 p-3">
          <div className="flex items-start gap-2 text-indigo-950 dark:text-indigo-200">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-indigo-600" />
            <div>
              <p className="font-bold">
                Nguyên tắc định mức lệ phí Check-in sớm vừa phải (Trần tối đa {maxRatioPercent}% giá 1 đêm)
              </p>
              <p className="mt-0.5">
                <strong>Phòng Standard</strong> luôn giữ miễn phí <strong>0 ₫</strong>. Các hạng từ{' '}
                <strong>Deluxe / Suite trở lên</strong> do Quản lý quy định mức phí vừa phải để lễ tân phụ trách hóa đơn áp dụng khi khách nhận phòng sớm.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void handleReload()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Làm mới
          </Button>
        </div>

        {!canEdit && !loading && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900 flex items-center gap-2">
            <Lock className="h-4 w-4 text-amber-600 shrink-0" />
            <span>
              Chế độ chỉ xem: Chỉ <strong>Quản lý khách sạn (MANAGER)</strong> hoặc{' '}
              <strong>Quản trị viên (ADMIN)</strong> mới có quyền chỉnh sửa bảng mức phí này.
            </span>
          </div>
        )}

        {loading ? (
          <div className="py-8 text-center text-slate-500">
            Đang tải danh sách hạng phòng và cấu hình lệ phí Check-in sớm...
          </div>
        ) : items.length === 0 ? (
          <div className="py-8 text-center text-slate-500">
            Khách sạn này hiện chưa có hạng phòng nào để cấu hình.
          </div>
        ) : (
          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {items.map((it) => {
              const draft = drafts[it.roomTypeId] || {
                chargeEarlyFee: false,
                earlyFeeVnd: 0,
                policyNote: '',
              };

              return (
                <div
                  key={it.roomTypeId}
                  className={`rounded-xl border p-3.5 space-y-2.5 tabular-nums ${
                    it.isStandardFreeTier
                      ? 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/40'
                      : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                        {it.roomTypeName}
                      </span>
                      <span className="ml-2 text-slate-500">
                        ({it.pricePerNight.toLocaleString('vi-VN')} ₫/đêm)
                      </span>
                    </div>

                    {it.isStandardFreeTier ? (
                      <Badge variant="success" size="sm">
                        Hạng Standard · Không thu lệ phí (0 ₫)
                      </Badge>
                    ) : it.tierGroup === 'SUITE_OR_HIGHER' ? (
                      <Badge variant="brand" size="sm">
                        Nhóm Suite / Cao cấp (Trần vừa phải &le;{' '}
                        {it.maxAllowedModestFeeVnd.toLocaleString('vi-VN')} ₫)
                      </Badge>
                    ) : (
                      <Badge variant="info" size="sm">
                        Nhóm Deluxe trở lên (Trần vừa phải &le;{' '}
                        {it.maxAllowedModestFeeVnd.toLocaleString('vi-VN')} ₫)
                      </Badge>
                    )}
                  </div>

                  {it.isStandardFreeTier ? (
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Theo quy tắc khách sạn, phòng hạng Standard miễn hoàn toàn lệ phí Check-in sớm khi phòng sẵn sàng.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={!canEdit}
                            checked={draft.chargeEarlyFee}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [it.roomTypeId]: {
                                  ...draft,
                                  chargeEarlyFee: e.target.checked,
                                  earlyFeeVnd: e.target.checked
                                    ? draft.earlyFeeVnd ||
                                      (it.tierGroup === 'SUITE_OR_HIGHER' ? 250_000 : 150_000)
                                    : 0,
                                },
                              }))
                            }
                          />
                          <span>Thu lệ phí Check-in sớm cho hạng {it.roomTypeName}</span>
                        </label>

                        {draft.chargeEarlyFee && (
                          <div className="flex items-center gap-1.5">
                            <Coins className="h-3.5 w-3.5 text-amber-600" />
                            <input
                              type="number"
                              min={0}
                              max={it.maxAllowedModestFeeVnd}
                              step={10000}
                              disabled={!canEdit}
                              value={draft.earlyFeeVnd}
                              onChange={(e) =>
                                setDrafts((prev) => ({
                                  ...prev,
                                  [it.roomTypeId]: {
                                    ...draft,
                                    earlyFeeVnd: Number(e.target.value || 0),
                                  },
                                }))
                              }
                              className="w-36 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-right font-mono font-bold text-slate-900 dark:text-slate-100"
                            />
                            <span className="font-semibold text-slate-600">₫/phòng</span>
                          </div>
                        )}
                      </div>

                      {draft.chargeEarlyFee && canEdit && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-slate-500">Gợi ý mức vừa phải:</span>
                          {MODEST_PRESET_AMOUNTS.filter(
                            (amt) => amt <= it.maxAllowedModestFeeVnd,
                          ).map((amt) => (
                            <button
                              key={amt}
                              type="button"
                              onClick={() =>
                                setDrafts((prev) => ({
                                  ...prev,
                                  [it.roomTypeId]: {
                                    ...draft,
                                    earlyFeeVnd: amt,
                                  },
                                }))
                              }
                              className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold cursor-pointer ${
                                draft.earlyFeeVnd === amt
                                  ? 'border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-950/40 dark:text-brand-300'
                                  : 'border-slate-200 hover:bg-slate-100 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {amt.toLocaleString('vi-VN')} ₫
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
          <Button type="button" variant="outline" size="sm" disabled={saving} onClick={onClose}>
            Đóng
          </Button>
          {canEdit && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={saving}
              disabled={saving || loading || items.length === 0}
              onClick={() => void handleSavePolicies()}
            >
              Lưu quy định lệ phí Check-in sớm
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
