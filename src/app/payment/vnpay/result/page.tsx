'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  RotateCcw,
  CreditCard,
  AlertTriangle,
} from 'lucide-react';
import HeaderCommon from '@/components/common/HeaderCommon';
import FooterCommon from '@/components/common/FooterCommon';
import { useToast } from '@/components/ui/Toast';
import { apiClient } from '@/services/api/client';
import { bookingApi } from '@/services/api/booking.api';
import { inStayServiceOrdersApi } from '@/services/api/in-stay-service-orders.api';
import { extraGuestSurchargeApi } from '@/services/api/extra-guest-surcharge.api';
import { clearInvoiceCart } from '@/utils/invoice-cart-storage';

interface PaymentStatusPayload {
  orderKind?: 'IN_STAY_SERVICE' | string;
  serviceInvoiceId?: string;
  extraGuestInvoiceId?: string;
  extraGuestCount?: number;
  invoiceCode?: string;
  orderStatus?: string;
  roomNumber?: string | null;
  roomTypeName?: string | null;
  grossAmount?: number;
  directDiscountAmount?: number;
  vnpTransactionNo?: string | null;
  bookingId?: string;
  bookingCode?: string;
  bookingStatus?: string;
  paymentStatus?: string;
  holdStatus?: string;
  estimatedTotal?: string | number;
  walletAmount?: number;
  gatewayAmount?: number;
  payment?: {
    status?: string;
    vnpTransactionNo?: string;
  };
  hold?: {
    status?: string;
  };
}

