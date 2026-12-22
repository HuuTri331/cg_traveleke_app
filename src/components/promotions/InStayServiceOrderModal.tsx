'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BedDouble,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Tag,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import {
  inStayServiceOrdersApi,
  CheckedInRoomOption,
  InStayServiceInvoiceItem,
  InStayVnpayCatalogResponse,
  InStayVnpayCatalogServiceItem,
  InStayVnpayOrderPreviewResult,
} from '@/services/api/in-stay-service-orders.api';

interface InStayServiceOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookingId: string | number;
  bookingCode?: string;
  onInvoiceCreated?: (created: InStayServiceInvoiceItem) => void;
}

function extractErrMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybe = err as {
      response?: { data?: { message?: string | string[] } };
      message?: string;
    };
    const msg = maybe.response?.data?.message;
    if (Array.isArray(msg) && msg.length > 0) return msg.join(', ');
    if (typeof msg === 'string' && msg.trim()) return msg;
    if (typeof maybe.message === 'string' && maybe.message.trim()) {
      return maybe.message;
    }
  }
  return fallback;
}

export function InStayServiceOrderModal({
  isOpen,
  onClose,
  bookingId,
  bookingCode,
  onInvoiceCreated,
}: InStayServiceOrderModalProps) {
  const [catalog, setCatalog] = useState<InStayVnpayCatalogResponse | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [selectedRoomKey, setSelectedRoomKey] = useState<string>('');
  const [cartQuantities, setCartQuantities] = useState<Record<string, number>>({});
  const [useBenefitBalance, setUseBenefitBalance] = useState<boolean>(false);
  const [note, setNote] = useState<string>('');
  const [preview, setPreview] = useState<InStayVnpayOrderPreviewResult | null>(
    null,
  );
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [completedZeroPayInvoice, setCompletedZeroPayInvoice] =
    useState<InStayServiceInvoiceItem | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchCatalog = useCallback(async () => {
    if (!bookingId) return;
    try {
      setLoadingCatalog(true);
      setErrorMsg(null);
      setCompletedZeroPayInvoice(null);
      const data = await inStayServiceOrdersApi.getCheckedInCatalog(bookingId);
      setCatalog(data);
      const firstRoom = data.checkedInRooms[0] ?? null;
      setSelectedRoomKey(firstRoom ? firstRoom.unitKey : '');

      const roomServices = firstRoom
        ? data.services.filter(
            (s) => String(s.roomTypeId) === String(firstRoom.roomTypeId),
          )
        : data.services;
      const defaultSvc =
        roomServices.find((s) => s.activePromotion !== null) ??
        roomServices[0] ??
        null;

      setCartQuantities(defaultSvc ? { [defaultSvc.serviceId]: 1 } : {});
      setUseBenefitBalance(false);
      setNote('');
    } catch (err: unknown) {
      setErrorMsg(
        extractErrMessage(
          err,
          'Chỉ khi quý khách đang lưu trú thực tế tại phòng (Đã nhận phòng) mới có thể đặt mua sử dụng dịch vụ phòng.',
        ),
      );
      setCatalog(null);
    } finally {
      setLoadingCatalog(false);
    }
  }, [bookingId]);

  useEffect(() => {
    if (isOpen && bookingId) {
      void Promise.resolve().then(fetchCatalog);
    }
  }, [isOpen, bookingId, fetchCatalog]);

  const activeCheckedInRoom: CheckedInRoomOption | null = useMemo(() => {
    if (!catalog || catalog.checkedInRooms.length === 0) return null;
    return (
      catalog.checkedInRooms.find((r) => r.unitKey === selectedRoomKey) ??
      catalog.checkedInRooms[0]
    );
  }, [catalog, selectedRoomKey]);

  const visibleServices: InStayVnpayCatalogServiceItem[] = useMemo(() => {
    if (!catalog) return [];
    if (!activeCheckedInRoom) return catalog.services;
    return catalog.services.filter(
      (s) => String(s.roomTypeId) === String(activeCheckedInRoom.roomTypeId),
    );
  }, [catalog, activeCheckedInRoom]);

  const selectedItemsPayload = useMemo(() => {
    return visibleServices
      .map((svc) => ({
        serviceId: svc.serviceId,
        quantity: Number(cartQuantities[svc.serviceId] || 0),
        roomTypeId: activeCheckedInRoom?.roomTypeId || svc.roomTypeId,
        ticketId: activeCheckedInRoom?.ticketId ?? svc.ticketId,
      }))
      .filter((item) => item.quantity >= 1);
  }, [visibleServices, cartQuantities, activeCheckedInRoom]);

  const refreshPreview = useCallback(
    async (
      items: Array<{
        serviceId: string;
        quantity: number;
        roomTypeId?: string;
        ticketId?: string | null;
      }>,
      applyBalance: boolean,
    ) => {
      if (!bookingId || items.length === 0) {
        setPreview(null);
        return;
      }
      try {
        setLoadingPreview(true);
        setErrorMsg(null);
        const res = await inStayServiceOrdersApi.previewOrder(bookingId, {
          items,
          useBenefitBalance: applyBalance,
        });
        setPreview(res);
      } catch (err: unknown) {
        setPreview(null);
        setErrorMsg(
          extractErrMessage(
            err,
            'Không thể tính báo giá cho các dịch vụ vừa chọn.',
          ),
        );
      } finally {
        setLoadingPreview(false);
      }
    },
    [bookingId],
  );

  useEffect(() => {
    if (!isOpen || completedZeroPayInvoice) return;
    if (selectedItemsPayload.length === 0) {
      setPreview(null);
      return;
    }
    void Promise.resolve().then(() =>
      refreshPreview(selectedItemsPayload, useBenefitBalance),
    );
  }, [
    isOpen,
    selectedItemsPayload,
    useBenefitBalance,
    completedZeroPayInvoice,
    refreshPreview,
  ]);

  const handleRoomChange = (newUnitKey: string) => {
    setSelectedRoomKey(newUnitKey);
    if (!catalog) return;
    const targetRoom = catalog.checkedInRooms.find(
      (r) => r.unitKey === newUnitKey,
    );
    if (!targetRoom) return;
    const nextRoomSvcs = catalog.services.filter(
      (s) => String(s.roomTypeId) === String(targetRoom.roomTypeId),
    );
    const defaultSvc =
      nextRoomSvcs.find((s) => s.activePromotion !== null) ??
      nextRoomSvcs[0] ??
      null;
    setCartQuantities(defaultSvc ? { [defaultSvc.serviceId]: 1 } : {});
  };

  const updateServiceQty = (serviceId: string, nextQty: number) => {
    setCartQuantities((prev) => {
      const clamped = Math.max(0, Math.min(50, Math.floor(nextQty)));
      const copy = { ...prev };
      if (clamped <= 0) {
        delete copy[serviceId];
      } else {
        copy[serviceId] = clamped;
      }
      return copy;
    });
  };

  const handleCheckoutVnpay = async () => {
    if (selectedItemsPayload.length === 0 || !preview) return;
    try {
      setSubmitting(true);
      setErrorMsg(null);
      const res = await inStayServiceOrdersApi.checkoutOrder(bookingId, {
        items: selectedItemsPayload,
        useBenefitBalance,
        note: note.trim() || undefined,
      });

      if (res.requiresVnpayRedirect && res.paymentUrl) {
        window.location.assign(res.paymentUrl);
        return;
      }

      setCompletedZeroPayInvoice(res.invoice);
      onInvoiceCreated?.(res.invoice);
    } catch (err: unknown) {
      setErrorMsg(
        extractErrMessage(
          err,
          'Không thể khởi tạo phiên thanh toán VNPay cho dịch vụ phòng.',
        ),
      );
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Đặt mua sử dụng dịch vụ phòng ${
        catalog?.bookingCode || bookingCode
          ? `• Đợt lưu trú #${catalog?.bookingCode || bookingCode}`
          : ''
      }`}
      subtitle="Chọn các dịch vụ trả phí đã được Quản lý khách sạn gắn cho loại phòng bạn đang lưu trú, tự động tính chương trình giảm giá (nếu có) và thanh toán trực tuyến qua cổng VNPay."
      maxWidth="2xl"
      footer={
        completedZeroPayInvoice ? (
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="outline"
              onClick={() => {
                setCompletedZeroPayInvoice(null);
                void fetchCatalog();
              }}
            >
              Đặt thêm dịch vụ khác
            </Button>
            <Button onClick={onClose}>Đóng</Button>
          </div>
        ) : (
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="outline" onClick={onClose} disabled={submitting}>
              Đóng
            </Button>
            <Button
              onClick={handleCheckoutVnpay}
              disabled={
                submitting ||
                loadingCatalog ||
                loadingPreview ||
                selectedItemsPayload.length === 0 ||
                !preview
              }
            >
              <CreditCard className="w-4 h-4 mr-1.5" />
              {submitting
                ? 'Đang chuyển tới cổng VNPay...'
                : preview
                  ? preview.finalPayableAmount > 0
                    ? `Thanh toán VNPay ${preview.finalPayableAmount.toLocaleString('vi-VN')} ₫`
                    : 'Xác nhận đặt dịch vụ (0 ₫ • Đã trừ số dư KM)'
                  : 'Chọn dịch vụ để thanh toán VNPay'}
            </Button>
          </div>
        )
      }
    >
      <div className="p-5 space-y-4 text-xs sm:text-sm">
        {errorMsg && (
          <div className="p-3 rounded-xl border border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/40 text-red-800 dark:text-red-200 flex items-start gap-2 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {loadingCatalog ? (
          <div className="space-y-3">
            <div className="h-14 rounded-xl ops-skeleton" />
            <div className="h-28 rounded-xl ops-skeleton" />
            <div className="h-24 rounded-xl ops-skeleton" />
          </div>
        ) : completedZeroPayInvoice ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 dark:border-emerald-800 dark:bg-emerald-950/30 p-4 space-y-3 tabular-nums">
            <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200 font-bold text-sm">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>
                Đã gửi đơn dịch vụ #{completedZeroPayInvoice.invoiceCode} — Đang chờ nhân viên lễ tân kiểm tra & xác nhận!
              </span>
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300">
              Hệ thống đã gửi thông báo xác nhận tới Gmail của quý khách. Ngay khi lễ tân kiểm tra và bấm xác nhận, đơn dịch vụ sẽ chuyển sang trạng thái <strong>Sẵn sàng đáp ứng</strong>.
            </p>
          </div>
        ) : !catalog ? null : (
          <>
            {/* Phòng cụ thể khách đang ở */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <BedDouble className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                  <span>Phòng quý khách đang lưu trú tại khách sạn:</span>
                </span>
                {catalog.hotelName && (
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {catalog.hotelName}
                  </span>
                )}
              </div>

              {catalog.checkedInRooms.length > 1 ? (
                <div className="flex flex-wrap gap-2">
                  {catalog.checkedInRooms.map((rm) => {
                    const active = rm.unitKey === activeCheckedInRoom?.unitKey;
                    return (
                      <button
                        key={rm.unitKey}
                        type="button"
                        onClick={() => handleRoomChange(rm.unitKey)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                          active
                            ? 'border-brand-600 bg-brand-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-brand-400'
                        }`}
                      >
                        {rm.displayLabel}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-slate-100">
                  <span>{activeCheckedInRoom?.displayLabel || 'Phòng đang lưu trú'}</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10px] font-extrabold">
                    Đang lưu trú
                  </span>
                </div>
              )}
            </div>

            {/* Danh sách dịch vụ trả phí gắn cho loại phòng này */}
            {visibleServices.length === 0 ? (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-xs text-slate-600 dark:text-slate-300">
                Loại phòng quý khách đang lưu trú hiện không có dịch vụ trả phí mua thêm nào được Quản lý khách sạn gắn mở bán.
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                    Chọn dịch vụ trả phí thuộc {activeCheckedInRoom?.roomTypeName || 'loại phòng đang ở'} (có thể chọn một hoặc nhiều dịch vụ)
                  </label>
                  <span className="text-[11px] font-semibold text-slate-500">
                    Đã chọn {selectedItemsPayload.length} dịch vụ
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 max-h-64 overflow-y-auto pr-1">
                  {visibleServices.map((svc) => {
                    const qty = Number(cartQuantities[svc.serviceId] || 0);
                    const isPicked = qty > 0;
                    return (
                      <div
                        key={`${svc.roomTypeId}-${svc.serviceId}`}
                        className={`p-3 rounded-xl border transition flex flex-wrap items-center justify-between gap-3 ${
                          isPicked
                            ? 'border-brand-600 bg-brand-50/50 dark:border-brand-400 dark:bg-brand-950/30 ring-1 ring-brand-500/25'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
                        }`}
                      >
                        <div
                          onClick={() =>
                            updateServiceQty(svc.serviceId, isPicked ? 0 : 1)
                          }
                          className="space-y-1 flex-1 min-w-[190px] cursor-pointer"
                        >
                          <div className="font-bold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-1.5 text-xs sm:text-sm">
                            <ShoppingBag className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                            <span>{svc.serviceName}</span>
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {svc.roomTypeName}
                            </span>
                          </div>
                          {svc.remainingFreeTierQuota > 0 && (
                            <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                              Còn {svc.remainingFreeTierQuota} {svc.unit} miễn phí theo hạng phòng
                            </div>
                          )}
                          {svc.activePromotion && (
                            <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md">
                              <Tag className="w-3 h-3" />
                              <span>
                                Giảm ngay{' '}
                                {svc.activePromotion.discountType === 'PERCENT'
                                  ? `${svc.activePromotion.discountValue}% (-${svc.activePromotion.perUnitDiscountAmount.toLocaleString('vi-VN')} ₫)`
                                  : `-${svc.activePromotion.perUnitDiscountAmount.toLocaleString('vi-VN')} ₫`}
                                /{svc.unit} ({svc.activePromotion.campaignCode})
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right tabular-nums">
                            {svc.activePromotion ? (
                              <>
                                <div className="text-[11px] line-through text-slate-400">
                                  {svc.unitPrice.toLocaleString('vi-VN')} ₫/{svc.unit}
                                </div>
                                <div className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
                                  {svc.activePromotion.discountedUnitPrice.toLocaleString('vi-VN')} ₫/{svc.unit}
                                </div>
                              </>
                            ) : (
                              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                {svc.unitPrice.toLocaleString('vi-VN')} ₫/{svc.unit}
                              </div>
                            )}
                          </div>

                          {isPicked ? (
                            <div className="inline-flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden tabular-nums">
                              <button
                                type="button"
                                onClick={() => updateServiceQty(svc.serviceId, qty - 1)}
                                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <input
                                type="number"
                                min={1}
                                max={50}
                                value={qty}
                                onChange={(e) =>
                                  updateServiceQty(
                                    svc.serviceId,
                                    Number(e.target.value) || 1,
                                  )
                                }
                                className="w-11 text-center text-xs font-bold bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => updateServiceQty(svc.serviceId, qty + 1)}
                                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => updateServiceQty(svc.serviceId, 1)}
                              className="px-3 py-1.5 rounded-lg border border-brand-600 text-brand-700 dark:text-brand-300 hover:bg-brand-50 dark:hover:bg-brand-950/40 text-xs font-bold transition cursor-pointer"
                            >
                              + Chọn
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Ghi chú yêu cầu phục vụ */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                Ghi chú thời điểm / yêu cầu phục vụ tại phòng (tùy chọn)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="VD: Nhờ chuẩn bị lúc 18:30 cho phòng..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs sm:text-sm"
              />
            </div>

            {/* Tùy chọn cấn trừ số dư ưu đãi nếu có */}
            {catalog.customerAvailableServiceBalance > 0 && (
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/50 dark:bg-emerald-950/25 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={useBenefitBalance}
                  onChange={(e) => setUseBenefitBalance(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300"
                />
                <div className="space-y-0.5 tabular-nums">
                  <div className="font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>
                      Dùng số dư ưu đãi hiện có ({catalog.customerAvailableServiceBalance.toLocaleString('vi-VN')} ₫) để cấn trừ thêm sau giảm giá
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                    Phần tiền còn lại (nếu có) sẽ được chuyển sang cổng thanh toán online VNPay.
                  </p>
                </div>
              </label>
            )}

            {/* Bảng tổng hợp tiền gốc, số tiền giảm KM và tổng thanh toán VNPay */}
            {preview && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/80 p-4 space-y-2.5 tabular-nums text-xs">
                <div className="font-bold text-slate-800 dark:text-slate-100 flex items-center justify-between">
                  <span>Tóm tắt hóa đơn dịch vụ đi kèm đợt lưu trú</span>
                  <span className="text-[11px] font-semibold text-brand-700 dark:text-brand-300">
                    Cổng thanh toán VNPay
                  </span>
                </div>

                <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {preview.items.map((line) => (
                    <div
                      key={`${line.roomTypeId}-${line.serviceId}`}
                      className="py-1.5 flex items-start justify-between gap-2"
                    >
                      <div>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {line.serviceName} × {line.requestedQuantity} {line.unit}
                        </span>
                        {line.appliedCampaign && line.directDiscountAmount > 0 && (
                          <span className="block text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                            Áp dụng KM {line.appliedCampaign.campaignCode}: giảm -
                            {line.directDiscountAmount.toLocaleString('vi-VN')} ₫
                          </span>
                        )}
                      </div>
                      <div className="text-right">
                        {line.directDiscountAmount > 0 && (
                          <span className="text-[11px] line-through text-slate-400 mr-1.5">
                            {line.grossAmount.toLocaleString('vi-VN')} ₫
                          </span>
                        )}
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          {line.netAmountAfterPromo.toLocaleString('vi-VN')} ₫
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Tổng tiền gốc dịch vụ:</span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {preview.grossAmount.toLocaleString('vi-VN')} ₫
                    </span>
                  </div>
                  {preview.directDiscountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-semibold">
                      <span>Số tiền giảm giá theo chương trình KM:</span>
                      <span>
                        -{preview.directDiscountAmount.toLocaleString('vi-VN')} ₫
                      </span>
                    </div>
                  )}
                  {preview.benefitBalanceApplied > 0 && (
                    <div className="flex justify-between text-sky-700 dark:text-sky-400 font-semibold">
                      <span>Trừ từ số dư ưu đãi khả dụng:</span>
                      <span>
                        -{preview.benefitBalanceApplied.toLocaleString('vi-VN')} ₫
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                    <span>Tổng thanh toán online qua VNPay:</span>
                    <span className="text-brand-700 dark:text-brand-300">
                      {preview.finalPayableAmount.toLocaleString('vi-VN')} ₫
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                  Sau khi thanh toán VNPay thành công, hệ thống sẽ gửi Gmail xác nhận kèm lời cảm ơn và chuyển đơn tới nhân viên lễ tân kiểm tra xác nhận sang trạng thái <strong>Sẵn sàng đáp ứng</strong>.
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
