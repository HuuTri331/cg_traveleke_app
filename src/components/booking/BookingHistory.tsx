'use client';
import Header from '@/components/common/HeaderCommon';
import Footer from '@/components/common/FooterCommon';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  MessageSquare,
  ShoppingBag,
  Sparkles,
  Star,
  XCircle,
} from 'lucide-react';
import { useToast } from '@/components/ui/Toast';

import {
  bookingApi,
  AdminBookingDetail,
  BookingHistory as BookingHistoryType,
} from '@/services/api/booking.api';
import { bookingPresenceApi } from '@/services/api/booking-presence.api';
import { cancellationApi } from '@/services/api/cancellation.api';
import {
  guestConversationsApi,
  GuestMessageItem,
} from '@/services/api/guest-conversations.api';
import { StaffRatingForm } from '@/components/booking/StaffRatingForm';
import { BookingBenefitPanel } from '@/components/promotions/BookingBenefitPanel';
import { InStayServiceOrderModal } from '@/components/promotions/InStayServiceOrderModal';
import { useCustomerAuth } from '@/features/auth/context/CustomerAuthContext';
import { getSocket, REALTIME_EVENTS, RealtimeBookingStatusChanged } from '@/lib/socket';
import { evaluateClientArrivalWindow } from '@/utils/late-arrival-window';

const BACKEND_URL =
  'http://localhost:3001';

const PLACEHOLDER_IMAGE =
  '/images/room-placeholder.png';

const getImageUrl = (
  url?: string | null,
) => {
  if (!url) {
    return PLACEHOLDER_IMAGE;
  }

  if (url.startsWith('http')) {
    return url;
  }

  return `${BACKEND_URL}${url}`;
};

function getApiErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybeAxios = err as {
      response?: { data?: { message?: string | string[] } };
      message?: string;
    };
    const msg = maybeAxios.response?.data?.message;
    if (Array.isArray(msg) && msg.length > 0) return msg.join(', ');
    if (typeof msg === 'string' && msg.trim()) return msg;
    if (typeof maybeAxios.message === 'string' && maybeAxios.message.trim()) {
      return maybeAxios.message;
    }
  }
  return fallback;
}

