'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BedDouble,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  promotionsApi,
  PostPaymentRewardBookingInspection,
  PostPaymentRewardCandidatesResponse,
  PostPaymentRewardSkipReason,
} from '@/services/api/promotions.api';

interface PostPaymentRewardSettlementModalProps {
  isOpen: boolean;
  onClose: () => void;
  hotelId?: string | number;
  focusBookingId?: string | number | null;
  focusBookingCode?: string | null;
  onSettled?: () => void;
}

const SKIP_REASON_MESSAGES: Record<PostPaymentRewardSkipReason, string> = {
  NOT_PAID: 'Đơn đặt phòng này chưa hoàn tất thanh toán nên không thuộc diện xét bù hậu thanh toán.',
  BOOKING_CANCELLED_OR_INVALID_STATUS:
    'Đơn đặt phòng đã hủy bỏ, bị từ chối hoặc đã đóng kỳ vắng mặt nên không được xét bù.',
  NO_ACTIVE_CAMPAIGNS: 'Hiện tại khách sạn chưa có chương trình giảm giá nào đang hoạt động.',
  STAY_OUTSIDE_PROMOTION_WINDOW:
    'Kỳ lưu trú / nhận phòng trong hóa đơn nằm ngoài thời gian diễn ra chương trình giảm giá (VD: chương trình đã kết thúc trước ngày check-in) — Không áp dụng cho hóa đơn và không xét bù bổ sung (0 ₫).',
  PAID_AFTER_CAMPAIGN_PUBLISHED:
    'Đơn được thanh toán sau khi chương trình đã công bố (thuộc nhánh giảm giá trực tiếp lúc thanh toán, không xét bù thêm).',
  NO_MATCHING_PAID_ITEMS_FOR_ACTIVE_CAMPAIGNS:
    'Hóa đơn của khách không có hạng phòng thuộc chương trình giảm phòng hoặc khách không đặt mua kèm dịch vụ trả phí đang giảm giá — Không cộng tiền hỗ trợ bổ sung (0 ₫).',
  ALREADY_FULLY_SETTLED:
    'Toàn bộ phần thưởng ưu đãi hợp lệ của đơn này đã được cộng đầy đủ vào số dư riêng của khách hàng.',
};

function extractErrText(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybe = err as {
      response?: { data?: { message?: string | string[] } };
      message?: string;
    };
    const msg = maybe.response?.data?.message;
    if (Array.isArray(msg) && msg.length > 0) return msg.join(', ');
    if (typeof msg === 'string' && msg.trim()) return msg;
    if (typeof maybe.message === 'string' && maybe.message.trim()) return maybe.message;
  }
  return fallback;
}

