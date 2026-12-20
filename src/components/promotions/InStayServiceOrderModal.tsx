'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Receipt,
  ShoppingBag,
  Sparkles,
  Tag,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import {
  promotionsApi,
  InStayPurchasableServiceOption,
  InStayServiceCatalogForBookingResponse,
  InStayServiceInvoiceCreatedResult,
  InStayServiceInvoicePreviewResult,
} from '@/services/api/promotions.api';

interface InStayServiceOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  bookingId: string | number;
  bookingCode?: string;
  onInvoiceCreated?: (created: InStayServiceInvoiceCreatedResult) => void;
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
  const [catalog, setCatalog] =
    useState<InStayServiceCatalogForBookingResponse | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [useBenefitBalance, setUseBenefitBalance] = useState<boolean>(false);
  const [note, setNote] = useState<string>('');
  const [preview, setPreview] =
    useState<InStayServiceInvoicePreviewResult | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdInvoice, setCreatedInvoice] =
    useState<InStayServiceInvoiceCreatedResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchCatalog = useCallback(async () => {
    if (!bookingId) return;
    try {
      setLoadingCatalog(true);
      setErrorMsg(null);
      setCreatedInvoice(null);
      const data = await promotionsApi.getInStayServiceCatalog(bookingId);
      setCatalog(data);
      const firstPromoSvc = data.services.find((s) => s.activePromotion !== null);
      const defaultSvc = firstPromoSvc ?? data.services[0] ?? null;
      setSelectedServiceId(defaultSvc ? defaultSvc.serviceId : '');
      setQuantity(1);
      setUseBenefitBalance(false);
      setNote('');
    } catch (err: unknown) {
      setErrorMsg(
        extractErrMessage(
          err,
          'Không thể tải danh mục dịch vụ trả phí thuộc phòng đang lưu trú.',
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

  const refreshPreview = useCallback(
    async (svcId: string, qty: number, applyBalance: boolean) => {
      if (!bookingId || !svcId || qty < 1) {
        setPreview(null);
        return;
      }
      try {
        setLoadingPreview(true);
        setErrorMsg(null);
        const res = await promotionsApi.previewInStayServiceInvoice(bookingId, {
          serviceId: svcId,
          quantity: qty,
          useBenefitBalance: applyBalance,
        });
        setPreview(res);
      } catch (err: unknown) {
        setPreview(null);
        setErrorMsg(
          extractErrMessage(
            err,
            'Không thể tính báo giá hóa đơn dịch vụ tại thời điểm này.',
          ),
        );
      } finally {
        setLoadingPreview(false);
      }
    },
    [bookingId],
  );

  useEffect(() => {
    if (isOpen && selectedServiceId && quantity >= 1 && !createdInvoice) {
      void Promise.resolve().then(() =>
        refreshPreview(selectedServiceId, quantity, useBenefitBalance),
      );
    }
  }, [
    isOpen,
    selectedServiceId,
    quantity,
    useBenefitBalance,
    createdInvoice,
    refreshPreview,
  ]);

  const handleSubmitInvoice = async () => {
    if (!selectedServiceId || quantity < 1) return;
    try {
      setSubmitting(true);
      setErrorMsg(null);
      const created = await promotionsApi.createInStayServiceInvoice(bookingId, {
        serviceId: selectedServiceId,
        quantity,
        useBenefitBalance,
        paymentMethod: useBenefitBalance
          ? preview && preview.finalPayableAmount === 0
            ? 'BENEFIT_BALANCE'
            : 'COMBINED'
          : 'DIRECT_PAYMENT',
        note: note.trim() || undefined,
      });
      setCreatedInvoice(created);
      onInvoiceCreated?.(created);
    } catch (err: unknown) {
      setErrorMsg(
        extractErrMessage(
          err,
          'Không thể tạo và thanh toán hóa đơn dịch vụ mới.',
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const selectedOption: InStayPurchasableServiceOption | null =
    catalog?.services.find((s) => s.serviceId === selectedServiceId) ?? null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Đặt mua & Tạo hóa đơn dịch vụ phòng ${
        catalog?.bookingCode || bookingCode ? `• ${catalog?.bookingCode || bookingCode}` : ''
      }`}
      subtitle="Dịch vụ thuộc phòng đang lưu trú nếu đang có chương trình khuyến mãi do Quản lý tạo sẽ được giảm giá trực tiếp ngay trên hóa đơn lúc tạo."
      maxWidth="2xl"
      footer={
        createdInvoice ? (
          <div className="flex items-center justify-end gap-2 w-full">
            <Button
              variant="outline"
              onClick={() => {
                setCreatedInvoice(null);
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
              Hủy
            </Button>
            <Button
              onClick={handleSubmitInvoice}
              disabled={
                submitting ||
                loadingCatalog ||
                loadingPreview ||
                !selectedServiceId ||
                !preview
              }
            >
              <Receipt className="w-4 h-4 mr-1.5" />
              {submitting
                ? 'Đang tạo hóa đơn...'
                : preview
                  ? `Tạo hóa đơn & Thanh toán ${preview.finalPayableAmount.toLocaleString('vi-VN')} ₫`
                  : 'Tạo hóa đơn & Thanh toán ngay'}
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
            <div className="h-16 rounded-xl ops-skeleton" />
            <div className="h-28 rounded-xl ops-skeleton" />
          </div>
        ) : createdInvoice ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30 p-4 space-y-3 tabular-nums">
            <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200 font-bold text-sm">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>
                Đã tạo & thanh toán hóa đơn dịch vụ {createdInvoice.invoiceCode} thành công!
              </span>
            </div>

            <div className="rounded-lg bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-800/70 p-3.5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Dịch vụ & Hạng phòng:</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {createdInvoice.serviceName} ({createdInvoice.requestedQuantity} {createdInvoice.unit}) • Phòng {createdInvoice.roomTypeName}
                </span>
              </div>
              {createdInvoice.tierFreeUnitsApplied > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                  <span>Suất miễn phí theo hạng phòng còn lại:</span>
                  <span className="font-semibold">
                    {createdInvoice.tierFreeUnitsApplied} {createdInvoice.unit} (Tính phí {createdInvoice.payableQuantity} {createdInvoice.unit})
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Tổng tiền gốc dịch vụ tính phí:</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {createdInvoice.grossAmount.toLocaleString('vi-VN')} ₫
                </span>
              </div>
              {createdInvoice.directPromotionDiscountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-300 font-semibold">
                  <span>
                    Giảm giá trực tiếp ngay trên hóa đơn
                    {createdInvoice.appliedCampaign
                      ? ` (${createdInvoice.appliedCampaign.campaignCode})`
                      : ''}
                    :
                  </span>
                  <span>
                    -{createdInvoice.directPromotionDiscountAmount.toLocaleString('vi-VN')} ₫
                  </span>
                </div>
              )}
              {createdInvoice.benefitBalanceApplied > 0 && (
                <div className="flex justify-between text-sky-700 dark:text-sky-300 font-semibold">
                  <span>Đã trừ từ số dư ưu đãi của khách:</span>
                  <span>
                    -{createdInvoice.benefitBalanceApplied.toLocaleString('vi-VN')} ₫
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-sm font-bold text-slate-900 dark:text-slate-100">
                <span>Số tiền thực thu trên hóa đơn:</span>
                <span>{createdInvoice.finalPayableAmount.toLocaleString('vi-VN')} ₫</span>
              </div>
            </div>
          </div>
        ) : !catalog || catalog.services.length === 0 ? (
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-xs text-slate-600 dark:text-slate-300">
            Hạng phòng của đơn này hiện không có dịch vụ trả phí mua thêm nào đang mở bán.
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Chọn dịch vụ trả phí thuộc phòng đang thuê
              </label>
              <div className="grid grid-cols-1 gap-2 max-h-56 overflow-y-auto pr-1">
                {catalog.services.map((svc) => {
                  const isSelected = svc.serviceId === selectedServiceId;
                  return (
                    <button
                      key={`${svc.roomTypeId}-${svc.serviceId}`}
                      type="button"
                      onClick={() => setSelectedServiceId(svc.serviceId)}
                      className={`text-left p-3 rounded-xl border transition cursor-pointer flex flex-wrap items-center justify-between gap-2 ${
                        isSelected
                          ? 'border-brand-600 bg-brand-50/50 dark:border-brand-400 dark:bg-brand-950/30 ring-1 ring-brand-500/30'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="font-bold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-1.5 text-xs sm:text-sm">
                          <ShoppingBag className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
                          <span>{svc.serviceName}</span>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            Phòng {svc.roomTypeName}
                          </span>
                        </div>
                        {svc.remainingFreeTierQuota > 0 && (
                          <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                            Còn {svc.remainingFreeTierQuota} {svc.unit} miễn phí theo hạng phòng
                          </div>
                        )}
                        {svc.activePromotion && (
                          <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md mt-0.5">
                            <Tag className="w-3 h-3" />
                            <span>
                              Đang giảm ngay{' '}
                              {svc.activePromotion.discountType === 'PERCENT'
                                ? `${svc.activePromotion.discountValue}%`
                                : `${svc.activePromotion.perUnitDiscountAmount.toLocaleString('vi-VN')} ₫`}
                              /{svc.unit} ({svc.activePromotion.campaignCode})
                            </span>
                          </div>
                        )}
                      </div>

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
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedOption && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Số lượng ({selectedOption.unit})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={quantity}
                    onChange={(e) => {
                      const next = Math.max(1, Math.min(50, Number(e.target.value) || 1));
                      setQuantity(next);
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs sm:text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Ghi chú phục vụ (tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="VD: Đặt khung giờ chiều tại phòng / khu Spa"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs sm:text-sm"
                  />
                </div>
              </div>
            )}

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
                      Dùng số dư ưu đãi hiện có ({catalog.customerAvailableServiceBalance.toLocaleString('vi-VN')} ₫) để trừ tiếp phần còn lại
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                    Hệ thống luôn trừ khuyến mãi trực tiếp của dịch vụ trước, sau đó mới cấn trừ số dư ưu đãi.
                  </p>
                </div>
              </label>
            )}

            {preview && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 p-3.5 space-y-2 tabular-nums text-xs">
                <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center justify-between">
                  <span>Chi tiết hóa đơn dự kiến (Giảm ngay lúc tạo hóa đơn)</span>
                  {loadingPreview && (
                    <span className="text-[11px] font-normal text-slate-500">Đang tính...</span>
                  )}
                </div>

                {preview.tierFreeUnitsApplied > 0 && (
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                    <span>Định mức miễn phí theo hạng phòng ({preview.roomTypeName}):</span>
                    <span className="font-semibold">
                      Miễn phí {preview.tierFreeUnitsApplied} {preview.unit} • Tính tiền {preview.payableQuantity} {preview.unit}
                    </span>
                  </div>
                )}

                <div className="flex justify-between text-slate-700 dark:text-slate-300">
                  <span>
                    Tiền gốc ({preview.payableQuantity} {preview.unit} ×{' '}
                    {preview.unitPrice.toLocaleString('vi-VN')} ₫):
                  </span>
                  <span className="font-semibold">
                    {preview.grossAmount.toLocaleString('vi-VN')} ₫
                  </span>
                </div>

                <div className="flex justify-between text-emerald-700 dark:text-emerald-300 font-semibold">
                  <span>
                    Giảm giá trực tiếp từ chương trình KM
                    {preview.appliedCampaign
                      ? ` (${preview.appliedCampaign.campaignName} · ${preview.appliedCampaign.campaignCode})`
                      : ' (Hiện không có KM cho dịch vụ này)'}
                    :
                  </span>
                  <span>
                    -{preview.directPromotionDiscountAmount.toLocaleString('vi-VN')} ₫
                  </span>
                </div>

                {preview.benefitBalanceApplied > 0 && (
                  <div className="flex justify-between text-sky-700 dark:text-sky-300 font-semibold">
                    <span>Cấn trừ thêm từ số dư ưu đãi khách hàng:</span>
                    <span>-{preview.benefitBalanceApplied.toLocaleString('vi-VN')} ₫</span>
                  </div>
                )}

                <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  <span>Tổng cần thanh toán trên hóa đơn:</span>
                  <span className="text-brand-700 dark:text-brand-300">
                    {preview.finalPayableAmount.toLocaleString('vi-VN')} ₫
                  </span>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
