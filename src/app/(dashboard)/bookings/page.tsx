'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import {
  bookingApi,
  AdminBookingItem,
  AdminBookingDetail,
  ActivityLogItem,
} from '@/services/api/booking.api';
import {
  bookingAssignmentApi,
  BookingAssignmentHistoryItem,
} from '@/services/api/booking-assignment.api';
import { PresenceTimeline } from '@/components/booking/PresenceTimeline';
import { ArrivedGuestsSection, useArrivingGuests } from '@/components/booking/ArrivedGuestCount';
import { InStayExtraGuest } from '@/components/booking/InStayExtraGuest';
import { describeGuests, ExtraGuestInvoiceList } from '@/components/booking/ExtraGuestSurcharge';
import { LateCheckInDialog } from '@/components/booking/LateCheckInDialog';
import { EarlyCheckInDialog } from '@/components/booking/EarlyCheckInDialog';
import { CheckInRoomIncidentDialog } from '@/components/booking/CheckInRoomIncidentDialog';
import { ExpiredUnarrivedReleaseDialog } from '@/components/booking/ExpiredUnarrivedReleaseDialog';
import { StaffLateArrivalNoticeDialog } from '@/components/booking/StaffLateArrivalNoticeDialog';
import { OrderBatchCheckInModal } from '@/components/booking/OrderBatchCheckInModal';
import { LargeOrderSupportPanel } from '@/components/booking/LargeOrderSupportPanel';
import { evaluateClientArrivalWindow } from '@/utils/late-arrival-window';
import {
  evaluateClientPaidCancellationEligibility,
  PAID_CANCELLATION_CUTOFF_HOURS,
} from '@/utils/paid-cancellation-policy';
import { TemporaryCoverageDialog } from '@/components/booking/TemporaryCoverageDialog';
import { PermanentTransferDialog } from '@/components/booking/PermanentTransferDialog';
import { BookingBenefitPanel } from '@/components/promotions/BookingBenefitPanel';
import { PostPaymentRewardSettlementModal } from '@/components/promotions/PostPaymentRewardSettlementModal';
import {
  inStayServiceOrdersApi,
  InStayServiceInvoiceItem,
} from '@/services/api/in-stay-service-orders.api';
import {
  prebookedBundledServicesApi,
  BundledPaidServiceItem,
} from '@/services/api/prebooked-bundled-services.api';
import { bookingPresenceApi } from '@/services/api/booking-presence.api';
import {
  guestConversationsApi,
  GuestMessageItem,
} from '@/services/api/guest-conversations.api';
import { guestWorkApi, GuestWorkTaskItem } from '@/services/api/guest-work.api';
import {
  cancellationApi,
  CancellationRequestItem,
} from '@/services/api/cancellation.api';
import {
  CancellationTicketBreakdown,
  EMPTY_TICKET_SELECTION,
  RefundOutcomeModal,
  RefundProgressNote,
  TicketCancellationList,
  TicketCancellationPicker,
  TicketSelection,
} from '@/components/booking/TicketCancellation';
import { summarizeBookingRefund } from '@/utils/refund-progress';
import { hotelStaffApi } from '@/services/api/hotel-staff.api';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { formatCurrency } from '@/lib/utils';
import { getSocket, REALTIME_EVENTS } from '@/lib/socket';
import {
  CalendarCheck,
  Search,
  RefreshCw,
  Eye,
  CheckCircle2,
  XCircle,
  LogIn,
  CheckCheck,
  Ban,
  Clock,
  User,
  Phone,
  Mail,
  Building2,
  BedDouble,
  History,
  AlertCircle,
  FileText,
  UserCheck,
  Sparkles,
  ShieldCheck,
  Check,
  Star,
  Lightbulb,
  ArrowRight,
  RotateCcw,
  BellRing,
  ShieldAlert,
  ShoppingBag,
  CreditCard,
} from 'lucide-react';
import {
  translateBookingStatusVi,
  translateRoleVi,
} from '@/utils/status-labels-vi';

interface AvailableStaffCandidate {
  id: string;
  staffUserId?: string;
  fullName?: string;
  staffName?: string;
  email?: string;
  staffRole?: string;
  role?: string;
  maxSkillLevel?: number;
  maxYearsExp?: number;
  completedCount?: number;
  activeLoad?: number;
  recommended?: boolean;
}

interface ReassignRoomInfo {
  name?: string;
  isVip?: boolean;
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybeErr = err as { response?: { data?: { message?: string } }; message?: string };
    if (typeof maybeErr.response?.data?.message === 'string' && maybeErr.response.data.message.trim()) {
      return maybeErr.response.data.message;
    }
    if (typeof maybeErr.message === 'string' && maybeErr.message.trim()) {
      return maybeErr.message;
    }
  }
  return fallback;
}

const STATUS_CONFIG: Record<
  string,
  {
    label: string;
    variant: 'warning' | 'info' | 'brand' | 'success' | 'danger' | 'neutral';
  }
> = {
  PAYMENT_PENDING: {
    label: 'Chờ thanh toán (20 phút)',
    variant: 'warning',
  },
  CANCELLATION_PENDING: {
    label: 'Chờ xác nhận hủy',
    variant: 'warning',
  },
  PENDING: {
    label: 'Đã thanh toán • Chờ duyệt',
    variant: 'warning',
  },
  CONFIRMED: {
    label: 'Đã xác nhận',
    variant: 'info',
  },
  CHECKED_IN: {
    label: 'Đang lưu trú',
    variant: 'brand',
  },
  COMPLETED: {
    label: 'Hoàn thành',
    variant: 'success',
  },
  REJECTED: {
    label: 'Đã từ chối',
    variant: 'danger',
  },
  CANCELLED: {
    label: 'Đã hủy bỏ',
    variant: 'neutral',
  },
  PAYMENT_EXPIRED: {
    label: 'Hết hạn thanh toán',
    variant: 'danger',
  },
  PAYMENT_FAILED: {
    label: 'Đã gửi đơn • Chưa thanh toán',
    variant: 'danger',
  },
  PAYMENT_REVIEW: {
    label: 'Cần đối soát / Bồi hoàn',
    variant: 'danger',
  },
  PAID_REQUIRES_REVIEW: {
    label: 'Cần đối soát / Bồi hoàn',
    variant: 'danger',
  },
  REFUND_PENDING: {
    label: 'Đang chờ hoàn tiền',
    variant: 'warning',
  },
  REFUNDED: {
    label: 'Đã hoàn tiền',
    variant: 'success',
  },
  UNKNOWN_RECONCILE: {
    label: 'Đang đối soát kết quả hoàn tiền',
    variant: 'warning',
  },
  NO_SHOW: {
    label: 'Vắng mặt (Đang giữ phòng)',
    variant: 'warning',
  },
  CLOSED_NO_SHOW: {
    label: 'Đã đóng vắng mặt',
    variant: 'neutral',
  },
};

