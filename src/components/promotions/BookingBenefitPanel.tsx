'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Sparkles, CheckCircle2, RefreshCw, AlertCircle, ShoppingBag } from 'lucide-react';
import {
  promotionsApi,
  BookingBenefitFolioResponse,
} from '@/services/api/promotions.api';
import { servicesApi, ServiceRequest } from '@/services/api/services.api';
import { Button } from '@/components/ui/Button';
import { InStayServiceOrderModal } from './InStayServiceOrderModal';

interface BookingBenefitPanelProps {
  bookingId: string | number;
  mode: 'STAFF' | 'CUSTOMER';
  bookingStatus?: string;
}

type RefundChannel = 'VNPAY_PROVIDER' | 'BANK_TRANSFER_PROOF' | 'CASH_RECEIPT';

const BENEFIT_KIND_LABELS: Record<string, string> = {
  ROOM_PRICE_ADJUSTMENT: 'Điều chỉnh giảm giá phòng',
  SERVICE_BENEFIT_CREDIT: 'Tín dụng dịch vụ tặng kèm',
  INCLUDED_QUOTA: 'Suất dịch vụ miễn phí',
};

const ACCOUNT_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đang hiệu lực',
  SETTLED: 'Đã tất toán',
  EXPIRED: 'Hết hạn',
  CANCELLED: 'Đã hủy',
};

function extractErrMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybe = err as { response?: { data?: { message?: string | string[] } }; message?: string };
    const msg = maybe.response?.data?.message;
    if (Array.isArray(msg) && msg.length > 0) return msg.join(', ');
    if (typeof msg === 'string' && msg.trim()) return msg;
    if (typeof maybe.message === 'string' && maybe.message.trim()) return maybe.message;
  }
  return fallback;
}