function extractApiError(err: unknown, fallback: string): string {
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

function PaymentVerificationSkeleton() {
  return (
    <div className="bg-white rounded-2xl p-8 sm:p-10 shadow-2xs border border-[#1E4752]/15 space-y-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="w-16 h-16 rounded-2xl lux-shimmer" />
        <div className="h-5 w-48 rounded-md lux-shimmer" />
        <div className="h-4 w-72 max-w-full rounded-md lux-shimmer" />
      </div>
      <div className="rounded-xl border border-[#1E4752]/10 p-5 space-y-3">
        <div className="h-4 w-full rounded lux-shimmer" />
        <div className="h-4 w-5/6 rounded lux-shimmer" />
        <div className="h-4 w-2/3 rounded lux-shimmer" />
      </div>
      <p className="text-xs font-medium text-[#1E4752]/70 text-center">
        Hệ thống đang đối soát trạng thái giao dịch với cổng thanh toán VNPay...
      </p>
    </div>
  );
}

function PaymentResultContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();

  const txnRef = searchParams.get('vnp_TxnRef');
  const vnpResponseCode = searchParams.get('vnp_ResponseCode');
  const vnpTransactionNo = searchParams.get('vnp_TransactionNo');
  const vnpAmount = searchParams.get('vnp_Amount');

  const [paymentStatus, setPaymentStatus] = useState<
    'CHECKING' | 'PAID' | 'PENDING' | 'FAILED' | 'EXPIRED'
  >('CHECKING');
  const [bookingDetails, setBookingDetails] = useState<PaymentStatusPayload | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [isRetrying, setIsRetrying] = useState(false);

  useEffect(() => {
    let isMounted = true;

    if (!txnRef) {
      Promise.resolve().then(() => {
        if (!isMounted) return;
        setPaymentStatus('FAILED');
        setErrorMessage('Không tìm thấy thông tin mã giao dịch VNPay.');
      });
      return () => {
        isMounted = false;
      };
    }

    let attempts = 0;
    const maxAttempts = 6;
    const signedQueryObj = Object.fromEntries(searchParams.entries());
    const hasSignedCallback = Boolean(signedQueryObj.vnp_SecureHash);
    let ipnSyncedOnce = false;
    let redirectTimer: ReturnType<typeof setTimeout> | null = null;

    const verifyStatus = async () => {
      try {
        // Đồng bộ chữ ký HMAC-SHA512 trực tiếp lên cổng đối soát IPN trước khi đọc trạng thái (đảm bảo cả PAID và PAYMENT_FAILED cập nhật tức thì trên localhost & production)
        if (hasSignedCallback && !ipnSyncedOnce) {
          ipnSyncedOnce = true;
          await apiClient
            .get('/payments/vnpay/ipn', { params: signedQueryObj })
            .catch(() => null);
        }

        const response = await apiClient.get<PaymentStatusPayload>(`/payments/status-by-ref/${txnRef}`);
        const data = response.data;
        if (!isMounted) return;

        setBookingDetails(data);
        const pStatus = data.paymentStatus || data.payment?.status;
        const hStatus = data.holdStatus || data.hold?.status;

        if (pStatus === 'PAID' && (!hStatus || hStatus === 'COMMITTED')) {
          setPaymentStatus('PAID');
          // Trả phụ thu không liên quan tới giỏ phòng khách đang chọn dở
          if (typeof window !== 'undefined' && data.orderKind !== 'EXTRA_GUEST_SURCHARGE') {
            clearInvoiceCart();
            sessionStorage.removeItem('traveleke_pending_order');
            sessionStorage.removeItem('traveleke_order_cutoff');
            sessionStorage.removeItem('traveleke_checkout_idempotency_key');
            sessionStorage.removeItem('traveleke_checkout_idempotency_context');
          }
          // Sau khi xác nhận thanh toán thành công, tự động đưa khách về trang danh sách đơn hàng (dùng replace để không quay lại trang thanh toán)
          redirectTimer = setTimeout(() => {
            if (isMounted) {
              router.replace('/booking-history');
            }
          }, 1800);
        } else if (pStatus === 'REFUNDING') {
          setPaymentStatus('PENDING');
          setErrorMessage(
            'Phiếu phụ thu này đã được trả trước đó hoặc đã hủy, nên khoản vừa trả đang được hoàn lại. Theo dõi tiến độ trong Lịch sử đặt phòng.',
          );
        } else if (pStatus === 'PAID_REQUIRES_REVIEW' || (pStatus === 'PAID' && hStatus && hStatus !== 'COMMITTED')) {
          setPaymentStatus('PENDING');
          setErrorMessage(
            'Giao dịch thanh toán đang trong quá trình đối soát tồn phòng. Bộ phận lễ tân sẽ thông báo kết quả ngay khi hoàn tất.',
          );
        } else if (pStatus === 'FAILED' || data.bookingStatus === 'PAYMENT_FAILED') {
          setPaymentStatus('FAILED');
          setErrorMessage('Giao dịch thanh toán không thành công hoặc đã bị hủy. Bạn có thể thực hiện thanh toán lại cho đơn hàng này.');
        } else if (pStatus === 'EXPIRED' || data.bookingStatus === 'PAYMENT_EXPIRED') {
          setPaymentStatus('EXPIRED');
          setErrorMessage('Phiên giao dịch thanh toán 20 phút đã quá thời hạn. Bạn có thể bấm Thanh toán lại bên dưới.');
        } else if (attempts < maxAttempts) {
          attempts++;
          setTimeout(verifyStatus, 2500);
        } else {
          setPaymentStatus('PENDING');
        }
      } catch {
        if (!isMounted) return;
        if (attempts < maxAttempts) {
          attempts++;
          setTimeout(verifyStatus, 2500);
        } else {
          setPaymentStatus('PENDING');
          setErrorMessage('Chưa thể nhận diện trạng thái cuối cùng. Vui lòng kiểm tra tại Lịch sử đặt phòng.');
        }
      }
    };

    void verifyStatus();

    return () => {
      isMounted = false;
      if (redirectTimer) clearTimeout(redirectTimer);
    };
  }, [txnRef, vnpResponseCode, searchParams, router]);

  const isExtraGuestPayment = Boolean(txnRef?.startsWith('XGS-'));
  const isServiceOrderPayment =
    Boolean(txnRef?.startsWith('SRV-')) ||
    bookingDetails?.orderKind === 'IN_STAY_SERVICE';

  const handleRetryPayment = async () => {
    if (isExtraGuestPayment) {
      if (!bookingDetails?.extraGuestInvoiceId) {
        router.push('/booking-history');
        return;
      }
      setIsRetrying(true);
      try {
        const res = await extraGuestSurchargeApi.startPayment(bookingDetails.extraGuestInvoiceId);
        window.location.assign(res.paymentUrl);
      } catch (err: unknown) {
        setIsRetrying(false);
        toast.error(
          'Không thể mở lại thanh toán phụ thu',
          extractApiError(err, 'Vui lòng thử lại trong Lịch sử đặt phòng.'),
        );
        router.push('/booking-history');
      }
      return;
    }

    if (isServiceOrderPayment && bookingDetails?.serviceInvoiceId) {
      setIsRetrying(true);
      try {
        const res = await inStayServiceOrdersApi.retryPayment(
          bookingDetails.serviceInvoiceId,
        );
        if (res.paymentUrl) {
          window.location.assign(res.paymentUrl);
          return;
        }
        router.push('/booking-history');
      } catch (err: unknown) {
        setIsRetrying(false);
        const msg = extractApiError(
          err,
          'Không thể tạo phiên thanh toán VNPay mới cho hóa đơn dịch vụ.',
        );
        toast.error('Không thể mở lại thanh toán dịch vụ', msg);
        router.push('/booking-history');
      }
      return;
    }

    if (!bookingDetails?.bookingId) {
      router.push('/booking-history');
      return;
    }

    setIsRetrying(true);
    try {
      const res = (await bookingApi.retryPayment(bookingDetails.bookingId)) as {
        paymentUrl?: string;
        data?: { paymentUrl?: string };
      };
      const newPaymentUrl = res.paymentUrl || res.data?.paymentUrl;
      if (newPaymentUrl) {
        window.location.assign(newPaymentUrl);
      } else {
        router.push('/booking-history');
      }
    } catch (err: unknown) {
      setIsRetrying(false);
      const msg = extractApiError(err, 'Không thể tạo phiên thanh toán mới.');
      toast.error('Không thể mở lại thanh toán', msg);
      router.push('/booking-history');
    }
  };

  const walletAmount = Number(bookingDetails?.walletAmount || 0);
  const amountDisplay = bookingDetails?.estimatedTotal
    ? Number(bookingDetails.gatewayAmount ?? bookingDetails.estimatedTotal).toLocaleString('vi-VN')
    : vnpAmount
    ? (Number(vnpAmount) / 100).toLocaleString('vi-VN')
    : '0';

  return (
    <div className="luxury-site min-h-dvh bg-white flex flex-col font-sans antialiased text-[#1E4752]">
      <HeaderCommon />

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-12 flex flex-col justify-center">
        {paymentStatus === 'CHECKING' && <PaymentVerificationSkeleton />}

        {paymentStatus === 'PAID' && (
          <div className="bg-white rounded-2xl p-8 sm:p-10 shadow-sm border border-[#1E4752]/15 text-center flex flex-col items-center">
            <div className="w-16 h-16 bg-[#1E4752] text-[#E8A700] rounded-2xl flex items-center justify-center mb-4 shadow-xs">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <span className="px-3.5 py-1 bg-[#E8A700]/20 text-[#1E4752] text-xs font-bold rounded-full mb-2">
              Giao dịch thành công
            </span>

            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1E4752] tracking-tight">
              {isExtraGuestPayment
                ? 'Đã thanh toán phụ thu khách ở thêm'
                : isServiceOrderPayment
                ? 'Thanh toán đặt mua dịch vụ phòng hoàn tất'
                : 'Thanh toán đặt phòng hoàn tất'}
            </h1>
            <p className="text-sm text-[#1E4752]/75 mt-2 max-w-md">
              {isExtraGuestPayment
                ? `Phiếu phụ thu${bookingDetails?.extraGuestCount ? ` cho ${bookingDetails.extraGuestCount} khách ở thêm` : ''} đã được đính kèm hóa đơn đặt phòng của quý khách.`
                : isServiceOrderPayment
                ? 'Cảm ơn quý khách đã đặt mua dịch vụ trong kỳ lưu trú! Hệ thống đã gửi Gmail xác nhận kèm lời cảm ơn và chuyển đơn tới lễ tân kiểm tra xác nhận.'
                : 'Cảm ơn quý khách. Đơn đặt phòng của bạn đã được thanh toán thành công và chuyển tới khách sạn để phân công đón tiếp.'}
            </p>

            <div className="w-full bg-[#1E4752]/[0.03] rounded-xl p-5 my-7 text-left border border-[#1E4752]/12 divide-y divide-[#1E4752]/10">
              {(isServiceOrderPayment || isExtraGuestPayment) && bookingDetails?.invoiceCode && (
                <div className="pb-3 flex justify-between items-center text-sm">
                  <span className="text-[#1E4752]/70">{isExtraGuestPayment ? 'Mã phiếu phụ thu:' : 'Mã hóa đơn dịch vụ:'}</span>
                  <span className="font-bold text-[#1E4752] font-mono text-base tabular-nums">
                    {bookingDetails.invoiceCode}
                  </span>
                </div>
              )}

              <div className={`${(isServiceOrderPayment || isExtraGuestPayment) && bookingDetails?.invoiceCode ? 'py-3' : 'pb-3'} flex justify-between items-center text-sm`}>
                <span className="text-[#1E4752]/70">
                  {isServiceOrderPayment ? 'Thuộc đợt lưu trú (Đơn phòng):' : 'Mã đơn đặt phòng:'}
                </span>
                <span className="font-bold text-[#1E4752] font-mono text-base tabular-nums">
                  {bookingDetails?.bookingCode || (isExtraGuestPayment ? '---' : txnRef?.split('-')[0]) || '---'}
                  {isServiceOrderPayment && bookingDetails?.roomNumber
                    ? ` • P.${bookingDetails.roomNumber}`
                    : ''}
                </span>
              </div>

              <div className="py-3 flex justify-between items-center text-sm">
                <span className="text-[#1E4752]/70">Mã giao dịch VNPay:</span>
                <span className="font-semibold text-[#1E4752] font-mono tabular-nums">
                  {bookingDetails?.vnpTransactionNo || bookingDetails?.payment?.vnpTransactionNo || vnpTransactionNo || '---'}
                </span>
              </div>

              {isServiceOrderPayment && Number(bookingDetails?.directDiscountAmount || 0) > 0 && (
                <div className="py-3 flex justify-between items-center text-sm text-emerald-700">
                  <span>Giảm giá chương trình khuyến mãi:</span>
                  <span className="font-bold tabular-nums">
                    -{Number(bookingDetails?.directDiscountAmount).toLocaleString('vi-VN')} ₫
                  </span>
                </div>
              )}

              <div className="py-3 flex justify-between items-center text-sm">
                <span className="text-[#1E4752]/70">Phương thức:</span>
                <span className="font-semibold text-[#1E4752] flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-[#1E4752]" />
                  Cổng thanh toán VNPay
                </span>
              </div>

              {walletAmount > 0 && (
                <div className="py-3 space-y-2 text-sm text-[#1E4752]">
                  <div className="flex justify-between">
                    <span className="text-[#1E4752]/70">Tổng hóa đơn:</span>
                    <span className="font-semibold tabular-nums">
                      {Number(bookingDetails?.estimatedTotal).toLocaleString('vi-VN')} ₫
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#1E4752]/70">Đã trừ số dư ví:</span>
                    <span className="font-semibold tabular-nums">
                      -{walletAmount.toLocaleString('vi-VN')} ₫
                    </span>
                  </div>
                </div>
              )}

              <div className="pt-3 flex justify-between items-center text-sm">
                <span className="text-[#1E4752] font-semibold">
                  {walletAmount > 0 ? 'Đã trả qua VNPay:' : 'Tổng tiền thanh toán:'}
                </span>
                <span className="font-extrabold text-[#1E4752] text-lg tabular-nums">
                  {amountDisplay} ₫
                </span>
              </div>
            </div>

            <div className="w-full mb-7 bg-[#E8A700]/12 border border-[#E8A700]/35 rounded-xl p-4 flex items-start gap-3 text-left">
              <Clock className="w-5 h-5 text-[#1E4752] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-[#1E4752]">
                  {isExtraGuestPayment
                    ? 'Mời quý khách nhận phòng tại quầy lễ tân'
                    : isServiceOrderPayment
                    ? 'Đã thanh toán — Đang chờ nhân viên lễ tân kiểm tra & xác nhận'
                    : 'Đã thanh toán — Đang chờ khách sạn xác nhận nhận phòng'}
                </p>
                <p className="text-xs text-[#1E4752]/80 mt-0.5 leading-relaxed">
                  {isExtraGuestPayment
                    ? 'Màn hình của lễ tân tự cập nhật, quý khách không cần chờ xác nhận thêm.'
                    : isServiceOrderPayment
                    ? 'Hóa đơn dịch vụ đã được đặt nằm cạnh hóa đơn thuê phòng của đợt lưu trú này trong mục Đơn hàng của tôi. Ngay khi lễ tân xác nhận, dịch vụ sẽ chuyển sang trạng thái Sẵn sàng đáp ứng.'
                    : 'Lễ tân khách sạn sẽ kiểm tra thông tin và gửi thông báo xác nhận phòng qua Email và ứng dụng cho bạn.'}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <Link
                href="/booking-history"
                className="px-6 py-3 bg-[#E8A700] hover:bg-[#d99b00] text-[#1E4752] text-sm font-bold rounded-xl active:scale-[0.985] transition flex items-center justify-center gap-2 shadow-2xs"
              >
                Xem lịch sử đặt phòng
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/"
                className="px-6 py-3 bg-white hover:bg-[#1E4752]/5 border border-[#1E4752]/20 text-[#1E4752] text-sm font-semibold rounded-xl transition flex items-center justify-center"
              >
                Về trang chủ
              </Link>
            </div>
          </div>
        )}

        {(paymentStatus === 'FAILED' || paymentStatus === 'EXPIRED') && (
          <div className="bg-white rounded-2xl p-8 sm:p-10 shadow-sm border border-[#1E4752]/15 text-center flex flex-col items-center">
            <div className="w-16 h-16 bg-[#1E4752]/[0.06] text-[#1E4752] rounded-2xl flex items-center justify-center mb-4">
              <XCircle className="w-9 h-9 text-[#1E4752]" />
            </div>

            <span className="px-3.5 py-1 bg-[#E8A700]/20 text-[#1E4752] text-xs font-bold rounded-full mb-2">
              {paymentStatus === 'EXPIRED' ? 'Hết hạn thanh toán' : 'Giao dịch chưa hoàn tất'}
            </span>

            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1E4752] tracking-tight">
              {paymentStatus === 'EXPIRED' ? 'Phiên thanh toán đã hết hạn' : 'Thanh toán không thành công'}
            </h1>
            <p className="text-sm text-[#1E4752]/75 mt-2 max-w-md">
              {errorMessage || 'Giao dịch chưa được xác nhận bởi cổng thanh toán VNPay hoặc bạn đã hủy giao dịch.'}
            </p>

            <div className="w-full bg-[#1E4752]/[0.03] rounded-xl p-5 my-7 text-left border border-[#1E4752]/12 text-sm space-y-2">
              <div className="flex justify-between">
                <span className="text-[#1E4752]/70">Mã tham chiếu:</span>
                <span className="font-mono font-bold text-[#1E4752] tabular-nums">{txnRef || '---'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#1E4752]/70">Mã phản hồi VNPay:</span>
                <span className="font-mono font-bold text-[#1E4752] tabular-nums">{vnpResponseCode || '---'}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleRetryPayment}
                disabled={isRetrying}
                className="px-6 py-3 bg-[#E8A700] hover:bg-[#d99b00] disabled:opacity-50 text-[#1E4752] text-sm font-bold rounded-xl active:scale-[0.985] transition flex items-center justify-center gap-2 shadow-2xs cursor-pointer"
              >
                <RotateCcw className={`w-4 h-4 ${isRetrying ? 'animate-spin' : ''}`} />
                {isRetrying ? 'Đang tạo phiên mới...' : 'Thanh toán lại'}
              </button>
              <Link
                href="/booking-history"
                className="px-6 py-3 bg-white hover:bg-[#1E4752]/5 border border-[#1E4752]/20 text-[#1E4752] text-sm font-semibold rounded-xl transition flex items-center justify-center"
              >
                Về lịch sử đặt phòng
              </Link>
            </div>
          </div>
        )}

        {paymentStatus === 'PENDING' && (
          <div className="bg-white rounded-2xl p-8 sm:p-10 shadow-sm border border-[#E8A700]/45 text-center flex flex-col items-center">
            <div className="w-16 h-16 bg-[#E8A700]/20 text-[#1E4752] rounded-2xl flex items-center justify-center mb-4">
              <AlertTriangle className="w-9 h-9 text-[#1E4752]" />
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1E4752] tracking-tight">
              Giao dịch đang được đối soát
            </h1>
            <p className="text-sm text-[#1E4752]/75 mt-2 max-w-md">
              {errorMessage || 'Hệ thống đang chờ thông báo chính thức từ ngân hàng. Trạng thái sẽ được đồng bộ tự động trong ít phút.'}
            </p>

            <div className="flex gap-3 mt-7">
              <Link
                href="/booking-history"
                className="px-6 py-3 bg-[#E8A700] hover:bg-[#d99b00] text-[#1E4752] text-sm font-bold rounded-xl transition"
              >
                Kiểm tra tại lịch sử đặt phòng
              </Link>
            </div>
          </div>
        )}
      </main>

      <FooterCommon />
    </div>
  );
}

export default function PaymentResultPage() {
  return (
    <Suspense
      fallback={
        <div className="luxury-site min-h-dvh bg-white flex flex-col">
          <HeaderCommon />
          <div className="flex-1 max-w-2xl w-full mx-auto px-4 py-12 flex flex-col justify-center">
            <PaymentVerificationSkeleton />
          </div>
          <FooterCommon />
        </div>
      }
    >
      <PaymentResultContent />
    </Suspense>
  );
}