export default function BookingsPage() {
  const { user: currentUser, isAdmin } = useAuth();
  const [myManagerHotelIds, setMyManagerHotelIds] = useState<Set<string>>(() => new Set());
  const [mainTab, setMainTab] = useState<'bookings' | 'cancellations' | 'activity_logs'>('bookings');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!currentUser?.id || isAdmin) return;
    hotelStaffApi
      .getAll()
      .then((res) => {
        const list = Array.isArray(res?.data) ? res.data : [];
        const mgrSet = new Set<string>();
        for (const item of list as Array<{
          staffUserId?: string | number;
          hotelId?: string | number;
          staffRole?: string;
          status?: string;
        }>) {
          if (
            String(item.staffUserId) === String(currentUser.id) &&
            item.status === 'ACTIVE' &&
            item.staffRole === 'MANAGER' &&
            item.hotelId
          ) {
            mgrSet.add(String(item.hotelId));
          }
        }
        setMyManagerHotelIds(mgrSet);
      })
      .catch(() => {});
  }, [currentUser?.id, isAdmin]);

  // Bookings list states
  const [bookings, setBookings] = useState<AdminBookingItem[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [meta, setMeta] = useState({
    page: 1,
    perPage: 15,
    total: 0,
    totalPages: 1,
  });

  // Activity logs states
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [logSearch, setLogSearch] = useState('');

  // Cancellation requests states
  const [cancellationRequests, setCancellationRequests] = useState<CancellationRequestItem[]>([]);
  const [loadingCancellations, setLoadingCancellations] = useState(false);
  const [cancellationSearch, setCancellationSearch] = useState('');

  // Detail Modal
  const [selectedBookingDetail, setSelectedBookingDetail] = useState<AdminBookingDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [rewardModalState, setRewardModalState] = useState<{
    isOpen: boolean;
    focusBookingId: string | number | null;
    focusBookingCode: string | null;
  }>({
    isOpen: false,
    focusBookingId: null,
    focusBookingCode: null,
  });

  // Status Change Dialog
  const [statusActionModal, setStatusActionModal] = useState<{
    isOpen: boolean;
    booking: AdminBookingItem | null;
    nextStatus: string;
    statusLabel: string;
    note: string;
    servicePaymentReceiptRef?: string;
    acknowledgeServiceReceivables?: boolean;
    submitting: boolean;
  }>({
    isOpen: false,
    booking: null,
    nextStatus: '',
    statusLabel: '',
    note: '',
    servicePaymentReceiptRef: '',
    acknowledgeServiceReceivables: false,
    submitting: false,
  });

  // Cancellation Request Modal
  const [cancellationModal, setCancellationModal] = useState<{
    isOpen: boolean;
    booking: AdminBookingItem | AdminBookingDetail | null;
    reason: string;
    submitting: boolean;
  }>({
    isOpen: false,
    booking: null,
    reason: '',
    submitting: false,
  });

  const [ticketSelection, setTicketSelection] = useState<TicketSelection>(EMPTY_TICKET_SELECTION);
  const [refundOutcomeRequest, setRefundOutcomeRequest] =
    useState<CancellationRequestItem | null>(null);

  // Review Cancellation Modal
  const [reviewModal, setReviewModal] = useState<{
    isOpen: boolean;
    request: CancellationRequestItem | null;
    action: 'APPROVE' | 'REJECT';
    reviewNote: string;
    submitting: boolean;
  }>({
    isOpen: false,
    request: null,
    action: 'APPROVE',
    reviewNote: '',
    submitting: false,
  });

  // Alert message
  const [actionNotice, setActionNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  // Reassign Staff Modal State
  const [reassignModal, setReassignModal] = useState<{
    isOpen: boolean;
    booking: AdminBookingItem | null;
    availableStaff: AvailableStaffCandidate[];
    selectedStaffId: string;
    note: string;
    loading: boolean;
    submitting: boolean;
    roomInfo: ReassignRoomInfo | null;
    canReassign: boolean;
  }>({
    isOpen: false,
    booking: null,
    availableStaff: [],
    selectedStaffId: '',
    note: '',
    loading: false,
    submitting: false,
    roomInfo: null,
    canReassign: true,
  });

  // Assignment History Modal
  const [assignmentHistoryModal, setAssignmentHistoryModal] = useState<{
    isOpen: boolean;
    booking: AdminBookingItem | AdminBookingDetail | null;
    history: BookingAssignmentHistoryItem[];
    loading: boolean;
  }>({
    isOpen: false,
    booking: null,
    history: [],
    loading: false,
  });

  const handleOpenAssignmentHistory = async (booking: AdminBookingItem | AdminBookingDetail) => {
    setAssignmentHistoryModal({
      isOpen: true,
      booking,
      history: [],
      loading: true,
    });
    try {
      const res = await bookingAssignmentApi.getHistory(booking.id);
      setAssignmentHistoryModal((prev) => ({
        ...prev,
        history: res.data || [],
        loading: false,
      }));
    } catch {
      setAssignmentHistoryModal((prev) => ({
        ...prev,
        history: [],
        loading: false,
      }));
    }
  };

  // Late Check-in / Arrival Modal
  const [lateCheckInModal, setLateCheckInModal] = useState<{
    isOpen: boolean;
    booking: AdminBookingItem | AdminBookingDetail | null;
  }>({
    isOpen: false,
    booking: null,
  });

  // Batch Group Check-in Modal (Check-in hàng loạt các mã vé VE001..VE00N trong 1 Hóa đơn)
  const [batchCheckInModal, setBatchCheckInModal] = useState<{
    isOpen: boolean;
    orderId: string;
    orderCode: string;
  }>({
    isOpen: false,
    orderId: '',
    orderCode: '',
  });

  const handleOpenBatchCheckIn = (booking: AdminBookingItem | AdminBookingDetail) => {
    setBatchCheckInModal({
      isOpen: true,
      orderId: booking.id,
      orderCode: booking.bookingCode,
    });
  };

  const handleOpenLateCheckIn = (booking: AdminBookingItem | AdminBookingDetail) => {
    setLateCheckInModal({
      isOpen: true,
      booking,
    });
  };

  // Modal Lễ tân Check-out thu hồi & hoàn trả phòng về trạng thái trống sau hạn chót 12:30 ngày cuối
  const [expiredReleaseModal, setExpiredReleaseModal] = useState<{
    isOpen: boolean;
    booking: AdminBookingItem | AdminBookingDetail | null;
  }>({
    isOpen: false,
    booking: null,
  });

  const handleOpenExpiredReleaseModal = (booking: AdminBookingItem | AdminBookingDetail) => {
    setExpiredReleaseModal({
      isOpen: true,
      booking,
    });
  };

  // Modal Lễ tân ghi nhận lịch khách hẹn tới nhận phòng muộn
  const [staffLateNoticeModal, setStaffLateNoticeModal] = useState<{
    isOpen: boolean;
    booking: AdminBookingItem | AdminBookingDetail | null;
  }>({
    isOpen: false,
    booking: null,
  });

  const handleOpenStaffLateNoticeModal = (booking: AdminBookingItem | AdminBookingDetail) => {
    setStaffLateNoticeModal({
      isOpen: true,
      booking,
    });
  };

  // Modal Check-in sớm (kiểm tra phòng luôn trống vs giãn cách 50 phút dọn dẹp sau khi khách trước Check-out)
  const [earlyCheckInModal, setEarlyCheckInModal] = useState<{
    isOpen: boolean;
    booking: AdminBookingItem | AdminBookingDetail | null;
  }>({
    isOpen: false,
    booking: null,
  });

  const handleOpenEarlyCheckInModal = (booking: AdminBookingItem | AdminBookingDetail) => {
    setEarlyCheckInModal({
      isOpen: true,
      booking,
    });
  };

  // Modal Báo cáo sự cố phòng cho Quản lý tạm hoãn xử lý triệt để & Bù trừ đổi phòng cùng hạng Check-in cho khách
  const [roomIncidentModal, setRoomIncidentModal] = useState<{
    isOpen: boolean;
    booking: AdminBookingItem | AdminBookingDetail | null;
  }>({
    isOpen: false,
    booking: null,
  });

  const handleOpenRoomIncidentModal = (booking: AdminBookingItem | AdminBookingDetail) => {
    setRoomIncidentModal({
      isOpen: true,
      booking,
    });
  };

  // Presence Timeline Modal
  const [presenceTimelineModal, setPresenceTimelineModal] = useState<{
    isOpen: boolean;
    bookingId: string;
    bookingCode: string;
  }>({
    isOpen: false,
    bookingId: '',
    bookingCode: '',
  });

  const handleOpenPresenceTimeline = (bookingId: string, bookingCode: string) => {
    setPresenceTimelineModal({
      isOpen: true,
      bookingId,
      bookingCode,
    });
  };

  // Coverage / Transfer Modal
  const [coverageModal, setCoverageModal] = useState<{
    isOpen: boolean;
    mode: 'TEMPORARY' | 'PERMANENT';
    booking: AdminBookingItem | AdminBookingDetail | null;
    staffList: Array<{ id: string | number; fullName: string; role?: string }>;
  }>({
    isOpen: false,
    mode: 'TEMPORARY',
    booking: null,
    staffList: [],
  });

  const handleOpenCoverageModal = async (
    booking: AdminBookingItem | AdminBookingDetail,
    mode: 'TEMPORARY' | 'PERMANENT',
  ) => {
    setCoverageModal({
      isOpen: true,
      mode,
      booking,
      staffList: [],
    });
    try {
      const data = await bookingApi.getAvailableStaff(booking.id);
      const list = (data.staff || []).map((st) => {
        const cand = st as unknown as AvailableStaffCandidate;
        const resolvedId = cand.staffUserId || cand.id;
        return {
          id: resolvedId,
          fullName: cand.fullName || cand.staffName || `Nhân viên #${resolvedId}`,
          role: cand.staffRole || cand.role || 'EMPLOYEE',
        };
      });
      setCoverageModal((prev) => ({
        ...prev,
        staffList: list,
      }));
    } catch {
      // Fallback empty
    }
  };

  // Guest Messaging inside Booking Detail
  const [guestMessages, setGuestMessages] = useState<GuestMessageItem[]>([]);
  const [bookingTasks, setBookingTasks] = useState<GuestWorkTaskItem[]>([]);
  const [selectedReplyTaskId, setSelectedReplyTaskId] = useState('');
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [replyBody, setReplyBody] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const fetchBookingMessages = async (bookingId: string) => {
    try {
      setLoadingMessages(true);
      const [msgs, tasks] = await Promise.all([
        guestConversationsApi.getMessages(bookingId),
        guestWorkApi.getTasksForBooking(bookingId).catch(() => []),
      ]);
      setGuestMessages(Array.isArray(msgs) ? msgs : []);
      const openTasks = (Array.isArray(tasks) ? tasks : []).filter(
        (t) => !['CANCELLED', 'VERIFIED', 'FAILED'].includes(t.status),
      );
      setBookingTasks(openTasks);
      setSelectedReplyTaskId((prev) => prev || openTasks.find((t) => !t.firstResponseAt)?.id || '');
    } catch {
      setGuestMessages([]);
      setBookingTasks([]);
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleSendStaffReply = async (bookingId: string) => {
    if (!replyBody.trim()) return;
    try {
      setSendingReply(true);
      await guestConversationsApi.sendMessage(bookingId, {
        body: replyBody.trim(),
        clientMsgId: `staff_msg_${bookingId}_${Date.now()}`,
        taskId: selectedReplyTaskId || undefined,
      });
      setReplyBody('');
      await fetchBookingMessages(bookingId);
      setActionNotice({
        type: 'success',
        message: 'Đã gửi phản hồi cho khách hàng và ghi nhận mốc thời gian phản hồi.',
      });
    } catch (err: unknown) {
      setActionNotice({
        type: 'error',
        message: extractErrorMessage(err, 'Không thể gửi tin nhắn phản hồi.'),
      });
    } finally {
      setSendingReply(false);
    }
  };

  const handleConfirmReassign = async () => {
    if (!reassignModal.booking || !reassignModal.selectedStaffId) return;
    try {
      setReassignModal((prev) => ({ ...prev, submitting: true }));
      const res = await bookingApi.reassignStaff(reassignModal.booking.id, {
        staffUserId: reassignModal.selectedStaffId,
        note: reassignModal.note.trim() || undefined,
      });

      setActionNotice({
        type: 'success',
        message: res.message || 'Đã phân công lại người phụ trách thành công.',
      });

      setReassignModal((prev) => ({ ...prev, isOpen: false }));
      fetchBookings();
      if (isDetailModalOpen && selectedBookingDetail?.id === reassignModal.booking.id) {
        handleOpenDetail(reassignModal.booking.id);
      }
    } catch (err: unknown) {
      setActionNotice({
        type: 'error',
        message: extractErrorMessage(err, 'Lỗi khi phân công lại nhân viên.'),
      });
    } finally {
      setReassignModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  const fetchBookings = useCallback(async () => {
    try {
      setLoadingBookings(true);
      const res = await bookingApi.getAll({
        page,
        perPage: 15,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        search: searchTerm.trim() || undefined,
      });
      setBookings(res.data || []);
      if (res.meta) {
        setMeta(res.meta);
      }
    } catch (err: unknown) {
      console.error('Lỗi tải danh sách bookings:', err);
      setActionNotice({
        type: 'error',
        message: extractErrorMessage(err, 'Không thể tải danh sách đơn đặt phòng.'),
      });
    } finally {
      setLoadingBookings(false);
    }
  }, [page, statusFilter, searchTerm]);

  const fetchActivityLogs = useCallback(async () => {
    try {
      setLoadingLogs(true);
      const res = await bookingApi.getActivityLogs(60);
      setActivityLogs(res.data || []);
    } catch (err: unknown) {
      console.error('Lỗi tải nhật ký vận hành:', err);
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  const fetchCancellations = useCallback(async () => {
    try {
      setLoadingCancellations(true);
      const res = await cancellationApi.getAll();
      setCancellationRequests(Array.isArray(res) ? res : []);
    } catch (err: unknown) {
      console.error('Lỗi tải danh sách yêu cầu hủy:', err);
    } finally {
      setLoadingCancellations(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => {
      if (mainTab === 'bookings') {
        void fetchBookings();
        void fetchCancellations();
      } else if (mainTab === 'cancellations') {
        void fetchCancellations();
      } else {
        void fetchActivityLogs();
      }
    });
  }, [mainTab, fetchBookings, fetchCancellations, fetchActivityLogs]);

  // Realtime Socket Subscriptions
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleRealtimeUpdate = () => {
      fetchBookings();
      fetchCancellations();
      if (mainTab === 'activity_logs') {
        fetchActivityLogs();
      }
    };

    socket.on(REALTIME_EVENTS.BOOKING_CREATED, handleRealtimeUpdate);
    socket.on(REALTIME_EVENTS.BOOKING_STATUS_CHANGED, handleRealtimeUpdate);
    socket.on(REALTIME_EVENTS.PAYMENT_STATUS_CHANGED, handleRealtimeUpdate);
    socket.on(REALTIME_EVENTS.BOOKING_READY_FOR_CONFIRMATION, handleRealtimeUpdate);
    socket.on(REALTIME_EVENTS.BOOKING_PAYMENT_EXPIRED, handleRealtimeUpdate);
    socket.on(REALTIME_EVENTS.INVENTORY_UPDATED, handleRealtimeUpdate);
    socket.on(REALTIME_EVENTS.REFUND_STATUS_CHANGED, handleRealtimeUpdate);

    return () => {
      socket.off(REALTIME_EVENTS.BOOKING_CREATED, handleRealtimeUpdate);
      socket.off(REALTIME_EVENTS.BOOKING_STATUS_CHANGED, handleRealtimeUpdate);
      socket.off(REALTIME_EVENTS.PAYMENT_STATUS_CHANGED, handleRealtimeUpdate);
      socket.off(REALTIME_EVENTS.BOOKING_READY_FOR_CONFIRMATION, handleRealtimeUpdate);
      socket.off(REALTIME_EVENTS.BOOKING_PAYMENT_EXPIRED, handleRealtimeUpdate);
      socket.off(REALTIME_EVENTS.INVENTORY_UPDATED, handleRealtimeUpdate);
      socket.off(REALTIME_EVENTS.REFUND_STATUS_CHANGED, handleRealtimeUpdate);
    };
  }, [fetchBookings, fetchActivityLogs, fetchCancellations, mainTab]);

  const isBookingUnpaid = (
    booking: Pick<AdminBookingItem, 'status' | 'paymentStatus'> | null | undefined,
  ): boolean => {
    if (!booking) return false;
    return (
      booking.paymentStatus !== 'PAID' &&
      !['PENDING', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW', 'CLOSED_NO_SHOW'].includes(
        booking.status,
      )
    );
  };

  const isCancellationReqUnpaid = (req: CancellationRequestItem | null | undefined): boolean => {
    if (!req) return false;
    if (typeof req.isUnpaidOrder === 'boolean') return req.isUnpaidOrder;
    return req.paymentStatus !== 'PAID' && Number(req.refundAmount || 0) <= 0;
  };

  const isRefundReceived = (req: CancellationRequestItem): boolean =>
    req.refundProgress ? req.refundProgress === 'RECEIVED' : req.paymentStatus === 'REFUNDED';

  const canCurrentStaffReviewCancellation = (target: {
    hotelId?: string;
    handledBy?: string | null;
    activeDelegateId?: string | null;
  }): boolean => {
    if (isAdmin) return true;
    if (target.hotelId && myManagerHotelIds.has(String(target.hotelId))) {
      return true;
    }
    if (!currentUser?.id) return false;
    if (target.activeDelegateId) {
      return String(target.activeDelegateId) === String(currentUser.id);
    }
    if (target.handledBy) {
      return String(target.handledBy) === String(currentUser.id);
    }
    return true;
  };

  const buildReviewRequestFromBooking = (
    b: AdminBookingItem | AdminBookingDetail,
  ): CancellationRequestItem | null => {
    if (!b.cancellationRequestId) return null;
    const matched = cancellationRequests.find(
      (item) => String(item.id) === String(b.cancellationRequestId),
    );
    if (matched) return matched;
    return {
      id: String(b.cancellationRequestId),
      bookingId: String(b.id),
      bookingCode: b.bookingCode,
      bookingStatus: b.status,
      paymentStatus: b.paymentStatus,
      isUnpaidOrder: isBookingUnpaid(b),
      hotelId: b.hotelId,
      hotelName: b.hotelName,
      contactName: b.contactName,
      contactPhone: b.contactPhone,
      requestedRoomCount: b.requestedRoomCount,
      estimatedTotal: b.estimatedTotal,
      roomSummaryLabel: b.roomSummaryLabel,
      handledBy: b.handledBy || null,
      handledByName: b.handledByName || null,
      requestedBy: String(b.cancellationRequestedBy || b.userId),
      requestedByName: b.cancellationRequestedByName || b.contactName,
      requesterType:
        (b.cancellationRequesterType as 'CUSTOMER' | 'STAFF' | 'ADMIN') || 'CUSTOMER',
      reason: b.cancellationReason || 'Khách hàng yêu cầu hủy đơn đặt phòng',
      status: 'PENDING',
      refundAmount: b.cancellationRefundAmount ?? '0.00',
      roomIncidentId: b.cancellationRoomIncidentId ?? null,
      scope: b.cancellationScope || 'FULL',
      tickets: b.ticketCancellations?.find(
        (c) => String(c.requestId) === String(b.cancellationRequestId),
      )?.tickets,
      keptTickets: (b.orderTickets || [])
        .filter(
          (t) =>
            t.ticketStatus !== 'CANCELLED' &&
            !b.ticketCancellations?.some(
              (c) =>
                String(c.requestId) === String(b.cancellationRequestId) &&
                c.tickets.some((x) => String(x.ticketId) === String(t.id)),
            ),
        )
        .map((t) => ({
          ticketId: String(t.id),
          ticketLabel: t.ticketLabel,
          roomTypeName: t.roomTypeName,
        })),
      createdAt: b.cancellationRequestedAt || b.createdAt,
      updatedAt: b.cancellationRequestedAt || b.createdAt,
    };
  };

  // =========================================================================
  // TÁCH RIÊNG 2 LUỒNG GỬI YÊU CẦU HỦY & XÉT DUYỆT HỦY (CHƯA TT vs ĐÃ TT)
  // =========================================================================
  const handleOpenUnpaidCancellationModal = (booking: AdminBookingItem | AdminBookingDetail) => {
    if (!isBookingUnpaid(booking)) return;
    setCancellationModal({
      isOpen: true,
      booking,
      reason: '',
      submitting: false,
    });
  };

  const handleOpenPaidCancellationModal = (booking: AdminBookingItem | AdminBookingDetail) => {
    const check = evaluateClientPaidCancellationEligibility(booking, new Date());
    if (!check.canCancelPaidOrder) {
      setActionNotice({
        type: 'error',
        message:
          check.reasonMessage ||
          `Đơn đã thanh toán chỉ được phép hủy khi còn trên ${PAID_CANCELLATION_CUTOFF_HOURS} tiếng trước giờ Check-in và chưa làm thủ tục nhận phòng.`,
      });
      return;
    }
    setTicketSelection(EMPTY_TICKET_SELECTION);
    setCancellationModal({
      isOpen: true,
      booking,
      reason: '',
      submitting: false,
    });
  };

  const handleSubmitUnpaidCancellation = async () => {
    if (!cancellationModal.booking || !cancellationModal.reason.trim()) return;
    try {
      setCancellationModal((prev) => ({ ...prev, submitting: true }));
      await cancellationApi.requestUnpaidOrderCancellation({
        bookingId: cancellationModal.booking.id,
        reason: cancellationModal.reason.trim(),
      });
      setActionNotice({
        type: 'success',
        message: `Đã tạo yêu cầu hủy cho đơn chưa thanh toán ${cancellationModal.booking.bookingCode}. Lễ tân có thể bấm "Xác nhận cho hủy" để trả phòng trống ngay.`,
      });
      setCancellationModal({
        isOpen: false,
        booking: null,
        reason: '',
        submitting: false,
      });
      fetchBookings();
      fetchCancellations();
    } catch (err: unknown) {
      console.error('Lỗi gửi yêu cầu hủy đơn chưa thanh toán:', err);
      setActionNotice({
        type: 'error',
        message: extractErrorMessage(err, 'Không thể gửi yêu cầu hủy đơn chưa thanh toán.'),
      });
      setCancellationModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  const handleSubmitPaidCancellation = async () => {
    if (
      !cancellationModal.booking ||
      !cancellationModal.reason.trim() ||
      !ticketSelection.isValid
    ) {
      return;
    }
    const liveCheck = evaluateClientPaidCancellationEligibility(
      cancellationModal.booking,
      new Date(),
    );
    if (!liveCheck.canCancelPaidOrder) {
      setActionNotice({
        type: 'error',
        message:
          liveCheck.reasonMessage ||
          `Đã quá hạn cho phép hủy đơn (chỉ còn ≤ ${PAID_CANCELLATION_CUTOFF_HOURS} tiếng trước Check-in hoặc đã vào kỳ lưu trú).`,
      });
      setCancellationModal({
        isOpen: false,
        booking: null,
        reason: '',
        submitting: false,
      });
      return;
    }
    try {
      setCancellationModal((prev) => ({ ...prev, submitting: true }));
      const result = await cancellationApi.requestPaidBookingCancellation({
        bookingId: cancellationModal.booking.id,
        reason: cancellationModal.reason.trim(),
        ticketIds: ticketSelection.ticketIds,
      });
      setActionNotice({ type: 'success', message: result.message });
      setCancellationModal({
        isOpen: false,
        booking: null,
        reason: '',
        submitting: false,
      });
      fetchBookings();
      fetchCancellations();
    } catch (err: unknown) {
      console.error('Lỗi gửi yêu cầu hủy đơn đã thanh toán:', err);
      setActionNotice({
        type: 'error',
        message: extractErrorMessage(err, 'Không thể gửi yêu cầu hủy & hoàn tiền.'),
      });
      setCancellationModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  const handleOpenReviewModal = (request: CancellationRequestItem, action: 'APPROVE' | 'REJECT') => {
    setReviewModal({
      isOpen: true,
      request,
      action,
      reviewNote: '',
      submitting: false,
    });
  };

  const handleConfirmUnpaidReview = async (targetReq: CancellationRequestItem) => {
    try {
      setReviewModal((prev) => ({ ...prev, submitting: true }));
      await cancellationApi.reviewUnpaidOrderCancellation(targetReq.id, {
        action: reviewModal.action,
        reviewNote: reviewModal.reviewNote.trim() || undefined,
      });
      const code = targetReq.bookingCode || targetReq.bookingId;
      setActionNotice({
        type: 'success',
        message:
          reviewModal.action === 'APPROVE'
            ? `Đã xác nhận cho hủy đơn ${code}. Phòng đã chọn và toàn bộ dịch vụ trong hóa đơn đã được trả về vị trí trống, hóa đơn chuyển sang "Đã hủy bỏ".`
            : `Đã từ chối yêu cầu hủy đơn chưa thanh toán ${code}. Đơn hàng giữ nguyên trạng thái trước đó.`,
      });
      setReviewModal({
        isOpen: false,
        request: null,
        action: 'APPROVE',
        reviewNote: '',
        submitting: false,
      });
      fetchCancellations();
      fetchBookings();
      if (
        isDetailModalOpen &&
        selectedBookingDetail &&
        String(selectedBookingDetail.id) === String(targetReq.bookingId)
      ) {
        handleOpenDetail(selectedBookingDetail.id);
      }
    } catch (err: unknown) {
      console.error('Lỗi xét duyệt hủy đơn chưa thanh toán:', err);
      setActionNotice({
        type: 'error',
        message: extractErrorMessage(err, 'Không thể xác nhận hủy đơn chưa thanh toán.'),
      });
      setReviewModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  const handleConfirmPaidReview = async (targetReq: CancellationRequestItem) => {
    try {
      setReviewModal((prev) => ({ ...prev, submitting: true }));
      const result = await cancellationApi.reviewPaidBookingCancellation(targetReq.id, {
        action: reviewModal.action,
        reviewNote: reviewModal.reviewNote.trim() || undefined,
      });
      setActionNotice({
        type: 'success',
        message: `Đơn ${targetReq.bookingCode || targetReq.bookingId}: ${result.message}`,
      });
      setReviewModal({
        isOpen: false,
        request: null,
        action: 'APPROVE',
        reviewNote: '',
        submitting: false,
      });
      fetchCancellations();
      fetchBookings();
      if (
        isDetailModalOpen &&
        selectedBookingDetail &&
        String(selectedBookingDetail.id) === String(targetReq.bookingId)
      ) {
        handleOpenDetail(selectedBookingDetail.id);
      }
    } catch (err: unknown) {
      console.error('Lỗi xét duyệt hủy đơn đã thanh toán:', err);
      setActionNotice({
        type: 'error',
        message: extractErrorMessage(err, 'Không thể xét duyệt yêu cầu hủy & hoàn tiền.'),
      });
      setReviewModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  const handleConfirmReview = async () => {
    if (!reviewModal.request) return;
    if (isCancellationReqUnpaid(reviewModal.request)) {
      await handleConfirmUnpaidReview(reviewModal.request);
    } else {
      await handleConfirmPaidReview(reviewModal.request);
    }
  };

  const handleOpenDetail = async (bookingId: string) => {
    try {
      setLoadingDetail(true);
      setIsDetailModalOpen(true);
      const res = await bookingApi.getOne(bookingId);
      setSelectedBookingDetail(res.data);
      fetchBookingMessages(bookingId);
    } catch (err: unknown) {
      console.error('Lỗi tải chi tiết booking:', err);
      setActionNotice({
        type: 'error',
        message: extractErrorMessage(err, 'Không thể tải thông tin chi tiết đơn.'),
      });
    } finally {
      setLoadingDetail(false);
    }
  };

  const arrivingGuests = useArrivingGuests(
    statusActionModal.isOpen && statusActionModal.nextStatus === 'CHECKED_IN' && statusActionModal.booking
      ? String(statusActionModal.booking.id)
      : null,
  );

  const openStatusChangeDialog = (booking: AdminBookingItem, nextStatus: string, label: string) => {
    setStatusActionModal({
      isOpen: true,
      booking,
      nextStatus,
      statusLabel: label,
      note: '',
      servicePaymentReceiptRef: '',
      acknowledgeServiceReceivables: false,
      submitting: false,
    });
  };

  const handleConfirmStatusChange = async () => {
    if (!statusActionModal.booking) return;
    try {
      setStatusActionModal((prev) => ({ ...prev, submitting: true }));
      if (statusActionModal.nextStatus === 'CHECKED_IN') {
        await bookingPresenceApi.confirmArrival(statusActionModal.booking.id, {
          ticketGuestCounts: arrivingGuests.payload,
          note: statusActionModal.note.trim() || undefined,
        });
      } else if (statusActionModal.nextStatus === 'COMPLETED') {
        await bookingPresenceApi.confirmDeparture(statusActionModal.booking.id, {
          note: statusActionModal.note.trim() || undefined,
          servicePaymentReceiptRef: statusActionModal.servicePaymentReceiptRef?.trim() || undefined,
          acknowledgeServiceReceivables: statusActionModal.acknowledgeServiceReceivables || undefined,
        });
      } else {
        await bookingApi.updateStatus(statusActionModal.booking.id, {
          status: statusActionModal.nextStatus,
          note: statusActionModal.note.trim() || undefined,
        });
      }

      setActionNotice({
        type: 'success',
        message: `Đã cập nhật trạng thái đơn ${statusActionModal.booking.bookingCode} sang "${statusActionModal.statusLabel}".`,
      });

      setStatusActionModal({
        isOpen: false,
        booking: null,
        nextStatus: '',
        statusLabel: '',
        note: '',
        submitting: false,
      });

      fetchBookings();
      if (isDetailModalOpen && selectedBookingDetail) {
        handleOpenDetail(selectedBookingDetail.id);
      }
    } catch (err: unknown) {
      console.error('Lỗi cập nhật trạng thái:', err);
      setActionNotice({
        type: 'error',
        message: extractErrorMessage(err, 'Không thể cập nhật trạng thái đơn.'),
      });
      setStatusActionModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  const filteredLogs = activityLogs.filter((l) => {
    if (!logSearch.trim()) return true;
    const q = logSearch.toLowerCase();
    return (
      l.bookingCode?.toLowerCase().includes(q) ||
      l.customerName?.toLowerCase().includes(q) ||
      l.hotelName?.toLowerCase().includes(q) ||
      l.operatorName?.toLowerCase().includes(q) ||
      l.note?.toLowerCase().includes(q)
    );
  });

  const controlClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

  const pendingCancellationsCount = cancellationRequests.filter((r) => r.status === 'PENDING').length;

  return (
    <div className="space-y-5">
      <Breadcrumb
        pageTitle="Quản Lý Đơn Đặt Phòng & Vận Hành Lưu Trú"
        description="Điều phối nhận trả phòng, phân công nhân sự phụ trách, trao đổi khách hàng và xét duyệt hoàn tiền"
        items={[{ label: 'Vận hành lễ tân' }, { label: 'Đơn đặt phòng' }]}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Sparkles className="h-3.5 w-3.5 text-amber-500" />}
              onClick={() =>
                setRewardModalState({
                  isOpen: true,
                  focusBookingId: null,
                  focusBookingCode: null,
                })
              }
            >
              Xét bù trừ ưu đãi KM
            </Button>
            <Button
              variant="outline"
              size="sm"
              leftIcon={
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    loadingBookings || loadingLogs || loadingCancellations ? 'animate-spin' : ''
                  }`}
                />
              }
              onClick={() => {
                if (mainTab === 'bookings') fetchBookings();
                else if (mainTab === 'cancellations') fetchCancellations();
                else fetchActivityLogs();
              }}
            >
              Làm mới
            </Button>
          </div>
        }
      />

      {/* Action Notice */}
      {actionNotice && (
        <div
          className={`flex items-center justify-between rounded-xl px-4 py-3 text-xs font-medium border ${
            actionNotice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800/60 dark:text-emerald-300'
              : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800/60 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {actionNotice.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            )}
            <span>{actionNotice.message}</span>
          </div>
          <button
            onClick={() => setActionNotice(null)}
            className="text-xs font-semibold underline hover:opacity-80 cursor-pointer ml-3"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Main Container */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        {/* Primary Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50/70 px-4 sm:px-5 dark:border-slate-800 dark:bg-slate-800/40 overflow-x-auto">
          <button
            onClick={() => setMainTab('bookings')}
            className={`flex items-center gap-2 border-b-2 py-3 px-4 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              mainTab === 'bookings'
                ? 'border-brand-600 text-brand-700 dark:border-brand-400 dark:text-brand-300'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <CalendarCheck className="h-4 w-4" />
            <span>Danh sách đơn đặt phòng</span>
            <span className="rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[11px] font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-200 tabular-nums">
              {meta.total}
            </span>
          </button>

          <button
            onClick={() => setMainTab('cancellations')}
            className={`flex items-center gap-2 border-b-2 py-3 px-4 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              mainTab === 'cancellations'
                ? 'border-brand-600 text-brand-700 dark:border-brand-400 dark:text-brand-300'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <RotateCcw className="h-4 w-4" />
            <span>Xác nhận hủy đơn & Hoàn tiền</span>
            {pendingCancellationsCount > 0 && (
              <span className="rounded-md bg-rose-100 px-1.5 py-0.5 text-[11px] font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 tabular-nums">
                {pendingCancellationsCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setMainTab('activity_logs')}
            className={`flex items-center gap-2 border-b-2 py-3 px-4 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              mainTab === 'activity_logs'
                ? 'border-brand-600 text-brand-700 dark:border-brand-400 dark:text-brand-300'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <History className="h-4 w-4" />
            <span>Nhật ký giám sát vận hành</span>
          </button>
        </div>

        {/* TAB 1: DANH SÁCH BOOKINGS */}
        {mainTab === 'bookings' && (
          <div>
            {/* Status Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-white px-4 sm:px-5 py-2.5 dark:border-slate-800 dark:bg-slate-900 overflow-x-auto">
              {[
                { key: 'ALL', label: 'Tất cả' },
                {
                  key: 'CANCELLATION_PENDING',
                  label:
                    pendingCancellationsCount > 0
                      ? `Chờ xác nhận hủy (${pendingCancellationsCount})`
                      : 'Chờ xác nhận hủy',
                },
                { key: 'PAYMENT_PENDING', label: 'Chờ thanh toán (20 phút)' },
                { key: 'PAYMENT_FAILED', label: 'Đã gửi đơn • Chưa thanh toán' },
                { key: 'PAYMENT_EXPIRED', label: 'Hết hạn thanh toán' },
                { key: 'PENDING', label: 'Đã thanh toán • Chờ duyệt' },
                { key: 'CONFIRMED', label: 'Đã xác nhận' },
                { key: 'CHECKED_IN', label: 'Đang lưu trú' },
                { key: 'PAYMENT_REVIEW', label: 'Cần đối soát / Bồi hoàn' },
                { key: 'REFUND_PENDING', label: 'Đang chờ hoàn tiền' },
                { key: 'REFUNDED', label: 'Đã hoàn tiền' },
                { key: 'NO_SHOW', label: 'Vắng mặt (Giữ phòng)' },
                { key: 'CLOSED_NO_SHOW', label: 'Đã đóng vắng mặt' },
                { key: 'COMPLETED', label: 'Hoàn thành' },
                { key: 'REJECTED', label: 'Đã từ chối' },
                { key: 'CANCELLED', label: 'Đã hủy bỏ' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => {
                    setStatusFilter(tab.key);
                    setPage(1);
                  }}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === tab.key
                      ? 'bg-brand-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Search Bar */}
            <div className="border-b border-slate-200 px-4 sm:px-5 py-3 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md w-full">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <Search className="h-4 w-4" />
                </span>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setPage(1);
                      fetchBookings();
                    }
                  }}
                  placeholder="Tìm theo mã đơn (BK...), tên khách, SĐT, email..."
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Tổng cộng <strong className="text-slate-900 dark:text-slate-100">{meta.total}</strong> đơn đặt phòng
              </div>
            </div>

            {/* Bookings Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-semibold">
                  <tr>
                    <th className="px-4 py-3">Mã đơn / Thời điểm đặt</th>
                    <th className="px-4 py-3">Khách hàng</th>
                    <th className="px-4 py-3">Cơ sở & Quy mô</th>
                    <th className="px-4 py-3">Nhân sự phụ trách</th>
                    <th className="px-4 py-3">Kỳ lưu trú</th>
                    <th className="px-4 py-3 text-right">Tổng tiền</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3 text-right">Thao tác xử lý</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loadingBookings ? (
                    Array.from({ length: 5 }).map((_, idx) => (
                      <tr key={idx}>
                        {Array.from({ length: 8 }).map((__, colIdx) => (
                          <td key={colIdx} className="px-4 py-3.5">
                            <div className="h-4 w-full max-w-[120px] rounded ops-skeleton" />
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : bookings.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                        <CalendarCheck className="h-7 w-7 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                        Không tìm thấy đơn đặt phòng nào phù hợp điều kiện lọc.
                      </td>
                    </tr>
                  ) : (
                    bookings.map((b) => {
                      const cfg = STATUS_CONFIG[b.status] || {
                        label: b.status,
                        variant: 'neutral' as const,
                      };
                      const isClosed =
                        b.status === 'COMPLETED' ||
                        b.status === 'CANCELLED' ||
                        b.status === 'REJECTED' ||
                        b.status === 'CLOSED_NO_SHOW';
                      const arrivalWin = evaluateClientArrivalWindow(b, new Date(nowMs));

                      return (
                        <tr
                          key={b.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          {/* Mã đơn */}
                          <td className="px-4 py-3.5 tabular-nums">
                            <div className="font-mono font-bold text-brand-700 dark:text-brand-300">
                              {b.bookingCode}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {new Date(b.createdAt).toLocaleString('vi-VN', {
                                hour: '2-digit',
                                minute: '2-digit',
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                              })}
                            </div>
                          </td>

                          {/* Khách hàng */}
                          <td className="px-4 py-3.5">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {b.contactName}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5 tabular-nums">
                              <Phone className="h-3 w-3 shrink-0" />
                              <span>{b.contactPhone}</span>
                            </div>
                            <div className="text-[11px] text-slate-400 truncate max-w-[160px]">
                              {b.contactEmail}
                            </div>
                          </td>

                          {/* Khách sạn */}
                          <td className="px-4 py-3.5 tabular-nums">
                            <div className="font-medium text-slate-800 dark:text-slate-200">
                              {b.hotelName || 'Khách sạn liên kết'}
                            </div>
                            {b.roomSummaryLabel && (
                              <div className="text-[11px] font-semibold text-brand-700 dark:text-brand-300 mt-0.5">
                                {b.roomSummaryLabel}
                              </div>
                            )}
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {b.requestedRoomCount} phòng ·{' '}
                              {describeGuests(b.totalGuests, b.extraGuestInvoices)}
                            </div>
                            {b.ticketSummary && b.ticketSummary.totalTickets > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-bold text-slate-700 dark:text-slate-300">
                                  {b.ticketSummary.totalTickets} vé (VE001..VE{String(b.ticketSummary.totalTickets).padStart(3, '0')})
                                </span>
                                {b.ticketSummary.waitingCleaningCount > 0 && (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                                    Đã giao {b.ticketSummary.checkedInCount}/{b.ticketSummary.totalActiveTickets} · Chờ dọn {b.ticketSummary.waitingCleaningCount}p (50p)
                                  </span>
                                )}
                              </div>
                            )}
                          </td>

                          {/* Phụ trách */}
                          <td className="px-4 py-3.5">
                            {b.handledByName ? (
                              <div>
                                <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                                  <User className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400 shrink-0" />
                                  <span className="truncate max-w-[130px]">{b.handledByName}</span>
                                </div>
                                {b.supportStaff && (
                                  <div className="mt-0.5 truncate max-w-[150px] text-[11px] text-slate-600 dark:text-slate-400">
                                    Hỗ trợ: {b.supportStaff.name || `Nhân viên #${b.supportStaff.id}`}
                                  </div>
                                )}
                                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                                  <Badge
                                    size="sm"
                                    variant={b.assignmentType === 'AUTO' ? 'info' : 'success'}
                                  >
                                    {b.assignmentType === 'AUTO' ? 'Tự động' : 'Chỉ định'}
                                  </Badge>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenAssignmentHistory(b)}
                                    className="text-[11px] text-slate-500 hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-300 flex items-center gap-0.5 transition-colors cursor-pointer"
                                  >
                                    <History className="h-3 w-3" />
                                    <span>Lịch sử</span>
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div>
                                <span className="text-[11px] text-slate-400">Chưa phân công</span>
                                <div className="mt-0.5">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenAssignmentHistory(b)}
                                    className="text-[11px] text-brand-600 dark:text-brand-400 hover:underline flex items-center gap-0.5 cursor-pointer"
                                  >
                                    <History className="h-3 w-3" />
                                    <span>Lịch sử phân công</span>
                                  </button>
                                </div>
                              </div>
                            )}
                          </td>

                          {/* Lưu trú */}
                          <td className="px-4 py-3.5 tabular-nums whitespace-nowrap">
                            <div className="font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1">
                              <span>
                                {new Date(b.checkInAt).toLocaleString('vi-VN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  day: '2-digit',
                                  month: '2-digit',
                                  year: 'numeric',
                                })}
                              </span>
                              <ArrowRight className="h-3 w-3 text-slate-400" />
                              <span>
                                {new Date(b.checkOutAt).toLocaleString('vi-VN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  day: '2-digit',
                                  month: '2-digit',
                                  year: 'numeric',
                                })}
                              </span>
                            </div>
                            {arrivalWin.isBeforeCheckInTime && (
                              <div className="mt-1">
                                <Badge variant="info" size="sm">
                                  {arrivalWin.badgeText}
                                </Badge>
                              </div>
                            )}
                            {arrivalWin.canLateCheckIn && (
                              <div className="mt-1 flex flex-wrap items-center gap-1">
                                <Badge variant="warning" size="sm">
                                  {arrivalWin.badgeText}
                                </Badge>
                                <span className="text-[10px] text-amber-700 dark:text-amber-400 font-semibold">
                                  (nhận tới{' '}
                                  {arrivalWin.finalCutoffDate.toLocaleString('vi-VN', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                    day: '2-digit',
                                    month: '2-digit',
                                  })}
                                  )
                                </span>
                              </div>
                            )}
                            {arrivalWin.canReleaseToVacant && (
                              <div className="mt-1">
                                <Badge variant="danger" size="sm">
                                  {arrivalWin.badgeText}
                                </Badge>
                              </div>
                            )}
                          </td>

                          {/* Tổng tiền */}
                          <td className="px-4 py-3.5 text-right font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                            {formatCurrency(Number(b.estimatedTotal))}
                          </td>

                          {/* Trạng thái & Thanh toán */}
                          <td className="px-4 py-3.5">
                            <div className="flex flex-col items-start gap-1">
                              {b.cancellationStatus === 'PENDING' &&
                              b.status !== 'CANCELLED' &&
                              b.status !== 'REJECTED' ? (
                                <>
                                  <Badge variant="warning" dot>
                                    {b.cancellationRoomIncidentId
                                      ? 'Chờ khách xác nhận hoàn tiền'
                                      : 'Chờ xác nhận hủy'}
                                  </Badge>
                                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                    Gốc: {cfg.label}
                                  </span>
                                  {b.cancellationReason && (
                                    <span
                                      title={b.cancellationReason}
                                      className="text-[10px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded px-1.5 py-0.5 max-w-[190px] truncate"
                                    >
                                      Lý do: {b.cancellationReason}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <Badge variant={cfg.variant} dot>
                                  {cfg.label}
                                </Badge>
                              )}

                              {b.status === 'CANCELLED' ? (
                                <div className="flex flex-col gap-0.5 text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                    Đã trả phòng trống & dịch vụ
                                  </span>
                                  {b.paymentStatus === 'REFUND_PENDING' && (
                                    <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                                      <Clock className="h-3 w-3 shrink-0" />
                                      <span>Đang chờ hoàn tiền VNPay</span>
                                    </span>
                                  )}
                                  {b.paymentStatus === 'REFUNDED' && (
                                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                                      <CheckCircle2 className="h-3 w-3 shrink-0" />
                                      <span>Đã hoàn tiền VNPay</span>
                                    </span>
                                  )}
                                  {b.cancellationReviewedByName && (
                                    <span>Xác nhận: {b.cancellationReviewedByName}</span>
                                  )}
                                  {b.cancellationReason && (
                                    <span
                                      title={b.cancellationReason}
                                      className="max-w-[190px] truncate text-slate-600 dark:text-slate-300"
                                    >
                                      Lý do: {b.cancellationReason}
                                    </span>
                                  )}
                                </div>
                              ) : b.paymentStatus === 'REFUND_PENDING' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                                  <Clock className="h-3 w-3 shrink-0" />
                                  <span>Đang chờ hoàn tiền VNPay</span>
                                </span>
                              ) : b.paymentStatus === 'REFUNDED' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                                  <span>Đã hoàn tiền VNPay</span>
                                </span>
                              ) : b.paymentStatus === 'PAID_REQUIRES_REVIEW' ||
                                b.status === 'PAYMENT_REVIEW' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                                  <AlertCircle className="h-3 w-3 shrink-0" />
                                  <span>Cần đối soát / Bồi hoàn</span>
                                </span>
                              ) : b.paymentStatus === 'PAID' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                                  <span>
                                    VNPay đã thu {b.vnpTransactionNo ? `(#${b.vnpTransactionNo})` : ''}
                                  </span>
                                </span>
                              ) : b.status === 'PAYMENT_FAILED' || b.paymentStatus === 'FAILED' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                  <XCircle className="h-3 w-3 shrink-0" />
                                  <span>Đã gửi đơn • Chưa thanh toán</span>
                                </span>
                              ) : b.paymentStatus === 'EXPIRED' || b.status === 'PAYMENT_EXPIRED' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                  <XCircle className="h-3 w-3 shrink-0" />
                                  <span>Hết hạn thanh toán</span>
                                </span>
                              ) : b.paymentStatus === 'PENDING' || b.status === 'PAYMENT_PENDING' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                                  <Clock className="h-3 w-3 shrink-0" />
                                  <span>Chờ thanh toán (20p)</span>
                                </span>
                              ) : null}
                              {b.holdStatus && b.status !== 'CANCELLED' && (
                                <span className="text-[10px] text-slate-400">
                                  Quỹ phòng:{' '}
                                  {b.holdStatus === 'COMMITTED'
                                    ? 'Đã khóa giữ'
                                    : b.holdStatus === 'RELEASED' || b.holdStatus === 'EXPIRED'
                                      ? 'Đã giải phóng'
                                      : 'Tạm giữ'}
                                </span>
                              )}

                              {Array.isArray(b.bundledPaidServices) &&
                                b.bundledPaidServices.length > 0 &&
                                (() => {
                                  const readyBundled = b.bundledPaidServices.filter(
                                    (s) => s.fulfillmentStatus === 'READY_TO_SERVE',
                                  ).length;
                                  const checkedInWaitingGuest =
                                    b.bundledPaidServices.filter(
                                      (s) =>
                                        s.fulfillmentPhase ===
                                        'CHECKED_IN_AWAITING_GUEST_READY',
                                    ).length;
                                  const preCheckInPaid = b.bundledPaidServices.filter(
                                    (s) =>
                                      s.fulfillmentPhase === 'PAID_AWAITING_CHECKIN',
                                  ).length;

                                  if (checkedInWaitingGuest > 0) {
                                    return (
                                      <Badge variant="warning" size="sm" dot>
                                        {checkedInWaitingGuest} DV mua kèm: Đã TT • Hỏi khách phục vụ
                                      </Badge>
                                    );
                                  }
                                  if (
                                    readyBundled > 0 &&
                                    readyBundled === b.bundledPaidServices.length
                                  ) {
                                    return (
                                      <Badge variant="success" size="sm" dot>
                                        {readyBundled} DV mua kèm: Sẵn sàng phục vụ
                                      </Badge>
                                    );
                                  }
                                  if (preCheckInPaid > 0) {
                                    return (
                                      <Badge variant="info" size="sm">
                                        {preCheckInPaid} DV mua kèm: Đã thanh toán (Chờ Check-in)
                                      </Badge>
                                    );
                                  }
                                  return null;
                                })()}

                              {Array.isArray(b.inStayServiceInvoices) &&
                                b.inStayServiceInvoices.length > 0 &&
                                (() => {
                                  const waitingSvc = b.inStayServiceInvoices.filter(
                                    (s) =>
                                      s.orderStatus ===
                                      'AWAITING_RECEPTION_CONFIRMATION',
                                  ).length;
                                  const readySvc = b.inStayServiceInvoices.filter(
                                    (s) => s.orderStatus === 'READY_TO_SERVE',
                                  ).length;
                                  if (waitingSvc > 0) {
                                    return (
                                      <Badge variant="warning" size="sm" dot>
                                        {waitingSvc} đơn DV mua thêm chờ lễ tân xác nhận
                                      </Badge>
                                    );
                                  }
                                  if (readySvc > 0) {
                                    return (
                                      <Badge variant="success" size="sm" dot>
                                        {readySvc} đơn DV mua thêm sẵn sàng phục vụ
                                      </Badge>
                                    );
                                  }
                                  return null;
                                })()}
                            </div>
                          </td>

                          {/* Hành động */}
                          <td className="px-4 py-3.5 text-right">
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              <Button
                                variant="outline"
                                size="sm"
                                leftIcon={<Eye className="h-3.5 w-3.5" />}
                                onClick={() => handleOpenDetail(b.id)}
                              >
                                Chi tiết
                              </Button>

                              {b.cancellationStatus === 'PENDING' &&
                                b.status !== 'CANCELLED' &&
                                b.status !== 'REJECTED' &&
                                b.cancellationRequestId && (() => {
                                  const reqObj = buildReviewRequestFromBooking(b);
                                  const canAct = canCurrentStaffReviewCancellation({
                                    hotelId: b.hotelId,
                                    handledBy: reqObj?.handledBy ?? b.handledBy,
                                    activeDelegateId: reqObj?.activeDelegateId,
                                  });
                                  const ownerLabel =
                                    reqObj?.activeDelegateName ||
                                    reqObj?.handledByName ||
                                    b.handledByName ||
                                    'lễ tân phụ trách';
                                  return (
                                    <>
                                      {!b.cancellationRoomIncidentId && (
                                        <Button
                                          variant="success"
                                          size="sm"
                                          disabled={!canAct}
                                          title={
                                            canAct
                                              ? undefined
                                              : `Hóa đơn này thuộc trách nhiệm của ${ownerLabel}. Chỉ chính lễ tân phụ trách hóa đơn này hoặc Quản lý khách sạn mới có quyền xác nhận hủy.`
                                          }
                                          leftIcon={<Check className="h-3.5 w-3.5" />}
                                          onClick={() => {
                                            if (reqObj && canAct) handleOpenReviewModal(reqObj, 'APPROVE');
                                          }}
                                        >
                                          {isBookingUnpaid(b) ? 'Xác nhận cho hủy' : 'Chấp nhận hủy đơn'}
                                        </Button>
                                      )}
                                      <Button
                                        variant="danger"
                                        size="sm"
                                        disabled={!canAct}
                                        title={
                                          canAct
                                            ? undefined
                                            : `Chỉ ${ownerLabel} hoặc Quản lý khách sạn mới có quyền xử lý yêu cầu hủy này.`
                                        }
                                        leftIcon={<Ban className="h-3.5 w-3.5" />}
                                        onClick={() => {
                                          if (reqObj && canAct) handleOpenReviewModal(reqObj, 'REJECT');
                                        }}
                                      >
                                        {b.cancellationRoomIncidentId ? 'Rút yêu cầu hoàn tiền' : 'Từ chối hủy'}
                                      </Button>
                                    </>
                                  );
                                })()}

                              <Button
                                variant="outline"
                                size="sm"
                                disabled={isClosed}
                                leftIcon={<UserCheck className="h-3.5 w-3.5" />}
                                onClick={() => handleOpenCoverageModal(b, 'PERMANENT')}
                              >
                                Đổi phụ trách
                              </Button>

                              {b.status === 'PENDING' && (
                                <>
                                  {!arrivalWin.isBlockedPastCutoff && (
                                    <Button
                                      variant="success"
                                      size="sm"
                                      leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                                      onClick={() => openStatusChangeDialog(b, 'CONFIRMED', 'Xác nhận')}
                                    >
                                      Xác nhận
                                    </Button>
                                  )}

                                  {b.paymentStatus === 'PAID' && arrivalWin.canReleaseToVacant && (
                                    <Button
                                      variant="danger"
                                      size="sm"
                                      leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
                                      onClick={() => handleOpenExpiredReleaseModal(b)}
                                    >
                                      Check-out trả phòng trống
                                    </Button>
                                  )}

                                  {b.paymentStatus === 'PAID' && arrivalWin.canLateCheckIn && (
                                    <>
                                      {b.requestedRoomCount > 1 ? (
                                        <Button
                                          variant="warning"
                                          size="sm"
                                          leftIcon={<Clock className="h-3.5 w-3.5" />}
                                          onClick={() => handleOpenBatchCheckIn(b)}
                                        >
                                          Check-in đoàn trễ ({b.requestedRoomCount})
                                        </Button>
                                      ) : (
                                        <>
                                          <Button
                                            variant="warning"
                                            size="sm"
                                            leftIcon={<Clock className="h-3.5 w-3.5" />}
                                            onClick={() => handleOpenLateCheckIn(b)}
                                          >
                                            Check-in trễ / Nhận phòng muộn
                                          </Button>
                                          <Button
                                            variant="outline"
                                            size="sm"
                                            leftIcon={<BedDouble className="h-3.5 w-3.5" />}
                                            onClick={() => handleOpenBatchCheckIn(b)}
                                          >
                                            Xếp phòng
                                          </Button>
                                        </>
                                      )}
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        leftIcon={<BellRing className="h-3.5 w-3.5" />}
                                        onClick={() => handleOpenStaffLateNoticeModal(b)}
                                      >
                                        Hẹn đến trễ
                                      </Button>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        leftIcon={<ShieldAlert className="h-3.5 w-3.5 text-amber-600" />}
                                        onClick={() => handleOpenRoomIncidentModal(b)}
                                      >
                                        Sự cố / Đổi phòng
                                      </Button>
                                    </>
                                  )}

                                  {b.paymentStatus === 'PAID' && arrivalWin.canStandardCheckIn && (
                                    <>
                                      {arrivalWin.isBeforeCheckInTime ? (
                                        <Button
                                          variant="primary"
                                          size="sm"
                                          leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                                          onClick={() => handleOpenEarlyCheckInModal(b)}
                                        >
                                          Check-in sớm
                                        </Button>
                                      ) : (
                                        <Button
                                          variant="primary"
                                          size="sm"
                                          leftIcon={<LogIn className="h-3.5 w-3.5" />}
                                          onClick={() => handleOpenBatchCheckIn(b)}
                                        >
                                          {b.requestedRoomCount > 1
                                            ? `Check-in đoàn (${b.requestedRoomCount})`
                                            : 'Nhận phòng'}
                                        </Button>
                                      )}
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        leftIcon={<ShieldAlert className="h-3.5 w-3.5 text-amber-600" />}
                                        onClick={() => handleOpenRoomIncidentModal(b)}
                                      >
                                        Sự cố / Đổi phòng
                                      </Button>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        leftIcon={<BellRing className="h-3.5 w-3.5" />}
                                        onClick={() => handleOpenStaffLateNoticeModal(b)}
                                      >
                                        Hẹn đến trễ
                                      </Button>
                                    </>
                                  )}

                                  {!arrivalWin.isBlockedPastCutoff &&
                                    b.cancellationStatus !== 'PENDING' &&
                                    (() => {
                                      const paidEval = evaluateClientPaidCancellationEligibility(
                                        b,
                                        new Date(nowMs),
                                      );
                                      return (
                                        <Button
                                          variant="danger"
                                          size="sm"
                                          disabled={!paidEval.canCancelPaidOrder}
                                          title={paidEval.reasonMessage || undefined}
                                          leftIcon={<Ban className="h-3.5 w-3.5" />}
                                          onClick={() => handleOpenPaidCancellationModal(b)}
                                        >
                                          {paidEval.canCancelPaidOrder ? 'Yêu cầu hủy' : 'Khóa hủy (≤ 2h / Đang ở)'}
                                        </Button>
                                      );
                                    })()}
                                </>
                              )}

                              {b.status === 'CONFIRMED' && (
                                <>
                                  {arrivalWin.canReleaseToVacant ? (
                                    <Button
                                      variant="danger"
                                      size="sm"
                                      leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
                                      onClick={() => handleOpenExpiredReleaseModal(b)}
                                    >
                                      Check-out trả phòng trống
                                    </Button>
                                  ) : arrivalWin.canLateCheckIn ? (
                                    <>
                                      {b.requestedRoomCount > 1 ? (
                                        <Button
                                          variant="warning"
                                          size="sm"
                                          leftIcon={<Clock className="h-3.5 w-3.5" />}
                                          onClick={() => handleOpenBatchCheckIn(b)}
                                        >
                                          Check-in đoàn trễ ({b.requestedRoomCount})
                                        </Button>
                                      ) : (
                                        <>
                                          <Button
                                            variant="warning"
                                            size="sm"
                                            leftIcon={<Clock className="h-3.5 w-3.5" />}
                                            onClick={() => handleOpenLateCheckIn(b)}
                                          >
                                            Check-in trễ / Nhận phòng muộn
                                          </Button>
                                          <Button
                                            variant="outline"
                                            size="sm"
                                            leftIcon={<BedDouble className="h-3.5 w-3.5" />}
                                            onClick={() => handleOpenBatchCheckIn(b)}
                                          >
                                            Xếp phòng
                                          </Button>
                                        </>
                                      )}
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        leftIcon={<BellRing className="h-3.5 w-3.5" />}
                                        onClick={() => handleOpenStaffLateNoticeModal(b)}
                                      >
                                        Hẹn đến trễ
                                      </Button>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        leftIcon={<ShieldAlert className="h-3.5 w-3.5 text-amber-600" />}
                                        onClick={() => handleOpenRoomIncidentModal(b)}
                                      >
                                        Sự cố / Đổi phòng
                                      </Button>
                                    </>
                                  ) : (
                                    <>
                                      {arrivalWin.isBeforeCheckInTime ? (
                                        <>
                                          <Button
                                            variant="primary"
                                            size="sm"
                                            leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                                            onClick={() => handleOpenEarlyCheckInModal(b)}
                                          >
                                            Check-in sớm
                                          </Button>
                                          {b.requestedRoomCount > 1 && (
                                            <Button
                                              variant="outline"
                                              size="sm"
                                              leftIcon={<LogIn className="h-3.5 w-3.5" />}
                                              onClick={() => handleOpenBatchCheckIn(b)}
                                            >
                                              Check-in đoàn ({b.requestedRoomCount})
                                            </Button>
                                          )}
                                        </>
                                      ) : (
                                        <Button
                                          variant="primary"
                                          size="sm"
                                          leftIcon={<LogIn className="h-3.5 w-3.5" />}
                                          onClick={() => handleOpenBatchCheckIn(b)}
                                        >
                                          {b.requestedRoomCount > 1
                                            ? `Check-in đoàn (${b.requestedRoomCount})`
                                            : 'Nhận phòng'}
                                        </Button>
                                      )}
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        leftIcon={<ShieldAlert className="h-3.5 w-3.5 text-amber-600" />}
                                        onClick={() => handleOpenRoomIncidentModal(b)}
                                      >
                                        Sự cố / Đổi phòng
                                      </Button>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        leftIcon={<BellRing className="h-3.5 w-3.5" />}
                                        onClick={() => handleOpenStaffLateNoticeModal(b)}
                                      >
                                        Hẹn đến trễ
                                      </Button>
                                      {b.cancellationStatus !== 'PENDING' &&
                                        (() => {
                                          const paidEval =
                                            evaluateClientPaidCancellationEligibility(
                                              b,
                                              new Date(nowMs),
                                            );
                                          return (
                                            <Button
                                              variant="danger"
                                              size="sm"
                                              disabled={!paidEval.canCancelPaidOrder}
                                              title={paidEval.reasonMessage || undefined}
                                              leftIcon={<Ban className="h-3.5 w-3.5" />}
                                              onClick={() => handleOpenPaidCancellationModal(b)}
                                            >
                                              {paidEval.canCancelPaidOrder
                                                ? 'Yêu cầu hủy'
                                                : 'Khóa hủy (≤ 2h / Đang ở)'}
                                            </Button>
                                          );
                                        })()}
                                    </>
                                  )}
                                </>
                              )}

                              {b.status === 'NO_SHOW' &&
                                (arrivalWin.canReleaseToVacant ? (
                                  <Button
                                    variant="danger"
                                    size="sm"
                                    leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
                                    onClick={() => handleOpenExpiredReleaseModal(b)}
                                  >
                                    Check-out trả phòng trống
                                  </Button>
                                ) : (
                                  <>
                                    <Button
                                      variant="warning"
                                      size="sm"
                                      leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                                      onClick={() =>
                                        b.requestedRoomCount > 1
                                          ? handleOpenBatchCheckIn(b)
                                          : handleOpenLateCheckIn(b)
                                      }
                                    >
                                      {b.requestedRoomCount > 1
                                        ? `Check-in đoàn muộn (${b.requestedRoomCount})`
                                        : 'Check-in trễ / Nhận phòng muộn'}
                                    </Button>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      leftIcon={<ShieldAlert className="h-3.5 w-3.5 text-amber-600" />}
                                      onClick={() => handleOpenRoomIncidentModal(b)}
                                    >
                                      Sự cố / Đổi phòng
                                    </Button>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      leftIcon={<BellRing className="h-3.5 w-3.5" />}
                                      onClick={() => handleOpenStaffLateNoticeModal(b)}
                                    >
                                      Hẹn đến trễ
                                    </Button>
                                  </>
                                ))}

                              {b.ticketSummary && b.ticketSummary.waitingCleaningCount > 0 && (
                                <Button
                                  variant="warning"
                                  size="sm"
                                  leftIcon={<Clock className="h-3.5 w-3.5" />}
                                  onClick={() => handleOpenBatchCheckIn(b)}
                                >
                                  Giao tiếp phòng chờ dọn ({b.ticketSummary.waitingCleaningCount})
                                </Button>
                              )}

                              {b.status === 'CHECKED_IN' && (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
                                  onClick={() =>
                                    openStatusChangeDialog(b, 'COMPLETED', 'Hoàn thành / Trả phòng')
                                  }
                                >
                                  Trả phòng
                                </Button>
                              )}

                              {(b.paymentStatus === 'PAID' ||
                                b.status === 'CONFIRMED' ||
                                b.status === 'CHECKED_IN') &&
                                !isClosed && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    leftIcon={<Sparkles className="h-3.5 w-3.5 text-amber-500" />}
                                    onClick={() =>
                                      setRewardModalState({
                                        isOpen: true,
                                        focusBookingId: b.id,
                                        focusBookingCode: b.bookingCode,
                                      })
                                    }
                                  >
                                    Xét bù trừ KM
                                  </Button>
                                )}

                              {isBookingUnpaid(b) &&
                                !isClosed &&
                                b.cancellationStatus !== 'PENDING' && (
                                  <Button
                                    variant="danger"
                                    size="sm"
                                    leftIcon={<Ban className="h-3.5 w-3.5" />}
                                    onClick={() => handleOpenUnpaidCancellationModal(b)}
                                  >
                                    Hủy đơn chưa TT
                                  </Button>
                                )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {meta.totalPages > 1 && (
              <Pagination
                meta={meta}
                onPageChange={(newPage) => {
                  setPage(newPage);
                }}
              />
            )}
          </div>
        )}

        {/* TAB 2: XÁC NHẬN HỦY ĐƠN & HOÀN TIỀN */}
        {mainTab === 'cancellations' && (
          <div>
            <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <RotateCcw className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Danh sách yêu cầu hủy đơn từ khách hàng (Nhân viên lễ tân phụ trách hóa đơn hoặc Quản lý khách sạn xác nhận chấp nhận / từ chối hủy)
                </span>
              </div>

              <div className="relative flex-1 max-w-sm w-full">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <Search className="h-3.5 w-3.5" />
                </span>
                <input
                  type="text"
                  value={cancellationSearch}
                  onChange={(e) => setCancellationSearch(e.target.value)}
                  placeholder="Lọc theo mã đơn, khách hàng, lý do..."
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-semibold">
                  <tr>
                    <th className="px-5 py-3">Mã yêu cầu & Thời gian</th>
                    <th className="px-5 py-3">Hóa đơn & Phòng đã chọn</th>
                    <th className="px-5 py-3">Khách / Người gửi</th>
                    <th className="px-5 py-3">Lý do hủy</th>
                    <th className="px-5 py-3 text-right">Loại hủy / Hoàn tiền</th>
                    <th className="px-5 py-3">Trạng thái</th>
                    <th className="px-5 py-3">Thông tin đối soát</th>
                    <th className="px-5 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loadingCancellations ? (
                    Array.from({ length: 4 }).map((_, idx) => (
                      <tr key={idx}>
                        {Array.from({ length: 8 }).map((__, colIdx) => (
                          <td key={colIdx} className="px-5 py-3.5">
                            <div className="h-4 w-full max-w-[110px] rounded ops-skeleton" />
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : cancellationRequests.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                        Chưa có yêu cầu hủy đơn đặt phòng nào.
                      </td>
                    </tr>
                  ) : (
                    cancellationRequests
                      .filter((r) => {
                        if (!cancellationSearch.trim()) return true;
                        const q = cancellationSearch.toLowerCase();
                        return (
                          r.bookingCode?.toLowerCase().includes(q) ||
                          String(r.bookingId || '').toLowerCase().includes(q) ||
                          r.contactName?.toLowerCase().includes(q) ||
                          r.contactPhone?.toLowerCase().includes(q) ||
                          r.reason?.toLowerCase().includes(q) ||
                          r.requesterType?.toLowerCase().includes(q) ||
                          r.requestedByName?.toLowerCase().includes(q) ||
                          String(r.requestedBy || '').toLowerCase().includes(q)
                        );
                      })
                      .map((req) => {
                        const unpaidReq = isCancellationReqUnpaid(req);
                        return (
                          <tr
                            key={req.id}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            <td className="px-5 py-3.5 whitespace-nowrap font-mono tabular-nums">
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                #{String(req.id).slice(0, 8)}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {req.createdAt ? new Date(req.createdAt).toLocaleString('vi-VN') : '—'}
                              </div>
                            </td>

                            <td className="px-5 py-3.5">
                              <button
                                type="button"
                                onClick={() => handleOpenDetail(String(req.bookingId))}
                                className="font-mono font-bold text-brand-700 dark:text-brand-300 hover:underline tabular-nums cursor-pointer"
                              >
                                {req.bookingCode || `#${req.bookingId}`}
                              </button>
                              {req.hotelName && (
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {req.hotelName}
                                </div>
                              )}
                              {req.roomSummaryLabel && (
                                <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 mt-0.5">
                                  {req.roomSummaryLabel}
                                  {req.requestedRoomCount ? ` (${req.requestedRoomCount} phòng)` : ''}
                                </div>
                              )}
                              <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px]">
                                {req.activeDelegateName || req.handledByName ? (
                                  <span className="inline-flex items-center gap-1 rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-semibold text-slate-700 dark:text-slate-300">
                                    <UserCheck className="h-3 w-3 text-brand-600 dark:text-brand-400" />
                                    <span>
                                      Phụ trách hủy: {req.activeDelegateName || req.handledByName}
                                    </span>
                                  </span>
                                ) : (
                                  <span className="text-slate-400">Chưa gán riêng lễ tân</span>
                                )}
                                {currentUser?.id &&
                                  (String(req.activeDelegateId || req.handledBy || '') ===
                                    String(currentUser.id)) && (
                                    <Badge size="sm" variant="brand">
                                      Đơn bạn phụ trách
                                    </Badge>
                                  )}
                              </div>
                            </td>

                            <td className="px-5 py-3.5">
                              <div className="font-medium text-slate-900 dark:text-slate-100 mb-0.5">
                                {req.requestedByName || req.contactName || `#${req.requestedBy}`}
                              </div>
                              {req.contactPhone && (
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mb-1">
                                  {req.contactPhone}
                                </div>
                              )}
                              <Badge
                                size="sm"
                                variant={
                                  req.requesterType === 'CUSTOMER'
                                    ? 'info'
                                    : req.requesterType === 'ADMIN'
                                      ? 'brand'
                                      : 'warning'
                                }
                              >
                                {req.requesterType === 'CUSTOMER'
                                  ? 'Khách hàng'
                                  : req.requesterType === 'STAFF'
                                    ? 'Lễ tân / NV'
                                    : 'Quản trị'}
                              </Badge>
                            </td>

                            <td className="px-5 py-3.5 max-w-xs text-slate-700 dark:text-slate-300">
                              {req.reason}
                            </td>

                            <td className="px-5 py-3.5 text-right tabular-nums">
                              {unpaidReq ? (
                                <div className="flex flex-col items-end gap-0.5">
                                  <Badge size="sm" variant="neutral">
                                    Đơn chưa TT (0 ₫)
                                  </Badge>
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                                    Trả phòng trống & dịch vụ
                                  </span>
                                </div>
                              ) : (
                                <div className="flex flex-col items-end gap-0.5">
                                  <span className="font-bold font-mono text-emerald-700 dark:text-emerald-400">
                                    {formatCurrency(Number(req.refundAmount || 0))}
                                  </span>
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                                    {req.scope === 'PARTIAL'
                                      ? `Hủy ${req.tickets?.map((t) => t.ticketLabel).join(', ')}`
                                      : 'Hủy toàn bộ đơn'}
                                  </span>
                                  {req.status === 'APPROVED' && (
                                    <RefundProgressNote progress={req.refundProgress} />
                                  )}
                                </div>
                              )}
                            </td>

                            <td className="px-5 py-3.5">
                              <Badge
                                size="sm"
                                variant={
                                  req.status === 'PENDING'
                                    ? 'warning'
                                    : req.status === 'APPROVED'
                                      ? unpaidReq || isRefundReceived(req)
                                        ? 'success'
                                        : 'warning'
                                      : 'danger'
                                }
                              >
                                {req.status === 'PENDING'
                                  ? unpaidReq
                                    ? 'Chờ lễ tân xác nhận hủy'
                                    : 'Chờ duyệt hoàn tiền'
                                  : req.status === 'APPROVED'
                                    ? unpaidReq
                                      ? 'Đã hủy bỏ • Đã trả phòng & DV'
                                      : isRefundReceived(req)
                                        ? 'Đã hủy • Tiền đã về khách'
                                        : 'Đã hủy • Đang hoàn tiền'
                                    : req.status === 'REJECTED'
                                      ? 'Đã từ chối hủy'
                                      : translateBookingStatusVi(req.status)}
                              </Badge>
                            </td>

                            <td className="px-5 py-3.5 max-w-xs text-slate-600 dark:text-slate-400 text-[11px]">
                              {req.reviewedBy || req.reviewedByName ? (
                                <div>
                                  <div>
                                    Xác nhận bởi:{' '}
                                    <strong className="text-slate-900 dark:text-slate-100">
                                      {req.reviewedByName || `#${req.reviewedBy}`}
                                    </strong>
                                  </div>
                                  {req.reviewedAt && (
                                    <div className="text-slate-400 tabular-nums">
                                      {new Date(req.reviewedAt).toLocaleString('vi-VN')}
                                    </div>
                                  )}
                                  {req.reviewNote && (
                                    <div className="text-slate-700 dark:text-slate-300 mt-0.5">
                                      &ldquo;{req.reviewNote}&rdquo;
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-400">Chưa phản hồi</span>
                              )}
                            </td>

                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  leftIcon={<Eye className="h-3.5 w-3.5" />}
                                  onClick={() => handleOpenDetail(String(req.bookingId))}
                                >
                                  Hóa đơn
                                </Button>
                                {req.status === 'APPROVED' &&
                                  (req.refundProgress === 'NEEDS_STAFF' ||
                                    req.refundProgress === 'PROCESSING') &&
                                  canCurrentStaffReviewCancellation(req) && (
                                    <Button
                                      variant={req.refundProgress === 'NEEDS_STAFF' ? 'primary' : 'outline'}
                                      size="sm"
                                      onClick={() => setRefundOutcomeRequest(req)}
                                    >
                                      Xác nhận kết quả hoàn tiền
                                    </Button>
                                  )}
                                {req.status === 'PENDING' ? (
                                  (() => {
                                    const canActReq = canCurrentStaffReviewCancellation(req);
                                    const ownerName =
                                      req.activeDelegateName ||
                                      req.handledByName ||
                                      'lễ tân phụ trách hóa đơn';
                                    return (
                                      <>
                                        {!req.roomIncidentId && (
                                          <Button
                                            variant="success"
                                            size="sm"
                                            disabled={!canActReq}
                                            title={
                                              canActReq
                                                ? undefined
                                                : `Hóa đơn này thuộc trách nhiệm của ${ownerName}. Chỉ chính nhân viên lễ tân phục vụ đơn này hoặc Quản lý khách sạn mới có quyền hủy đơn.`
                                            }
                                            leftIcon={<Check className="h-3.5 w-3.5" />}
                                            onClick={() => {
                                              if (canActReq) handleOpenReviewModal(req, 'APPROVE');
                                            }}
                                          >
                                            {unpaidReq ? 'Xác nhận cho hủy' : 'Chấp nhận hủy đơn'}
                                          </Button>
                                        )}
                                        <Button
                                          variant="danger"
                                          size="sm"
                                          disabled={!canActReq}
                                          title={
                                            canActReq
                                              ? undefined
                                              : `Chỉ ${ownerName} hoặc Quản lý khách sạn mới có quyền từ chối hủy đơn này.`
                                          }
                                          leftIcon={<Ban className="h-3.5 w-3.5" />}
                                          onClick={() => {
                                            if (canActReq) handleOpenReviewModal(req, 'REJECT');
                                          }}
                                        >
                                          {req.roomIncidentId ? 'Rút yêu cầu' : 'Từ chối'}
                                        </Button>
                                      </>
                                    );
                                  })()
                                ) : (
                                  <span className="text-[11px] text-slate-400 ml-1">Đã chốt</span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: NHẬT KÝ GIÁM SÁT VẬN HÀNH */}
        {mainTab === 'activity_logs' && (
          <div>
            <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Nhật ký kiểm toán trạng thái vận hành toàn hệ thống
                </span>
              </div>

              <div className="relative flex-1 max-w-sm w-full">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <Search className="h-3.5 w-3.5" />
                </span>
                <input
                  type="text"
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  placeholder="Lọc nhật ký theo mã đơn, nhân viên..."
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-semibold">
                  <tr>
                    <th className="px-5 py-3">Thời gian</th>
                    <th className="px-5 py-3">Mã đơn & Khách hàng</th>
                    <th className="px-5 py-3">Cơ sở lưu trú</th>
                    <th className="px-5 py-3">Người thực hiện</th>
                    <th className="px-5 py-3">Chuyển trạng thái</th>
                    <th className="px-5 py-3">Ghi chú vận hành</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loadingLogs ? (
                    Array.from({ length: 5 }).map((_, idx) => (
                      <tr key={idx}>
                        {Array.from({ length: 6 }).map((__, colIdx) => (
                          <td key={colIdx} className="px-5 py-3.5">
                            <div className="h-4 w-full max-w-[130px] rounded ops-skeleton" />
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                        Chưa có dữ liệu nhật ký vận hành.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => (
                      <tr
                        key={log.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-5 py-3.5 whitespace-nowrap font-mono tabular-nums">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {new Date(log.changedAt).toLocaleTimeString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {new Date(log.changedAt).toLocaleDateString('vi-VN')}
                          </div>
                        </td>

                        <td className="px-5 py-3.5">
                          <div className="font-mono font-bold text-brand-700 dark:text-brand-300 tabular-nums">
                            {log.bookingCode}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-400">
                            Khách: {log.customerName}
                          </div>
                        </td>

                        <td className="px-5 py-3.5 font-medium text-slate-800 dark:text-slate-200">
                          {log.hotelName || 'Khách sạn liên kết'}
                        </td>

                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                            <User className="h-3.5 w-3.5 text-slate-400" />
                            <span>{log.operatorName || 'Hệ thống'}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {log.operatorRole
                              ? `Vai trò: ${translateRoleVi(log.operatorRole)}`
                              : log.operatorEmail}
                          </div>
                        </td>

                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {log.oldStatus && (
                              <>
                                <Badge size="sm" variant={STATUS_CONFIG[log.oldStatus]?.variant || 'neutral'}>
                                  {STATUS_CONFIG[log.oldStatus]?.label ||
                                    translateBookingStatusVi(log.oldStatus)}
                                </Badge>
                                <ArrowRight className="h-3 w-3 text-slate-400" />
                              </>
                            )}
                            <Badge size="sm" variant={STATUS_CONFIG[log.newStatus]?.variant || 'neutral'}>
                              {STATUS_CONFIG[log.newStatus]?.label ||
                                translateBookingStatusVi(log.newStatus)}
                            </Badge>
                          </div>
                        </td>

                        <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300 max-w-xs">
                          {log.note || <span className="text-slate-400">—</span>}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ======================================================== */}
      {/* MODAL 1: CHI TIẾT ĐƠN ĐẶT PHÒNG + TIMELINE VẬN HÀNH */}
      {/* ======================================================== */}
      <Modal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        title={`Chi Tiết Đơn Đặt Phòng · ${selectedBookingDetail?.bookingCode || ''}`}
        subtitle="Thông tin khách lưu trú, nhân sự phụ trách, quyền lợi khuyến mãi và nhật ký xử lý"
        maxWidth="3xl"
      >
        {loadingDetail ? (
          <div className="space-y-4 py-2">
            <div className="h-16 w-full rounded-xl ops-skeleton" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="h-32 w-full rounded-xl ops-skeleton" />
              <div className="h-32 w-full rounded-xl ops-skeleton" />
            </div>
            <div className="h-28 w-full rounded-xl ops-skeleton" />
          </div>
        ) : selectedBookingDetail ? (
          <div className="space-y-5 text-xs">
            {/* Top overview banner */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 tabular-nums">
              <div>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Mã đơn lưu trú
                </p>
                <p className="text-base font-bold text-brand-700 dark:text-brand-300 font-mono">
                  {selectedBookingDetail.bookingCode}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Ngày đặt: {new Date(selectedBookingDetail.createdAt).toLocaleString('vi-VN')}
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-slate-500 dark:text-slate-400">Trạng thái:</span>
                {selectedBookingDetail.cancellationStatus === 'PENDING' &&
                selectedBookingDetail.status !== 'CANCELLED' &&
                selectedBookingDetail.status !== 'REJECTED' ? (
                  <>
                    <Badge variant="warning" dot>
                      {selectedBookingDetail.cancellationRoomIncidentId
                        ? 'Chờ khách xác nhận hoàn tiền'
                        : 'Chờ xác nhận hủy'}
                    </Badge>
                    <Badge
                      variant={STATUS_CONFIG[selectedBookingDetail.status]?.variant || 'neutral'}
                      size="sm"
                    >
                      Gốc:{' '}
                      {STATUS_CONFIG[selectedBookingDetail.status]?.label ||
                        translateBookingStatusVi(selectedBookingDetail.status)}
                    </Badge>
                  </>
                ) : (
                  <Badge
                    variant={STATUS_CONFIG[selectedBookingDetail.status]?.variant || 'neutral'}
                    dot
                  >
                    {STATUS_CONFIG[selectedBookingDetail.status]?.label ||
                      translateBookingStatusVi(selectedBookingDetail.status)}
                  </Badge>
                )}
              </div>
            </div>

            {/* Khối Xác Nhận Hủy Đơn hoặc Đối Chiếu Hóa Đơn Đã Hủy Bỏ */}
            {selectedBookingDetail.cancellationStatus === 'PENDING' &&
              selectedBookingDetail.status !== 'CANCELLED' &&
              selectedBookingDetail.status !== 'REJECTED' && (
                <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-4 dark:border-amber-700/70 dark:bg-amber-950/35 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h4 className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5 text-xs sm:text-sm">
                        <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span>
                          {selectedBookingDetail.cancellationRoomIncidentId
                            ? 'Phòng gặp sự cố, hết phòng cùng hạng để đổi: chờ khách xác nhận hoàn tiền'
                            : isBookingUnpaid(selectedBookingDetail)
                              ? 'Khách hàng gửi yêu cầu hủy đơn chưa thanh toán — Chờ lễ tân xác nhận'
                              : 'Yêu cầu hủy vé đã thanh toán — Chờ lễ tân phụ trách hoặc quản lý xác nhận'}
                        </span>
                      </h4>
                      <p className="text-xs text-amber-900/85 dark:text-amber-200/85 leading-relaxed">
                        {selectedBookingDetail.cancellationRoomIncidentId
                          ? `Hoàn ${formatCurrency(Number(selectedBookingDetail.cancellationRefundAmount || 0))}. Nhờ khách mở đơn trong mục Lịch sử đặt phòng và bấm "Đồng ý hoàn tiền", hệ thống sẽ tự hủy phòng và gửi lệnh hoàn sang VNPay.`
                          : isBookingUnpaid(selectedBookingDetail)
                          ? 'Khi lễ tân bấm "Xác nhận cho hủy", toàn bộ phòng khách đã chọn trong hóa đơn sẽ trả về vị trí trống ngay lập tức, dịch vụ đi kèm được hoàn trả nguyên trạng và hóa đơn chuyển sang trạng thái Đã hủy bỏ.'
                          : 'Khi xác nhận, phòng của các vé bị hủy được trả trống và hệ thống gửi lệnh hoàn sang VNPay. Chỉ khi tiền về tài khoản khách mới báo hoàn thành công.'}
                      </p>
                      <div className="text-[11px] text-slate-800 dark:text-slate-200 bg-white/85 dark:bg-slate-900/75 rounded-lg border border-amber-200 dark:border-amber-800/60 p-2.5 space-y-0.5 tabular-nums">
                        {selectedBookingDetail.cancellationReason && (
                          <p>
                            <strong>
                              {selectedBookingDetail.cancellationRoomIncidentId
                                ? 'Lý do hoàn tiền:'
                                : 'Lý do hủy khách gửi:'}
                            </strong> {selectedBookingDetail.cancellationReason}
                          </p>
                        )}
                        {selectedBookingDetail.cancellationRequestedByName && (
                          <p>
                            <strong>Người gửi yêu cầu:</strong>{' '}
                            {selectedBookingDetail.cancellationRequestedByName}
                          </p>
                        )}
                        {selectedBookingDetail.cancellationRequestedAt && (
                          <p className="text-slate-500">
                            Thời điểm gửi:{' '}
                            {new Date(selectedBookingDetail.cancellationRequestedAt).toLocaleString('vi-VN')}
                          </p>
                        )}
                      </div>
                    </div>
                    {selectedBookingDetail.cancellationRequestId && (() => {
                      const reqObj = buildReviewRequestFromBooking(selectedBookingDetail);
                      const canActDetail = canCurrentStaffReviewCancellation({
                        hotelId: selectedBookingDetail.hotelId,
                        handledBy: reqObj?.handledBy ?? selectedBookingDetail.handledBy,
                        activeDelegateId: reqObj?.activeDelegateId,
                      });
                      const ownerLabel =
                        reqObj?.activeDelegateName ||
                        reqObj?.handledByName ||
                        selectedBookingDetail.handledByName ||
                        'lễ tân phụ trách';
                      return (
                        <div className="shrink-0 flex items-center gap-2">
                          {!selectedBookingDetail.cancellationRoomIncidentId && (
                            <Button
                              size="sm"
                              variant="success"
                              disabled={!canActDetail}
                              title={
                                canActDetail
                                  ? undefined
                                  : `Chỉ ${ownerLabel} (người phụ trách phục vụ hóa đơn này) hoặc Quản lý khách sạn mới có quyền xác nhận hủy.`
                              }
                              leftIcon={<Check className="h-3.5 w-3.5" />}
                              onClick={() => {
                                if (reqObj && canActDetail) handleOpenReviewModal(reqObj, 'APPROVE');
                              }}
                            >
                              {isBookingUnpaid(selectedBookingDetail)
                                ? 'Xác nhận cho hủy'
                                : 'Chấp nhận hủy đơn'}
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={!canActDetail}
                            title={
                              canActDetail
                                ? undefined
                                : `Chỉ ${ownerLabel} hoặc Quản lý khách sạn mới có quyền từ chối hủy.`
                            }
                            leftIcon={<Ban className="h-3.5 w-3.5" />}
                            onClick={() => {
                              if (reqObj && canActDetail) handleOpenReviewModal(reqObj, 'REJECT');
                            }}
                          >
                            {selectedBookingDetail.cancellationRoomIncidentId
                              ? 'Rút yêu cầu hoàn tiền'
                              : 'Từ chối hủy'}
                          </Button>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}

            <TicketCancellationList
              items={selectedBookingDetail.ticketCancellations}
              className="text-slate-700 dark:text-slate-300"
            />

            {selectedBookingDetail.status === 'CANCELLED' && (
              <div className="rounded-xl border border-slate-300 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60 space-y-2.5 tabular-nums">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 text-xs sm:text-sm">
                    <Ban className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span>Thông tin đối chiếu hóa đơn Đã hủy bỏ</span>
                  </h4>
                  <Badge variant="success" size="sm">
                    Đã trả phòng về vị trí trống & khôi phục dịch vụ
                  </Badge>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 dark:text-slate-300">
                  {selectedBookingDetail.cancellationReason && (
                    <p className="sm:col-span-2">
                      <strong>Lý do hủy đơn:</strong> {selectedBookingDetail.cancellationReason}
                    </p>
                  )}
                  {selectedBookingDetail.cancellationRequestedByName && (
                    <p>
                      <strong>Người yêu cầu hủy:</strong>{' '}
                      {selectedBookingDetail.cancellationRequestedByName}
                    </p>
                  )}
                  {selectedBookingDetail.cancellationReviewedByName && (
                    <p>
                      <strong>Nhân sự xác nhận hủy:</strong>{' '}
                      {selectedBookingDetail.cancellationReviewedByName}
                    </p>
                  )}
                  {(selectedBookingDetail.cancellationReviewedAt ||
                    selectedBookingDetail.cancelledAt) && (
                    <p>
                      <strong>Thời điểm hủy bỏ:</strong>{' '}
                      {new Date(
                        (selectedBookingDetail.cancellationReviewedAt ||
                          selectedBookingDetail.cancelledAt) as string,
                      ).toLocaleString('vi-VN')}
                    </p>
                  )}
                  <p>
                    <strong>Số tiền hoàn / đối soát:</strong>{' '}
                    {(() => {
                      const refund = summarizeBookingRefund(selectedBookingDetail);
                      if (refund.amount <= 0) return '0 ₫ (Đơn chưa thanh toán)';
                      return `${formatCurrency(refund.amount)} (${refund.received ? 'tiền đã về khách' : 'đang hoàn, tiền chưa về khách'})`;
                    })()}
                  </p>
                  {selectedBookingDetail.cancellationReviewNote && (
                    <p className="sm:col-span-2">
                      <strong>Ghi chú lễ tân / quản lý:</strong>{' '}
                      {selectedBookingDetail.cancellationReviewNote}
                    </p>
                  )}
                </div>
                {selectedBookingDetail.serviceSnapshots &&
                  selectedBookingDetail.serviceSnapshots.length > 0 && (
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300">
                      <p className="font-semibold mb-1">
                        Dịch vụ trong hóa đơn đã hoàn trả nguyên trạng ({selectedBookingDetail.serviceSnapshots.length} mục):
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedBookingDetail.serviceSnapshots.map((sn) => (
                          <span
                            key={sn.id}
                            className="inline-flex items-center gap-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-0.5"
                          >
                            <span>{sn.serviceName}</span>
                            {Number(sn.quantity || 0) > 0 && <span>×{sn.quantity}</span>}
                            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                              (Đã hoàn trả)
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
              </div>
            )}

            {/* Grid 2 cột: Khách hàng & Cơ sở lưu trú */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 space-y-2.5">
                <h4 className="font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 text-xs">
                  <User className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                  <span>Thông tin khách đặt phòng</span>
                </h4>
                <div>
                  <p className="font-bold text-sm text-slate-900 dark:text-slate-100">
                    {selectedBookingDetail.contactName}
                  </p>
                  <p className="text-slate-600 dark:text-slate-400 flex items-center gap-1 mt-1 tabular-nums">
                    <Phone className="h-3 w-3" />
                    <span>{selectedBookingDetail.contactPhone}</span>
                  </p>
                  <p className="text-slate-600 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                    <Mail className="h-3 w-3" />
                    <span>{selectedBookingDetail.contactEmail}</span>
                  </p>
                </div>

                {selectedBookingDetail.specialRequest && (
                  <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1">
                      <FileText className="h-3 w-3" />
                      <span>Yêu cầu đặc biệt:</span>
                    </span>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                      &ldquo;{selectedBookingDetail.specialRequest}&rdquo;
                    </p>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 space-y-2.5 tabular-nums">
                <h4 className="font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5 text-xs">
                  <Building2 className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                  <span>Cơ sở lưu trú & Hạng phòng</span>
                </h4>
                <div>
                  <p className="font-bold text-sm text-slate-900 dark:text-slate-100">
                    {selectedBookingDetail.hotelName || 'Khách sạn liên kết'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {selectedBookingDetail.hotelAddress}
                  </p>
                  <p className="font-semibold text-brand-700 dark:text-brand-300 mt-1 flex items-center gap-1">
                    <BedDouble className="h-3.5 w-3.5" />
                    <span>{selectedBookingDetail.roomName || 'Phòng tiêu chuẩn'}</span>
                  </p>
                  <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                    Quy mô: {selectedBookingDetail.requestedRoomCount} phòng ·{' '}
                    {describeGuests(
                      selectedBookingDetail.totalGuests,
                      selectedBookingDetail.extraGuestInvoices,
                    )}
                  </p>
                  <p className="text-slate-600 dark:text-slate-400 mt-0.5 font-medium inline-flex items-center gap-1 flex-wrap">
                    <span>Nhận: {new Date(selectedBookingDetail.checkInAt).toLocaleDateString('vi-VN')}</span>
                    <ArrowRight className="h-3 w-3 text-slate-400" />
                    <span>Trả: {new Date(selectedBookingDetail.checkOutAt).toLocaleDateString('vi-VN')}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Nhân sự phụ trách */}
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h4 className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 text-xs">
                  <UserCheck className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                  <span>Nhân sự phụ trách phục vụ / lễ tân</span>
                </h4>
                <Badge variant={selectedBookingDetail.assignmentType === 'AUTO' ? 'info' : 'success'}>
                  {selectedBookingDetail.assignmentType === 'AUTO'
                    ? 'Tự động điều phối'
                    : 'Chỉ định thủ công'}
                </Badge>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div>
                  <p className="font-bold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <User className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                    <span>{selectedBookingDetail.handledByName || 'Chưa có nhân viên phụ trách'}</span>
                  </p>
                  {selectedBookingDetail.handledByEmail && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Email: {selectedBookingDetail.handledByEmail}
                    </p>
                  )}
                  {selectedBookingDetail.assignmentNote && (
                    <p className="text-xs text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 mt-2 flex items-start gap-1.5">
                      <Lightbulb className="h-3.5 w-3.5 shrink-0 mt-0.5 text-brand-600 dark:text-brand-400" />
                      <span>{selectedBookingDetail.assignmentNote}</span>
                    </p>
                  )}
                </div>

                <div className="shrink-0 flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<History className="h-3.5 w-3.5" />}
                    onClick={() => handleOpenAssignmentHistory(selectedBookingDetail)}
                  >
                    Lịch sử phân công
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<Clock className="h-3.5 w-3.5" />}
                    disabled={
                      selectedBookingDetail.status === 'COMPLETED' ||
                      selectedBookingDetail.status === 'CANCELLED' ||
                      selectedBookingDetail.status === 'REJECTED' ||
                      selectedBookingDetail.status === 'CLOSED_NO_SHOW'
                    }
                    onClick={() => handleOpenCoverageModal(selectedBookingDetail, 'TEMPORARY')}
                  >
                    Hỗ trợ tạm thời
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<UserCheck className="h-3.5 w-3.5" />}
                    disabled={
                      selectedBookingDetail.status === 'COMPLETED' ||
                      selectedBookingDetail.status === 'CANCELLED' ||
                      selectedBookingDetail.status === 'REJECTED' ||
                      selectedBookingDetail.status === 'CLOSED_NO_SHOW'
                    }
                    onClick={() => handleOpenCoverageModal(selectedBookingDetail, 'PERMANENT')}
                  >
                    Chuyển giao chính
                  </Button>
                </div>
              </div>

              {selectedBookingDetail.status === 'CHECKED_IN' && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Khách đang lưu trú: Có thể cấp hỗ trợ tạm thời hoặc chuyển giao hoàn toàn mà vẫn bảo lưu
                    KPI các thao tác trước đó.
                  </span>
                </p>
              )}

              {selectedBookingDetail.requestedRoomCount > 1 && (
                <LargeOrderSupportPanel
                  key={selectedBookingDetail.id}
                  bookingId={String(selectedBookingDetail.id)}
                  refreshKey={`${selectedBookingDetail.status}:${selectedBookingDetail.handledBy}:${(
                    selectedBookingDetail.orderTickets || []
                  )
                    .map((t) => t.ticketStatus)
                    .join(',')}`}
                  onChanged={fetchBookings}
                />
              )}
            </div>

            {/* Hộp Trao Đổi & Hỗ Trợ Khách Hàng */}
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/30 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 text-xs">
                  <Mail className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                  <span>Hộp trao đổi & Hỗ trợ khách hàng</span>
                </h4>
                <button
                  type="button"
                  onClick={() => fetchBookingMessages(selectedBookingDetail.id)}
                  className="text-xs font-semibold text-brand-700 dark:text-brand-300 hover:underline cursor-pointer"
                >
                  Làm mới hội thoại
                </button>
              </div>

              <div className="max-h-44 overflow-y-auto space-y-2 rounded-lg bg-white dark:bg-slate-900 p-3 border border-slate-200 dark:border-slate-800">
                {loadingMessages ? (
                  <div className="space-y-2 py-1">
                    <div className="h-10 w-3/4 rounded-lg ops-skeleton" />
                    <div className="h-10 w-2/3 ml-auto rounded-lg ops-skeleton" />
                  </div>
                ) : guestMessages.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-3">
                    Chưa có tin nhắn trao đổi nào từ khách hàng trên đơn đặt phòng này.
                  </p>
                ) : (
                  guestMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`p-2.5 rounded-lg text-xs ${
                        msg.senderRole === 'EMPLOYEE'
                          ? 'bg-brand-50/70 border border-brand-200 ml-6 dark:bg-brand-950/40 dark:border-brand-800/60'
                          : 'bg-slate-100 border border-slate-200 mr-6 dark:bg-slate-800 dark:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1 tabular-nums">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {msg.senderRole === 'EMPLOYEE'
                            ? `Lễ tân / Khách sạn (#${msg.senderUserId})`
                            : 'Khách hàng'}
                        </span>
                        <span>{new Date(msg.sentAt).toLocaleString('vi-VN')}</span>
                      </div>
                      <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap">{msg.body}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <select
                  value={selectedReplyTaskId}
                  onChange={(e) => setSelectedReplyTaskId(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">Tin nhắn chung</option>
                  {bookingTasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      Phiếu #{t.id}: {t.title || t.type} {t.firstResponseAt ? '(Đã phản hồi)' : '(Chờ phản hồi)'}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder="Nhập phản hồi hỗ trợ cho khách hàng..."
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <Button
                  size="sm"
                  variant="primary"
                  isLoading={sendingReply}
                  disabled={sendingReply || !replyBody.trim()}
                  onClick={() => handleSendStaffReply(selectedBookingDetail.id)}
                >
                  Gửi phản hồi
                </Button>
              </div>
            </div>

            {/* Sổ quyền lợi khuyến mãi */}
            <BookingBenefitPanel bookingId={selectedBookingDetail.id} mode="STAFF" />

            {/* Hiện diện thực tế & Vòng đời lưu trú */}
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h4 className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 text-xs">
                  <Clock className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                  <span>Hiện diện thực tế & Vòng đời lưu trú</span>
                </h4>
                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<History className="h-3.5 w-3.5" />}
                    onClick={() =>
                      handleOpenPresenceTimeline(
                        selectedBookingDetail.id,
                        selectedBookingDetail.bookingCode,
                      )
                    }
                  >
                    Dòng thời gian hiện diện
                  </Button>
                  {(() => {
                    const detailWin = evaluateClientArrivalWindow(
                      selectedBookingDetail,
                      new Date(nowMs),
                    );
                    if (detailWin.canReleaseToVacant) {
                      return (
                        <Button
                          size="sm"
                          variant="danger"
                          leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
                          onClick={() => handleOpenExpiredReleaseModal(selectedBookingDetail)}
                        >
                          Check-out hoàn trả phòng về trống (Quá 12:30)
                        </Button>
                      );
                    }
                    if (detailWin.canLateCheckIn) {
                      return (
                        <>
                          <Button
                            size="sm"
                            variant="warning"
                            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                            onClick={() =>
                              selectedBookingDetail.requestedRoomCount > 1
                                ? handleOpenBatchCheckIn(selectedBookingDetail)
                                : handleOpenLateCheckIn(selectedBookingDetail)
                            }
                          >
                            {selectedBookingDetail.requestedRoomCount > 1
                              ? `Check-in đoàn trễ (${selectedBookingDetail.requestedRoomCount} phòng)`
                              : 'Check-in trễ / Nhận phòng muộn'}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={<ShieldAlert className="h-3.5 w-3.5 text-amber-600" />}
                            onClick={() => handleOpenRoomIncidentModal(selectedBookingDetail)}
                          >
                            Báo sự cố phòng / Đổi phòng cùng hạng
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={<BellRing className="h-3.5 w-3.5" />}
                            onClick={() => handleOpenStaffLateNoticeModal(selectedBookingDetail)}
                          >
                            Ghi nhận hẹn tới trễ
                          </Button>
                        </>
                      );
                    }
                    if (detailWin.canStandardCheckIn) {
                      return (
                        <>
                          {detailWin.isBeforeCheckInTime ? (
                            <Button
                              size="sm"
                              variant="primary"
                              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                              onClick={() => handleOpenEarlyCheckInModal(selectedBookingDetail)}
                            >
                              Check-in sớm (Kiểm tra 50p vệ sinh)
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="primary"
                              leftIcon={<LogIn className="h-3.5 w-3.5" />}
                              onClick={() =>
                                selectedBookingDetail.requestedRoomCount > 1
                                  ? handleOpenBatchCheckIn(selectedBookingDetail)
                                  : handleOpenLateCheckIn(selectedBookingDetail)
                              }
                            >
                              Nhận phòng tại quầy
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={<ShieldAlert className="h-3.5 w-3.5 text-amber-600" />}
                            onClick={() => handleOpenRoomIncidentModal(selectedBookingDetail)}
                          >
                            Báo sự cố phòng / Đổi phòng cùng hạng
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            leftIcon={<BellRing className="h-3.5 w-3.5" />}
                            onClick={() => handleOpenStaffLateNoticeModal(selectedBookingDetail)}
                          >
                            Ghi nhận hẹn tới trễ
                          </Button>
                        </>
                      );
                    }
                    return null;
                  })()}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs tabular-nums">
                <div className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 text-[11px] block">
                    Nhận phòng thực tế
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5 block">
                    {selectedBookingDetail.actualCheckInAt
                      ? new Date(selectedBookingDetail.actualCheckInAt).toLocaleString('vi-VN')
                      : 'Chưa nhận phòng'}
                  </span>
                  {selectedBookingDetail.lateCheckInRecoveredAt && (
                    <span className="text-[11px] block font-semibold text-brand-600 dark:text-brand-400 mt-0.5">
                      Khôi phục sau vắng mặt
                    </span>
                  )}
                </div>

                <div className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 text-[11px] block">
                    Trả phòng thực tế
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5 block">
                    {selectedBookingDetail.actualCheckOutAt
                      ? new Date(selectedBookingDetail.actualCheckOutAt).toLocaleString('vi-VN')
                      : 'Chưa trả phòng'}
                  </span>
                </div>

                <div className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 text-[11px] block">
                    Trạng thái vắng mặt
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5 block">
                    {selectedBookingDetail.noShowAt
                      ? `Ghi nhận lúc ${new Date(selectedBookingDetail.noShowAt).toLocaleTimeString('vi-VN')}`
                      : 'Không phát sinh'}
                  </span>
                  {selectedBookingDetail.noShowClosedAt && (
                    <span className="text-[11px] block text-slate-500 mt-0.5">
                      Đóng kỳ ngày {new Date(selectedBookingDetail.noShowClosedAt).toLocaleDateString('vi-VN')}
                    </span>
                  )}
                </div>
              </div>

              {selectedBookingDetail.lateArrivalExpectedAt && (
                <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200 border border-amber-200 dark:border-amber-800/60 flex items-start gap-2 tabular-nums">
                  <BellRing className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <div>
                    <span className="font-semibold">Khách đã báo dự kiến đến muộn: </span>
                    <span>
                      {new Date(selectedBookingDetail.lateArrivalExpectedAt).toLocaleString('vi-VN')}
                    </span>
                    {selectedBookingDetail.lateArrivalNote && (
                      <p className="mt-0.5 text-slate-700 dark:text-slate-300">
                        Lý do: {selectedBookingDetail.lateArrivalNote}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Tổng tiền, Dịch vụ trả phí mua kèm lúc đặt phòng & Hóa đơn dịch vụ mua thêm trong kỳ lưu trú */}
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 space-y-3">
              <div className="flex items-center justify-between font-semibold">
                <span className="text-slate-600 dark:text-slate-300">
                  Tổng giá trị hóa đơn đặt thuê phòng:
                </span>
                <span className="text-base font-bold font-mono tabular-nums text-brand-700 dark:text-brand-300">
                  {formatCurrency(Number(selectedBookingDetail.estimatedTotal))}
                </span>
              </div>

              {/* NGỮ CẢNH 2 (TÁCH RIÊNG): DỊCH VỤ TRẢ PHÍ MUA KÈM NGAY LÚC ĐẶT THUÊ PHÒNG BAN ĐẦU */}
              {Array.isArray(selectedBookingDetail.bundledPaidServices) &&
                selectedBookingDetail.bundledPaidServices.length > 0 && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2.5">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <h5 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                          <Sparkles className="h-4 w-4 text-amber-500" />
                          <span>
                            Dịch vụ trả phí mua kèm lúc đặt thuê phòng (
                            {selectedBookingDetail.bundledPaidServices.length})
                          </span>
                        </h5>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {selectedBookingDetail.status === 'CHECKED_IN'
                            ? 'Phòng đã Check-in: Sau khi hỏi khách đồng ý dùng dịch vụ, lễ tân bấm "Xác nhận sẵn sàng phục vụ".'
                            : selectedBookingDetail.status === 'CANCELLED'
                              ? 'Đơn đặt phòng đã hủy bỏ — Dịch vụ đi kèm đã được hoàn trả nguyên trạng.'
                              : 'Chưa thực hiện thủ tục Check-in nhận phòng: Giữ nguyên trạng thái "Đã thanh toán" cho tới khi khách Check-in lấy chìa khóa phòng.'}
                        </p>
                      </div>

                      {selectedBookingDetail.status === 'CHECKED_IN' &&
                        selectedBookingDetail.bundledPaidServices.filter(
                          (s) => s.canConfirmReadyToServe,
                        ).length > 1 && (
                          <Button
                            size="sm"
                            variant="success"
                            leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
                            onClick={async () => {
                              try {
                                await prebookedBundledServicesApi.confirmAllReady(
                                  selectedBookingDetail.id,
                                  'Lễ tân đã trực tiếp hỏi khách sau Check-in và xác nhận toàn bộ dịch vụ mua kèm sẵn sàng phục vụ',
                                );
                                await Promise.all([
                                  handleOpenDetail(selectedBookingDetail.id),
                                  fetchBookings(),
                                ]);
                              } catch (err: unknown) {
                                alert(
                                  extractErrorMessage(
                                    err,
                                    'Không thể xác nhận sẵn sàng phục vụ cho dịch vụ mua kèm.',
                                  ),
                                );
                              }
                            }}
                          >
                            Xác nhận tất cả sẵn sàng phục vụ
                          </Button>
                        )}
                    </div>

                    <div className="grid grid-cols-1 gap-2">
                      {selectedBookingDetail.bundledPaidServices.map(
                        (bs: BundledPaidServiceItem) => (
                          <div
                            key={`detail-bs-${bs.snapshotId}`}
                            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs tabular-nums"
                          >
                            <div className="space-y-0.5">
                              <div className="font-bold text-slate-900 dark:text-slate-100">
                                {bs.serviceName} × {bs.paidQuantity} {bs.unit}
                                <span className="ml-2 font-mono text-brand-700 dark:text-brand-300">
                                  ({formatCurrency(bs.netPaidAmount)})
                                </span>
                                {bs.discountAmount > 0 && (
                                  <span className="ml-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                                    (-{formatCurrency(bs.discountAmount)} KM)
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {bs.phaseNoteVi}
                                {bs.confirmedAt && (
                                  <span className="ml-1">
                                    ({new Date(bs.confirmedAt).toLocaleString('vi-VN')})
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 flex-wrap">
                              {bs.fulfillmentStatus === 'READY_TO_SERVE' ? (
                                <Badge variant="success" size="sm" dot>
                                  Sẵn sàng phục vụ
                                </Badge>
                              ) : bs.fulfillmentStatus === 'PAID' ? (
                                <Badge variant="info" size="sm" dot>
                                  Đã thanh toán
                                </Badge>
                              ) : bs.fulfillmentStatus === 'CANCELLED' ? (
                                <Badge variant="danger" size="sm" dot>
                                  Đã hủy bỏ
                                </Badge>
                              ) : (
                                <Badge variant="warning" size="sm">
                                  Chờ thanh toán
                                </Badge>
                              )}

                              {bs.canConfirmReadyToServe && (
                                <Button
                                  size="sm"
                                  variant="success"
                                  leftIcon={<Check className="h-3.5 w-3.5" />}
                                  onClick={async () => {
                                    try {
                                      await prebookedBundledServicesApi.confirmSingleReady(
                                        selectedBookingDetail.id,
                                        bs.snapshotId,
                                        'Lễ tân đã hỏi khách sau Check-in và xác nhận sẵn sàng phục vụ dịch vụ mua kèm',
                                      );
                                      await Promise.all([
                                        handleOpenDetail(selectedBookingDetail.id),
                                        fetchBookings(),
                                      ]);
                                    } catch (err: unknown) {
                                      alert(
                                        extractErrorMessage(
                                          err,
                                          'Không thể xác nhận sẵn sàng phục vụ.',
                                        ),
                                      );
                                    }
                                  }}
                                >
                                  Xác nhận sẵn sàng phục vụ
                                </Button>
                              )}
                            </div>
                          </div>
                        ),
                      )}
                    </div>
                  </div>
                )}

              {selectedBookingDetail.status === 'CHECKED_IN' && (
                <InStayExtraGuest
                  key={selectedBookingDetail.id}
                  bookingId={String(selectedBookingDetail.id)}
                  hotelId={String(selectedBookingDetail.hotelId)}
                  onChanged={() => {
                    void handleOpenDetail(selectedBookingDetail.id);
                    void fetchBookings();
                  }}
                />
              )}

              {(selectedBookingDetail.extraGuestInvoices?.length ?? 0) > 0 && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-700">
                  <ExtraGuestInvoiceList
                    invoices={selectedBookingDetail.extraGuestInvoices}
                    viewer="staff"
                    onChanged={() => {
                      void handleOpenDetail(selectedBookingDetail.id);
                      void fetchBookings();
                    }}
                  />
                </div>
              )}

              {Array.isArray(selectedBookingDetail.inStayServiceInvoices) &&
                selectedBookingDetail.inStayServiceInvoices.length > 0 && (
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2.5">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h5 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        <ShoppingBag className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                        <span>
                          Hóa đơn đặt mua dịch vụ phòng cùng đợt lưu trú (
                          {selectedBookingDetail.inStayServiceInvoices.length})
                        </span>
                      </h5>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5">
                      {selectedBookingDetail.inStayServiceInvoices.map(
                        (svcInv: InStayServiceInvoiceItem) => {
                          const canConfirmSvc =
                            svcInv.paymentStatus === 'PAID' &&
                            svcInv.orderStatus ===
                              'AWAITING_RECEPTION_CONFIRMATION';
                          const canCancelSvc =
                            svcInv.orderStatus !== 'CANCELLED';

                          return (
                            <div
                              key={svcInv.id}
                              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 space-y-2 text-xs tabular-nums"
                            >
                              <div className="flex items-start justify-between gap-2 flex-wrap">
                                <div>
                                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                                    #{svcInv.invoiceCode}
                                  </span>
                                  <span className="ml-2 text-slate-500">
                                    {svcInv.roomNumber
                                      ? `Phòng ${svcInv.roomNumber} (${svcInv.roomTypeName})`
                                      : svcInv.roomTypeName}
                                  </span>
                                  {svcInv.vnpTransactionNo && (
                                    <span className="ml-2 inline-flex items-center gap-1 font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                                      <CreditCard className="h-3 w-3" />
                                      VNPay #{svcInv.vnpTransactionNo}
                                    </span>
                                  )}
                                </div>

                                {svcInv.orderStatus === 'READY_TO_SERVE' ? (
                                  <Badge variant="success" size="sm" dot>
                                    Sẵn sàng phục vụ
                                  </Badge>
                                ) : svcInv.orderStatus ===
                                  'AWAITING_RECEPTION_CONFIRMATION' ? (
                                  <Badge variant="warning" size="sm" dot>
                                    Đã TT • Chờ lễ tân xác nhận
                                  </Badge>
                                ) : svcInv.orderStatus === 'CANCELLED' ? (
                                  <Badge variant="danger" size="sm" dot>
                                    {svcInv.paymentStatus === 'REFUNDED'
                                      ? `Đã hủy & Hoàn ${formatCurrency(svcInv.refundAmount)}`
                                      : 'Đã hủy bỏ (0 ₫)'}
                                  </Badge>
                                ) : (
                                  <Badge variant="info" size="sm">
                                    Chờ khách thanh toán VNPay
                                  </Badge>
                                )}
                              </div>

                              <div className="text-slate-700 dark:text-slate-300">
                                {svcInv.items
                                  .map(
                                    (it) =>
                                      `${it.serviceName} ×${it.requestedQuantity} ${it.unit}${
                                        it.directDiscountAmount > 0
                                          ? ` (-${formatCurrency(it.directDiscountAmount)} KM)`
                                          : ''
                                      }`,
                                  )
                                  .join(' · ')}
                              </div>

                              <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-slate-800 flex-wrap gap-2">
                                <span className="font-bold text-slate-900 dark:text-slate-100">
                                  Thanh toán VNPay:{' '}
                                  {formatCurrency(svcInv.finalPayableAmount)}
                                </span>

                                <div className="flex items-center gap-1.5">
                                  {canConfirmSvc && (
                                    <Button
                                      size="sm"
                                      variant="success"
                                      leftIcon={<Check className="h-3.5 w-3.5" />}
                                      onClick={async () => {
                                        try {
                                          await inStayServiceOrdersApi.confirmServiceOrder(
                                            svcInv.id,
                                            'Lễ tân xác nhận dịch vụ sẵn sàng đáp ứng từ chi tiết đợt lưu trú',
                                          );
                                          await Promise.all([
                                            handleOpenDetail(
                                              selectedBookingDetail.id,
                                            ),
                                            fetchBookings(),
                                          ]);
                                        } catch (err: unknown) {
                                          alert(
                                            extractErrorMessage(
                                              err,
                                              'Không thể xác nhận đơn dịch vụ.',
                                            ),
                                          );
                                        }
                                      }}
                                    >
                                      Xác nhận sẵn sàng phục vụ
                                    </Button>
                                  )}
                                  {canCancelSvc && (
                                    <Button
                                      size="sm"
                                      variant="danger"
                                      leftIcon={<Ban className="h-3.5 w-3.5" />}
                                      onClick={async () => {
                                        const isPaid =
                                          svcInv.paymentStatus === 'PAID';
                                        if (
                                          !window.confirm(
                                            isPaid
                                              ? `Hủy hóa đơn dịch vụ #${svcInv.invoiceCode} và hoàn ${formatCurrency(svcInv.finalPayableAmount)} qua cổng VNPay?`
                                              : `Hủy hóa đơn dịch vụ chưa thanh toán #${svcInv.invoiceCode}?`,
                                          )
                                        )
                                          return;
                                        try {
                                          await inStayServiceOrdersApi.cancelServiceOrder(
                                            svcInv.id,
                                            isPaid
                                              ? 'Lễ tân / Quản lý hủy hóa đơn dịch vụ và hoàn tiền VNPay'
                                              : 'Hủy hóa đơn dịch vụ chưa thanh toán',
                                          );
                                          await Promise.all([
                                            handleOpenDetail(
                                              selectedBookingDetail.id,
                                            ),
                                            fetchBookings(),
                                          ]);
                                        } catch (err: unknown) {
                                          alert(
                                            extractErrorMessage(
                                              err,
                                              'Không thể hủy hóa đơn dịch vụ.',
                                            ),
                                          );
                                        }
                                      }}
                                    >
                                      {svcInv.paymentStatus === 'PAID'
                                        ? 'Hủy & Hoàn tiền'
                                        : 'Hủy đơn DV'}
                                    </Button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        },
                      )}
                    </div>
                  </div>
                )}
            </div>

            {/* Lịch sử trạng thái */}
            <div className="space-y-3 pt-1">
              <h4 className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 text-xs">
                <History className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                <span>Nhật ký thay đổi trạng thái đơn</span>
              </h4>

              {selectedBookingDetail.statusLogs && selectedBookingDetail.statusLogs.length > 0 ? (
                <div className="relative pl-6 space-y-3.5 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
                  {selectedBookingDetail.statusLogs.map((log) => (
                    <div key={log.id} className="relative">
                      <div className="absolute -left-[19px] top-1 h-3 w-3 rounded-full border-2 border-white bg-brand-600 dark:border-slate-900" />
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <div className="flex items-center gap-2">
                          <Badge size="sm" variant={STATUS_CONFIG[log.newStatus]?.variant || 'neutral'}>
                            {STATUS_CONFIG[log.newStatus]?.label ||
                              translateBookingStatusVi(log.newStatus)}
                          </Badge>
                          {log.oldStatus && (
                            <span className="text-[11px] text-slate-400">
                              (từ{' '}
                              {STATUS_CONFIG[log.oldStatus]?.label ||
                                translateBookingStatusVi(log.oldStatus)}
                              )
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {new Date(log.changedAt).toLocaleString('vi-VN')}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        Thực hiện bởi:{' '}
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {log.changedByName || 'Hệ thống'}
                        </span>
                      </p>
                      {log.note && (
                        <p className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/70 p-2 rounded-lg border border-slate-200 dark:border-slate-700 mt-1">
                          &ldquo;{log.note}&rdquo;
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-4 text-center text-xs text-slate-500 bg-slate-50 dark:bg-slate-800/40 rounded-xl">
                  Chưa có lịch sử thay đổi trạng thái nào được ghi nhận.
                </div>
              )}
            </div>

            {/* Quick Actions inside modal */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2">
              {(() => {
                const detailWin = evaluateClientArrivalWindow(
                  selectedBookingDetail,
                  new Date(nowMs),
                );
                const detailPaidCancelEval = evaluateClientPaidCancellationEligibility(
                  selectedBookingDetail,
                  new Date(nowMs),
                );

                if (detailWin.canReleaseToVacant) {
                  return (
                    <Button
                      size="sm"
                      variant="danger"
                      leftIcon={<CheckCheck className="h-3.5 w-3.5" />}
                      onClick={() => handleOpenExpiredReleaseModal(selectedBookingDetail)}
                    >
                      Check-out thu hồi & Hoàn trả phòng về trạng thái trống
                    </Button>
                  );
                }

                return (
                  <>
                    {selectedBookingDetail.status === 'PENDING' && (
                      <>
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => {
                            setIsDetailModalOpen(false);
                            openStatusChangeDialog(selectedBookingDetail, 'CONFIRMED', 'Xác nhận');
                          }}
                        >
                          Xác nhận đơn
                        </Button>
                        {detailWin.canLateCheckIn && (
                          <Button
                            size="sm"
                            variant="warning"
                            onClick={() =>
                              selectedBookingDetail.requestedRoomCount > 1
                                ? handleOpenBatchCheckIn(selectedBookingDetail)
                                : handleOpenLateCheckIn(selectedBookingDetail)
                            }
                          >
                            Check-in trễ / Nhận phòng muộn
                          </Button>
                        )}
                        {selectedBookingDetail.cancellationStatus !== 'PENDING' && (
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={!detailPaidCancelEval.canCancelPaidOrder}
                            title={detailPaidCancelEval.reasonMessage || undefined}
                            onClick={() => {
                              setIsDetailModalOpen(false);
                              handleOpenPaidCancellationModal(selectedBookingDetail);
                            }}
                          >
                            {detailPaidCancelEval.canCancelPaidOrder
                              ? 'Yêu cầu hủy & hoàn tiền'
                              : detailPaidCancelEval.shortLockBadge || 'Đã khóa hủy đơn'}
                          </Button>
                        )}
                      </>
                    )}

                    {selectedBookingDetail.status === 'CONFIRMED' && (
                      <>
                        {detailWin.canLateCheckIn ? (
                          <>
                            <Button
                              size="sm"
                              variant="warning"
                              onClick={() =>
                                selectedBookingDetail.requestedRoomCount > 1
                                  ? handleOpenBatchCheckIn(selectedBookingDetail)
                                  : handleOpenLateCheckIn(selectedBookingDetail)
                              }
                            >
                              {selectedBookingDetail.requestedRoomCount > 1
                                ? `Check-in đoàn trễ (${selectedBookingDetail.requestedRoomCount} phòng)`
                                : 'Check-in trễ / Nhận phòng muộn'}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleOpenBatchCheckIn(selectedBookingDetail)}
                            >
                              Xếp buồng & Check-in đoàn
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => {
                                handleOpenBatchCheckIn(selectedBookingDetail);
                              }}
                            >
                              Check-in đoàn / Nhận phòng tại quầy
                            </Button>
                            {selectedBookingDetail.cancellationStatus !== 'PENDING' && (
                              <Button
                                size="sm"
                                variant="danger"
                                disabled={!detailPaidCancelEval.canCancelPaidOrder}
                                title={detailPaidCancelEval.reasonMessage || undefined}
                                onClick={() => {
                                  setIsDetailModalOpen(false);
                                  handleOpenPaidCancellationModal(selectedBookingDetail);
                                }}
                              >
                                {detailPaidCancelEval.canCancelPaidOrder
                                  ? 'Yêu cầu hủy & hoàn tiền'
                                  : detailPaidCancelEval.shortLockBadge || 'Đã khóa hủy đơn'}
                              </Button>
                            )}
                          </>
                        )}
                      </>
                    )}

                    {selectedBookingDetail.status === 'NO_SHOW' && detailWin.canLateCheckIn && (
                      <Button
                        size="sm"
                        variant="warning"
                        onClick={() =>
                          selectedBookingDetail.requestedRoomCount > 1
                            ? handleOpenBatchCheckIn(selectedBookingDetail)
                            : handleOpenLateCheckIn(selectedBookingDetail)
                        }
                      >
                        Khôi phục & Nhận phòng muộn
                      </Button>
                    )}
                  </>
                );
              })()}

              {selectedBookingDetail.ticketSummary &&
                selectedBookingDetail.ticketSummary.waitingCleaningCount > 0 && (
                  <Button
                    size="sm"
                    variant="warning"
                    onClick={() => {
                      handleOpenBatchCheckIn(selectedBookingDetail);
                    }}
                  >
                    Giao tiếp {selectedBookingDetail.ticketSummary.waitingCleaningCount} phòng chờ dọn (50p)
                  </Button>
                )}

              {selectedBookingDetail.status === 'CHECKED_IN' && (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    setIsDetailModalOpen(false);
                    openStatusChangeDialog(
                      selectedBookingDetail,
                      'COMPLETED',
                      'Hoàn thành / Trả phòng',
                    );
                  }}
                >
                  Làm thủ tục trả phòng
                </Button>
              )}

              <Button size="sm" variant="outline" onClick={() => setIsDetailModalOpen(false)}>
                Đóng
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* ======================================================== */}
      {/* MODAL 2: XÁC NHẬN CẬP NHẬT TRẠNG THÁI */}
      {/* ======================================================== */}
      <Modal
        isOpen={statusActionModal.isOpen}
        onClose={() =>
          !statusActionModal.submitting &&
          setStatusActionModal((prev) => ({ ...prev, isOpen: false }))
        }
        title={`Cập Nhật Trạng Thái · ${statusActionModal.statusLabel}`}
        subtitle={`Đơn đặt phòng: ${statusActionModal.booking?.bookingCode}`}
        maxWidth="md"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-700 dark:text-slate-300">
            Bạn đang chuyển trạng thái đơn hàng{' '}
            <strong className="font-mono text-brand-700 dark:text-brand-300">
              {statusActionModal.booking?.bookingCode}
            </strong>{' '}
            sang{' '}
            <Badge size="sm" variant={STATUS_CONFIG[statusActionModal.nextStatus]?.variant || 'neutral'}>
              {statusActionModal.statusLabel}
            </Badge>
            .
          </p>

          {statusActionModal.nextStatus === 'CHECKED_IN' && (
            <ArrivedGuestsSection guests={arrivingGuests} disabled={statusActionModal.submitting} />
          )}

          {statusActionModal.nextStatus === 'COMPLETED' && statusActionModal.booking && (
            <p className="rounded-xl border border-slate-200 p-3.5 tabular-nums text-slate-700 dark:border-slate-800 dark:text-slate-300">
              Trả phòng lần này:{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {statusActionModal.booking.ticketSummary?.inHouseGuestCount ??
                  statusActionModal.booking.totalGuests}{' '}
                khách rời đi
              </strong>
              {statusActionModal.booking.ticketSummary &&
                `, trả ${statusActionModal.booking.ticketSummary.checkedInCount} phòng`}
            </p>
          )}

          {statusActionModal.nextStatus === 'COMPLETED' && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Mã biên lai thu tiền dịch vụ phát sinh tại quầy (nếu có)
                </label>
                <input
                  type="text"
                  value={statusActionModal.servicePaymentReceiptRef || ''}
                  onChange={(e) =>
                    setStatusActionModal((prev) => ({
                      ...prev,
                      servicePaymentReceiptRef: e.target.value,
                    }))
                  }
                  placeholder="Nhập mã phiếu thu/biên lai nếu khách có thanh toán dịch vụ tại quầy..."
                  className={`${controlClass} font-mono`}
                />
              </div>
              <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(statusActionModal.acknowledgeServiceReceivables)}
                  onChange={(e) =>
                    setStatusActionModal((prev) => ({
                      ...prev,
                      acknowledgeServiceReceivables: e.target.checked,
                    }))
                  }
                  className="mt-0.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                <span>
                  Dành cho quản lý: Phê duyệt ghi nhận công nợ dịch vụ mở để theo dõi thu sau nếu khách chưa
                  thanh toán dứt điểm tại quầy.
                </span>
              </label>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Ghi chú / Lý do vận hành
            </label>
            <textarea
              rows={3}
              value={statusActionModal.note}
              onChange={(e) =>
                setStatusActionModal((prev) => ({ ...prev, note: e.target.value }))
              }
              placeholder="Ví dụ: Đã kiểm tra phòng và hoàn tất đối soát hóa đơn..."
              className={controlClass}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              size="sm"
              disabled={statusActionModal.submitting}
              onClick={() => setStatusActionModal((prev) => ({ ...prev, isOpen: false }))}
            >
              Hủy
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={statusActionModal.submitting}
              disabled={
                statusActionModal.nextStatus === 'CHECKED_IN' &&
                (arrivingGuests.status === 'loading' || arrivingGuests.isInvalid)
              }
              onClick={handleConfirmStatusChange}
            >
              Xác nhận thay đổi
            </Button>
          </div>
        </div>
      </Modal>

      {/* ======================================================== */}
      {/* MODAL 3: PHÂN CÔNG LẠI NHÂN VIÊN PHỤ TRÁCH */}
      {/* ======================================================== */}
      <Modal
        isOpen={reassignModal.isOpen}
        onClose={() =>
          !reassignModal.submitting && setReassignModal((prev) => ({ ...prev, isOpen: false }))
        }
        title="Phân Công Lại Nhân Viên Phụ Trách Đơn"
        subtitle={`Đơn đặt phòng: ${reassignModal.booking?.bookingCode}`}
        maxWidth="2xl"
      >
        <div className="space-y-4 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-slate-700 dark:text-slate-300">
                Cơ sở:{' '}
                <span className="font-bold text-slate-900 dark:text-slate-100">
                  {reassignModal.booking?.hotelName}
                </span>
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Khách đặt:{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {reassignModal.booking?.contactName}
                </span>{' '}
                · Phòng:{' '}
                <span className="font-semibold text-brand-700 dark:text-brand-300">
                  {reassignModal.roomInfo?.name || 'Phòng đặt'}
                </span>
              </p>
            </div>
            {reassignModal.roomInfo && (
              <Badge variant={reassignModal.roomInfo.isVip ? 'brand' : 'neutral'}>
                {reassignModal.roomInfo.isVip ? (
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-3 w-3 fill-current" />
                    <span>Phân hạng VIP</span>
                  </span>
                ) : (
                  'Phân hạng Tiêu chuẩn'
                )}
              </Badge>
            )}
          </div>

          {!reassignModal.canReassign && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <div>
                <p className="font-bold">Không thể điều chỉnh phân công theo chế độ này</p>
                <p className="text-[11px] mt-0.5">
                  Vui lòng sử dụng chế độ Ủy quyền tạm thời hoặc Chuyển giao chính ở thanh công cụ bên dưới.
                </p>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Chọn nhân viên lễ tân / phục vụ mới:
            </label>

            {reassignModal.loading ? (
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div key={idx} className="h-14 w-full rounded-xl ops-skeleton" />
                ))}
              </div>
            ) : reassignModal.availableStaff.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500 bg-slate-50 dark:bg-slate-800/40 rounded-xl">
                Không tìm thấy nhân viên khả dụng cho khách sạn này.
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {reassignModal.availableStaff.map((st) => {
                  const candidateId = String(st.staffUserId || st.id);
                  const isSelected = String(reassignModal.selectedStaffId) === candidateId;
                  return (
                    <div
                      key={candidateId}
                      onClick={() =>
                        reassignModal.canReassign &&
                        setReassignModal((prev) => ({ ...prev, selectedStaffId: candidateId }))
                      }
                      className={`rounded-xl border p-3 cursor-pointer transition-colors ${
                        isSelected
                          ? 'border-brand-600 bg-brand-50/50 dark:border-brand-500 dark:bg-brand-950/30'
                          : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`flex h-4 w-4 rounded-full border items-center justify-center shrink-0 ${
                              isSelected
                                ? 'border-brand-600 bg-brand-600 text-white'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            {isSelected && <Check className="h-2.5 w-2.5" />}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                              <span>{st.staffName || st.fullName}</span>
                              {st.staffRole === 'MANAGER' && (
                                <Badge size="sm" variant="warning">
                                  Trưởng bộ phận
                                </Badge>
                              )}
                              {st.recommended && (
                                <Badge size="sm" variant="success">
                                  Phù hợp nhất
                                </Badge>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                              Bậc kỹ năng {st.maxSkillLevel ?? 1}/5 · {st.maxYearsExp ?? 0} năm KN · Đã hoàn
                              tất {st.completedCount ?? 0} đơn
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0 text-[11px] text-slate-500 tabular-nums">
                          Đang phụ trách:{' '}
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            {st.activeLoad ?? 0}
                          </span>{' '}
                          đơn
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Lý do phân công lại
            </label>
            <textarea
              rows={2}
              value={reassignModal.note}
              onChange={(e) => setReassignModal((prev) => ({ ...prev, note: e.target.value }))}
              placeholder="Ví dụ: Điều phối nhân sự chuyên môn ngoại ngữ theo yêu cầu đoàn khách..."
              className={controlClass}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              {reassignModal.booking && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<Clock className="h-3.5 w-3.5" />}
                    onClick={() => {
                      const targetBooking = reassignModal.booking!;
                      setReassignModal((prev) => ({ ...prev, isOpen: false }));
                      handleOpenCoverageModal(targetBooking, 'TEMPORARY');
                    }}
                  >
                    Ủy quyền tạm thời
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<ArrowRight className="h-3.5 w-3.5" />}
                    onClick={() => {
                      const targetBooking = reassignModal.booking!;
                      setReassignModal((prev) => ({ ...prev, isOpen: false }));
                      handleOpenCoverageModal(targetBooking, 'PERMANENT');
                    }}
                  >
                    Chuyển giao chính
                  </Button>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={reassignModal.submitting}
                onClick={() => setReassignModal((prev) => ({ ...prev, isOpen: false }))}
              >
                Đóng
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={
                  !reassignModal.canReassign || !reassignModal.selectedStaffId || reassignModal.loading
                }
                isLoading={reassignModal.submitting}
                onClick={handleConfirmReassign}
              >
                Xác nhận phân công
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      {/* ======================================================== */}
      {/* MODAL 4: YÊU CẦU HỦY ĐƠN ĐẶT PHÒNG */}
      {/* ======================================================== */}
      <Modal
        isOpen={cancellationModal.isOpen}
        onClose={() =>
          !cancellationModal.submitting &&
          setCancellationModal((prev) => ({ ...prev, isOpen: false }))
        }
        title={
          isBookingUnpaid(cancellationModal.booking)
            ? 'Tạo Yêu Cầu Hủy Đơn Chưa Thanh Toán'
            : 'Yêu Cầu Hủy Đơn & Hoàn Tiền VNPay'
        }
        subtitle={`Đơn đặt phòng: ${cancellationModal.booking?.bookingCode}`}
        maxWidth="md"
      >
        <div className="space-y-4 text-xs">
          <div className="rounded-xl bg-amber-50 p-3 text-amber-900 border border-amber-200 dark:bg-amber-950/30 dark:border-amber-800/60 dark:text-amber-200">
            <p className="font-semibold flex items-center gap-1.5">
              <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <span>Quy trình hủy đơn đặt phòng:</span>
            </p>
            <p className="mt-1 leading-relaxed">
              {isBookingUnpaid(cancellationModal.booking)
                ? 'Đơn đặt phòng này chưa thu tiền (0 ₫). Sau khi ghi nhận yêu cầu hủy, lễ tân khách sạn có thể bấm xác nhận cho hủy để trả phòng trống và khôi phục nguyên trạng dịch vụ ngay lập tức.'
                : 'Chọn hủy toàn bộ hoặc chỉ một số vé. Yêu cầu cần lễ tân phụ trách hoặc quản lý đọc và xác nhận, sau đó hệ thống mới trả phòng và gửi lệnh hoàn sang VNPay.'}
            </p>
          </div>

          {cancellationModal.booking && !isBookingUnpaid(cancellationModal.booking) && (
            <div className="text-slate-700 dark:text-slate-300">
              <TicketCancellationPicker
                key={cancellationModal.booking.id}
                bookingId={cancellationModal.booking.id}
                disabled={cancellationModal.submitting}
                onChange={setTicketSelection}
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Lý do yêu cầu hủy phòng <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              value={cancellationModal.reason}
              onChange={(e) =>
                setCancellationModal((prev) => ({ ...prev, reason: e.target.value }))
              }
              placeholder="Nhập lý do chi tiết (VD: Khách báo hủy đơn đặt nhầm hạng phòng / thay đổi lịch trình...)"
              className={controlClass}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              size="sm"
              disabled={cancellationModal.submitting}
              onClick={() => setCancellationModal((prev) => ({ ...prev, isOpen: false }))}
            >
              Đóng
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={
                !cancellationModal.reason.trim() ||
                (!isBookingUnpaid(cancellationModal.booking) && !ticketSelection.isValid)
              }
              isLoading={cancellationModal.submitting}
              onClick={
                isBookingUnpaid(cancellationModal.booking)
                  ? handleSubmitUnpaidCancellation
                  : handleSubmitPaidCancellation
              }
            >
              Gửi yêu cầu hủy
            </Button>
          </div>
        </div>
      </Modal>

      {/* ======================================================== */}
      {/* MODAL 5: LỄ TÂN XÁC NHẬN HỦY ĐƠN / QUẢN LÝ DUYỆT HOÀN TIỀN */}
      {/* ======================================================== */}
      <Modal
        isOpen={reviewModal.isOpen}
        onClose={() =>
          !reviewModal.submitting &&
          setReviewModal((prev) => ({ ...prev, isOpen: false }))
        }
        title={
          reviewModal.action === 'APPROVE'
            ? isCancellationReqUnpaid(reviewModal.request)
              ? 'Xác Nhận Cho Hủy Đơn Đặt Phòng Chưa Thanh Toán'
              : 'Duyệt Hủy Đơn & Kích Hoạt Hoàn Tiền VNPay'
            : reviewModal.request?.roomIncidentId
              ? 'Rút Lại Yêu Cầu Hoàn Tiền'
              : 'Từ Chối Yêu Cầu Hủy Đơn Đặt Phòng'
        }
        subtitle={`Mã đơn: ${reviewModal.request?.bookingCode || reviewModal.request?.bookingId}`}
        maxWidth="md"
      >
        <div className="space-y-4 text-xs">
          {reviewModal.action === 'APPROVE' ? (
            isCancellationReqUnpaid(reviewModal.request) ? (
              <div className="space-y-2.5 text-slate-700 dark:text-slate-300 leading-relaxed">
                <p>
                  Bạn đang xác nhận <strong>chấp thuận hủy đơn đặt phòng chưa thanh toán (0 ₫)</strong> này. Ngay khi xác nhận:
                </p>
                <ul className="list-disc pl-5 space-y-1 text-slate-700 dark:text-slate-300">
                  <li>
                    <strong>Phòng đã chọn trong hóa đơn</strong>{reviewModal.request?.roomSummaryLabel ? ` (${reviewModal.request.roomSummaryLabel})` : ''} bắt buộc trả ngay về <strong>vị trí trống</strong> để khách khác đặt.
                  </li>
                  <li>
                    <strong>Dịch vụ đi kèm & ưu đãi</strong> trong hóa đơn được hoàn trả nguyên trạng như ban đầu.
                  </li>
                  <li>
                    <strong>Hóa đơn đặt phòng</strong> chuyển về trạng thái <strong className="text-rose-600 dark:text-rose-400">Đã hủy bỏ</strong> để lưu đối chiếu cho khách hàng, lễ tân và quản lý khách sạn.
                  </li>
                </ul>
              </div>
            ) : (
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                Kiểm tra lại các vé và số tiền dưới đây. Khi xác nhận, phòng và dịch vụ của các vé này được trả trống và lệnh hoàn{' '}
                <strong className="text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                  {formatCurrency(Number(reviewModal.request?.refundAmount || 0))}
                </strong>{' '}
                được gửi sang VNPay. Khách chỉ nhận thông báo thành công khi tiền đã về tài khoản.
              </p>
            )
          ) : reviewModal.request?.roomIncidentId ? (
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              Khách sẽ không còn thấy yêu cầu xác nhận hoàn tiền này. Đơn giữ nguyên để bạn đổi phòng cùng hạng hoặc lập lại yêu cầu.
            </p>
          ) : (
            <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
              Bạn sắp từ chối yêu cầu hủy đơn này. Đơn đặt phòng sẽ thoát trạng thái <em>Chờ xác nhận hủy</em> và giữ nguyên trạng thái trước đó để khách hàng tiếp tục thanh toán hoặc lưu trú.
            </p>
          )}

          {reviewModal.request && !isCancellationReqUnpaid(reviewModal.request) && (
            <CancellationTicketBreakdown request={reviewModal.request} />
          )}

          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 space-y-1">
            <div>
              <span className="font-semibold">Khách hàng / Người gửi:</span>{' '}
              {reviewModal.request?.requestedByName ||
                reviewModal.request?.contactName ||
                reviewModal.request?.requestedBy}
              {reviewModal.request?.contactPhone ? ` (${reviewModal.request.contactPhone})` : ''}
            </div>
            <div>
              <span className="font-semibold">Lý do hủy gửi kèm:</span> {reviewModal.request?.reason}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Ghi chú xác nhận / đối soát (hiển thị khi đối chiếu hóa đơn)
            </label>
            <textarea
              rows={2}
              value={reviewModal.reviewNote}
              onChange={(e) =>
                setReviewModal((prev) => ({ ...prev, reviewNote: e.target.value }))
              }
              placeholder={
                reviewModal.action === 'APPROVE'
                  ? 'VD: Lễ tân đã xác nhận hủy đơn theo yêu cầu khách, đã hoàn trả phòng trống & dịch vụ...'
                  : 'Nhập lý do từ chối yêu cầu hủy để khách hàng nắm rõ...'
              }
              className={controlClass}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              size="sm"
              disabled={reviewModal.submitting}
              onClick={() => setReviewModal((prev) => ({ ...prev, isOpen: false }))}
            >
              Đóng
            </Button>
            <Button
              variant={reviewModal.action === 'APPROVE' ? 'primary' : 'danger'}
              size="sm"
              isLoading={reviewModal.submitting}
              onClick={handleConfirmReview}
            >
              {reviewModal.action === 'APPROVE'
                ? isCancellationReqUnpaid(reviewModal.request)
                  ? 'Xác nhận cho hủy đơn'
                  : 'Xác nhận duyệt hoàn tiền'
                : reviewModal.request?.roomIncidentId
                  ? 'Rút lại yêu cầu'
                  : 'Xác nhận từ chối hủy'}
            </Button>
          </div>
        </div>
      </Modal>

      {refundOutcomeRequest && (
        <RefundOutcomeModal
          key={refundOutcomeRequest.id}
          request={refundOutcomeRequest}
          onClose={() => setRefundOutcomeRequest(null)}
          onDone={(message) => {
            setRefundOutcomeRequest(null);
            setActionNotice({ type: 'success', message });
            fetchCancellations();
            fetchBookings();
          }}
        />
      )}

      {/* ======================================================== */}
      {/* MODAL 6: LỊCH SỬ PHÂN CÔNG NHÂN SỰ */}
      {/* ======================================================== */}
      <Modal
        isOpen={assignmentHistoryModal.isOpen}
        onClose={() => setAssignmentHistoryModal((prev) => ({ ...prev, isOpen: false }))}
        title={`Lịch Sử Phân Công Lễ Tân · ${assignmentHistoryModal.booking?.bookingCode || ''}`}
        maxWidth="lg"
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-brand-50/60 p-3 dark:bg-brand-950/30 border border-brand-200/70 dark:border-brand-800/50 text-xs">
            <p className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-brand-600 dark:text-brand-400 shrink-0" />
              <span>Cơ chế điều phối công bằng & đối chiếu năng lực</span>
            </p>
            <p className="text-slate-600 dark:text-slate-300 mt-1 leading-relaxed text-[11px]">
              Tự động kích hoạt sau khi đơn được thanh toán và khóa giữ phòng: áp dụng cửa sổ luân phiên
              40/120 phút, kiểm tra năng lực theo phân hạng phòng và loại trừ nhân sự đang trong ca nghỉ được
              duyệt.
            </p>
          </div>

          {assignmentHistoryModal.loading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 2 }).map((_, idx) => (
                <div key={idx} className="h-24 w-full rounded-xl ops-skeleton" />
              ))}
            </div>
          ) : assignmentHistoryModal.history.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Chưa có bản ghi điều phối nào cho đơn đặt phòng này.
            </div>
          ) : (
            <div className="space-y-3">
              {assignmentHistoryModal.history.map((item, idx) => (
                <div
                  key={item.id || idx}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-white dark:bg-slate-900 shadow-2xs"
                >
                  <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                        {item.staffName || `Nhân viên #${item.staffUserId}`}
                      </span>
                      {item.staffRole && <Badge size="sm" variant="neutral">{item.staffRole}</Badge>}
                      <Badge size="sm" variant="brand">
                        Lần #{item.assignmentVersion}
                      </Badge>
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {new Date(item.assignedAt).toLocaleString('vi-VN')}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-3 text-xs">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 text-[11px] block">
                        Cửa sổ luân phiên
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {item.freshnessBucket === 'FRESH_120'
                          ? 'Trên 120 phút'
                          : item.freshnessBucket === 'SOFT_RECENT_40_120'
                            ? 'Từ 40 đến 120 phút'
                            : item.freshnessBucket === 'HARD_COOLDOWN'
                              ? 'Dưới 40 phút'
                              : item.freshnessBucket || '—'}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-500 dark:text-slate-400 text-[11px] block">
                        Phân cấp kỹ năng
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {item.skillTier || 'STANDARD'}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-500 dark:text-slate-400 text-[11px] block">
                        Hình thức gán
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {item.type === 'AUTO_DISPATCH'
                          ? 'Tự động điều phối'
                          : item.type === 'MANAGER_FALLBACK'
                            ? 'Quản lý tiếp nhận dự phòng'
                            : item.type || 'Chỉ định'}
                      </span>
                    </div>
                  </div>

                  {item.reason && (
                    <div className="mt-3 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-700 dark:text-slate-300">
                      <span className="font-semibold block text-[11px] text-slate-500 dark:text-slate-400 mb-0.5">
                        Căn cứ điều phối
                      </span>
                      {item.reason}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAssignmentHistoryModal((prev) => ({ ...prev, isOpen: false }))}
            >
              Đóng
            </Button>
          </div>
        </div>
      </Modal>

      {/* Batch Group Check-in Modal (1 Hóa đơn -> Check-in hàng loạt các mã vé VE001..VE00N & đệm vệ sinh 50 phút) */}
      <OrderBatchCheckInModal
        isOpen={batchCheckInModal.isOpen}
        orderId={batchCheckInModal.orderId}
        orderCode={batchCheckInModal.orderCode}
        onClose={() => setBatchCheckInModal((prev) => ({ ...prev, isOpen: false }))}
        onCompleted={(msg) => {
          fetchBookings();
          if (selectedBookingDetail && selectedBookingDetail.id === batchCheckInModal.orderId) {
            handleOpenDetail(batchCheckInModal.orderId);
          }
          setActionNotice({
            type: 'success',
            message: msg,
          });
        }}
      />

      {/* Late Check-in / Arrival Dialog */}
      <LateCheckInDialog
        isOpen={lateCheckInModal.isOpen}
        onClose={() => setLateCheckInModal((prev) => ({ ...prev, isOpen: false }))}
        booking={lateCheckInModal.booking}
        onSwitchToReleaseVacant={(bk) => handleOpenExpiredReleaseModal(bk)}
        onSuccess={(updatedBooking) => {
          fetchBookings();
          if (selectedBookingDetail && selectedBookingDetail.id === updatedBooking.id) {
            handleOpenDetail(updatedBooking.id);
          }
          setActionNotice({
            type: 'success',
            message: `Xác nhận nhận phòng thành công cho đơn #${updatedBooking.bookingCode}.`,
          });
        }}
      />

      {/* Post-12:30 Cutoff Receptionist Release-to-Vacant Checkout Dialog */}
      <ExpiredUnarrivedReleaseDialog
        isOpen={expiredReleaseModal.isOpen}
        onClose={() => setExpiredReleaseModal((prev) => ({ ...prev, isOpen: false }))}
        booking={expiredReleaseModal.booking}
        onReleasedSuccess={(msg) => {
          fetchBookings();
          if (
            selectedBookingDetail &&
            expiredReleaseModal.booking &&
            selectedBookingDetail.id === expiredReleaseModal.booking.id
          ) {
            handleOpenDetail(expiredReleaseModal.booking.id);
          }
          setActionNotice({
            type: 'success',
            message: msg,
          });
        }}
      />

      {/* Staff Late Arrival Notice Dialog */}
      <StaffLateArrivalNoticeDialog
        isOpen={staffLateNoticeModal.isOpen}
        onClose={() => setStaffLateNoticeModal((prev) => ({ ...prev, isOpen: false }))}
        booking={staffLateNoticeModal.booking}
        onSavedSuccess={(msg) => {
          fetchBookings();
          if (
            selectedBookingDetail &&
            staffLateNoticeModal.booking &&
            selectedBookingDetail.id === staffLateNoticeModal.booking.id
          ) {
            handleOpenDetail(staffLateNoticeModal.booking.id);
          }
          setActionNotice({
            type: 'success',
            message: msg,
          });
        }}
      />

      {/* Early Check-in Dialog (Vacant room immediate vs Post-Checkout 50-minute Cleaning Buffer) */}
      <EarlyCheckInDialog
        isOpen={earlyCheckInModal.isOpen}
        onClose={() => setEarlyCheckInModal((prev) => ({ ...prev, isOpen: false }))}
        booking={earlyCheckInModal.booking}
        onCompleted={(msg) => {
          fetchBookings();
          if (
            selectedBookingDetail &&
            earlyCheckInModal.booking &&
            selectedBookingDetail.id === earlyCheckInModal.booking.id
          ) {
            handleOpenDetail(earlyCheckInModal.booking.id);
          }
          setActionNotice({
            type: 'success',
            message: msg,
          });
        }}
      />

      {/* Check-in Room Incident -> Manager Hold & Thorough Remediation -> Same-Tier Substitute Room Swap & Check-in */}
      <CheckInRoomIncidentDialog
        isOpen={roomIncidentModal.isOpen}
        onClose={() => setRoomIncidentModal((prev) => ({ ...prev, isOpen: false }))}
        booking={roomIncidentModal.booking}
        onUpdated={(msg) => {
          fetchBookings();
          if (
            selectedBookingDetail &&
            roomIncidentModal.booking &&
            selectedBookingDetail.id === roomIncidentModal.booking.id
          ) {
            handleOpenDetail(roomIncidentModal.booking.id);
          }
          setActionNotice({
            type: 'success',
            message: msg,
          });
        }}
      />

      {/* Temporary Coverage Dialog */}
      {coverageModal.booking && coverageModal.mode === 'TEMPORARY' && (
        <TemporaryCoverageDialog
          isOpen={coverageModal.isOpen}
          onClose={() => setCoverageModal((prev) => ({ ...prev, isOpen: false }))}
          bookingId={coverageModal.booking.id}
          hotelId={coverageModal.booking.hotelId || ''}
          availableStaffList={coverageModal.staffList}
          onSuccess={() => {
            fetchBookings();
            if (selectedBookingDetail && selectedBookingDetail.id === coverageModal.booking?.id) {
              handleOpenDetail(selectedBookingDetail.id);
            }
            setActionNotice({
              type: 'success',
              message: `Đã thiết lập ủy quyền hỗ trợ tạm thời cho đơn #${coverageModal.booking?.bookingCode}.`,
            });
          }}
        />
      )}

      {/* Permanent Transfer Dialog */}
      {coverageModal.booking && coverageModal.mode === 'PERMANENT' && (
        <PermanentTransferDialog
          isOpen={coverageModal.isOpen}
          onClose={() => setCoverageModal((prev) => ({ ...prev, isOpen: false }))}
          bookingId={coverageModal.booking.id}
          currentHandlerId={coverageModal.booking.handledBy}
          availableStaffList={coverageModal.staffList}
          onSuccess={() => {
            fetchBookings();
            if (selectedBookingDetail && selectedBookingDetail.id === coverageModal.booking?.id) {
              handleOpenDetail(selectedBookingDetail.id);
            }
            setActionNotice({
              type: 'success',
              message: `Đã chuyển giao trách nhiệm chính cho đơn #${coverageModal.booking?.bookingCode}.`,
            });
          }}
        />
      )}

      {/* Presence Timeline Modal */}
      <Modal
        isOpen={presenceTimelineModal.isOpen}
        onClose={() => setPresenceTimelineModal((prev) => ({ ...prev, isOpen: false }))}
        title={`Dòng Thời Gian Hiện Diện · ${presenceTimelineModal.bookingCode}`}
        maxWidth="lg"
      >
        <div className="space-y-4">
          <PresenceTimeline bookingId={presenceTimelineModal.bookingId} />

          <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPresenceTimelineModal((prev) => ({ ...prev, isOpen: false }))}
            >
              Đóng
            </Button>
          </div>
        </div>
      </Modal>
      {/* Modal Xét Bù Trừ Phần Thưởng Khuyến Mãi (Quản lý & Nhân viên Lễ tân) */}
      <PostPaymentRewardSettlementModal
        isOpen={rewardModalState.isOpen}
        onClose={() =>
          setRewardModalState({
            isOpen: false,
            focusBookingId: null,
            focusBookingCode: null,
          })
        }
        focusBookingId={rewardModalState.focusBookingId}
        focusBookingCode={rewardModalState.focusBookingCode}
        onSettled={() => {
          fetchBookings();
          if (selectedBookingDetail) {
            handleOpenDetail(selectedBookingDetail.id);
          }
        }}
      />
    </div>
  );
}
