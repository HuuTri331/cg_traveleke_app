'use client';
import Header from '@/components/common/HeaderCommon';
import Footer from '@/components/common/FooterCommon';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertTriangle,
  Ban,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  FileText,
  Lock,
  MailCheck,
  MessageSquare,
  Receipt,
  RotateCcw,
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
  EMPTY_TICKET_SELECTION,
  TicketCancellationList,
  TicketCancellationPicker,
  TicketSelection,
} from '@/components/booking/TicketCancellation';
import { RoomIncidentRefundConfirm } from '@/components/booking/RoomIncidentRefund';
import { useCustomerWallet, WalletBalanceCard } from '@/components/booking/CustomerWallet';
import { summarizeBookingRefund } from '@/utils/refund-progress';
import {
  guestConversationsApi,
  GuestMessageItem,
} from '@/services/api/guest-conversations.api';
import { StaffRatingForm } from '@/components/booking/StaffRatingForm';
import { BookingBenefitPanel } from '@/components/promotions/BookingBenefitPanel';
import { describeGuests, ExtraGuestInvoiceList } from '@/components/booking/ExtraGuestSurcharge';
import { InStayServiceOrderModal } from '@/components/promotions/InStayServiceOrderModal';
import type { BundledPaidServiceItem } from '@/services/api/prebooked-bundled-services.api';
import {
  translateBookingStatusVi,
  translateServiceRequestStatusVi,
} from '@/utils/status-labels-vi';
import {
  inStayServiceOrdersApi,
  InStayServiceInvoiceItem,
} from '@/services/api/in-stay-service-orders.api';
import { useCustomerAuth } from '@/features/auth/context/CustomerAuthContext';
import { getSocket, REALTIME_EVENTS, RealtimeBookingStatusChanged } from '@/lib/socket';
import { evaluateClientArrivalWindow } from '@/utils/late-arrival-window';
import {
  evaluateClientPaidCancellationEligibility,
  PAID_CANCELLATION_CUTOFF_HOURS,
} from '@/utils/paid-cancellation-policy';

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
  // LUỒNG 1 (ĐỘC LẬP): State modal hủy đơn CHƯA THANH TOÁN (0 ₫ — Chờ lễ tân xác nhận)
  const [unpaidCancelModal, setUnpaidCancelModal] = useState<{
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

  // LUỒNG 2 (ĐỘC LẬP): State modal yêu cầu hủy & hoàn tiền đơn ĐÃ THANH TOÁN (> 2h trước Check-in)
  const [paidRefundCancelModal, setPaidRefundCancelModal] = useState<{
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
  const [ticketSelection, setTicketSelection] = useState<TicketSelection>(EMPTY_TICKET_SELECTION);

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

  const wallet = useCustomerWallet(isCustomerAuthenticated, bookings);
  const detailWalletAmount = (wallet?.usages || [])
    .filter((usage) => usage.bookingId === String(detailModal.detail?.id))
    .reduce((total, usage) => total + usage.amount - usage.returnedAmount, 0);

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

  const [actingServiceInvoiceId, setActingServiceInvoiceId] = useState<string | null>(null);

  const reloadCustomerBookings = async () => {
    try {
      const data = await bookingApi.getHistory();
      if (Array.isArray(data)) {
        setBookings(data);
      }
      if (detailModal.isOpen && detailModal.detail?.id) {
        const res = await bookingApi.getOne(detailModal.detail.id);
        setDetailModal({ isOpen: true, loading: false, detail: res.data });
      }
    } catch {}
  };

  const handleIncidentRefundAnswered = async (message: string) => {
    toast.success('Đã ghi nhận câu trả lời của bạn', message);
    await reloadCustomerBookings();
  };

  const handleRetryServiceInvoicePayment = async (inv: InStayServiceInvoiceItem) => {
    try {
      setActingServiceInvoiceId(inv.id);
      const res = await inStayServiceOrdersApi.retryPayment(inv.id);
      if (res.paymentUrl) {
        window.location.assign(res.paymentUrl);
        return;
      }
    } catch (err: unknown) {
      toast.error(
        'Không thể mở lại cổng thanh toán VNPay',
        getApiErrorMessage(err, 'Không thể khởi tạo phiên thanh toán VNPay cho hóa đơn dịch vụ này.'),
      );
    } finally {
      setActingServiceInvoiceId(null);
    }
  };

  const handleCancelServiceInvoice = async (inv: InStayServiceInvoiceItem) => {
    const isPaid = inv.paymentStatus === 'PAID';
    const confirmText = isPaid
      ? `Hủy hóa đơn dịch vụ #${inv.invoiceCode} và hoàn lại ${inv.finalPayableAmount.toLocaleString('vi-VN')} ₫ qua cổng thanh toán VNPay?`
      : `Hủy bỏ hóa đơn dịch vụ chưa thanh toán #${inv.invoiceCode}?`;
    if (typeof window !== 'undefined' && !window.confirm(confirmText)) return;

    try {
      setActingServiceInvoiceId(inv.id);
      const updated = await inStayServiceOrdersApi.cancelServiceOrder(
        inv.id,
        isPaid
          ? 'Khách hàng hủy đơn dịch vụ trước khi lễ tân xác nhận và yêu cầu hoàn tiền VNPay'
          : 'Khách hàng hủy đơn dịch vụ chưa thanh toán',
      );
      toast.success(
        isPaid ? 'Đã hủy & hoàn tiền hóa đơn dịch vụ' : 'Đã hủy hóa đơn dịch vụ',
        isPaid
          ? `Hóa đơn #${updated.invoiceCode} đã được hủy và hoàn ${updated.refundAmount.toLocaleString('vi-VN')} ₫ qua cổng VNPay.`
          : `Hóa đơn dịch vụ #${updated.invoiceCode} đã chuyển sang trạng thái Đã hủy bỏ.`,
      );
      await reloadCustomerBookings();
    } catch (err: unknown) {
      toast.error(
        'Không thể hủy hóa đơn dịch vụ',
        getApiErrorMessage(err, 'Vui lòng thử lại hoặc liên hệ lễ tân khách sạn.'),
      );
    } finally {
      setActingServiceInvoiceId(null);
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

    const refreshBookingsSilently = () => {
      bookingApi
        .getHistory()
        .then((data) => {
          if (Array.isArray(data)) {
            setBookings(data);
          }
        })
        .catch(() => {});
    };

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
      refreshBookingsSilently();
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
    socket.on(REALTIME_EVENTS.REFUND_STATUS_CHANGED, refreshBookingsSilently);
    socket.on('payment.status_changed', handlePaymentChanged);
    socket.on('booking.payment_expired', handlePaymentExpired);
    socket.on('booking.checkout_reminder', handleCheckoutReminder);

    return () => {
      socket.off(REALTIME_EVENTS.BOOKING_STATUS_CHANGED, handleStatusChanged);
      socket.off(REALTIME_EVENTS.REFUND_STATUS_CHANGED, refreshBookingsSilently);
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

  const isBookingPaid = (booking: BookingHistoryType | null | undefined) => {
    if (!booking) return false;
    return (
      booking.paymentStatus === 'PAID' ||
      ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW', 'CLOSED_NO_SHOW'].includes(
        booking.status,
      )
    );
  };

  // =========================================================================
  // LUỒNG 1 (TÁCH RIÊNG): HỦY ĐƠN ĐẶT PHÒNG CHƯA THANH TOÁN (0 ₫)
  // =========================================================================
  const handleOpenUnpaidCancelModal = (booking: BookingHistoryType) => {
    if (isBookingPaid(booking)) {
      return;
    }
    setUnpaidCancelModal({
      isOpen: true,
      booking,
      reason: '',
      submitting: false,
    });
  };

  const handleSubmitUnpaidCancel = async () => {
    if (!unpaidCancelModal.booking || !unpaidCancelModal.reason.trim()) return;
    try {
      setUnpaidCancelModal((prev) => ({ ...prev, submitting: true }));
      await cancellationApi.requestUnpaidOrderCancellation({
        bookingId: unpaidCancelModal.booking.id,
        reason: unpaidCancelModal.reason.trim(),
      });
      toast.success(
        'Đã gửi yêu cầu hủy đơn hàng',
        'Đơn hàng đang ở trạng thái Chờ xác nhận hủy từ nhân viên lễ tân khách sạn.',
      );
      setUnpaidCancelModal({
        isOpen: false,
        booking: null,
        reason: '',
        submitting: false,
      });
      const data = await bookingApi.getHistory();
      setBookings(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      toast.error(
        'Không thể gửi yêu cầu hủy đơn',
        getApiErrorMessage(err, 'Không thể gửi yêu cầu hủy đơn chưa thanh toán.'),
      );
      setUnpaidCancelModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  // =========================================================================
  // LUỒNG 2 (TÁCH RIÊNG): YÊU CẦU HỦY & HOÀN TIỀN ĐƠN ĐÃ THANH TOÁN (> 2 TIẾNG TRƯỚC CHECK-IN)
  // =========================================================================
  const handleOpenPaidRefundCancelModal = (booking: BookingHistoryType) => {
    const check = evaluateClientPaidCancellationEligibility(booking, new Date());
    if (!check.canCancelPaidOrder) {
      toast.warning(
        'Không được phép hủy đơn đặt phòng',
        check.reasonMessage ||
          `Đơn đặt phòng đã sát giờ nhận phòng (≤ ${PAID_CANCELLATION_CUTOFF_HOURS} tiếng), đã Check-in hoặc đang trong kỳ lưu trú nên không thể hủy.`,
      );
      return;
    }
    setTicketSelection(EMPTY_TICKET_SELECTION);
    setPaidRefundCancelModal({
      isOpen: true,
      booking,
      reason: '',
      submitting: false,
    });
  };

  const handleSubmitPaidRefundCancel = async () => {
    if (
      !paidRefundCancelModal.booking ||
      !paidRefundCancelModal.reason.trim() ||
      !ticketSelection.isValid
    ) {
      return;
    }
    const liveCheck = evaluateClientPaidCancellationEligibility(
      paidRefundCancelModal.booking,
      new Date(),
    );
    if (!liveCheck.canCancelPaidOrder) {
      toast.warning(
        'Đã hết thời hạn được phép hủy đơn',
        liveCheck.reasonMessage || 'Đơn đặt phòng đã bước vào mốc khóa hủy trước Check-in 2 tiếng.',
      );
      setPaidRefundCancelModal({
        isOpen: false,
        booking: null,
        reason: '',
        submitting: false,
      });
      return;
    }
    try {
      setPaidRefundCancelModal((prev) => ({ ...prev, submitting: true }));
      const result = await cancellationApi.requestPaidBookingCancellation({
        bookingId: paidRefundCancelModal.booking.id,
        reason: paidRefundCancelModal.reason.trim(),
        ticketIds: ticketSelection.ticketIds,
      });
      toast.success('Đã gửi yêu cầu hủy', result.message);
      setPaidRefundCancelModal({
        isOpen: false,
        booking: null,
        reason: '',
        submitting: false,
      });
      const data = await bookingApi.getHistory();
      setBookings(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      toast.error(
        'Không thể gửi yêu cầu hủy & hoàn tiền',
        getApiErrorMessage(err, 'Không thể gửi yêu cầu hủy đơn đã thanh toán.'),
      );
      setPaidRefundCancelModal((prev) => ({ ...prev, submitting: false }));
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
              'Đã tạo hóa đơn dịch vụ phòng',
              `Hóa đơn #${created.invoiceCode} đã được ghi nhận và đang chờ lễ tân kiểm tra xác nhận sang Sẵn sàng đáp ứng.`,
            );
            void reloadCustomerBookings();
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
              'Đã tạo hóa đơn dịch vụ phòng',
              `Hóa đơn #${created.invoiceCode} đã được ghi nhận và đang chờ lễ tân kiểm tra xác nhận sang Sẵn sàng đáp ứng.`,
            );
            void reloadCustomerBookings();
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

        <WalletBalanceCard wallet={wallet} />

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
                const isCancelledOrder = booking.status === 'CANCELLED';
                const refundSummary = summarizeBookingRefund(booking);
                const isCancellationPending =
                  booking.cancellationStatus === 'PENDING' &&
                  booking.status !== 'CANCELLED' &&
                  booking.status !== 'REJECTED';
                const isCancellationRejected =
                  booking.cancellationStatus === 'REJECTED' &&
                  !booking.cancellationRoomIncidentId &&
                  booking.status !== 'CANCELLED' &&
                  booking.status !== 'REJECTED';
                const cutoffMs = booking.gatewayExpireAt
                  ? new Date(booking.gatewayExpireAt).getTime()
                  : booking.holdExpiresAt
                    ? new Date(booking.holdExpiresAt).getTime()
                    : null;
                const isFailedOrder =
                  !isPaidOrder &&
                  !isCancelledOrder &&
                  (booking.status === 'PAYMENT_FAILED' || booking.paymentStatus === 'FAILED');
                const isExpiredOrder =
                  !isPaidOrder &&
                  !isCancelledOrder &&
                  !isFailedOrder &&
                  (booking.status === 'PAYMENT_EXPIRED' ||
                    booking.paymentStatus === 'EXPIRED' ||
                    (booking.status === 'PAYMENT_PENDING' && cutoffMs !== null && cutoffMs <= nowMs));
                const isActiveUnpaidOrder =
                  !isPaidOrder &&
                  !isCancelledOrder &&
                  !isExpiredOrder &&
                  !isFailedOrder &&
                  (booking.status === 'PAYMENT_PENDING' || booking.paymentStatus === 'PENDING');
                const canReopenUnpaidOrder =
                  !isCancellationPending &&
                  (isExpiredOrder || isFailedOrder) &&
                  booking.status !== 'CANCELLED' &&
                  booking.status !== 'REJECTED' &&
                  new Date(booking.checkOutAt).getTime() > nowMs;
                const canCancelUnpaidOrder =
                  !isPaidOrder &&
                  !isCancellationPending &&
                  booking.status !== 'CANCELLED' &&
                  booking.status !== 'REJECTED' &&
                  (isActiveUnpaidOrder || isFailedOrder || isExpiredOrder);
                const paidCancellationEval = isPaidOrder
                  ? evaluateClientPaidCancellationEligibility(booking, new Date(nowMs))
                  : null;
                const effectiveDisplayStatus = isCancellationPending
                  ? booking.cancellationRoomIncidentId
                    ? 'INCIDENT_REFUND_PENDING'
                    : 'CANCELLATION_PENDING'
                  : isFailedOrder
                    ? 'PAYMENT_FAILED'
                    : isExpiredOrder
                      ? 'PAYMENT_EXPIRED'
                      : booking.status;

                const isGuestCurrentlyInStay =
                  booking.status === 'CHECKED_IN' ||
                  (!['COMPLETED', 'CANCELLED', 'REJECTED', 'NO_SHOW', 'CLOSED_NO_SHOW'].includes(
                    booking.status,
                  ) &&
                    Array.isArray(booking.orderTickets) &&
                    booking.orderTickets.some((tk) => tk.ticketStatus === 'CHECKED_IN'));

                const companionServiceInvoices = Array.isArray(
                  booking.inStayServiceInvoices,
                )
                  ? booking.inStayServiceInvoices
                  : [];
                const hasCompanionServiceInvoices =
                  companionServiceInvoices.length > 0;
                const activeCompanionServiceTotal = companionServiceInvoices
                  .filter((inv) => inv.orderStatus !== 'CANCELLED')
                  .reduce((sum, inv) => sum + Number(inv.finalPayableAmount || 0), 0);

                return (
                <div
                  key={booking.id}
                  className="lux-card-hover overflow-hidden rounded-3xl border border-[#1E4752]/15 bg-white shadow-xs"
                >
                  {(hasCompanionServiceInvoices || isGuestCurrentlyInStay) && (
                    <div className="bg-[#1E4752]/[0.035] border-b border-[#1E4752]/12 px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#1E4752]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#1E4752] text-[#E8A700] font-extrabold text-[11px]">
                          <Receipt className="w-3 h-3" />
                          <span>Đợt lưu trú #{booking.bookingCode}</span>
                        </span>
                        <span className="text-[#1E4752]/80 font-medium">
                          {hasCompanionServiceInvoices
                            ? `Gồm 01 hóa đơn thuê phòng & ${companionServiceInvoices.length} hóa đơn dịch vụ phòng chung 1 đợt lưu trú`
                            : 'Đang trong kỳ lưu trú tại phòng — Có thể đặt mua sử dụng dịch vụ phòng trả phí'}
                        </span>
                      </div>
                      {hasCompanionServiceInvoices && (
                        <span className="font-bold tabular-nums text-[#1E4752]">
                          Tổng cộng đợt lưu trú:{' '}
                          {(
                            Number(booking.estimatedTotal || 0) +
                            activeCompanionServiceTotal
                          ).toLocaleString('vi-VN')}{' '}
                          ₫
                        </span>
                      )}
                    </div>
                  )}

                  <div
                    className={
                      hasCompanionServiceInvoices
                        ? 'grid xl:grid-cols-[1.42fr_1fr] divide-y xl:divide-y-0 xl:divide-x divide-[#1E4752]/12'
                        : ''
                    }
                  >
                  <div className="grid md:grid-cols-[260px_1fr]">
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
                            {describeGuests(booking.totalGuests, booking.extraGuestInvoices)}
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

                        {isCancellationPending && booking.cancellationRoomIncidentId && (
                          <RoomIncidentRefundConfirm
                            requestId={String(booking.cancellationRequestId)}
                            reason={booking.cancellationReason}
                            refundAmount={booking.cancellationRefundAmount}
                            keepsOtherRooms={booking.cancellationScope === 'PARTIAL'}
                            onAnswered={handleIncidentRefundAnswered}
                          />
                        )}

                        {isCancellationPending && !booking.cancellationRoomIncidentId && (
                          <div className="rounded-xl border border-[#E8A700]/55 bg-[#E8A700]/15 p-3.5 text-xs text-[#1E4752] leading-relaxed space-y-1.5">
                            <strong className="font-bold text-[#1E4752] flex items-center gap-1.5">
                              <Clock className="w-4 h-4 text-[#1E4752] shrink-0" />
                              <span>
                                {booking.cancellationScope === 'PARTIAL'
                                  ? 'Yêu cầu hủy một số vé đang chờ lễ tân xác nhận'
                                  : 'Đơn đặt phòng đang chờ nhân viên lễ tân xác nhận hủy'}
                              </span>
                            </strong>
                            <p>
                              {booking.cancellationScope === 'PARTIAL' ? (
                                'Sau khi lễ tân xác nhận, chỉ các vé bạn chọn bị hủy và được hoàn tiền. Các vé còn lại giữ nguyên hiệu lực.'
                              ) : booking.responsibleContact?.publicName ? (
                                <>
                                  Yêu cầu hủy đơn của bạn đã được chuyển trực tiếp tới nhân viên phụ trách{' '}
                                  <strong>{booking.responsibleContact.publicName}</strong> (cùng Ban quản lý khách sạn) để xác nhận cho hủy. Ngay khi được chấp nhận hủy, các phòng và dịch vụ trong hóa đơn sẽ trả về trạng thái trống và hóa đơn chuyển sang{' '}
                                  <strong>Đã hủy bỏ</strong>.
                                </>
                              ) : (
                                <>
                                  Yêu cầu hủy đơn hàng của bạn đã được chuyển tới nhân viên lễ tân và quản lý khách sạn. Khi được xác nhận cho hủy, các phòng và dịch vụ trong hóa đơn sẽ trả về trạng thái trống ngay lập tức và hóa đơn chuyển sang{' '}
                                  <strong>Đã hủy bỏ</strong>.
                                </>
                              )}
                            </p>
                            {(booking.cancellationReason || booking.cancellationRequestedAt) && (
                              <div className="rounded-lg bg-white/80 border border-[#E8A700]/35 px-3 py-2 text-[11px] text-[#1E4752] tabular-nums">
                                {booking.cancellationReason && (
                                  <p>
                                    <strong>Lý do hủy đã gửi:</strong> {booking.cancellationReason}
                                  </p>
                                )}
                                {booking.cancellationRequestedAt && (
                                  <p className="text-[#1E4752]/70 mt-0.5">
                                    Thời điểm gửi yêu cầu: {formatDate(booking.cancellationRequestedAt)}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {isCancellationRejected && (
                          <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs text-rose-900 leading-relaxed space-y-1">
                            <strong className="font-bold flex items-center gap-1.5">
                              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                              <span>Lễ tân khách sạn đã từ chối yêu cầu hủy trước đó</span>
                            </strong>
                            <p>
                              {booking.cancellationReviewNote
                                ? `Phản hồi từ lễ tân${booking.cancellationReviewedByName ? ` (${booking.cancellationReviewedByName})` : ''}: "${booking.cancellationReviewNote}".`
                                : 'Đơn đặt phòng vẫn được giữ trạng thái hiện tại để bạn tiếp tục hoàn tất thanh toán hoặc liên hệ quầy lễ tân.'}
                            </p>
                          </div>
                        )}

                        <TicketCancellationList
                          items={booking.ticketCancellations}
                          className="text-[#1E4752]"
                        />

                        {isCancelledOrder && (
                          <div className="rounded-xl border border-[#1E4752]/20 bg-[#1E4752]/[0.04] p-3.5 text-xs text-[#1E4752] leading-relaxed space-y-1.5">
                            <strong className="font-bold text-[#1E4752] flex items-center gap-1.5">
                              <Ban className="w-4 h-4 text-[#1E4752] shrink-0" />
                              <span>Hóa đơn đã hủy bỏ — Đã hoàn trả phòng về vị trí trống & khôi phục dịch vụ</span>
                            </strong>
                            <div className="grid sm:grid-cols-2 gap-1.5 text-[11px] text-[#1E4752]/85 tabular-nums">
                              {booking.cancellationReason && (
                                <p className="sm:col-span-2">
                                  <strong>Lý do hủy đơn:</strong> {booking.cancellationReason}
                                </p>
                              )}
                              {booking.cancellationReviewedByName && (
                                <p>
                                  <strong>Nhân sự xác nhận hủy:</strong> {booking.cancellationReviewedByName}
                                </p>
                              )}
                              {(booking.cancellationReviewedAt || booking.cancelledAt) && (
                                <p>
                                  <strong>Thời điểm xác nhận hủy:</strong>{' '}
                                  {formatDate(
                                    (booking.cancellationReviewedAt || booking.cancelledAt) as string,
                                  )}
                                </p>
                              )}
                              {booking.cancellationReviewNote && (
                                <p className="sm:col-span-2">
                                  <strong>Ghi chú đối soát lễ tân:</strong> {booking.cancellationReviewNote}
                                </p>
                              )}
                            </div>
                          </div>
                        )}

                        {!isCancellationPending && isExpiredOrder && (
                          <div className="rounded-xl border border-[#E8A700]/45 bg-[#E8A700]/12 p-3.5 text-xs text-[#1E4752] leading-relaxed space-y-2.5">
                            <div>
                              <strong className="font-bold text-[#1E4752] flex items-center gap-1.5 mb-0.5">
                                <AlertTriangle className="w-4 h-4 text-[#1E4752] shrink-0" />
                                <span>Đơn hàng đã quá thời hạn thanh toán 20 phút — Đã hết hạn</span>
                              </strong>
                              <span>
                                {canReopenUnpaidOrder
                                  ? 'Phiên giữ hạn thanh toán 20 phút tại cổng VNPay đã hết hạn. Bạn có thể bấm "Thanh toán lại" để thực hiện thanh toán lại thông tin phòng kèm các dịch vụ trả phí (nếu có), hoặc bấm "Hủy đơn hàng" để hủy bỏ đơn.'
                                  : 'Đơn đặt phòng này đã quá thời điểm lưu trú nên không thể mở lại thanh toán. Bạn có thể bấm "Hủy đơn hàng" để đóng đơn hoặc tạo đơn đặt phòng mới.'}
                              </span>
                            </div>

                            {canReopenUnpaidOrder && booking.retryPricing?.hasAuthoritativeLines && (
                              <div className="rounded-xl bg-white/90 border border-[#1E4752]/12 p-3 space-y-1.5 tabular-nums">
                                <div className="flex justify-between">
                                  <span className="text-[#1E4752]/75">Tiền phòng ban đầu khi đặt:</span>
                                  <span className="font-bold">
                                    {booking.retryPricing.roomBaseTotal.toLocaleString('vi-VN')} ₫
                                  </span>
                                </div>

                                {booking.retryPricing.paidServiceLines.length > 0 && (
                                  <div className="space-y-1 pt-1 border-t border-[#1E4752]/10">
                                    <span className="text-[#1E4752]/75 font-semibold block">
                                      Dịch vụ trả phí đi kèm ({booking.retryPricing.paidServiceLines.length}):
                                    </span>
                                    {booking.retryPricing.paidServiceLines.map((sl) => (
                                      <div key={String(sl.snapshotId)} className="flex justify-between pl-2">
                                        <span>
                                          • {sl.serviceName} × {sl.quantity} {sl.unit}
                                        </span>
                                        <span className="font-semibold">
                                          {sl.baseGrossAmount.toLocaleString('vi-VN')} ₫
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                {/* Chỉ hiển thị chương trình giảm giá nếu hiện tại VẪN CÒN hiệu lực; nếu đã hết hạn thì ẩn bỏ hoàn toàn */}
                                {booking.retryPricing.discountTotal > 0 &&
                                  booking.retryPricing.activeCampaigns.length > 0 && (
                                    <div className="pt-1 border-t border-[#1E4752]/10 space-y-0.5 text-emerald-700 font-bold">
                                      {booking.retryPricing.activeCampaigns.map((ac) => (
                                        <div key={ac.campaignId} className="flex justify-between">
                                          <span>Khuyến mãi đang còn hiệu lực ({ac.name || ac.code}):</span>
                                          <span>-{ac.discountAmount.toLocaleString('vi-VN')} ₫</span>
                                        </div>
                                      ))}
                                    </div>
                                  )}

                                <div className="pt-1.5 border-t border-[#1E4752]/15 flex items-center justify-between font-extrabold text-[#1E4752]">
                                  <span>Tổng tiền khi bấm Thanh toán lại:</span>
                                  <span>{booking.retryPricing.payableTotal.toLocaleString('vi-VN')} ₫</span>
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {!isCancellationPending && isFailedOrder && (
                          <div className="rounded-xl border border-[#E8A700]/55 bg-[#E8A700]/15 p-3.5 text-xs text-[#1E4752] leading-relaxed space-y-2.5">
                            <div>
                              <strong className="font-bold text-[#1E4752] flex items-center gap-1.5 mb-0.5">
                                <XCircle className="w-4 h-4 text-[#1E4752] shrink-0" />
                                <span>Đơn hàng đã mở cổng thanh toán nhưng chưa hoàn tất</span>
                              </strong>
                              <span>
                                {canReopenUnpaidOrder
                                  ? 'Giao dịch thanh toán trước đó chưa hoàn tất hoặc bạn vừa thoát khỏi cổng thanh toán. Bạn có thể bấm "Thanh toán lại" để thanh toán lại thông tin phòng kèm dịch vụ trả phí (nếu có) hoặc bấm "Hủy đơn hàng".'
                                  : 'Đơn đặt phòng này đã quá thời điểm lưu trú nên không thể thanh toán lại. Bạn có thể bấm "Hủy đơn hàng" để đóng đơn.'}
                              </span>
                            </div>

                            {canReopenUnpaidOrder && booking.retryPricing?.hasAuthoritativeLines && (
                              <div className="rounded-xl bg-white/90 border border-[#1E4752]/12 p-3 space-y-1.5 tabular-nums">
                                <div className="flex justify-between">
                                  <span className="text-[#1E4752]/75">Tiền phòng ban đầu khi đặt:</span>
                                  <span className="font-bold">
                                    {booking.retryPricing.roomBaseTotal.toLocaleString('vi-VN')} ₫
                                  </span>
                                </div>
                                {booking.retryPricing.paidServiceLines.length > 0 && (
                                  <div className="flex justify-between">
                                    <span className="text-[#1E4752]/75">Dịch vụ trả phí đi kèm:</span>
                                    <span className="font-bold">
                                      {booking.retryPricing.servicesGrossTotal.toLocaleString('vi-VN')} ₫
                                    </span>
                                  </div>
                                )}
                                {booking.retryPricing.discountTotal > 0 &&
                                  booking.retryPricing.activeCampaigns.length > 0 && (
                                    <div className="flex justify-between text-emerald-700 font-bold">
                                      <span>Khuyến mãi đang còn hiệu lực:</span>
                                      <span>-{booking.retryPricing.discountTotal.toLocaleString('vi-VN')} ₫</span>
                                    </div>
                                  )}
                                <div className="pt-1 border-t border-[#1E4752]/15 flex items-center justify-between font-extrabold text-[#1E4752]">
                                  <span>Tổng tiền khi bấm Thanh toán lại:</span>
                                  <span>{booking.retryPricing.payableTotal.toLocaleString('vi-VN')} ₫</span>
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {Array.isArray(booking.bundledPaidServices) &&
                          booking.bundledPaidServices.length > 0 && (
                            <div className="rounded-2xl border border-[#1E4752]/15 bg-[#1E4752]/[0.025] p-3.5 space-y-2.5 tabular-nums text-xs">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="font-extrabold text-[#1E4752] flex items-center gap-1.5">
                                  <Sparkles className="w-3.5 h-3.5 text-[#E8A700]" />
                                  <span>
                                    Dịch vụ trả phí mua kèm lúc đặt thuê phòng (
                                    {booking.bundledPaidServices.length})
                                  </span>
                                </span>
                                {booking.bundledPaidServices.every(
                                  (s) => s.fulfillmentStatus === 'READY_TO_SERVE',
                                ) ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-0.5 text-[11px] font-extrabold">
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>Sẵn sàng phục vụ</span>
                                  </span>
                                ) : booking.bundledPaidServices.some(
                                    (s) => s.fulfillmentStatus === 'PAID',
                                  ) ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[#1E4752] text-white px-2.5 py-0.5 text-[11px] font-bold">
                                    <CheckCircle2 className="w-3 h-3 text-[#E8A700]" />
                                    <span>Đã thanh toán</span>
                                  </span>
                                ) : null}
                              </div>

                              <div className="divide-y divide-[#1E4752]/10 rounded-xl bg-white px-3 py-1 border border-[#1E4752]/10">
                                {booking.bundledPaidServices.map((bs) => (
                                  <div
                                    key={`card-bs-${bs.snapshotId}`}
                                    className="py-2 flex items-start justify-between gap-2"
                                  >
                                    <div>
                                      <p className="font-bold text-[#1E4752]">
                                        {bs.serviceName} × {bs.paidQuantity} {bs.unit}
                                      </p>
                                      <p className="text-[11px] text-[#1E4752]/70 mt-0.5">
                                        {bs.fulfillmentStatus === 'READY_TO_SERVE'
                                          ? 'Lễ tân đã xác nhận — Sẵn sàng phục vụ tại phòng của bạn'
                                          : bs.isRoomCheckedIn
                                            ? 'Đã nhận phòng — Lễ tân sẽ hỏi bạn trước khi kích hoạt Sẵn sàng phục vụ'
                                            : bs.fulfillmentStatus === 'PAID'
                                              ? 'Đã thanh toán gộp cùng phòng — Phục vụ sau khi Check-in nhận phòng'
                                              : bs.phaseNoteVi}
                                      </p>
                                    </div>
                                    <div className="flex flex-col items-end gap-1 shrink-0">
                                      <BundledServiceStatusBadge item={bs} />
                                      <span className="font-bold text-[#1E4752]">
                                        {bs.netPaidAmount.toLocaleString('vi-VN')} ₫
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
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
                            ) : isCancelledOrder ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1E4752]/10 px-3 py-1 text-xs font-bold text-[#1E4752]/80">
                                <Ban className="w-3.5 h-3.5" />
                                <span>
                                  {refundSummary.amount > 0
                                    ? `Đã hủy • ${refundSummary.received ? 'Đã hoàn' : 'Đang hoàn'} ${refundSummary.amount.toLocaleString('vi-VN')} ₫`
                                    : 'Đã hủy bỏ (Chưa thu tiền)'}
                                </span>
                              </span>
                            ) : isCancellationPending ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8A700]/25 px-3 py-1 text-xs font-bold text-[#1E4752]">
                                <Clock className="w-3.5 h-3.5" />
                                <span>Chưa thanh toán • Chờ lễ tân xác nhận hủy</span>
                              </span>
                            ) : isActiveUnpaidOrder ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8A700]/20 px-3 py-1 text-xs font-bold text-[#1E4752]">
                                <Clock className="w-3.5 h-3.5" />
                                <span>Chờ hoàn tất thanh toán (20 phút)</span>
                              </span>
                            ) : isFailedOrder ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8A700]/25 px-3 py-1 text-xs font-bold text-[#1E4752]">
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Đã gửi đơn • Chưa thanh toán</span>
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
                              booking.status !== 'REJECTED' && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenSupportModal(booking)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border border-[#1E4752]/20 bg-white text-[#1E4752] hover:bg-[#1E4752]/5 transition cursor-pointer"
                                >
                                  <MessageSquare className="w-3.5 h-3.5" />
                                  <span>Liên hệ / Hỗ trợ</span>
                                </button>
                              )}

                            {isPaidOrder && isGuestCurrentlyInStay && (
                                <button
                                  type="button"
                                  onClick={() => setServiceOrderBooking(booking)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-[#1E4752] text-white hover:bg-[#16363f] transition cursor-pointer shadow-2xs"
                                >
                                  <ShoppingBag className="w-3.5 h-3.5 text-[#E8A700]" />
                                  <span>Đặt mua sử dụng dịch vụ phòng</span>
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

                            {isCancellationPending && (
                              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-[#E8A700]/25 text-[#1E4752] border border-[#E8A700]/50">
                                <Clock className="w-3.5 h-3.5" />
                                <span>Chờ xác nhận hủy</span>
                              </span>
                            )}

                            {/* LUỒNG 2 (ĐƠN ĐÃ THANH TOÁN): Cho hủy khi còn > 2 tiếng trước Check-in và chưa Check-in; CHẶN HẲN khi còn <= 2 tiếng, đã Check-in, Check-in muộn, No-show hoặc đang trong kỳ lưu trú */}
                            {!isCancellationPending &&
                              isPaidOrder &&
                              !isCancelledOrder &&
                              booking.status !== 'REJECTED' &&
                              paidCancellationEval &&
                              (paidCancellationEval.canCancelPaidOrder ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenPaidRefundCancelModal(booking)}
                                  title={
                                    paidCancellationEval.cutoffDate
                                      ? `Được phép yêu cầu hủy trước ${formatDate(paidCancellationEval.cutoffDate.toISOString())} (trước giờ Check-in ${PAID_CANCELLATION_CUTOFF_HOURS} tiếng)`
                                      : 'Gửi yêu cầu hủy và hoàn tiền'
                                  }
                                  className="lux-press px-3.5 py-2 text-xs font-bold rounded-xl shadow-xs transition border border-[#1E4752]/25 text-[#1E4752] hover:bg-[#1E4752]/5 cursor-pointer"
                                >
                                  Yêu cầu hủy & hoàn tiền
                                </button>
                              ) : paidCancellationEval.shortLockBadge ? (
                                <span
                                  title={paidCancellationEval.reasonMessage || undefined}
                                  className="inline-flex items-center gap-1.5 px-3 py-2 text-[11px] font-bold rounded-xl bg-[#1E4752]/[0.05] text-[#1E4752]/55 border border-[#1E4752]/12 select-none"
                                >
                                  <Lock className="w-3.5 h-3.5 shrink-0" />
                                  <span>{paidCancellationEval.shortLockBadge}</span>
                                </span>
                              ) : null)}

                            {/* LUỒNG 1 — TÌNH HUỐNG 1: Đơn vừa tạo đang chờ thanh toán (còn hạn 20 phút) -> Tiếp tục thanh toán + Hủy đơn hàng */}
                            {!isCancellationPending && isActiveUnpaidOrder && (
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

                            {/* LUỒNG 1 — TÌNH HUỐNG 2 & 3: Đã gửi đơn nhưng chưa thanh toán / thất bại HOẶC Đã hết hạn thanh toán -> Vừa có "Thanh toán lại" vừa có "Hủy đơn hàng" */}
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

                            {/* LUỒNG 1 — NÚT HỦY ĐƠN HÀNG RIÊNG CHO CẢ 3 TÌNH HUỐNG CHƯA THANH TOÁN */}
                            {canCancelUnpaidOrder && (
                              <button
                                type="button"
                                onClick={() => handleOpenUnpaidCancelModal(booking)}
                                className="lux-press inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold rounded-xl border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 shadow-xs transition cursor-pointer"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>Hủy đơn hàng</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      {(booking.extraGuestInvoices?.length ?? 0) > 0 && (
                        <div className="mt-5 border-t border-[#1E4752]/12 pt-5">
                          <ExtraGuestInvoiceList
                            invoices={booking.extraGuestInvoices}
                            viewer="guest"
                            onChanged={() => void reloadCustomerBookings()}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* CỘT NẰM CẠNH: CÁC HÓA ĐƠN ĐẶT MUA DỊCH VỤ TRẢ PHÍ TRONG CÙNG ĐỢT LƯU TRÚ */}
                  {hasCompanionServiceInvoices && (
                    <div className="p-5 sm:p-6 bg-[#1E4752]/[0.018] flex flex-col justify-between space-y-4">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div>
                            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#1E4752]/65">
                              Hóa đơn dịch vụ cùng đợt lưu trú
                            </p>
                            <h4 className="font-display text-base font-bold text-[#1E4752] flex items-center gap-1.5 mt-0.5">
                              <ShoppingBag className="w-4 h-4 text-[#E8A700]" />
                              <span>
                                Dịch vụ phòng phát sinh ({companionServiceInvoices.length})
                              </span>
                            </h4>
                          </div>
                          {isGuestCurrentlyInStay && (
                            <button
                              type="button"
                              onClick={() => setServiceOrderBooking(booking)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#E8A700] hover:bg-[#d99b00] text-[#1E4752] text-xs font-extrabold transition cursor-pointer"
                            >
                              <ShoppingBag className="w-3.5 h-3.5" />
                              <span>+ Đặt thêm DV</span>
                            </button>
                          )}
                        </div>

                        <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                          {companionServiceInvoices.map((inv) => {
                            const isActing = actingServiceInvoiceId === inv.id;
                            const canRetrySvcPay =
                              isGuestCurrentlyInStay &&
                              inv.orderStatus !== 'CANCELLED' &&
                              (inv.paymentStatus === 'PAYMENT_PENDING' ||
                                inv.paymentStatus === 'PAYMENT_FAILED' ||
                                inv.paymentStatus === 'PAYMENT_EXPIRED');
                            const canCustomerCancelSvc =
                              inv.orderStatus !== 'CANCELLED' &&
                              inv.orderStatus !== 'READY_TO_SERVE';

                            return (
                              <div
                                key={inv.id}
                                className="rounded-2xl border border-[#1E4752]/15 bg-white p-4 space-y-2.5 shadow-2xs tabular-nums text-xs"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <p className="font-mono font-extrabold text-sm text-[#1E4752]">
                                      #{inv.invoiceCode}
                                    </p>
                                    <p className="text-[11px] text-[#1E4752]/70 mt-0.5">
                                      {inv.roomNumber
                                        ? `Phòng ${inv.roomNumber} — ${inv.roomTypeName}`
                                        : `Phòng ${inv.roomTypeName}`}{' '}
                                      • {formatDate(inv.createdAt)}
                                    </p>
                                  </div>
                                  <CompanionServiceStatusBadge
                                    orderStatus={inv.orderStatus}
                                    paymentStatus={inv.paymentStatus}
                                  />
                                </div>

                                <div className="divide-y divide-[#1E4752]/10 rounded-xl bg-[#1E4752]/[0.025] px-3 py-1.5">
                                  {inv.items.map((line, idx) => (
                                    <div
                                      key={`${inv.id}-${line.serviceId}-${idx}`}
                                      className="py-1.5 flex items-start justify-between gap-2"
                                    >
                                      <div>
                                        <p className="font-bold text-[#1E4752]">
                                          {line.serviceName} × {line.requestedQuantity}{' '}
                                          {line.unit}
                                        </p>
                                        {line.directDiscountAmount > 0 && (
                                          <p className="text-[11px] text-emerald-700 font-semibold">
                                            Giảm KM{' '}
                                            {line.appliedCampaign
                                              ? `(${line.appliedCampaign.campaignCode})`
                                              : ''}
                                            : -
                                            {line.directDiscountAmount.toLocaleString(
                                              'vi-VN',
                                            )}{' '}
                                            ₫
                                          </p>
                                        )}
                                      </div>
                                      <span className="font-bold text-[#1E4752] shrink-0">
                                        {line.netAmountAfterPromo.toLocaleString('vi-VN')} ₫
                                      </span>
                                    </div>
                                  ))}
                                </div>

                                <div className="space-y-1 pt-1">
                                  {inv.directDiscountAmount > 0 && (
                                    <div className="flex justify-between text-[11px] text-emerald-700 font-semibold">
                                      <span>Tổng giảm giá chương trình KM:</span>
                                      <span>
                                        -{inv.directDiscountAmount.toLocaleString('vi-VN')} ₫
                                      </span>
                                    </div>
                                  )}
                                  {inv.benefitBalanceApplied > 0 && (
                                    <div className="flex justify-between text-[11px] text-sky-700 font-semibold">
                                      <span>Trừ số dư ưu đãi:</span>
                                      <span>
                                        -{inv.benefitBalanceApplied.toLocaleString('vi-VN')} ₫
                                      </span>
                                    </div>
                                  )}
                                  <div className="flex justify-between items-center font-extrabold text-sm text-[#1E4752]">
                                    <span>Thanh toán VNPay:</span>
                                    <span>
                                      {inv.finalPayableAmount.toLocaleString('vi-VN')} ₫
                                    </span>
                                  </div>
                                </div>

                                {inv.paymentStatus === 'PAID' && (
                                  <div className="rounded-xl bg-[#1E4752]/[0.03] border border-[#1E4752]/10 px-3 py-2 text-[11px] space-y-0.5 text-[#1E4752]/85">
                                    {inv.vnpTransactionNo && (
                                      <p className="flex items-center gap-1.5">
                                        <CreditCard className="w-3.5 h-3.5 shrink-0 text-[#1E4752]" />
                                        <span>
                                          Mã GD VNPay:{' '}
                                          <strong className="font-mono">
                                            #{inv.vnpTransactionNo}
                                          </strong>
                                        </span>
                                      </p>
                                    )}
                                    {inv.emailSentAt && (
                                      <p className="flex items-center gap-1.5 text-emerald-700 font-medium">
                                        <MailCheck className="w-3.5 h-3.5 shrink-0" />
                                        <span>Đã gửi Gmail xác nhận & cảm ơn quý khách</span>
                                      </p>
                                    )}
                                    {inv.orderStatus === 'READY_TO_SERVE' && (
                                      <p className="text-emerald-800 font-bold pt-0.5">
                                        Lễ tân xác nhận
                                        {inv.confirmedByName
                                          ? ` (${inv.confirmedByName})`
                                          : ''}
                                        : Dịch vụ đã sẵn sàng đáp ứng!
                                      </p>
                                    )}
                                  </div>
                                )}

                                {inv.orderStatus === 'CANCELLED' && (
                                  <div className="rounded-xl bg-rose-50/70 border border-rose-200 px-3 py-2 text-[11px] text-rose-800">
                                    {inv.paymentStatus === 'REFUNDED'
                                      ? `Đã hủy & hoàn tiền ${inv.refundAmount.toLocaleString('vi-VN')} ₫ qua cổng VNPay.`
                                      : 'Hóa đơn dịch vụ đã hủy bỏ khi chưa thanh toán (0 ₫).'}
                                  </div>
                                )}

                                {(canRetrySvcPay || canCustomerCancelSvc) && (
                                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                                    {canRetrySvcPay && (
                                      <button
                                        type="button"
                                        disabled={isActing}
                                        onClick={() =>
                                          handleRetryServiceInvoicePayment(inv)
                                        }
                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#1E4752] hover:bg-[#16363f] text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
                                      >
                                        <RotateCcw className="w-3 h-3" />
                                        <span>
                                          {inv.paymentStatus === 'PAYMENT_PENDING'
                                            ? 'Thanh toán VNPay'
                                            : 'Thanh toán lại VNPay'}
                                        </span>
                                      </button>
                                    )}
                                    {canCustomerCancelSvc && (
                                      <button
                                        type="button"
                                        disabled={isActing}
                                        onClick={() => handleCancelServiceInvoice(inv)}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                                      >
                                        <Ban className="w-3 h-3" />
                                        <span>
                                          {inv.paymentStatus === 'PAID'
                                            ? 'Hủy & Hoàn tiền'
                                            : 'Hủy đơn DV'}
                                        </span>
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                  </div>
                </div>
                );
              },
            )}
          </div>
        )}
      </section>

      {/* MODAL LUỒNG 1 (ĐỘC LẬP): HỦY ĐƠN ĐẶT PHÒNG CHƯA THANH TOÁN (0 ₫) */}
      {unpaidCancelModal.isOpen && (() => {
        const quickUnpaidReasons = [
          'Đặt nhầm ngày hoặc nhầm hạng phòng, muốn đổi lại',
          'Mới gửi đơn nhưng chưa có nhu cầu thanh toán ngay',
          'Muốn đổi sang phòng hoặc dịch vụ khác',
          'Đơn hàng đã hết hạn thanh toán, muốn hủy bỏ đơn',
        ];
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E4752]/55 p-4 backdrop-blur-xs">
            <div className="lux-scale-in w-full max-w-md rounded-3xl border border-[#1E4752]/15 bg-white p-6 shadow-xl">
              <h3 className="font-display text-lg font-bold text-[#1E4752]">
                Hủy Đơn Đặt Phòng Chưa Thanh Toán
              </h3>
              <p className="mt-1 text-xs text-[#1E4752]/70">
                Mã đơn:{' '}
                <strong className="font-mono">
                  {unpaidCancelModal.booking?.bookingCode || unpaidCancelModal.booking?.id}
                </strong>
              </p>

              <div className="mt-4 rounded-xl bg-[#E8A700]/15 p-3 text-xs text-[#1E4752] border border-[#E8A700]/40 leading-relaxed">
                Lưu ý: Đơn hàng này chưa phát sinh giao dịch thu tiền (0 ₫). Khi bạn gửi yêu cầu hủy, đơn sẽ chuyển sang trạng thái <strong>Chờ xác nhận hủy</strong>. Ngay khi nhân viên lễ tân xác nhận cho hủy, phòng và dịch vụ trong hóa đơn được trả về trống và đơn chuyển sang <strong>Đã hủy bỏ</strong>.
              </div>

              <div className="mt-3.5 space-y-1.5">
                <p className="text-[11px] font-bold text-[#1E4752]/75">Chọn nhanh lý do hủy:</p>
                <div className="flex flex-wrap gap-1.5">
                  {quickUnpaidReasons.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setUnpaidCancelModal((prev) => ({ ...prev, reason: preset }))}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                        unpaidCancelModal.reason === preset
                          ? 'border-[#1E4752] bg-[#1E4752] text-white'
                          : 'border-[#1E4752]/20 bg-[#1E4752]/[0.03] text-[#1E4752] hover:bg-[#1E4752]/10'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 space-y-1">
                <label className="block text-xs font-bold text-[#1E4752]">
                  Lý do hủy đặt phòng <span className="text-[#E8A700]">*</span>:
                </label>
                <textarea
                  rows={3}
                  value={unpaidCancelModal.reason}
                  onChange={(e) =>
                    setUnpaidCancelModal((prev) => ({ ...prev, reason: e.target.value }))
                  }
                  placeholder="Nhập lý do hủy đơn (VD: Đặt nhầm loại phòng, muốn hủy để đặt đơn mới...)"
                  className="w-full rounded-xl border border-[#1E4752]/20 p-2.5 text-xs text-[#1E4752] focus:outline-none focus:ring-2 focus:ring-[#E8A700]/45"
                />
              </div>

              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={unpaidCancelModal.submitting}
                  onClick={() => setUnpaidCancelModal((prev) => ({ ...prev, isOpen: false }))}
                  className="lux-press rounded-xl border border-[#1E4752]/20 px-4 py-2 text-xs font-bold text-[#1E4752] hover:bg-[#1E4752]/5 cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  disabled={!unpaidCancelModal.reason.trim() || unpaidCancelModal.submitting}
                  onClick={handleSubmitUnpaidCancel}
                  className="lux-press rounded-xl bg-[#1E4752] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#1E4752]/90 disabled:opacity-50 cursor-pointer"
                >
                  {unpaidCancelModal.submitting ? 'Đang gửi...' : 'Xác Nhận Gửi Hủy Đơn'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL LUỒNG 2 (ĐỘC LẬP): YÊU CẦU HỦY & HOÀN TIỀN ĐƠN ĐÃ THANH TOÁN (> 2 TIẾNG TRƯỚC CHECK-IN) */}
      {paidRefundCancelModal.isOpen && (() => {
        const modalEval = paidRefundCancelModal.booking
          ? evaluateClientPaidCancellationEligibility(paidRefundCancelModal.booking, new Date(nowMs))
          : null;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E4752]/55 p-4 backdrop-blur-xs">
            <div className="lux-scale-in max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#1E4752]/15 bg-white p-6 shadow-xl">
              <h3 className="font-display text-lg font-bold text-[#1E4752]">
                Yêu Cầu Hủy Vé & Hoàn Tiền
              </h3>
              <p className="mt-1 text-xs text-[#1E4752]/70">
                Mã đơn:{' '}
                <strong className="font-mono">
                  {paidRefundCancelModal.booking?.bookingCode || paidRefundCancelModal.booking?.id}
                </strong>
              </p>

              <div className="mt-4 rounded-xl bg-[#E8A700]/15 p-3 text-xs text-[#1E4752] border border-[#E8A700]/40 leading-relaxed space-y-1">
                <p>
                  {paidRefundCancelModal.booking?.responsibleContact?.publicName ? (
                    <>
                      Yêu cầu hủy đơn sẽ được chuyển trực tiếp tới nhân viên lễ tân phụ trách{' '}
                      <strong>{paidRefundCancelModal.booking.responsibleContact.publicName}</strong> (cùng Quản lý khách sạn) để xác nhận hủy bỏ đơn và hoàn tiền qua cổng VNPay.
                    </>
                  ) : (
                    'Yêu cầu của bạn sẽ được gửi tới nhân viên lễ tân phụ trách hóa đơn và Quản lý khách sạn để xác nhận hủy và hoàn tiền qua VNPay.'
                  )}
                </p>
                {modalEval?.cutoffDate && (
                  <p className="font-semibold tabular-nums">
                    Hạn chót cho phép yêu cầu hủy đơn này: trước{' '}
                    {formatDate(modalEval.cutoffDate.toISOString())} (cách giờ Check-in tối thiểu{' '}
                    {PAID_CANCELLATION_CUTOFF_HOURS} tiếng).
                  </p>
                )}
              </div>

              {paidRefundCancelModal.booking && (
                <div className="mt-4 text-[#1E4752]">
                  <TicketCancellationPicker
                    key={paidRefundCancelModal.booking.id}
                    bookingId={paidRefundCancelModal.booking.id}
                    disabled={paidRefundCancelModal.submitting}
                    onChange={setTicketSelection}
                  />
                </div>
              )}

              <div className="mt-4 space-y-1">
                <label className="block text-xs font-bold text-[#1E4752]">
                  Lý do hủy đặt phòng & hoàn tiền <span className="text-[#E8A700]">*</span>:
                </label>
                <textarea
                  rows={3}
                  value={paidRefundCancelModal.reason}
                  onChange={(e) =>
                    setPaidRefundCancelModal((prev) => ({ ...prev, reason: e.target.value }))
                  }
                  placeholder="Nhập lý do chi tiết..."
                  className="w-full rounded-xl border border-[#1E4752]/20 p-2.5 text-xs text-[#1E4752] focus:outline-none focus:ring-2 focus:ring-[#E8A700]/45"
                />
              </div>

              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={paidRefundCancelModal.submitting}
                  onClick={() => setPaidRefundCancelModal((prev) => ({ ...prev, isOpen: false }))}
                  className="lux-press rounded-xl border border-[#1E4752]/20 px-4 py-2 text-xs font-bold text-[#1E4752] hover:bg-[#1E4752]/5 cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  disabled={
                    !paidRefundCancelModal.reason.trim() ||
                    !ticketSelection.isValid ||
                    paidRefundCancelModal.submitting ||
                    Boolean(modalEval && !modalEval.canCancelPaidOrder)
                  }
                  onClick={handleSubmitPaidRefundCancel}
                  className="lux-press rounded-xl bg-[#1E4752] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#1E4752]/90 disabled:opacity-50 cursor-pointer"
                >
                  {paidRefundCancelModal.submitting ? 'Đang gửi...' : 'Gửi Yêu Cầu Hoàn Tiền'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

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
                      Hạng phòng: <strong>{detailModal.detail.roomSummaryLabel || detailModal.detail.roomName || `#${detailModal.detail.roomId}`}</strong> •{' '}
                      {detailModal.detail.quantity || detailModal.detail.requestedRoomCount} phòng •{' '}
                      {describeGuests(
                        detailModal.detail.totalGuests,
                        detailModal.detail.extraGuestInvoices,
                      )}
                    </p>
                  </div>
                  <BookingStatus
                    status={
                      detailModal.detail.cancellationStatus === 'PENDING' &&
                      detailModal.detail.status !== 'CANCELLED' &&
                      detailModal.detail.status !== 'REJECTED'
                        ? detailModal.detail.cancellationRoomIncidentId
                          ? 'INCIDENT_REFUND_PENDING'
                          : 'CANCELLATION_PENDING'
                        : detailModal.detail.status
                    }
                  />
                </div>

                {detailModal.detail.cancellationStatus === 'PENDING' &&
                  detailModal.detail.status !== 'CANCELLED' &&
                  detailModal.detail.cancellationRoomIncidentId && (
                    <RoomIncidentRefundConfirm
                      requestId={String(detailModal.detail.cancellationRequestId)}
                      reason={detailModal.detail.cancellationReason}
                      refundAmount={detailModal.detail.cancellationRefundAmount}
                      keepsOtherRooms={detailModal.detail.cancellationScope === 'PARTIAL'}
                      onAnswered={handleIncidentRefundAnswered}
                    />
                  )}

                {detailModal.detail.cancellationStatus === 'PENDING' &&
                  detailModal.detail.status !== 'CANCELLED' &&
                  !detailModal.detail.cancellationRoomIncidentId && (
                    <div className="rounded-2xl border border-[#E8A700]/55 bg-[#E8A700]/15 p-4 text-xs text-[#1E4752] space-y-1">
                      <p className="font-bold flex items-center gap-1.5">
                        <Clock className="w-4 h-4 shrink-0" />
                        <span>Trạng thái yêu cầu hủy: Đang chờ lễ tân xác nhận hủy</span>
                      </p>
                      {detailModal.detail.cancellationReason && (
                        <p>
                          <strong>Lý do hủy:</strong> {detailModal.detail.cancellationReason}
                        </p>
                      )}
                      {detailModal.detail.cancellationRequestedAt && (
                        <p className="text-[#1E4752]/70 tabular-nums">
                          Thời điểm gửi: {formatDate(detailModal.detail.cancellationRequestedAt)}
                        </p>
                      )}
                    </div>
                  )}

                <TicketCancellationList
                  items={detailModal.detail.ticketCancellations}
                  className="text-[#1E4752]"
                />

                {detailModal.detail.status === 'CANCELLED' && (
                  <div className="rounded-2xl border border-[#1E4752]/20 bg-[#1E4752]/[0.04] p-4 text-xs text-[#1E4752] space-y-1.5 tabular-nums">
                    <p className="font-bold flex items-center gap-1.5">
                      <Ban className="w-4 h-4 shrink-0" />
                      <span>Thông tin đối chiếu hóa đơn Đã hủy bỏ</span>
                    </p>
                    <p className="text-[#1E4752]/80">
                      Phòng đã chọn trong hóa đơn và toàn bộ dịch vụ đi kèm đã được hoàn trả về trạng thái trống ban đầu.
                    </p>
                    {detailModal.detail.cancellationReason && (
                      <p>
                        <strong>Lý do hủy đơn:</strong> {detailModal.detail.cancellationReason}
                      </p>
                    )}
                    {detailModal.detail.cancellationReviewedByName && (
                      <p>
                        <strong>Người xác nhận hủy:</strong> {detailModal.detail.cancellationReviewedByName}
                      </p>
                    )}
                    {(detailModal.detail.cancellationReviewedAt || detailModal.detail.cancelledAt) && (
                      <p>
                        <strong>Thời điểm hủy đơn:</strong>{' '}
                        {formatDate(
                          (detailModal.detail.cancellationReviewedAt ||
                            detailModal.detail.cancelledAt) as string,
                        )}
                      </p>
                    )}
                    {detailModal.detail.cancellationReviewNote && (
                      <p>
                        <strong>Ghi chú đối soát:</strong> {detailModal.detail.cancellationReviewNote}
                      </p>
                    )}
                  </div>
                )}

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
                        const matchedBundled = (
                          detailModal.detail?.bundledPaidServices || []
                        ).find((x) => String(x.snapshotId) === String(snap.id));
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
                              {matchedBundled &&
                                detailModal.detail?.status !== 'CANCELLED' &&
                                snap.status !== 'FORFEITED' && (
                                  <p className="text-[11px] text-[#1E4752]/75 mt-1">
                                    {matchedBundled.phaseNoteVi}
                                  </p>
                                )}
                              {(detailModal.detail?.status === 'CANCELLED' || snap.status === 'FORFEITED') && (
                                <p className="text-[11px] font-semibold text-rose-700 mt-0.5">
                                  Trạng thái đối soát: Đã hoàn trả nguyên dịch vụ khi hủy hóa đơn
                                </p>
                              )}
                            </div>
                            <div className="shrink-0 flex flex-col items-end gap-1 tabular-nums">
                              {matchedBundled && <BundledServiceStatusBadge item={matchedBundled} />}
                              <span className="font-bold">
                                {isPureFree
                                  ? 'Đã bao gồm (0 ₫)'
                                  : paidQty > 0
                                    ? `${netPaid.toLocaleString('vi-VN')} ₫`
                                    : `${unitPrice.toLocaleString('vi-VN')} ₫ / ${snap.unit || 'lần'}`}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                      {(detailModal.detail.serviceRequests || []).map((sr) => (
                        <div key={`sr-${sr.id}`} className="py-2 flex items-start justify-between gap-3 text-xs">
                          <div>
                            <p className="font-semibold text-[#1E4752]">
                              {sr.serviceName} (×{sr.quantity})
                            </p>
                            <p className="text-[11px] text-[#1E4752]/65">
                              Trạng thái phục vụ:{' '}
                              {translateServiceRequestStatusVi(sr.status)}
                            </p>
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
                      <span className="text-[#1E4752]/70">Mã giao dịch VNPay (Đơn phòng):</span>
                      <span className="font-mono font-bold">#{detailModal.detail.vnpTransactionNo}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t border-[#1E4752]/10 text-sm">
                    <span className="font-bold">Tổng tiền hóa đơn đặt thuê phòng:</span>
                    <span className="font-extrabold text-base text-[#1E4752]">
                      {Number(detailModal.detail.estimatedTotal || 0).toLocaleString('vi-VN')} ₫
                    </span>
                  </div>
                  {detailWalletAmount > 0 && (
                    <div className="flex justify-between">
                      <span className="text-[#1E4752]/70">Trong đó đã trừ số dư ví:</span>
                      <span className="font-semibold">
                        -{detailWalletAmount.toLocaleString('vi-VN')} ₫
                      </span>
                    </div>
                  )}
                </div>

                <ExtraGuestInvoiceList
                  invoices={detailModal.detail.extraGuestInvoices}
                  viewer="guest"
                  onChanged={() => void reloadCustomerBookings()}
                />

                {Array.isArray(detailModal.detail.inStayServiceInvoices) &&
                  detailModal.detail.inStayServiceInvoices.length > 0 && (
                    <div className="rounded-2xl border border-[#E8A700]/45 bg-[#E8A700]/[0.07] p-4 space-y-3 tabular-nums text-xs">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <p className="font-extrabold uppercase tracking-wider text-[#1E4752] flex items-center gap-1.5">
                          <ShoppingBag className="w-3.5 h-3.5 text-[#1E4752]" />
                          <span>
                            Hóa đơn đặt mua dịch vụ phòng cùng đợt lưu trú ({detailModal.detail.inStayServiceInvoices.length})
                          </span>
                        </p>
                      </div>
                      <div className="space-y-2.5">
                        {detailModal.detail.inStayServiceInvoices.map((inv) => (
                          <div
                            key={inv.id}
                            className="rounded-xl border border-[#1E4752]/15 bg-white p-3.5 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="font-mono font-extrabold text-[#1E4752]">
                                #{inv.invoiceCode}{' '}
                                {inv.roomNumber ? `• Phòng ${inv.roomNumber}` : `• ${inv.roomTypeName}`}
                              </span>
                              <CompanionServiceStatusBadge
                                orderStatus={inv.orderStatus}
                                paymentStatus={inv.paymentStatus}
                              />
                            </div>
                            <div className="text-[#1E4752]/85">
                              {inv.items
                                .map(
                                  (l) =>
                                    `${l.serviceName} ×${l.requestedQuantity} ${l.unit}`,
                                )
                                .join(', ')}
                            </div>
                            <div className="flex items-center justify-between pt-1 border-t border-[#1E4752]/10 font-bold text-[#1E4752]">
                              <span>
                                {inv.directDiscountAmount > 0
                                  ? `Đã giảm KM -${inv.directDiscountAmount.toLocaleString('vi-VN')} ₫`
                                  : 'Thanh toán qua VNPay'}
                              </span>
                              <span>{inv.finalPayableAmount.toLocaleString('vi-VN')} ₫</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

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
                            <span className="font-bold">
                              {translateBookingStatusVi(log.newStatus)}
                            </span>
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
              'Đã tạo hóa đơn dịch vụ phòng',
              `Hóa đơn #${created.invoiceCode} đã được ghi nhận và đang chờ lễ tân kiểm tra xác nhận sang Sẵn sàng đáp ứng.`,
            );
            void reloadCustomerBookings();
          }}
        />
      )}

      <Footer />
    </div>
  );
}

function CompanionServiceStatusBadge({
  orderStatus,
  paymentStatus,
}: {
  orderStatus: string;
  paymentStatus: string;
}) {
  if (orderStatus === 'READY_TO_SERVE') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-0.5 text-[11px] font-extrabold">
        <CheckCircle2 className="w-3 h-3" />
        <span>Sẵn sàng phục vụ</span>
      </span>
    );
  }
  if (orderStatus === 'AWAITING_RECEPTION_CONFIRMATION') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#E8A700]/25 text-[#1E4752] border border-[#E8A700]/55 px-2.5 py-0.5 text-[11px] font-extrabold">
        <Clock className="w-3 h-3" />
        <span>Đã TT • Chờ lễ tân xác nhận</span>
      </span>
    );
  }
  if (orderStatus === 'CANCELLED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-800 px-2.5 py-0.5 text-[11px] font-bold">
        <Ban className="w-3 h-3" />
        <span>
          {paymentStatus === 'REFUNDED' ? 'Đã hủy & Hoàn tiền' : 'Đã hủy bỏ'}
        </span>
      </span>
    );
  }
  if (paymentStatus === 'PAYMENT_EXPIRED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#1E4752]/12 text-[#1E4752] px-2.5 py-0.5 text-[11px] font-bold">
        <Clock className="w-3 h-3" />
        <span>Hết hạn TT VNPay</span>
      </span>
    );
  }
  if (paymentStatus === 'PAYMENT_FAILED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 text-[11px] font-bold">
        <XCircle className="w-3 h-3" />
        <span>Chưa hoàn tất TT</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#E8A700]/20 text-[#1E4752] px-2.5 py-0.5 text-[11px] font-bold">
      <Clock className="w-3 h-3" />
      <span>Chờ thanh toán VNPay</span>
    </span>
  );
}

function BundledServiceStatusBadge({ item }: { item: BundledPaidServiceItem }) {
  if (item.fulfillmentStatus === 'READY_TO_SERVE') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-0.5 text-[11px] font-extrabold">
        <CheckCircle2 className="w-3 h-3" />
        <span>Sẵn sàng phục vụ</span>
      </span>
    );
  }
  if (item.fulfillmentStatus === 'PAID') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#1E4752] text-white px-2.5 py-0.5 text-[11px] font-bold">
        <CheckCircle2 className="w-3 h-3 text-[#E8A700]" />
        <span>Đã thanh toán</span>
      </span>
    );
  }
  if (item.fulfillmentStatus === 'CANCELLED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-800 px-2.5 py-0.5 text-[11px] font-bold">
        <Ban className="w-3 h-3" />
        <span>Đã hủy bỏ</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#E8A700]/20 text-[#1E4752] px-2.5 py-0.5 text-[11px] font-bold">
      <Clock className="w-3 h-3" />
      <span>Chờ thanh toán</span>
    </span>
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
    INCIDENT_REFUND_PENDING: {
      label: 'Chờ bạn xác nhận hoàn tiền',
      bg: 'bg-[#E8A700]/20',
      text: 'text-[#1E4752]',
    },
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
    CANCELLATION_PENDING: {
      label: 'Chờ xác nhận hủy',
      bg: 'bg-[#E8A700]/30 border border-[#E8A700]/60',
      text: 'text-[#1E4752]',
    },
    CANCELLED: {
      label: 'Đã hủy bỏ',
      bg: 'bg-[#1E4752]/10',
      text: 'text-[#1E4752]/80',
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
    label: translateBookingStatusVi(status),
    bg: 'bg-[#1E4752]/10',
    text: 'text-[#1E4752]',
  };

  return (
    <span className={`rounded-full px-3.5 py-1 text-xs font-extrabold ${config.bg} ${config.text}`}>
      {config.label}
    </span>
  );
}