export default function BookingHistory() {
  const router = useRouter();
  const toast = useToast();
  const { customer, isCustomerAuthenticated, isCustomerLoading } = useCustomerAuth();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [
    bookings,
    setBookings,
  ] = useState<
    BookingHistoryType[]
  >([]);

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    error,
    setError,
  ] = useState('');

  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [cancelModal, setCancelModal] = useState<{
    isOpen: boolean;
    booking: BookingHistoryType | null;
    reason: string;
    submitting: boolean;
  }>({
    isOpen: false,
    booking: null,
    reason: '',
    submitting: false,
  });

  const [lateNoticeModal, setLateNoticeModal] = useState<{
    isOpen: boolean;
    booking: BookingHistoryType | null;
    expectedArrivalAt: string;
    note: string;
    submitting: boolean;
  }>({
    isOpen: false,
    booking: null,
    expectedArrivalAt: '',
    note: '',
    submitting: false,
  });

  // Đợt 5: Modal đánh giá nhân viên phục vụ theo từng giai đoạn (1-5 sao)
  const [ratingModalBooking, setRatingModalBooking] = useState<BookingHistoryType | null>(null);
  const [serviceOrderBooking, setServiceOrderBooking] = useState<BookingHistoryType | null>(null);

  // Modal xem chi tiết đơn đặt phòng khi click vào Mã đơn hàng
  const [detailModal, setDetailModal] = useState<{
    isOpen: boolean;
    loading: boolean;
    detail: AdminBookingDetail | null;
  }>({
    isOpen: false,
    loading: false,
    detail: null,
  });

  const handleOpenBookingDetail = async (bookingId: string) => {
    setDetailModal({ isOpen: true, loading: true, detail: null });
    try {
      const res = await bookingApi.getOne(bookingId);
      setDetailModal({ isOpen: true, loading: false, detail: res.data });
    } catch (err: unknown) {
      toast.error(
        'Không thể mở chi tiết đơn hàng',
        getApiErrorMessage(err, 'Không thể tải thông tin chi tiết đơn đặt phòng.'),
      );
      setDetailModal({ isOpen: false, loading: false, detail: null });
    }
  };

  // Đợt 4: Modal liên hệ khách sạn / gửi yêu cầu hỗ trợ gắn với booking
  const [supportModal, setSupportModal] = useState<{
    isOpen: boolean;
    booking: BookingHistoryType | null;
    messages: GuestMessageItem[];
    loading: boolean;
    body: string;
    sending: boolean;
  }>({
    isOpen: false,
    booking: null,
    messages: [],
    loading: false,
    body: '',
    sending: false,
  });

  const handleOpenSupportModal = async (booking: BookingHistoryType) => {
    setSupportModal({
      isOpen: true,
      booking,
      messages: [],
      loading: true,
      body: '',
      sending: false,
    });
    try {
      const msgs = await guestConversationsApi.getMessages(booking.id);
      setSupportModal((prev) => ({
        ...prev,
        messages: Array.isArray(msgs) ? msgs : [],
        loading: false,
      }));
    } catch {
      setSupportModal((prev) => ({
        ...prev,
        messages: [],
        loading: false,
      }));
    }
  };

  const handleSendCustomerMessage = async () => {
    if (!supportModal.booking || !supportModal.body.trim()) return;
    try {
      setSupportModal((prev) => ({ ...prev, sending: true }));
      await guestConversationsApi.sendMessage(supportModal.booking.id, {
        body: supportModal.body.trim(),
        clientMsgId: `cust_msg_${supportModal.booking.id}_${Date.now()}`,
      });
      const msgs = await guestConversationsApi.getMessages(supportModal.booking.id);
      setSupportModal((prev) => ({
        ...prev,
        messages: Array.isArray(msgs) ? msgs : [],
        body: '',
        sending: false,
      }));
    } catch (err: unknown) {
      toast.error('Không thể gửi tin nhắn', getApiErrorMessage(err, 'Không thể gửi tin nhắn hỗ trợ.'));
      setSupportModal((prev) => ({ ...prev, sending: false }));
    }
  };

  useEffect(() => {
    if (!isCustomerLoading && !isCustomerAuthenticated) {
      router.replace('/customer-login?redirect=%2Fbooking-history');
    }
  }, [isCustomerLoading, isCustomerAuthenticated, router]);

  useEffect(() => {
    const tick = setInterval(() => setNowMs(Date.now()), 5000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    if (isCustomerLoading || !isCustomerAuthenticated) return;
    const fetchBookings = async () => {
      try {
        setLoading(true);
        setError('');

        const data = await bookingApi.getHistory();

        setBookings(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error('Lỗi lấy lịch sử booking:', error);
        setError('Không thể tải lịch sử đặt phòng.');
      } finally {
        setLoading(false);
      }
    };

    fetchBookings();
  }, [customer?.id, isCustomerLoading, isCustomerAuthenticated]);

  // Lắng nghe sự kiện Realtime cập nhật trạng thái đơn đặt phòng tức thì
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    if (customer?.id) {
      socket.emit('subscribe:user', { userId: customer.id });
    }

    const handleStatusChanged = (payload: RealtimeBookingStatusChanged) => {
      setBookings((prev) =>
        prev.map((item) => {
          if (
            (item.bookingCode && item.bookingCode === payload.bookingCode) ||
            String(item.id) === String(payload.id)
          ) {
            return {
              ...item,
              status: payload.newStatus,
            };
          }
          return item;
        }),
      );
    };

    const handlePaymentChanged = (payload: { bookingId: string; bookingCode: string; status: string }) => {
      setBookings((prev) =>
        prev.map((item) => {
          if (
            (item.bookingCode && item.bookingCode === payload.bookingCode) ||
            String(item.id) === String(payload.bookingId)
          ) {
            return {
              ...item,
              paymentStatus: payload.status,
              status:
                payload.status === 'PAID'
                  ? 'PENDING'
                  : payload.status === 'FAILED'
                  ? 'PAYMENT_FAILED'
                  : item.status,
            };
          }
          return item;
        }),
      );
    };

    const handlePaymentExpired = (payload: { bookingId: string; bookingCode: string }) => {
      setBookings((prev) =>
        prev.map((item) => {
          if (
            (item.bookingCode && item.bookingCode === payload.bookingCode) ||
            String(item.id) === String(payload.bookingId)
          ) {
            return {
              ...item,
              status: 'PAYMENT_EXPIRED',
              paymentStatus: 'EXPIRED',
            };
          }
          return item;
        }),
      );
    };

    const handleCheckoutReminder = (payload: {
      bookingId: string;
      bookingCode: string;
      hotelName?: string;
      checkOutAt?: string;
    }) => {
      toast.info(
        `Sắp tới giờ trả phòng (${payload.bookingCode})`,
        `Kỳ lưu trú tại ${payload.hotelName || 'khách sạn'} sắp kết thúc${
          payload.checkOutAt ? ` lúc ${formatDate(payload.checkOutAt)}` : ''
        }. Vui lòng chuẩn bị hành lý để quầy lễ tân hỗ trợ thủ tục trả phòng.`,
      );
    };

    socket.on(REALTIME_EVENTS.BOOKING_STATUS_CHANGED, handleStatusChanged);
    socket.on('payment.status_changed', handlePaymentChanged);
    socket.on('booking.payment_expired', handlePaymentExpired);
    socket.on('booking.checkout_reminder', handleCheckoutReminder);

    return () => {
      socket.off(REALTIME_EVENTS.BOOKING_STATUS_CHANGED, handleStatusChanged);
      socket.off('payment.status_changed', handlePaymentChanged);
      socket.off('booking.payment_expired', handlePaymentExpired);
      socket.off('booking.checkout_reminder', handleCheckoutReminder);
    };
  }, [customer?.id, toast]);

  const handleRetryPayment = async (bookingId: string) => {
    setRetryingId(bookingId);
    try {
      const res = (await bookingApi.retryPayment(bookingId)) as {
        paymentUrl?: string;
        data?: { paymentUrl?: string };
      };
      const paymentUrl = res.paymentUrl || res.data?.paymentUrl;
      if (paymentUrl) {
        window.location.assign(paymentUrl);
      } else {
        toast.error('Không nhận được liên kết thanh toán mới.');
      }
    } catch (err: unknown) {
      const msg = getApiErrorMessage(err, 'Không thể tạo phiên thanh toán mới.');
      toast.error('Chưa thể mở thanh toán', msg);
      bookingApi
        .getHistory()
        .then((data) => setBookings(Array.isArray(data) ? data : []))
        .catch(() => {});
    } finally {
      setRetryingId(null);
    }
  };

  const handleOpenCancelModal = (booking: BookingHistoryType) => {
    if (new Date() >= new Date(booking.checkInAt)) {
      toast.warning('Đã qua hạn yêu cầu hủy', 'Đơn đã đến hoặc qua giờ nhận phòng nên không thể yêu cầu hủy/hoàn.');
      return;
    }
    setCancelModal({
      isOpen: true,
      booking,
      reason: '',
      submitting: false,
    });
  };

  const handleSubmitCancel = async () => {
    if (!cancelModal.booking || !cancelModal.reason.trim()) return;
    try {
      setCancelModal((prev) => ({ ...prev, submitting: true }));
      await cancellationApi.requestCancellation({
        bookingId: cancelModal.booking.id,
        reason: cancelModal.reason.trim(),
      });
      toast.success('Đã gửi yêu cầu hủy', 'Quản lý khách sạn sẽ xét duyệt yêu cầu hoàn tiền của bạn.');
      setCancelModal({
        isOpen: false,
        booking: null,
        reason: '',
        submitting: false,
      });
      const data = await bookingApi.getHistory();
      setBookings(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      toast.error('Không thể gửi yêu cầu hủy', getApiErrorMessage(err, 'Không thể gửi yêu cầu hủy đơn.'));
      setCancelModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  const handleSubmitLateNotice = async () => {
    if (!lateNoticeModal.booking || !lateNoticeModal.expectedArrivalAt) return;
    try {
      setLateNoticeModal((prev) => ({ ...prev, submitting: true }));
      await bookingPresenceApi.recordLateArrivalNotice(lateNoticeModal.booking.id, {
        expectedArrivalAt: new Date(lateNoticeModal.expectedArrivalAt).toISOString(),
        note: lateNoticeModal.note.trim() || undefined,
      });
      toast.success('Đã gửi thông báo đến muộn', 'Quầy lễ tân khách sạn đã ghi nhận giờ dự kiến nhận phòng của bạn.');
      setLateNoticeModal({
        isOpen: false,
        booking: null,
        expectedArrivalAt: '',
        note: '',
        submitting: false,
      });
      const data = await bookingApi.getHistory();
      setBookings(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      toast.error('Không thể gửi thông báo', getApiErrorMessage(err, 'Không thể gửi thông báo.'));
      setLateNoticeModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  if (isCustomerLoading || !isCustomerAuthenticated || loading) {
    return (
      <div className="luxury-site min-h-dvh bg-white text-[#1E4752] flex flex-col">
        <Header />
        <section className="flex-1 mx-auto w-full max-w-6xl px-4 py-10 space-y-5">
          <div className="space-y-2">
            <div className="h-4 w-36 rounded lux-shimmer" />
            <div className="h-9 w-64 rounded-lg lux-shimmer" />
          </div>
          {[0, 1].map((i) => (
            <div key={i} className="rounded-2xl border border-[#1E4752]/10 bg-white p-6 grid md:grid-cols-[260px_1fr] gap-6">
              <div className="h-52 rounded-xl lux-shimmer" />
              <div className="space-y-3 py-2">
                <div className="h-5 w-48 rounded lux-shimmer" />
                <div className="h-6 w-2/3 rounded lux-shimmer" />
                <div className="h-16 w-full rounded-xl lux-shimmer" />
              </div>
            </div>
          ))}
        </section>
        {serviceOrderBooking && (
        <InStayServiceOrderModal
          isOpen={Boolean(serviceOrderBooking)}
          onClose={() => setServiceOrderBooking(null)}
          bookingId={serviceOrderBooking.id}
          bookingCode={serviceOrderBooking.bookingCode}
          onInvoiceCreated={(created) => {
            toast.success(
              'Đã tạo hóa đơn dịch vụ mới',
              created.directPromotionDiscountAmount > 0
                ? `${created.serviceName} (${created.invoiceCode}): đã giảm ngay -${created.directPromotionDiscountAmount.toLocaleString('vi-VN')} ₫ theo chương trình khuyến mãi. Thực thu: ${created.finalPayableAmount.toLocaleString('vi-VN')} ₫.`
                : `${created.serviceName} (${created.invoiceCode}): ${created.finalPayableAmount.toLocaleString('vi-VN')} ₫.`,
            );
          }}
        />
      )}

      <Footer />
      </div>
    );
  }

  if (error) {
    return (
      <div className="luxury-site min-h-dvh bg-white text-[#1E4752] flex flex-col">
        <Header />
        <section className="flex-1 mx-auto w-full max-w-xl px-4 py-16 flex items-center justify-center">
          <div className="w-full rounded-2xl border border-[#1E4752]/15 bg-[#E8A700]/12 p-8 text-center space-y-3">
            <p className="text-sm font-bold text-[#1E4752]">{error}</p>
            <Link
              href="/hotels_home"
              className="inline-flex items-center justify-center rounded-xl bg-[#1E4752] px-5 py-2.5 text-xs font-semibold text-white"
            >
              Khám phá khách sạn
            </Link>
          </div>
        </section>
        {serviceOrderBooking && (
        <InStayServiceOrderModal
          isOpen={Boolean(serviceOrderBooking)}
          onClose={() => setServiceOrderBooking(null)}
          bookingId={serviceOrderBooking.id}
          bookingCode={serviceOrderBooking.bookingCode}
          onInvoiceCreated={(created) => {
            toast.success(
              'Đã tạo hóa đơn dịch vụ mới',
              created.directPromotionDiscountAmount > 0
                ? `${created.serviceName} (${created.invoiceCode}): đã giảm ngay -${created.directPromotionDiscountAmount.toLocaleString('vi-VN')} ₫ theo chương trình khuyến mãi. Thực thu: ${created.finalPayableAmount.toLocaleString('vi-VN')} ₫.`
                : `${created.serviceName} (${created.invoiceCode}): ${created.finalPayableAmount.toLocaleString('vi-VN')} ₫.`,
            );
          }}
        />
      )}

      <Footer />
      </div>
    );
  }

  return (
    <div className="luxury-site min-h-dvh bg-white text-[#1E4752] flex flex-col">
      <Header />
      <section className="flex-1 mx-auto w-full max-w-6xl px-4 py-10">
        <div className="mb-8 border-b border-[#1E4752]/10 pb-6">
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E4752]/75 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E8A700]" />
            Hành trình của bạn
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1E4752] tracking-tight">
            Lịch sử đặt phòng
          </h1>

          <p className="mt-1.5 text-sm text-[#1E4752]/75">
            Theo dõi trạng thái thanh toán, lễ tân phụ trách và quản lý kỳ lưu trú của bạn.
          </p>
        </div>

        {bookings.length === 0 ? (
          <div className="rounded-2xl border border-[#1E4752]/12 bg-white p-12 text-center space-y-4 shadow-2xs">
            <div className="w-14 h-14 rounded-2xl bg-[#1E4752]/[0.05] text-[#1E4752] flex items-center justify-center mx-auto">
              <Building2 className="w-7 h-7 opacity-60" />
            </div>
            <p className="text-sm font-bold text-[#1E4752]">
              Bạn chưa có lịch sử đặt phòng
            </p>
            <Link
              href="/hotels_home"
              className="inline-flex items-center justify-center rounded-xl bg-[#E8A700] hover:bg-[#d99b00] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#1E4752] transition"
            >
              Khám phá khách sạn ngay
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {bookings.map(
              (booking) => {
                const isPaidOrder =
                  booking.paymentStatus === 'PAID' ||
                  ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW', 'CLOSED_NO_SHOW'].includes(
                    booking.status,
                  );
                const cutoffMs = booking.gatewayExpireAt
                  ? new Date(booking.gatewayExpireAt).getTime()
                  : booking.holdExpiresAt
                    ? new Date(booking.holdExpiresAt).getTime()
                    : null;
                const isFailedOrder =
                  !isPaidOrder &&
                  (booking.status === 'PAYMENT_FAILED' || booking.paymentStatus === 'FAILED');
                const isExpiredOrder =
                  !isPaidOrder &&
                  !isFailedOrder &&
                  (booking.status === 'PAYMENT_EXPIRED' ||
                    booking.paymentStatus === 'EXPIRED' ||
                    (booking.status === 'PAYMENT_PENDING' && cutoffMs !== null && cutoffMs <= nowMs));
                const isActiveUnpaidOrder =
                  !isPaidOrder &&
                  !isExpiredOrder &&
                  !isFailedOrder &&
                  (booking.status === 'PAYMENT_PENDING' || booking.paymentStatus === 'PENDING');
                const canReopenUnpaidOrder =
                  (isExpiredOrder || isFailedOrder) &&
                  booking.status !== 'CANCELLED' &&
                  booking.status !== 'REJECTED' &&
                  new Date(booking.checkOutAt).getTime() > nowMs;
                const effectiveDisplayStatus = isFailedOrder
                  ? 'PAYMENT_FAILED'
                  : isExpiredOrder
                  ? 'PAYMENT_EXPIRED'
                  : booking.status;

                return (
                <div
                  key={booking.id}
                  className="lux-card-hover overflow-hidden rounded-3xl border border-[#1E4752]/15 bg-white shadow-xs"
                >
                  <div className="grid md:grid-cols-[280px_1fr]">
                    {/* ẢNH PHÒNG */}
                    <img
                      src={getImageUrl(
                        booking.roomImage,
                      )}
                      alt={
                        booking.roomName ??
                        'Room'
                      }
                      className="h-full min-h-56 w-full object-cover"
                      onError={(e) => {
                        e.currentTarget.src =
                          PLACEHOLDER_IMAGE;
                      }}
                    />

                    {/* THÔNG TIN */}
                    <div className="p-6">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-[#1E4752]/65">
                            Mã đặt phòng (Nhấn để xem chi tiết)
                          </p>

                          <button
                            type="button"
                            onClick={() => handleOpenBookingDetail(booking.id)}
                            title="Nhấn vào mã đơn để xem chi tiết hóa đơn & dịch vụ"
                            className="mt-0.5 inline-flex items-center gap-2 text-xl font-black text-[#1E4752] hover:text-[#E8A700] underline decoration-[#1E4752]/30 hover:decoration-[#E8A700] underline-offset-4 font-mono tabular-nums transition cursor-pointer"
                          >
                            <span>{booking.bookingCode}</span>
                            <Eye className="w-4 h-4 shrink-0 opacity-75" />
                          </button>
                        </div>

                        <BookingStatus
                          status={
                            effectiveDisplayStatus
                          }
                        />
                      </div>

                      <div className="mt-5">
                        <h3 className="font-display text-lg font-bold text-[#1E4752]">
                          {booking.hotelName ??
                            'Khách sạn'}
                        </h3>

                        {booking.hotelAddress && (
                          <p className="text-sm text-[#1E4752]/70">
                            {
                              booking.hotelAddress
                            }
                          </p>
                        )}
                      </div>

                      <div className="mt-4">
                        <p className="font-bold text-[#1E4752]">
                          {booking.roomSummaryLabel ||
                            booking.roomName ||
                            `Room ${booking.roomId}`}
                        </p>
                      </div>

                      {Array.isArray(booking.orderTickets) && booking.orderTickets.length > 0 && (
                        <div className="mt-3 rounded-2xl border border-[#1E4752]/15 bg-[#1E4752]/[0.025] p-3.5 space-y-2 tabular-nums">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-[#1E4752]">
                              Danh sách mã vé thuộc hóa đơn ({booking.orderTickets.length} vé):
                            </span>
                            {booking.ticketSummary && booking.ticketSummary.waitingCleaningCount > 0 && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[11px]">
                                <Clock className="w-3 h-3" />
                                Đã nhận {booking.ticketSummary.checkedInCount}/{booking.ticketSummary.totalActiveTickets} · Chờ dọn {booking.ticketSummary.waitingCleaningCount} phòng (50 phút)
                              </span>
                            )}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {booking.orderTickets.map((tk) => (
                              <div
                                key={tk.id}
                                className="flex items-center justify-between gap-2 rounded-xl bg-white border border-[#1E4752]/12 px-3 py-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 font-bold text-[#1E4752]">
                                    <span className="px-1.5 py-0.5 rounded bg-[#1E4752] text-[#E8A700] font-mono text-[11px]">
                                      {tk.ticketLabel}
                                    </span>
                                    <span className="truncate">{tk.roomTypeName}</span>
                                    {tk.allocatedRoomNumber && (
                                      <span className="text-[11px] font-mono text-emerald-700">
                                        (P.{tk.allocatedRoomNumber})
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-[#1E4752]/70 mt-0.5">
                                    Phân bổ: {Number(tk.allocatedPayableAmount || 0).toLocaleString('vi-VN')} ₫
                                  </div>
                                </div>
                                <span
                                  className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    tk.ticketStatus === 'CHECKED_IN'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : tk.ticketStatus === 'ARRIVED_WAITING_CLEANING'
                                        ? 'bg-amber-100 text-amber-900'
                                        : tk.ticketStatus === 'CHECKED_OUT'
                                          ? 'bg-slate-200 text-slate-700'
                                          : 'bg-[#1E4752]/10 text-[#1E4752]'
                                  }`}
                                >
                                  {tk.ticketStatus === 'CHECKED_IN'
                                    ? 'Đã nhận phòng'
                                    : tk.ticketStatus === 'ARRIVED_WAITING_CLEANING'
                                      ? 'Chờ dọn (50p)'
                                      : tk.ticketStatus === 'CHECKED_OUT'
                                        ? 'Đã trả phòng'
                                        : tk.ticketStatus === 'CANCELLED'
                                          ? 'Đã hủy'
                                          : 'Chờ nhận'}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* P2-02: Hiển thị lễ tân / bộ phận hiện hành đang chịu trách nhiệm hỗ trợ đơn đặt phòng */}
                      {booking.responsibleContact && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1E4752]/20 bg-[#1E4752]/4 px-3.5 py-2.5 text-xs text-[#1E4752]">
                          <div>
                            <span className="font-semibold">
                              Đầu mối phụ trách hiện tại:{' '}
                            </span>
                            <span className="font-bold">
                              {booking.responsibleContact.publicName}
                            </span>{' '}
                            <span className="text-[#1E4752]/75">
                              ({booking.responsibleContact.roleLabel} • {booking.responsibleContact.supportGroup})
                            </span>
                          </div>
                          <span className="inline-flex items-center rounded-full bg-[#E8A700]/25 px-2.5 py-0.5 text-[11px] font-bold text-[#1E4752]">
                            {booking.responsibleContact.status === 'AVAILABLE'
                              ? 'Đang trực hỗ trợ'
                              : 'Tổng đài điều phối 24/7'}
                          </span>
                        </div>
                      )}

                      <div className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-[#1E4752]/65">
                            Nhận phòng
                          </p>

                          <p className="mt-0.5 font-semibold text-[#1E4752] tabular-nums">
                            {formatDate(
                              booking.checkInAt,
                            )}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-[#1E4752]/65">
                            Trả phòng
                          </p>

                          <p className="mt-0.5 font-semibold text-[#1E4752] tabular-nums">
                            {formatDate(
                              booking.checkOutAt,
                            )}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-[#1E4752]/65">
                            Số khách
                          </p>

                          <p className="mt-0.5 font-semibold text-[#1E4752] tabular-nums">
                            {
                              booking.totalGuests
                            }{' '}
                            người
                          </p>
                        </div>

                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-[#1E4752]/65">
                            Số phòng
                          </p>

                          <p className="mt-0.5 font-semibold text-[#1E4752] tabular-nums">
                            {
                              booking.requestedRoomCount
                            }{' '}
                            phòng
                          </p>
                        </div>
                      </div>

                      {/* BANNERS FOR PRESENCE (BEFORE 14:00 KEEP SCHEDULE, 14:01 -> 12:30 FINAL DAY LATE CHECK-IN, >12:30 BLOCKED) */}
                      {(() => {
                        const custArrivalWin = evaluateClientArrivalWindow(
                          booking,
                          new Date(nowMs),
                        );

                        if (
                          (booking.status === 'CONFIRMED' || booking.status === 'PENDING') &&
                          booking.paymentStatus === 'PAID' &&
                          !booking.actualCheckInAt
                        ) {
                          if (custArrivalWin.isBlockedPastCutoff) {
                            return (
                              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs text-rose-900">
                                <p className="font-bold flex items-center gap-1.5">
                                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                                  <span>
                                    Đã quá hạn chót nhận phòng ({formatDate(custArrivalWin.finalCutoffDate.toISOString())})
                                  </span>
                                </p>
                                <p className="mt-1">
                                  Đơn đặt phòng đã vượt quá 12:30 ngày lưu trú hạn chót mà chưa có lượt nhận phòng nên hệ thống đã khóa thủ tục nhận phòng và chuyển quầy lễ tân thu hồi hoàn trả phòng trống.
                                </p>
                              </div>
                            );
                          }

                          return (
                            <div className="mt-4 rounded-xl border border-[#1E4752]/20 bg-[#1E4752]/4 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="space-y-1">
                                <h4 className="font-bold text-[#1E4752] text-xs flex items-center gap-1.5">
                                  <Clock className="w-3.5 h-3.5 text-[#1E4752]" />
                                  <span>
                                    {custArrivalWin.isBeforeCheckInTime
                                      ? 'Đang giữ nguyên lịch đặt phòng của bạn'
                                      : custArrivalWin.isLateArrival
                                        ? `Đang mở Check-in trễ (+${custArrivalWin.formattedDelay}) — Giữ phòng tới 12:30 ngày cuối`
                                        : 'Đã tới giờ nhận phòng tiêu chuẩn'}
                                  </span>
                                </h4>
                                {booking.lateArrivalExpectedAt ? (
                                  <p className="text-xs text-[#1E4752]/80 tabular-nums">
                                    Bạn đã báo dự kiến đến lúc:{' '}
                                    <strong>{formatDate(booking.lateArrivalExpectedAt)}</strong>
                                    {booking.lateArrivalNote ? ` ("${booking.lateArrivalNote}")` : ''}.
                                  </p>
                                ) : (
                                  <p className="text-xs text-[#1E4752]/80 tabular-nums">
                                    Phòng của bạn luôn được giữ cho tới hạn chót{' '}
                                    <strong>
                                      {formatDate(custArrivalWin.finalCutoffDate.toISOString())}
                                    </strong>
                                    . Nếu tới trễ (16:00, 22:00 hoặc sáng hôm sau), bạn có thể báo trước để lễ tân đón tiếp chu đáo.
                                  </p>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setLateNoticeModal({
                                    isOpen: true,
                                    booking,
                                    expectedArrivalAt: toLocalDatetimeInput(
                                      booking.lateArrivalExpectedAt || booking.checkInAt,
                                    ),
                                    note: booking.lateArrivalNote || '',
                                    submitting: false,
                                  });
                                }}
                                className="shrink-0 px-3.5 py-2 text-xs font-bold rounded-xl bg-[#1E4752] hover:bg-[#16363f] text-white shadow-2xs transition cursor-pointer"
                              >
                                {booking.lateArrivalExpectedAt
                                  ? 'Cập nhật giờ đến trễ'
                                  : 'Báo dự kiến Check-in trễ'}
                              </button>
                            </div>
                          );
                        }

                        if (booking.status === 'NO_SHOW') {
                          return (
                            <div className="mt-4 rounded-xl border border-[#E8A700]/45 bg-[#E8A700]/12 p-4">
                              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                <div className="space-y-1">
                                  <h4 className="font-bold text-[#1E4752] text-sm flex items-center gap-1.5">
                                    <Building2 className="w-4 h-4 text-[#1E4752]" />
                                    <span>
                                      {custArrivalWin.isBlockedPastCutoff
                                        ? 'Đã quá hạn chót 12:30 ngày lưu trú cuối — Đã khóa nhận phòng'
                                        : 'Khách sạn vẫn đang giữ phòng để bạn Check-in muộn'}
                                    </span>
                                  </h4>
                                  <p className="text-xs text-[#1E4752]/80 leading-relaxed tabular-nums">
                                    {custArrivalWin.isBlockedPastCutoff ? (
                                      <>
                                        Đã qua hạn chót nhận phòng (
                                        <strong>
                                          {formatDate(custArrivalWin.finalCutoffDate.toISOString())}
                                        </strong>
                                        ) mà chưa có lượt nhận phòng nên hệ thống đã khóa nhận phòng và chuyển quầy lễ tân hoàn trả phòng trống.
                                      </>
                                    ) : (
                                      <>
                                        Đơn đặt phòng đã thanh toán của bạn được bảo lưu suất phòng cho đến hạn chót{' '}
                                        <strong>
                                          {formatDate(custArrivalWin.finalCutoffDate.toISOString())}
                                        </strong>
                                        . Khi tới khách sạn, bạn vẫn được làm thủ tục nhận phòng muộn bằng mã{' '}
                                        <strong>{booking.bookingCode}</strong>.
                                      </>
                                    )}
                                  </p>
                                  {booking.lateArrivalExpectedAt && (
                                    <p className="mt-2 text-xs text-[#1E4752] bg-white/80 rounded-md p-2 border border-[#E8A700]/40 flex items-center gap-1.5 tabular-nums">
                                      <Clock className="w-3.5 h-3.5 shrink-0" />
                                      <span>
                                        Bạn đã thông báo dự kiến đến lúc:{' '}
                                        <strong>{formatDate(booking.lateArrivalExpectedAt)}</strong>
                                        {booking.lateArrivalNote
                                          ? ` ("${booking.lateArrivalNote}")`
                                          : ''}
                                      </span>
                                    </p>
                                  )}
                                </div>
                                {!custArrivalWin.isBlockedPastCutoff && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setLateNoticeModal({
                                        isOpen: true,
                                        booking,
                                        expectedArrivalAt: toLocalDatetimeInput(
                                          booking.lateArrivalExpectedAt,
                                        ),
                                        note: booking.lateArrivalNote || '',
                                        submitting: false,
                                      });
                                    }}
                                    className="shrink-0 px-3.5 py-2 text-xs font-bold rounded-xl bg-[#E8A700] hover:bg-[#d99b00] text-[#1E4752] shadow-2xs transition cursor-pointer"
                                  >
                                    {booking.lateArrivalExpectedAt
                                      ? 'Cập nhật giờ đến trễ'
                                      : 'Báo dự kiến Check-in trễ'}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        }

                        return null;
                      })()}

                      {booking.status === 'CLOSED_NO_SHOW' && (
                        <div className="mt-4 rounded-xl border border-[#1E4752]/15 bg-[#1E4752]/4 p-3 text-xs text-[#1E4752]/75">
                          Đơn đặt phòng này đã kết thúc kỳ lưu trú mà không có lượt nhận phòng tại quầy lễ tân.
                        </div>
                      )}

                      {booking.status === 'CHECKED_IN' && booking.actualCheckInAt && (
                        <div className="mt-4 rounded-xl border border-[#1E4752]/20 bg-[#1E4752]/6 p-3 text-xs text-[#1E4752] flex items-center gap-2 tabular-nums">
                          <CheckCircle2 className="w-4 h-4 text-[#1E4752] shrink-0" />
                          <span>Đã nhận phòng thực tế lúc: <strong>{formatDate(booking.actualCheckInAt)}</strong></span>
                        </div>
                      )}

                      <div className="mt-6 border-t border-[#1E4752]/10 pt-5 space-y-4">
                        {isPaidOrder && !booking.actualCheckInAt && booking.status !== 'CANCELLED' && booking.status !== 'CLOSED_NO_SHOW' && (
                          <div className="rounded-xl border border-[#1E4752]/20 bg-[#1E4752]/4 p-3.5 text-xs text-[#1E4752] leading-relaxed">
                            <strong className="font-bold text-[#1E4752] flex items-center gap-1.5 mb-0.5">
                              <CheckCircle2 className="w-4 h-4 text-[#1E4752] shrink-0" />
                              <span>Đơn hàng đã hoàn tất thanh toán — Đã khóa thanh toán lặp lại</span>
                            </strong>
                            <span className="tabular-nums">
                              Bộ phận Lễ tân khách sạn đang phân công nhân viên phục vụ hỗ trợ thủ tục{' '}
                              <strong>Check-in / Check-out và nhận phòng</strong> cho quý khách khi tới ngày bắt đầu nhận phòng ({formatDate(booking.checkInAt)}).
                            </span>
                          </div>
                        )}

                        {isExpiredOrder && (
                          <div className="rounded-xl border border-[#E8A700]/45 bg-[#E8A700]/12 p-3.5 text-xs text-[#1E4752] leading-relaxed">
                            <strong className="font-bold text-[#1E4752] flex items-center gap-1.5 mb-0.5">
                              <AlertTriangle className="w-4 h-4 text-[#1E4752] shrink-0" />
                              <span>Đơn hàng đã quá thời hạn thanh toán 20 phút</span>
                            </strong>
                            <span>
                              {canReopenUnpaidOrder
                                ? 'Phiên giữ chỗ 20 phút trước đó đã hết hạn. Bạn có thể bấm nút "Thanh toán lại" bên dưới để mở lại lượt thanh toán mới cho chính đơn hàng này.'
                                : 'Đơn đặt phòng này đã quá thời điểm lưu trú nên không thể mở lại thanh toán. Vui lòng tạo đơn đặt phòng mới.'}
                            </span>
                          </div>
                        )}

                        {isFailedOrder && (
                          <div className="rounded-xl border border-[#E8A700]/55 bg-[#E8A700]/15 p-3.5 text-xs text-[#1E4752] leading-relaxed">
                            <strong className="font-bold text-[#1E4752] flex items-center gap-1.5 mb-0.5">
                              <XCircle className="w-4 h-4 text-[#1E4752] shrink-0" />
                              <span>Giao dịch thanh toán thất bại</span>
                            </strong>
                            <span>
                              {canReopenUnpaidOrder
                                ? 'Quá trình chuyển tiền thanh toán trước đó chưa thành công hoặc bị gián đoạn. Bạn có thể bấm "Thanh toán lại" bên dưới để thực hiện thanh toán lại cho đơn hàng này.'
                                : 'Đơn đặt phòng này đã quá thời điểm lưu trú nên không thể thanh toán lại.'}
                            </span>
                          </div>
                        )}

                        {isPaidOrder && (
                          <BookingBenefitPanel
                            bookingId={booking.id}
                            bookingStatus={booking.status}
                            mode="CUSTOMER"
                          />
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-4">
                          <div className="flex items-center gap-2">
                            <span className="text-[#1E4752]/75 text-sm font-semibold">Thanh toán:</span>
                            {isPaidOrder ? (
                              <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full bg-[#1E4752] px-3 py-1 text-xs font-bold text-white">
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#E8A700]" />
                                <span>Đã thanh toán {booking.vnpTransactionNo ? `(#${booking.vnpTransactionNo})` : ''}</span>
                              </span>
                            ) : isActiveUnpaidOrder ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8A700]/20 px-3 py-1 text-xs font-bold text-[#1E4752]">
                                <Clock className="w-3.5 h-3.5" />
                                <span>Chờ hoàn tất thanh toán (20 phút)</span>
                              </span>
                            ) : isFailedOrder ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8A700]/25 px-3 py-1 text-xs font-bold text-[#1E4752]">
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Thanh toán thất bại</span>
                              </span>
                            ) : isExpiredOrder ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1E4752]/12 px-3 py-1 text-xs font-bold text-[#1E4752]">
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Hết hạn thanh toán (20 phút)</span>
                              </span>
                            ) : booking.status === 'PAYMENT_REVIEW' ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8A700]/25 px-3 py-1 text-xs font-bold text-[#1E4752]">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                <span>Cần đối soát / Hoàn tiền</span>
                              </span>
                            ) : (
                              <span className="text-xs text-[#1E4752]/65">Chưa ghi nhận</span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xl font-extrabold text-[#1E4752] mr-2 tabular-nums">
                              {Number(booking.estimatedTotal).toLocaleString('vi-VN')} ₫
                            </span>

                            <button
                              type="button"
                              onClick={() => handleOpenBookingDetail(booking.id)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-[#1E4752]/20 bg-white text-[#1E4752] hover:bg-[#1E4752]/5 transition cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Chi tiết đơn</span>
                            </button>

                            {booking.status !== 'CANCELLED' &&
                              booking.status !== 'REJECTED' &&
                              !isExpiredOrder &&
                              !isFailedOrder && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenSupportModal(booking)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-[#1E4752]/20 bg-white text-[#1E4752] hover:bg-[#1E4752]/5 transition cursor-pointer"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                  <span>Liên hệ / Hỗ trợ</span>
                                </button>
                              )}

                            {isPaidOrder &&
                              (booking.status === 'PENDING' ||
                                booking.status === 'CONFIRMED' ||
                                booking.status === 'CHECKED_IN') && (
                                <button
                                  type="button"
                                  onClick={() => setServiceOrderBooking(booking)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-[#1E4752] text-white hover:bg-[#16363f] transition cursor-pointer"
                                >
                                  <ShoppingBag className="w-3.5 h-3.5 text-[#E8A700]" />
                                  <span>Mua thêm dịch vụ phòng</span>
                                </button>
                              )}

                            {isPaidOrder && (
                              <button
                                type="button"
                                onClick={() => setRatingModalBooking(booking)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-[#E8A700] bg-[#E8A700]/15 text-[#1E4752] hover:bg-[#E8A700]/25 transition cursor-pointer"
                              >
                                <Star className="w-3.5 h-3.5 fill-[#E8A700] text-[#E8A700]" />
                                <span>Đánh giá nhân viên</span>
                              </button>
                            )}

                            {isPaidOrder &&
                              (booking.status === 'PENDING' || booking.status === 'CONFIRMED') && (
                                <button
                                  onClick={() => handleOpenCancelModal(booking)}
                                  disabled={new Date() >= new Date(booking.checkInAt)}
                                  title={
                                    new Date() >= new Date(booking.checkInAt)
                                      ? 'Đơn đã đến hoặc qua giờ nhận phòng nên không thể yêu cầu hủy/hoàn'
                                      : 'Gửi yêu cầu hủy và hoàn tiền'
                                  }
                                  className={`lux-press px-3.5 py-2 text-xs font-bold rounded-xl shadow-xs transition ${
                                    new Date() >= new Date(booking.checkInAt)
                                      ? 'bg-[#1E4752]/5 text-[#1E4752]/35 border border-[#1E4752]/10 cursor-not-allowed'
                                      : 'border border-[#1E4752]/25 text-[#1E4752] hover:bg-[#1E4752]/5 cursor-pointer'
                                  }`}
                                >
                                  Yêu cầu hủy
                                </button>
                              )}

                            {/* TRƯỜNG HỢP 1: Khách thoát ra khi phiên thanh toán VẪN CÒN HẠN -> Cho quay về tiếp tục thanh toán */}
                            {isActiveUnpaidOrder && (
                              <>
                                <Link
                                  href={`/process-order?bookingId=${encodeURIComponent(booking.id)}`}
                                  className="lux-press px-3.5 py-2 text-xs font-bold rounded-xl border border-[#1E4752]/25 bg-white text-[#1E4752] hover:bg-[#1E4752]/5 transition"
                                >
                                  Trang thanh toán đơn
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => handleRetryPayment(booking.id)}
                                  disabled={retryingId === booking.id}
                                  className="lux-press px-4 py-2 bg-[#1E4752] hover:bg-[#E8A700] hover:text-[#1E4752] disabled:opacity-50 text-white text-sm font-extrabold rounded-xl shadow-xs transition cursor-pointer"
                                >
                                  {retryingId === booking.id ? 'Đang mở cổng...' : 'Tiếp tục thanh toán'}
                                </button>
                              </>
                            )}

                            {/* TRƯỜNG HỢP 2: Quá thời hạn thanh toán 20 phút HOẶC Thanh toán thất bại -> Hiển thị nút "Thanh toán lại" mở lượt mới */}
                            {canReopenUnpaidOrder && (
                              <button
                                type="button"
                                onClick={() => handleRetryPayment(booking.id)}
                                disabled={retryingId === booking.id}
                                className="lux-press px-4 py-2 bg-[#E8A700] hover:bg-[#E8A700]/90 disabled:opacity-50 text-[#1E4752] text-sm font-extrabold rounded-xl shadow-xs transition cursor-pointer"
                              >
                                {retryingId === booking.id ? 'Đang mở lượt mới...' : 'Thanh toán lại'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                );
              },
            )}
          </div>
        )}
      </section>

      {/* MODAL YÊU CẦU HỦY & HOÀN TIỀN */}
      {cancelModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E4752]/55 p-4 backdrop-blur-xs">
          <div className="lux-scale-in w-full max-w-md rounded-3xl border border-[#1E4752]/15 bg-white p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold text-[#1E4752]">
              Yêu Cầu Hủy Đơn & Hoàn Tiền
            </h3>
            <p className="mt-1 text-xs text-[#1E4752]/70">
              Mã đơn: <strong className="font-mono">{cancelModal.booking?.bookingCode || cancelModal.booking?.id}</strong>
            </p>

            <div className="mt-4 rounded-xl bg-[#E8A700]/15 p-3 text-xs text-[#1E4752] border border-[#E8A700]/40">
              Lưu ý: Yêu cầu của bạn sẽ được gửi tới khách sạn để duyệt hoàn tiền theo chính sách. Số tiền hoàn sẽ được hoàn qua cổng thanh toán VNPay.
            </div>

            <div className="mt-4 space-y-1">
              <label className="block text-xs font-bold text-[#1E4752]">
                Lý do hủy đặt phòng <span className="text-[#E8A700]">*</span>:
              </label>
              <textarea
                rows={3}
                value={cancelModal.reason}
                onChange={(e) => setCancelModal((prev) => ({ ...prev, reason: e.target.value }))}
                placeholder="Nhập lý do chi tiết..."
                className="w-full rounded-xl border border-[#1E4752]/20 p-2.5 text-xs text-[#1E4752] focus:outline-none focus:ring-2 focus:ring-[#E8A700]/45"
              />
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={cancelModal.submitting}
                onClick={() => setCancelModal((prev) => ({ ...prev, isOpen: false }))}
                className="lux-press rounded-xl border border-[#1E4752]/20 px-4 py-2 text-xs font-bold text-[#1E4752] hover:bg-[#1E4752]/5 cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                disabled={!cancelModal.reason.trim() || cancelModal.submitting}
                onClick={handleSubmitCancel}
                className="lux-press rounded-xl bg-[#1E4752] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#1E4752]/90 disabled:opacity-50 cursor-pointer"
              >
                {cancelModal.submitting ? 'Đang gửi...' : 'Gửi Yêu Cầu'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL BÁO DỰ KIẾN ĐẾN MUỘN (ARRIVAL INTENT) */}
      {lateNoticeModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E4752]/55 p-4 backdrop-blur-xs">
          <div className="lux-scale-in w-full max-w-md rounded-3xl border border-[#1E4752]/15 bg-white p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold text-[#1E4752] flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#1E4752]" />
              <span>Báo dự kiến đến muộn</span>
            </h3>
            <p className="mt-1 text-xs text-[#1E4752]/70">
              Mã đơn: <strong className="font-mono">{lateNoticeModal.booking?.bookingCode || lateNoticeModal.booking?.id}</strong>
            </p>

            <div className="mt-4 rounded-xl bg-[#1E4752]/5 p-3 text-xs text-[#1E4752] border border-[#1E4752]/15 leading-relaxed">
              Khách sạn luôn giữ phòng cho bạn trong toàn bộ kỳ lưu trú đã thanh toán. Thông báo này giúp lễ tân chuẩn bị phòng chu đáo nhất khi bạn tới nhận phòng.
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#1E4752] mb-1">
                  Thời gian dự kiến bạn sẽ tới khách sạn <span className="text-[#E8A700]">*</span>:
                </label>
                <input
                  type="datetime-local"
                  value={lateNoticeModal.expectedArrivalAt}
                  min={lateNoticeModal.booking ? toLocalDatetimeInput(lateNoticeModal.booking.checkInAt) : undefined}
                  max={
                    lateNoticeModal.booking
                      ? toLocalDatetimeInput(
                          new Date(
                            new Date(lateNoticeModal.booking.checkOutAt).getTime() +
                              30 * 60 * 1000,
                          ).toISOString(),
                        )
                      : undefined
                  }
                  onChange={(e) => setLateNoticeModal((prev) => ({ ...prev, expectedArrivalAt: e.target.value }))}
                  className="w-full rounded-xl border border-[#1E4752]/20 p-2.5 text-xs text-[#1E4752] focus:outline-none focus:ring-2 focus:ring-[#E8A700]/45"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1E4752] mb-1">
                  Ghi chú cho quầy lễ tân (tùy chọn):
                </label>
                <textarea
                  rows={2}
                  value={lateNoticeModal.note}
                  onChange={(e) => setLateNoticeModal((prev) => ({ ...prev, note: e.target.value }))}
                  placeholder="Ví dụ: Chuyến bay bị delay 2 tiếng, tôi sẽ tới nhận phòng khoảng nửa đêm..."
                  className="w-full rounded-xl border border-[#1E4752]/20 p-2.5 text-xs text-[#1E4752] focus:outline-none focus:ring-2 focus:ring-[#E8A700]/45"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={lateNoticeModal.submitting}
                onClick={() => setLateNoticeModal((prev) => ({ ...prev, isOpen: false }))}
                className="lux-press rounded-xl border border-[#1E4752]/20 px-4 py-2 text-xs font-bold text-[#1E4752] hover:bg-[#1E4752]/5 cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                disabled={!lateNoticeModal.expectedArrivalAt || lateNoticeModal.submitting}
                onClick={handleSubmitLateNotice}
                className="lux-press rounded-xl bg-[#E8A700] px-4 py-2 text-xs font-extrabold text-[#1E4752] hover:bg-[#E8A700]/90 disabled:opacity-50 cursor-pointer"
              >
                {lateNoticeModal.submitting ? 'Đang gửi...' : 'Gửi Thông Báo'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ĐÁNH GIÁ NHÂN VIÊN PHỤC VỤ THEO GIAI ĐOẠN (ĐỢT 5) */}
      {ratingModalBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E4752]/55 p-4 backdrop-blur-xs">
          <div className="lux-scale-in w-full max-w-lg rounded-3xl border border-[#1E4752]/15 bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-[#1E4752]">
                  Đánh Giá Nhân Viên Phục Vụ (1–5 Sao)
                </h3>
                <p className="text-xs text-[#1E4752]/70">
                  Mã đơn: <strong className="font-mono">{ratingModalBooking.bookingCode || ratingModalBooking.id}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRatingModalBooking(null)}
                className="lux-press rounded-xl border border-[#1E4752]/20 px-3 py-1.5 text-xs font-bold text-[#1E4752] hover:bg-[#1E4752]/5 cursor-pointer"
              >
                Đóng
              </button>
            </div>
            <StaffRatingForm bookingId={ratingModalBooking.id} />
          </div>
        </div>
      )}

      {/* MODAL LIÊN HỆ KHÁCH SẠN / YÊU CẦU HỖ TRỢ (ĐỢT 4 - KHÔNG DÙNG APP CHAT RIÊNG) */}
      {supportModal.isOpen && supportModal.booking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E4752]/55 p-4 backdrop-blur-xs">
          <div className="lux-scale-in w-full max-w-lg rounded-3xl border border-[#1E4752]/15 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#1E4752]/10 pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#1E4752] flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#1E4752]" />
                  <span>Liên hệ khách sạn / Yêu cầu hỗ trợ</span>
                </h3>
                <p className="text-xs text-[#1E4752]/70 mt-0.5">
                  Đơn đặt phòng: <strong className="font-mono">{supportModal.booking.bookingCode || supportModal.booking.id}</strong> • {supportModal.booking.hotelName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSupportModal((prev) => ({ ...prev, isOpen: false }))}
                className="lux-press rounded-xl border border-[#1E4752]/20 px-3 py-1.5 text-xs font-bold text-[#1E4752] hover:bg-[#1E4752]/5 cursor-pointer"
              >
                Đóng
              </button>
            </div>

            <div className="mt-4 max-h-64 overflow-y-auto space-y-2.5 rounded-2xl bg-[#1E4752]/4 p-3 border border-[#1E4752]/15">
              {supportModal.loading ? (
                <p className="text-xs text-[#1E4752]/60 text-center py-6">Đang tải lịch sử trao đổi...</p>
              ) : supportModal.messages.length === 0 ? (
                <p className="text-xs text-[#1E4752]/70 text-center py-6">
                  Chưa có tin nhắn nào. Hãy gửi yêu cầu hỗ trợ hoặc lời nhắn cho quầy lễ tân bên dưới.
                </p>
              ) : (
                supportModal.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-3 rounded-xl text-xs ${
                      m.senderRole === 'CUSTOMER'
                        ? 'bg-[#1E4752] text-white ml-8'
                        : 'bg-white border border-[#1E4752]/15 text-[#1E4752] mr-8'
                    }`}
                  >
                    <div
                      className={`flex items-center justify-between text-[11px] mb-1 ${
                        m.senderRole === 'CUSTOMER' ? 'text-[#E8A700]' : 'text-[#1E4752]/65'
                      }`}
                    >
                      <span className="font-bold">
                        {m.senderRole === 'CUSTOMER' ? 'Bạn' : 'Lễ tân khách sạn'}
                      </span>
                      <span>{formatDate(m.sentAt)}</span>
                    </div>
                    <p className="whitespace-pre-wrap">{m.body}</p>
                  </div>
                ))
              )}
            </div>

            <div className="mt-4 flex items-center gap-2">
              <input
                type="text"
                value={supportModal.body}
                onChange={(e) => setSupportModal((prev) => ({ ...prev, body: e.target.value }))}
                placeholder="Nhập yêu cầu hỗ trợ (VD: Cần thêm khăn tắm, hỏi thông tin nhận phòng...)"
                className="flex-1 rounded-xl border border-[#1E4752]/20 px-3.5 py-2.5 text-xs text-[#1E4752] focus:outline-none focus:ring-2 focus:ring-[#E8A700]/45"
              />
              <button
                type="button"
                disabled={supportModal.sending || !supportModal.body.trim()}
                onClick={handleSendCustomerMessage}
                className="lux-press rounded-xl bg-[#E8A700] px-4 py-2.5 text-xs font-extrabold text-[#1E4752] hover:bg-[#E8A700]/90 disabled:opacity-50 cursor-pointer"
              >
                {supportModal.sending ? 'Đang gửi...' : 'Gửi Yêu Cầu'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CHI TIẾT ĐƠN ĐẶT PHÒNG KHI CLICK MÃ ĐƠN HÀNG */}
      {detailModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E4752]/55 p-4 backdrop-blur-xs">
          <div className="lux-scale-in w-full max-w-2xl rounded-3xl border border-[#1E4752]/15 bg-white p-6 sm:p-7 shadow-xl max-h-[90vh] overflow-y-auto text-[#1E4752]">
            <div className="flex items-start justify-between gap-4 border-b border-[#1E4752]/10 pb-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#1E4752]/65">
                  Chi tiết hóa đơn & kỳ lưu trú
                </p>
                <h3 className="font-display text-xl font-bold text-[#1E4752] font-mono tabular-nums mt-0.5">
                  {detailModal.detail?.bookingCode || 'Đang tải...'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailModal({ isOpen: false, loading: false, detail: null })}
                className="lux-press rounded-xl border border-[#1E4752]/20 px-3.5 py-1.5 text-xs font-bold text-[#1E4752] hover:bg-[#1E4752]/5 cursor-pointer"
              >
                Đóng
              </button>
            </div>

            {detailModal.loading || !detailModal.detail ? (
              <div className="py-12 space-y-3">
                <div className="h-6 w-48 rounded lux-shimmer mx-auto" />
                <div className="h-24 w-full rounded-2xl lux-shimmer" />
                <div className="h-24 w-full rounded-2xl lux-shimmer" />
              </div>
            ) : (
              <div className="mt-5 space-y-5 text-xs sm:text-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#1E4752]/4 p-4 border border-[#1E4752]/12">
                  <div>
                    <p className="font-bold text-base text-[#1E4752]">
                      {detailModal.detail.hotelName || 'Khách sạn'}
                    </p>
                    {detailModal.detail.hotelAddress && (
                      <p className="text-xs text-[#1E4752]/70 mt-0.5">
                        {detailModal.detail.hotelAddress}
                      </p>
                    )}
                    <p className="text-xs font-semibold text-[#1E4752] mt-1.5">
                      Hạng phòng: <strong>{detailModal.detail.roomName || `#${detailModal.detail.roomId}`}</strong> •{' '}
                      {detailModal.detail.quantity || detailModal.detail.requestedRoomCount} phòng •{' '}
                      {detailModal.detail.totalGuests} khách
                    </p>
                  </div>
                  <BookingStatus status={detailModal.detail.status} />
                </div>

                <div className="grid sm:grid-cols-2 gap-3 tabular-nums">
                  <div className="rounded-xl border border-[#1E4752]/12 p-3.5">
                    <p className="text-[11px] font-bold uppercase text-[#1E4752]/60">Nhận phòng</p>
                    <p className="font-bold mt-0.5">{formatDate(detailModal.detail.checkInAt)}</p>
                    {detailModal.detail.actualCheckInAt && (
                      <p className="text-[11px] text-[#1E4752]/75 mt-1">
                        Thực tế nhận phòng: {formatDate(detailModal.detail.actualCheckInAt)}
                      </p>
                    )}
                  </div>
                  <div className="rounded-xl border border-[#1E4752]/12 p-3.5">
                    <p className="text-[11px] font-bold uppercase text-[#1E4752]/60">Trả phòng</p>
                    <p className="font-bold mt-0.5">{formatDate(detailModal.detail.checkOutAt)}</p>
                    {detailModal.detail.actualCheckOutAt && (
                      <p className="text-[11px] text-[#1E4752]/75 mt-1">
                        Thực tế trả phòng: {formatDate(detailModal.detail.actualCheckOutAt)}
                      </p>
                    )}
                  </div>
                </div>

                {detailModal.detail.responsibleContact && (
                  <div className="rounded-xl border border-[#1E4752]/20 bg-[#E8A700]/12 px-4 py-3 text-xs">
                    <span className="font-semibold">Lễ tân phục vụ kỳ lưu trú: </span>
                    <strong>{detailModal.detail.responsibleContact.publicName}</strong> (
                    {detailModal.detail.responsibleContact.roleLabel} •{' '}
                    {detailModal.detail.responsibleContact.supportGroup})
                  </div>
                )}

                {((detailModal.detail.serviceSnapshots && detailModal.detail.serviceSnapshots.length > 0) ||
                  (detailModal.detail.serviceRequests && detailModal.detail.serviceRequests.length > 0)) && (
                  <div className="rounded-2xl border border-[#1E4752]/12 p-4 space-y-2.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#1E4752]/75 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#E8A700]" />
                      <span>Dịch vụ đi kèm & Gói dịch vụ trong hóa đơn</span>
                    </p>
                    <div className="divide-y divide-[#1E4752]/10">
                      {(detailModal.detail.serviceSnapshots || []).map((snap) => {
                        const paidQty = Number(snap.quantity || 0);
                        const netPaid = Number(snap.totalAmount ?? 0);
                        const unitPrice = Number(snap.unitPrice ?? snap.basePrice ?? 0);
                        const discountAmt = Number(snap.discountAmount ?? 0);
                        const includedQty = Number(snap.quotaIncluded ?? 0);
                        const isPureFree =
                          paidQty === 0 &&
                          (Boolean(snap.isComplimentary) || netPaid === 0 || Number(snap.basePrice || 0) === 0);
                        return (
                          <div key={`snap-${snap.id}`} className="py-2 flex items-start justify-between gap-3 text-xs">
                            <div>
                              <p className="font-semibold text-[#1E4752]">
                                {snap.serviceName}
                                {snap.offerMode === 'INCLUDED_QUOTA' && includedQty > 0
                                  ? ` (Đã gồm ${includedQty} ${snap.unit || 'suất'}${paidQty > 0 ? ` + mua thêm ${paidQty}` : ''})`
                                  : paidQty > 0
                                    ? ` (Mua thêm ×${paidQty} ${snap.unit || 'lần'})`
                                    : ''}
                              </p>
                              {paidQty > 0 && discountAmt > 0 && (
                                <p className="text-[11px] text-[#1E4752]/75 mt-0.5 tabular-nums">
                                  Gốc: {(unitPrice * paidQty).toLocaleString('vi-VN')} ₫ · Đã giảm: -{discountAmt.toLocaleString('vi-VN')} ₫ · Thực thu: {netPaid.toLocaleString('vi-VN')} ₫
                                </p>
                              )}
                              {snap.note && <p className="text-[11px] text-[#1E4752]/70 mt-0.5">{snap.note}</p>}
                            </div>
                            <span className="shrink-0 font-bold tabular-nums">
                              {isPureFree
                                ? 'Đã bao gồm (0 ₫)'
                                : paidQty > 0
                                  ? `${netPaid.toLocaleString('vi-VN')} ₫`
                                  : `${unitPrice.toLocaleString('vi-VN')} ₫ / ${snap.unit || 'lần'}`}
                            </span>
                          </div>
                        );
                      })}
                      {(detailModal.detail.serviceRequests || []).map((sr) => (
                        <div key={`sr-${sr.id}`} className="py-2 flex items-start justify-between gap-3 text-xs">
                          <div>
                            <p className="font-semibold text-[#1E4752]">
                              {sr.serviceName} (×{sr.quantity})
                            </p>
                            <p className="text-[11px] text-[#1E4752]/65">Trạng thái phục vụ: {sr.status}</p>
                          </div>
                          <span className="shrink-0 font-bold tabular-nums">
                            {Number(sr.totalPrice || 0).toLocaleString('vi-VN')} ₫
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-2xl border border-[#1E4752]/15 bg-[#1E4752]/[0.03] p-4 space-y-2 tabular-nums text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#1E4752]/70">Người đặt / Liên hệ:</span>
                    <span className="font-semibold">
                      {detailModal.detail.contactName} • {detailModal.detail.contactPhone}
                    </span>
                  </div>
                  {detailModal.detail.vnpTransactionNo && (
                    <div className="flex justify-between">
                      <span className="text-[#1E4752]/70">Mã giao dịch VNPay:</span>
                      <span className="font-mono font-bold">#{detailModal.detail.vnpTransactionNo}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t border-[#1E4752]/10 text-sm">
                    <span className="font-bold">Tổng tiền hóa đơn:</span>
                    <span className="font-extrabold text-base text-[#1E4752]">
                      {Number(detailModal.detail.estimatedTotal || 0).toLocaleString('vi-VN')} ₫
                    </span>
                  </div>
                </div>

                {detailModal.detail.statusLogs && detailModal.detail.statusLogs.length > 0 && (
                  <div className="rounded-2xl border border-[#1E4752]/12 p-4 space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#1E4752]/75">
                      Lịch sử trạng thái đơn hàng
                    </p>
                    <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                      {detailModal.detail.statusLogs.map((log) => (
                        <div
                          key={log.id}
                          className="rounded-xl bg-[#1E4752]/[0.03] px-3 py-2 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                        >
                          <div>
                            <span className="font-bold">{log.newStatus}</span>
                            {log.note && <span className="text-[#1E4752]/75"> — {log.note}</span>}
                          </div>
                          <span className="text-[11px] text-[#1E4752]/60 tabular-nums shrink-0">
                            {formatDate(log.changedAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {serviceOrderBooking && (
        <InStayServiceOrderModal
          isOpen={Boolean(serviceOrderBooking)}
          onClose={() => setServiceOrderBooking(null)}
          bookingId={serviceOrderBooking.id}
          bookingCode={serviceOrderBooking.bookingCode}
          onInvoiceCreated={(created) => {
            toast.success(
              'Đã tạo hóa đơn dịch vụ mới',
              created.directPromotionDiscountAmount > 0
                ? `${created.serviceName} (${created.invoiceCode}): đã giảm ngay -${created.directPromotionDiscountAmount.toLocaleString('vi-VN')} ₫ theo chương trình khuyến mãi. Thực thu: ${created.finalPayableAmount.toLocaleString('vi-VN')} ₫.`
                : `${created.serviceName} (${created.invoiceCode}): ${created.finalPayableAmount.toLocaleString('vi-VN')} ₫.`,
            );
          }}
        />
      )}

      <Footer />
    </div>
  );
}

function formatDate(date: string) {
  return new Date(date).toLocaleString('vi-VN');
}

function toLocalDatetimeInput(dateStr?: string | null): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function BookingStatus({ status }: { status: string }) {
  const statusConfig: Record<
    string,
    { label: string; bg: string; text: string }
  > = {
    PAYMENT_PENDING: {
      label: 'Chờ thanh toán VNPay (20 phút)',
      bg: 'bg-[#E8A700]/20',
      text: 'text-[#1E4752]',
    },
    PENDING: {
      label: 'Đã thanh toán • Chờ nhận phòng',
      bg: 'bg-[#1E4752]',
      text: 'text-white',
    },
    CONFIRMED: {
      label: 'Đã thanh toán • Đã xác nhận',
      bg: 'bg-[#1E4752]',
      text: 'text-white',
    },
    REJECTED: {
      label: 'Đã từ chối',
      bg: 'bg-[#1E4752]/12',
      text: 'text-[#1E4752]',
    },
    CHECKED_IN: {
      label: 'Đã nhận phòng',
      bg: 'bg-[#1E4752]',
      text: 'text-[#E8A700]',
    },
    COMPLETED: {
      label: 'Hoàn tất trả phòng',
      bg: 'bg-[#1E4752]',
      text: 'text-white',
    },
    CANCELLED: {
      label: 'Đã hủy',
      bg: 'bg-[#1E4752]/10',
      text: 'text-[#1E4752]/75',
    },
    PAYMENT_EXPIRED: {
      label: 'Hết hạn thanh toán (20 phút)',
      bg: 'bg-[#1E4752]/12',
      text: 'text-[#1E4752]',
    },
    PAYMENT_FAILED: {
      label: 'Thanh toán thất bại',
      bg: 'bg-[#E8A700]/25',
      text: 'text-[#1E4752]',
    },
    PAYMENT_REVIEW: {
      label: 'Cần kiểm tra hoàn tiền',
      bg: 'bg-[#E8A700]/25',
      text: 'text-[#1E4752]',
    },
    NO_SHOW: {
      label: 'Chưa nhận phòng (Đang giữ phòng)',
      bg: 'bg-[#E8A700]/25',
      text: 'text-[#1E4752]',
    },
    CLOSED_NO_SHOW: {
      label: 'Hết hạn nhận phòng (Vắng mặt)',
      bg: 'bg-[#1E4752]/10',
      text: 'text-[#1E4752]/75',
    },
  };

  const config = statusConfig[status] ?? {
    label: status,
    bg: 'bg-[#1E4752]/10',
    text: 'text-[#1E4752]',
  };

  return (
    <span className={`rounded-full px-3.5 py-1 text-xs font-extrabold ${config.bg} ${config.text}`}>
      {config.label}
    </span>
  );
}