export function BookingBenefitPanel({
  bookingId,
  mode,
  bookingStatus,
}: BookingBenefitPanelProps) {
  const [folio, setFolio] = useState<BookingBenefitFolioResponse | null>(null);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [redeemAmount, setRedeemAmount] = useState('');
  const [serviceReqId, setServiceReqId] = useState('');
  const [reason, setReason] = useState('');
  const [payoutReceiptRef, setPayoutReceiptRef] = useState('');
  const [refundChannel, setRefundChannel] = useState<RefundChannel>('VNPAY_PROVIDER');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [isServiceOrderModalOpen, setIsServiceOrderModalOpen] = useState(false);

  const effectiveBookingStatus =
    bookingStatus || folio?.postPaymentSupportPreview?.bookingStatus || '';
  const canOrderInStayServices =
    !effectiveBookingStatus ||
    ['PENDING', 'CONFIRMED', 'CHECKED_IN'].includes(effectiveBookingStatus);

  const loadFolio = useCallback(async () => {
    try {
      setLoading(true);
      const [data, reqs] = await Promise.all([
        promotionsApi.getBookingFolio(bookingId),
        mode === 'STAFF'
          ? servicesApi.getRequestsByBooking(Number(bookingId)).catch(() => [])
          : Promise.resolve([]),
      ]);
      setFolio(data);
      setServiceRequests(Array.isArray(reqs) ? reqs : []);
    } catch {
      setFolio(null);
    } finally {
      setLoading(false);
    }
  }, [bookingId, mode]);

  useEffect(() => {
    if (bookingId) {
      void Promise.resolve().then(loadFolio);
    }
  }, [bookingId, loadFolio]);

  const handleEvaluate = async () => {
    try {
      setSubmitting(true);
      if (mode === 'STAFF') {
        const res = await promotionsApi.settleBookingPostPaymentReward(bookingId);
        if (res.newlySettledRewardAmount > 0) {
          setNotice({
            type: 'success',
            text: `Đã xét bù trừ và cộng +${res.newlySettledRewardAmount.toLocaleString('vi-VN')} ₫ phần thưởng khuyến mãi vào số dư riêng của khách hàng (Hóa đơn gốc ${res.originalInvoicePaidAmount.toLocaleString('vi-VN')} ₫ giữ nguyên).`,
          });
        } else if (res.skipReason === 'STAY_OUTSIDE_PROMOTION_WINDOW') {
          setNotice({
            type: 'error',
            text: 'Kỳ lưu trú / nhận phòng trong hóa đơn nằm ngoài thời gian diễn ra chương trình giảm giá — Không áp dụng và không xét bù bổ sung (0 ₫).',
          });
        } else if (res.skipReason === 'NO_MATCHING_PAID_ITEMS_FOR_ACTIVE_CAMPAIGNS') {
          setNotice({
            type: 'error',
            text: 'Hóa đơn của khách không có hạng phòng thuộc chương trình giảm phòng hoặc khách không đặt mua kèm dịch vụ trả phí đang giảm giá — Không cộng bù (0 ₫).',
          });
        } else if (res.skipReason === 'NOT_PAID') {
          setNotice({
            type: 'error',
            text: 'Đơn đặt phòng chưa hoàn tất thanh toán nên chưa thuộc diện xét bù hậu thanh toán.',
          });
        } else {
          setNotice({
            type: 'success',
            text: 'Toàn bộ phần thưởng ưu đãi hợp lệ của đơn đã được cộng đầy đủ vào số dư riêng của khách hàng.',
          });
        }
      } else {
        const res = await promotionsApi.compensateInStayBooking(bookingId);
        if (!res.eligible && res.skipReason === 'GUEST_NOT_IN_STAY_CHECKED_IN') {
          setNotice({
            type: 'error',
            text: 'Khách hàng chưa làm thủ tục nhận phòng / chưa lưu trú thực tế tại phòng nên chưa tính cộng bù ưu đãi vào số dư.',
          });
        } else if (Number(res.totalCompensatedAmount || 0) > 0) {
          setNotice({
            type: 'success',
            text: `Đã cộng bù ${Number(res.totalCompensatedAmount).toLocaleString('vi-VN')} ₫ giá trị giảm giá phát sinh trong kỳ lưu trú vào số dư khách hàng.`,
          });
        } else {
          setNotice({
            type: 'success',
            text: 'Đã kiểm tra ưu đãi lưu trú: tất cả chương trình đủ điều kiện (phòng đang ở & dịch vụ trả phí đã dùng) đã được đồng bộ đầy đủ vào số dư.',
          });
        }
      }
      await loadFolio();
    } catch (err: unknown) {
      setNotice({ type: 'error', text: extractErrMessage(err, 'Không thể xét bù trừ ưu đãi lưu trú') });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptConsent = async (accountId: string) => {
    if (mode !== 'CUSTOMER') {
      setNotice({
        type: 'error',
        text: 'Chỉ chính khách hàng sở hữu đơn đặt phòng mới được xác nhận đồng ý chuyển tiền hoàn thành tín dụng dịch vụ.',
      });
      return;
    }
    try {
      setSubmitting(true);
      await promotionsApi.acceptRoomAdjustmentAsCredit(bookingId, accountId, {
        channel: 'CUSTOMER_APP',
        termsVersion: 'v1.0',
      });
      setNotice({
        type: 'success',
        text: 'Đã xác nhận đồng ý dùng khoản giảm giá phòng để cấn trừ dịch vụ tại khách sạn.',
      });
      await loadFolio();
    } catch (err: unknown) {
      setNotice({ type: 'error', text: extractErrMessage(err, 'Không thể xác nhận đồng ý cấn trừ') });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceReqId.trim()) {
      setNotice({ type: 'error', text: 'Bắt buộc chọn phiếu yêu cầu dịch vụ hợp lệ của đơn đặt phòng trước khi cấn trừ.' });
      return;
    }
    const amt = redeemAmount ? Number(redeemAmount) : undefined;
    try {
      setSubmitting(true);
      const res = await promotionsApi.redeemBenefit({
        bookingId: String(bookingId),
        serviceRequestId: serviceReqId.trim(),
        requestedAmount: amt && amt > 0 ? amt : undefined,
        idempotencyKey: `redeem_${bookingId}_${serviceReqId.trim()}_${amt || 'full'}`,
        reason: reason.trim() || `Cấn trừ phiếu dịch vụ #${serviceReqId.trim()}`,
      });
      setRedeemAmount('');
      setServiceReqId('');
      setReason('');
      setNotice({
        type: 'success',
        text: `Đã cấn trừ ${Number(res.redeemedAmount || 0).toLocaleString('vi-VN')} ₫ cho phiếu DV #${res.serviceRequestId}. Khách cần trả thêm: ${Number(res.remainingServicePayable || 0).toLocaleString('vi-VN')} ₫`,
      });
      await loadFolio();
    } catch (err: unknown) {
      setNotice({ type: 'error', text: extractErrMessage(err, 'Không thể cấn trừ dịch vụ') });
    } finally {
      setSubmitting(false);
    }
  };

  const getRefundIntentStatusLabel = (status?: string) => {
    switch (status) {
      case 'REQUESTED':
        return 'Đã gửi yêu cầu';
      case 'PROCESSING':
        return 'Đang xử lý';
      case 'UNKNOWN_RECONCILE':
        return 'Chờ đối soát';
      case 'SIMULATED_SUCCEEDED':
        return 'Đã mô phỏng hoàn';
      case 'MANUAL_TEST_VERIFIED':
        return 'Đã xác nhận phiếu chi thử nghiệm';
      case 'SANDBOX_ACCEPTED':
      case 'SANDBOX_SETTLED':
        return 'Đã xác nhận hoàn thử nghiệm';
      case 'FAILED':
        return 'Thất bại';
      default:
        return status || 'Đang xử lý';
    }
  };

  const handleSettleRefund = async (accountId: string) => {
    if (refundChannel !== 'VNPAY_PROVIDER' && !payoutReceiptRef.trim()) {
      setNotice({ type: 'error', text: 'Vui lòng nhập mã chứng từ chi / biên lai hoàn tiền trước khi tất toán.' });
      return;
    }
    try {
      setSubmitting(true);
      const res = await promotionsApi.settleRefund(bookingId, accountId, {
        idempotencyKey: `settle_${bookingId}_${accountId}`,
        channel: refundChannel,
        payoutReceiptRef: payoutReceiptRef.trim() || undefined,
        reason: 'Tất toán hoàn tiền chênh lệch giảm giá phòng',
      });
      const amtText = Number(
        res.simulatedRefundAmount || res.settledRefundAmount || res.reservedRefundAmount || 0,
      ).toLocaleString('vi-VN');
      let msg = `Đã gửi yêu cầu hoàn ${amtText} ₫ (${getRefundIntentStatusLabel(res.status)}).`;
      if (res.status === 'SIMULATED_SUCCEEDED' || res.status === 'MANUAL_TEST_VERIFIED') {
        msg = `Đã mô phỏng hoàn ${amtText} ₫ (${getRefundIntentStatusLabel(res.status)}).`;
      } else if (res.status === 'SANDBOX_SETTLED' || res.status === 'SANDBOX_ACCEPTED') {
        msg = `Đã xác nhận hoàn thử nghiệm ${amtText} ₫ (${getRefundIntentStatusLabel(res.status)}).`;
      } else if (res.status === 'UNKNOWN_RECONCILE') {
        msg = `Lệnh hoàn ${amtText} ₫ đang chờ đối soát — tuyệt đối không gửi lại thủ công.`;
      }
      setNotice({ type: 'success', text: msg });
      setPayoutReceiptRef('');
      await loadFolio();
    } catch (err: unknown) {
      setNotice({ type: 'error', text: extractErrMessage(err, 'Không thể tất toán hoàn tiền') });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/60 space-y-2.5">
        <div className="h-4 w-56 rounded ops-skeleton" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="h-14 rounded-lg ops-skeleton" />
          <div className="h-14 rounded-lg ops-skeleton" />
          <div className="h-14 rounded-lg ops-skeleton" />
          <div className="h-14 rounded-lg ops-skeleton" />
        </div>
      </div>
    );
  }

  const controlCls =
    'px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/25';

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-900/70 p-4 space-y-3 text-xs">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h4 className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 text-xs sm:text-sm">
          <Sparkles className="w-4 h-4 text-amber-500" />
          <span>
            {mode === 'CUSTOMER'
              ? 'Số dư hoàn bù ưu đãi lưu trú & quyền lợi của bạn'
              : 'Sổ số dư hoàn bù ưu đãi lưu trú, hoàn tiền & cấn trừ dịch vụ'}
          </span>
        </h4>
        <div className="flex items-center gap-2 flex-wrap">
          {canOrderInStayServices && (
            <Button
              size="sm"
              variant="primary"
              disabled={submitting}
              onClick={() => setIsServiceOrderModalOpen(true)}
            >
              <ShoppingBag className="w-3.5 h-3.5 mr-1" />
              Mua thêm dịch vụ (Giảm ngay nếu có KM)
            </Button>
          )}
          <Button size="sm" variant="outline" disabled={submitting} onClick={handleEvaluate}>
            <RefreshCw className="w-3.5 h-3.5 mr-1" />
            {mode === 'CUSTOMER'
              ? 'Đồng bộ số dư ưu đãi đang ở'
              : 'Xét bù trừ phần thưởng KM cho khách'}
          </Button>
          <button
            type="button"
            onClick={loadFolio}
            className="text-xs font-semibold text-brand-600 dark:text-brand-300 hover:underline cursor-pointer"
          >
            Làm mới
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`p-2.5 rounded-lg border flex items-center gap-2 ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200'
          }`}
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      {folio && (
        <>
          {mode === 'STAFF' && folio.isDemoMode !== false && (
            <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200 font-medium flex flex-wrap items-center justify-between gap-2">
              <span>Chế độ đối soát hoàn tiền: {folio.refundProviderMode || 'MOCK'}</span>
              {Number(folio.simulatedRefundedAmount || 0) > 0 && (
                <span className="tabular-nums font-semibold">
                  Đã mô phỏng hoàn: {Number(folio.simulatedRefundedAmount).toLocaleString('vi-VN')} ₫
                </span>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 tabular-nums">
            <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Tổng đơn ghi nhận trên VNPay</span>
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5 block">
                {Number(folio.originalEstimatedTotal || 0).toLocaleString('vi-VN')} ₫
              </span>
            </div>
            <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60">
              <span className="text-[11px] text-amber-700 dark:text-amber-300 block">Chờ hoàn tiền</span>
              <span className="text-sm font-bold text-amber-700 dark:text-amber-300 mt-0.5 block">
                {Number(folio.adjustmentRefundableWithoutConsent ?? folio.refundReceivableAmount ?? 0).toLocaleString('vi-VN')} ₫
              </span>
            </div>
            <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/60">
              <span className="text-[11px] text-emerald-700 dark:text-emerald-300 block">
                {mode === 'CUSTOMER' ? 'Số dư ưu đãi của bạn' : 'Số dư khách hàng (Bù & Cấn trừ)'}
              </span>
              <span className="text-sm font-bold text-emerald-700 dark:text-emerald-300 mt-0.5 block">
                {Number(
                  folio.customerTotalAvailableBalance ?? folio.availableServiceCredit ?? 0,
                ).toLocaleString('vi-VN')}{' '}
                ₫
                {folio.availableQuota > 0 ? ` • ${folio.availableQuota} suất` : ''}
              </span>
              {Number(folio.inStayCompensatedGrantedTotal || 0) > 0 && (
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium block mt-0.5">
                  Đã bù khi đang ở: +{Number(folio.inStayCompensatedGrantedTotal).toLocaleString('vi-VN')} ₫
                </span>
              )}
            </div>
            <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] text-slate-600 dark:text-slate-400 block">Nghĩa vụ quyền lợi ròng</span>
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5 block">
                {Number(folio.totalOutstandingLiability ?? folio.refundReceivableAmount ?? 0).toLocaleString('vi-VN')} ₫
              </span>
              {Number(folio.pendingRefundSettlementAmount || 0) > 0 && (
                <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold block mt-0.5">
                  Đang xử lý hoàn: {Number(folio.pendingRefundSettlementAmount).toLocaleString('vi-VN')} ₫
                </span>
              )}
            </div>
          </div>

          {folio.postPaymentSupportPreview &&
            folio.postPaymentSupportPreview.totalSupplementarySupportAmount > 0 && (
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/70 space-y-2 tabular-nums">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-slate-900 dark:text-slate-100">
                    Bảng tính xét bù ưu đãi diễn ra sau thanh toán (Không trừ hóa đơn gốc:{' '}
                    {Number(
                      folio.postPaymentSupportPreview.originalInvoicePaidAmount ||
                        folio.originalEstimatedTotal ||
                        0,
                    ).toLocaleString('vi-VN')}{' '}
                    ₫)
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold">
                    Tổng hỗ trợ bổ sung: +
                    {Number(
                      folio.postPaymentSupportPreview.totalSupplementarySupportAmount,
                    ).toLocaleString('vi-VN')}{' '}
                    ₫
                  </span>
                </div>

                {folio.postPaymentSupportPreview.roomNightSupportLines.map((line) => {
                  const perNight =
                    line.perNightSupportAmount ??
                    (line.overlappingNightsCount > 0
                      ? Math.round(line.supplementarySupportAmount / line.overlappingNightsCount)
                      : 0);
                  return (
                    <div
                      key={`rn-${line.campaignId}-${line.unitKey}`}
                      className="p-2 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-800/60 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                    >
                      <div>
                        <span className="font-bold text-emerald-800 dark:text-emerald-300">
                          [Luồng 1 · Giảm tiền phòng mỗi đêm]
                        </span>{' '}
                        Phòng đang thuê: <strong>{line.roomTypeName}</strong> ({line.quantity} phòng ×{' '}
                        {line.overlappingNightsCount} đêm trùng đợt CT {line.campaignCode}
                        {perNight > 0 ? ` · +${perNight.toLocaleString('vi-VN')} ₫/đêm` : ''})
                      </div>
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">
                        +{line.supplementarySupportAmount.toLocaleString('vi-VN')} ₫ (Dự kiến bù khi lưu trú)
                      </span>
                    </div>
                  );
                })}

                {folio.postPaymentSupportPreview.paidServiceSupportLines.map((line) => {
                  const totalOrdered =
                    line.totalOrderedQuantity ??
                    line.includedFreeUnitsExcluded + line.paidQuantity;
                  return (
                    <div
                      key={`ps-${line.campaignId}-${line.usageKey}`}
                      className="p-2 rounded-lg bg-sky-50/60 dark:bg-sky-950/25 border border-sky-200/70 dark:border-sky-800/60 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                    >
                      <div>
                        <span className="font-bold text-sky-800 dark:text-sky-300">
                          [Luồng 2 · Giảm dịch vụ trả phí thuộc phòng đang thuê]
                        </span>{' '}
                        Dịch vụ: <strong>{line.serviceName}</strong>
                        {line.roomTypeName ? ` (thuộc phòng ${line.roomTypeName})` : ''} ·{' '}
                        {line.includedFreeUnitsExcluded > 0
                          ? `Khách đặt ${totalOrdered} vé, hạng phòng tặng miễn phí ${line.includedFreeUnitsExcluded} vé → Chỉ tính bù đúng ${line.paidQuantity} vé trả phí`
                          : `Tính đủ trên ${line.paidQuantity} vé đã thanh toán`}{' '}
                        · CT {line.campaignCode}
                      </div>
                      <span className="font-bold text-sky-700 dark:text-sky-300">
                        +{line.supplementarySupportAmount.toLocaleString('vi-VN')} ₫ (Chờ xét bù vào số dư)
                      </span>
                    </div>
                  );
                })}

                {folio.postPaymentSupportPreview.creditedSupportItems.map((item) => (
                  <div
                    key={`cr-${item.accountId}`}
                    className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                  >
                    <div>
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        {item.flowKind === 'ROOM_NIGHT_RENTAL'
                          ? '[Luồng 1 · Đã bù tiền phòng mỗi đêm]'
                          : '[Luồng 2 · Đã bù dịch vụ trả phí thuộc phòng đang thuê]'}
                      </span>{' '}
                      <span>{item.note}</span>
                    </div>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                      +{item.grantedAmount.toLocaleString('vi-VN')} ₫ (Đã cộng số dư)
                    </span>
                  </div>
                ))}
              </div>
            )}

          {folio.accounts?.map((acc) => (
            <div
              key={acc.id}
              className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
            >
              <div>
                <div className="font-semibold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-1.5">
                  <span>{acc.note || BENEFIT_KIND_LABELS[acc.benefitKind] || `Quyền lợi #${acc.id}`}</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium">
                    {ACCOUNT_STATUS_LABELS[acc.status] || acc.status}
                  </span>
                  {acc.sourceType === 'IN_STAY_BALANCE_COMPENSATION' && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[10px] font-semibold">
                      Đã cộng vào số dư khách hàng
                    </span>
                  )}
                </div>
                <div className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Đã cấp: <strong className="text-slate-700 dark:text-slate-200">{Number(acc.grantedAmount).toLocaleString('vi-VN')} ₫</strong> • Đã dùng:{' '}
                  <strong className="text-slate-700 dark:text-slate-200">{Number(acc.redeemedAmount).toLocaleString('vi-VN')} ₫</strong> • Đã hoàn:{' '}
                  <strong className="text-slate-700 dark:text-slate-200">{Number(acc.refundedAmount || 0).toLocaleString('vi-VN')} ₫</strong> • Còn lại:{' '}
                  <strong className="text-emerald-700 dark:text-emerald-400">{Number(acc.availableAmount).toLocaleString('vi-VN')} ₫</strong>
                  {acc.availableQuota > 0 ? ` (${acc.availableQuota}/${acc.grantedQuota} suất)` : ''}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {mode === 'CUSTOMER' &&
                  acc.benefitKind === 'ROOM_PRICE_ADJUSTMENT' &&
                  !acc.customerAcceptedCredit &&
                  Number(acc.availableAmount) > 0 && (
                    <Button size="sm" onClick={() => handleAcceptConsent(acc.id)} disabled={submitting}>
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                      Đồng ý dùng tiền hoàn để cấn trừ dịch vụ
                    </Button>
                  )}
                {mode === 'STAFF' &&
                  acc.benefitKind === 'ROOM_PRICE_ADJUSTMENT' &&
                  !acc.customerAcceptedCredit &&
                  Number(acc.availableAmount) > 0 && (
                    <span className="px-2.5 py-1 rounded-md bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-[11px] font-medium">
                      Chờ khách hàng xác nhận đồng ý trên ứng dụng
                    </span>
                  )}
                {mode === 'STAFF' &&
                  acc.benefitKind === 'ROOM_PRICE_ADJUSTMENT' &&
                  acc.status === 'APPROVED' &&
                  Number(acc.availableAmount) > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={refundChannel}
                        onChange={(e) => setRefundChannel(e.target.value as RefundChannel)}
                        className={controlCls}
                      >
                        <option value="VNPAY_PROVIDER">Hoàn qua VNPay</option>
                        <option value="BANK_TRANSFER_PROOF">Chuyển khoản (Có UNC)</option>
                        <option value="CASH_RECEIPT">Tiền mặt (Có phiếu chi)</option>
                      </select>
                      {refundChannel !== 'VNPAY_PROVIDER' && (
                        <input
                          type="text"
                          value={payoutReceiptRef}
                          onChange={(e) => setPayoutReceiptRef(e.target.value)}
                          placeholder="Mã UNC/Phiếu chi *"
                          className={`${controlCls} w-36`}
                        />
                      )}
                      <Button size="sm" variant="outline" onClick={() => handleSettleRefund(acc.id)} disabled={submitting}>
                        Tất toán hoàn {Number(acc.availableAmount).toLocaleString('vi-VN')} ₫
                      </Button>
                    </div>
                  )}
              </div>
            </div>
          ))}

          {mode === 'STAFF' && (Number(folio.availableServiceCredit) > 0 || Number(folio.availableQuota) > 0) && (
            <form onSubmit={handleRedeem} className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
              <select
                required
                value={serviceReqId}
                onChange={(e) => {
                  const val = e.target.value;
                  setServiceReqId(val);
                  const found = serviceRequests.find((r) => String(r.id) === val);
                  if (found) {
                    const due =
                      found.remainingPayable !== undefined
                        ? Number(found.remainingPayable)
                        : Number(found.totalPrice || 0);
                    setRedeemAmount(String(Math.max(0, Math.round(due))));
                  }
                }}
                className={`${controlCls} min-w-[230px]`}
              >
                <option value="">-- Chọn phiếu dịch vụ của đơn * --</option>
                {serviceRequests
                  .filter(
                    (r) =>
                      r.status !== 'CANCELLED' &&
                      r.status !== 'FAILED' &&
                      (r.remainingPayable === undefined || Number(r.remainingPayable) > 0),
                  )
                  .map((r) => {
                    const due =
                      r.remainingPayable !== undefined
                        ? Number(r.remainingPayable)
                        : Number(r.totalPrice || 0);
                    return (
                      <option key={r.id} value={String(r.id)}>
                        #{r.id} - {r.serviceName} (Còn thu: {due.toLocaleString('vi-VN')} ₫ - {r.status})
                      </option>
                    );
                  })}
              </select>
              <input
                type="number"
                min={1000}
                value={redeemAmount}
                onChange={(e) => setRedeemAmount(e.target.value)}
                placeholder="Số tiền cấn trừ"
                className={`tabular-nums ${controlCls} w-40`}
              />
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ghi chú đối soát (VD: Giặt ủi phòng 302)"
                className={`${controlCls} flex-1 min-w-[160px]`}
              />
              <Button size="sm" type="submit" disabled={submitting || !serviceReqId}>
                Cấn trừ phiếu dịch vụ
              </Button>
            </form>
          )}
        </>
      )}

      <InStayServiceOrderModal
        isOpen={isServiceOrderModalOpen}
        onClose={() => setIsServiceOrderModalOpen(false)}
        bookingId={bookingId}
        bookingCode={folio?.bookingCode}
        onInvoiceCreated={(created) => {
          setNotice({
            type: 'success',
            text:
              created.directPromotionDiscountAmount > 0
                ? `Đã tạo hóa đơn dịch vụ ${created.invoiceCode} (${created.serviceName}): giảm ngay -${created.directPromotionDiscountAmount.toLocaleString('vi-VN')} ₫ theo chương trình khuyến mãi lúc tạo hóa đơn. Thanh toán thực tế: ${created.finalPayableAmount.toLocaleString('vi-VN')} ₫.`
                : `Đã tạo và thanh toán hóa đơn dịch vụ ${created.invoiceCode} (${created.serviceName}): ${created.finalPayableAmount.toLocaleString('vi-VN')} ₫.`,
          });
          void loadFolio();
        }}
      />
    </div>
  );
}