export function PostPaymentRewardSettlementModal({
  isOpen,
  onClose,
  hotelId,
  focusBookingId,
  focusBookingCode,
  onSettled,
}: PostPaymentRewardSettlementModalProps) {
  const [loading, setLoading] = useState(false);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [singleInspection, setSingleInspection] =
    useState<PostPaymentRewardBookingInspection | null>(null);
  const [queueData, setQueueData] =
    useState<PostPaymentRewardCandidatesResponse | null>(null);
  const [staffNote, setStaffNote] = useState('');
  const [notice, setNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      if (focusBookingId) {
        const res = await promotionsApi.inspectBookingPostPaymentReward(focusBookingId);
        setSingleInspection(res);
        setQueueData(null);
      } else {
        const res = await promotionsApi.listPostPaymentRewardCandidates(hotelId);
        setQueueData(res);
        setSingleInspection(null);
      }
    } catch (err: unknown) {
      setNotice({
        type: 'error',
        text: extractErrText(
          err,
          'Không thể tải dữ liệu xét bù trừ phần thưởng khuyến mãi.',
        ),
      });
    } finally {
      setLoading(false);
    }
  }, [focusBookingId, hotelId]);

  useEffect(() => {
    if (!isOpen) return;
    void Promise.resolve().then(() => {
      setNotice(null);
      setStaffNote('');
      return loadData();
    });
  }, [isOpen, loadData]);

  const handleSettleBooking = async (bookingId: string) => {
    try {
      setSubmittingId(bookingId);
      const res = await promotionsApi.settleBookingPostPaymentReward(
        bookingId,
        staffNote.trim() || undefined,
      );
      if (res.newlySettledRewardAmount > 0) {
        setNotice({
          type: 'success',
          text: `Đã xét bù trừ và cộng +${res.newlySettledRewardAmount.toLocaleString('vi-VN')} ₫ vào số dư riêng của khách hàng cho đơn ${res.bookingCode} (Hóa đơn gốc ${res.originalInvoicePaidAmount.toLocaleString('vi-VN')} ₫ giữ nguyên).`,
        });
        onSettled?.();
      } else {
        const reasonMsg = res.skipReason
          ? SKIP_REASON_MESSAGES[res.skipReason]
          : 'Không phát sinh khoản thưởng mới cần cộng thêm.';
        setNotice({
          type: res.alreadyCreditedRewardAmount > 0 ? 'success' : 'error',
          text: reasonMsg,
        });
      }
      await loadData();
    } catch (err: unknown) {
      setNotice({
        type: 'error',
        text: extractErrText(err, 'Không thể thực hiện xét bù trừ phần thưởng.'),
      });
    } finally {
      setSubmittingId(null);
    }
  };

  const handleBatchSettleAll = async () => {
    const targetHotelId =
      hotelId || (queueData?.hotelIds.length === 1 ? queueData.hotelIds[0] : null);
    if (!targetHotelId) return;
    try {
      setSubmittingId('BATCH_ALL');
      const res = await promotionsApi.settleHotelPostPaymentRewards(targetHotelId);
      setNotice({
        type: 'success',
        text:
          res.totalNewlySettledRewardAmount > 0
            ? `Đã duyệt bù thành công ${res.settledBookingsCount} đơn đủ điều kiện, tổng cộng +${res.totalNewlySettledRewardAmount.toLocaleString('vi-VN')} ₫ vào số dư các khách hàng.`
            : 'Tất cả đơn đủ điều kiện tại khách sạn đã được cộng bù đầy đủ từ trước.',
      });
      onSettled?.();
      await loadData();
    } catch (err: unknown) {
      setNotice({
        type: 'error',
        text: extractErrText(err, 'Không thể duyệt bù hàng loạt.'),
      });
    } finally {
      setSubmittingId(null);
    }
  };

  const renderBookingCard = (item: PostPaymentRewardBookingInspection) => (
    <div
      key={item.bookingId}
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs tabular-nums"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono font-bold text-sm text-brand-700 dark:text-brand-300">
              {item.bookingCode}
            </span>
            <Badge variant="info" size="sm">
              {item.bookingStatus}
            </Badge>
            {item.customerName && (
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                • Khách: {item.customerName}
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Kỳ lưu trú hóa đơn: <strong>{item.checkInLocalDate}</strong> →{' '}
            <strong>{item.checkOutLocalDate}</strong> ({item.stayNightsCount} đêm)
            {item.paidAt && (
              <>
                {' '}
                • Thanh toán lúc:{' '}
                <strong>{new Date(item.paidAt).toLocaleString('vi-VN')}</strong>
              </>
            )}
          </div>
          <div className="text-[11px] text-slate-600 dark:text-slate-300">
            Hạng phòng thuê:{' '}
            {item.rentedRoomsSummary.length > 0
              ? item.rentedRoomsSummary
                  .map(
                    (r) =>
                      `${r.roomTypeName} (${r.quantity} phòng × ${r.baseRatePerNight.toLocaleString('vi-VN')} ₫/đêm)`,
                  )
                  .join(', ')
              : 'Chưa xác định'}
          </div>
        </div>

        <div className="text-right space-y-1">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Hóa đơn gốc đã thu (Giữ nguyên):{' '}
            <strong className="text-slate-900 dark:text-slate-100">
              {item.originalInvoicePaidAmount.toLocaleString('vi-VN')} ₫
            </strong>
          </div>
          {item.alreadyCreditedRewardAmount > 0 && (
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              Đã cộng vào số dư khách: +
              {item.alreadyCreditedRewardAmount.toLocaleString('vi-VN')} ₫
            </div>
          )}
          {item.pendingSettlementRewardAmount > 0 && (
            <div className="text-xs font-bold text-amber-700 dark:text-amber-300">
              Cần bù thêm cho khách: +
              {item.pendingSettlementRewardAmount.toLocaleString('vi-VN')} ₫
            </div>
          )}
        </div>
      </div>

      {item.roomNightSupportLines.length > 0 && (
        <div className="space-y-1.5">
          {item.roomNightSupportLines.map((rl) => (
            <div
              key={`rn-${item.bookingId}-${rl.campaignId}-${rl.unitKey}`}
              className="p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex items-center gap-1.5">
                <BedDouble className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  <strong className="text-emerald-800 dark:text-emerald-300">
                    [Luồng 1 · Giảm tiền phòng mỗi đêm]
                  </strong>{' '}
                  {rl.roomTypeName}
                  {rl.ticketCode ? ` (${rl.ticketCode})` : ''} · {rl.overlappingNightsCount} đêm
                  trùng CT <strong>{rl.campaignCode}</strong>
                </span>
              </div>
              <span className="font-bold text-emerald-700 dark:text-emerald-300">
                +{rl.supplementarySupportAmount.toLocaleString('vi-VN')} ₫
              </span>
            </div>
          ))}
        </div>
      )}

      {item.paidServiceSupportLines.length > 0 && (
        <div className="space-y-1.5">
          {item.paidServiceSupportLines.map((sl) => {
            const totalOrdered =
              sl.totalOrderedQuantity ?? sl.includedFreeUnitsExcluded + sl.paidQuantity;
            return (
              <div
                key={`ps-${item.bookingId}-${sl.campaignId}-${sl.usageKey}`}
                className="p-2.5 rounded-lg bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/70 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span>
                    <strong className="text-sky-800 dark:text-sky-300">
                      [Luồng 2 · Dịch vụ trả phí đã mua trong hóa đơn]
                    </strong>{' '}
                    <strong>{sl.serviceName}</strong>
                    {sl.roomTypeName ? ` (phòng ${sl.roomTypeName})` : ''} ·{' '}
                    {sl.includedFreeUnitsExcluded > 0 ? (
                      <>
                        Khách đặt <strong>{totalOrdered} lượt</strong>, hạng phòng tặng miễn phí{' '}
                        <strong>{sl.includedFreeUnitsExcluded} lượt</strong> →{' '}
                        <strong className="underline">
                          Chỉ tính bù {sl.paidQuantity} lượt đã thanh toán
                        </strong>
                        {sl.perUnitSupportAmount ? (
                          <>
                            {' '}
                            ({sl.perUnitSupportAmount.toLocaleString('vi-VN')} ₫/lượt ×{' '}
                            {sl.paidQuantity} lượt)
                          </>
                        ) : null}
                      </>
                    ) : (
                      <>
                        Tính đủ trên <strong>{sl.paidQuantity} lượt đã thanh toán</strong>
                        {sl.perUnitSupportAmount ? (
                          <>
                            {' '}
                            ({sl.perUnitSupportAmount.toLocaleString('vi-VN')} ₫/lượt ×{' '}
                            {sl.paidQuantity} lượt)
                          </>
                        ) : null}
                      </>
                    )}{' '}
                    · CT <strong>{sl.campaignCode}</strong>
                  </span>
                </div>
                <span className="font-bold text-sky-700 dark:text-sky-300">
                  +{sl.supplementarySupportAmount.toLocaleString('vi-VN')} ₫
                </span>
              </div>
            );
          })}
        </div>
      )}

      {!item.eligibleForNewSettlement && item.skipReason && (
        <div
          className={`p-2.5 rounded-lg border flex items-start gap-2 text-[11px] ${
            item.skipReason === 'ALREADY_FULLY_SETTLED'
              ? 'bg-emerald-50/60 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200'
              : 'bg-amber-50/70 border-amber-200 text-amber-900 dark:bg-amber-950/30 dark:border-amber-800/70 dark:text-amber-200'
          }`}
        >
          {item.skipReason === 'ALREADY_FULLY_SETTLED' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
          ) : (
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          )}
          <span>{SKIP_REASON_MESSAGES[item.skipReason]}</span>
        </div>
      )}

      {item.eligibleForNewSettlement && (
        <div className="pt-1 flex items-center justify-end gap-2">
          <Button
            size="sm"
            variant="primary"
            disabled={submittingId !== null}
            isLoading={submittingId === item.bookingId}
            leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
            onClick={() => handleSettleBooking(item.bookingId)}
          >
            Xét bù trừ +{item.pendingSettlementRewardAmount.toLocaleString('vi-VN')} ₫ vào số dư khách
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        focusBookingId
          ? `Xét bù trừ phần thưởng khuyến mãi — Đơn ${focusBookingCode || `#${focusBookingId}`}`
          : 'Xét bù trừ phần thưởng khuyến mãi cho đơn đã thanh toán trước (Quản lý & Lễ tân)'
      }
      maxWidth="2xl"
    >
      <div className="space-y-4 text-xs">
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 space-y-1">
          <div className="font-bold text-slate-900 dark:text-slate-100">
            Quy tắc xét bù hậu thanh toán (Không trừ hóa đơn gốc):
          </div>
          <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
            <li>
              Chỉ áp dụng cho đơn <strong>đã thanh toán trước</strong> khi chương trình mở và có{' '}
              <strong>ngày lưu trú trong hóa đơn trùng thời gian chương trình</strong> (nếu ngày
              nhận phòng sau khi chương trình đã hết hạn thì chặn hoàn toàn 0 ₫).
            </li>
            <li>
              Với chương trình dịch vụ trả phí: Nếu hóa đơn không mua dịch vụ thì không cộng bù
              (0 ₫); phòng <strong>Deluxe</strong> mua 3 vé tính đủ 3 vé; phòng{' '}
              <strong>Suite</strong> tặng 1 vé miễn phí (khách chỉ trả tiền 2 vé) thì{' '}
              <strong>chỉ tính bù đúng 2 vé trả phí</strong> vào số dư riêng của khách hàng.
            </li>
            <li>
              Chỉ bù các suất trả phí <strong>chưa phục vụ</strong> khi chương trình bắt đầu. Suất
              khách đã dùng xong trước đó thì không bù.
            </li>
            <li>Khách dùng số dư này để giảm hóa đơn của lần đặt phòng tiếp theo.</li>
          </ul>
        </div>

        {notice && (
          <div
            className={`p-3 rounded-xl border flex items-center gap-2 font-medium ${
              notice.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
                : 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200'
            }`}
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{notice.text}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <input
            type="text"
            value={staffNote}
            onChange={(e) => setStaffNote(e.target.value)}
            placeholder="Ghi chú nghiệp vụ của Quản lý / Lễ tân (không bắt buộc)..."
            className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/25"
          />
          <div className="flex items-center gap-2">
            {!focusBookingId &&
              queueData &&
              queueData.totalPendingRewardAmount > 0 &&
              (hotelId || queueData.hotelIds.length === 1) && (
                <Button
                  size="sm"
                  variant="primary"
                  disabled={submittingId !== null || loading}
                  isLoading={submittingId === 'BATCH_ALL'}
                  leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                  onClick={handleBatchSettleAll}
                >
                  Duyệt bù tất cả (+{queueData.totalPendingRewardAmount.toLocaleString('vi-VN')} ₫)
                </Button>
              )}
            <Button
              size="sm"
              variant="outline"
              disabled={loading || submittingId !== null}
              onClick={loadData}
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loading ? 'animate-spin' : ''}`} />
              Làm mới
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="space-y-2.5">
            <div className="h-24 rounded-xl ops-skeleton" />
            <div className="h-24 rounded-xl ops-skeleton" />
          </div>
        ) : focusBookingId ? (
          singleInspection ? (
            renderBookingCard(singleInspection)
          ) : (
            <div className="py-8 text-center text-slate-500">
              Không tải được thông tin đối soát của đơn đặt phòng.
            </div>
          )
        ) : queueData && queueData.items.length > 0 ? (
          <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
            {queueData.items.map((item) => renderBookingCard(item))}
          </div>
        ) : (
          <div className="py-8 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400">
            Hiện chưa có đơn đã thanh toán trước nào có kỳ lưu trú trùng chương trình giảm giá
            cần xét bù trừ thêm.
          </div>
        )}
      </div>
    </Modal>
  );
}
