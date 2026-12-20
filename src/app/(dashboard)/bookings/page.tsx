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
import { LateCheckInDialog } from '@/components/booking/LateCheckInDialog';
import { EarlyCheckInDialog } from '@/components/booking/EarlyCheckInDialog';
import { CheckInRoomIncidentDialog } from '@/components/booking/CheckInRoomIncidentDialog';
import { ExpiredUnarrivedReleaseDialog } from '@/components/booking/ExpiredUnarrivedReleaseDialog';
import { StaffLateArrivalNoticeDialog } from '@/components/booking/StaffLateArrivalNoticeDialog';
import { OrderBatchCheckInModal } from '@/components/booking/OrderBatchCheckInModal';
import { evaluateClientArrivalWindow } from '@/utils/late-arrival-window';
import { TemporaryCoverageDialog } from '@/components/booking/TemporaryCoverageDialog';
import { PermanentTransferDialog } from '@/components/booking/PermanentTransferDialog';
import { BookingBenefitPanel } from '@/components/promotions/BookingBenefitPanel';
import { PostPaymentRewardSettlementModal } from '@/components/promotions/PostPaymentRewardSettlementModal';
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
import { roomsApi } from '@/services/api/rooms.api';
import { Room } from '@/types/room';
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
  Plus,
  BellRing,
  ShieldAlert,
} from 'lucide-react';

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
    label: 'Chờ thanh toán VNPay',
    variant: 'warning',
  },
  PENDING: {
    label: 'Chờ duyệt (Đã TT)',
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
    label: 'Từ chối',
    variant: 'danger',
  },
  CANCELLED: {
    label: 'Đã hủy',
    variant: 'neutral',
  },
  PAYMENT_EXPIRED: {
    label: 'Hết hạn thanh toán',
    variant: 'danger',
  },
  PAYMENT_FAILED: {
    label: 'Thanh toán thất bại',
    variant: 'danger',
  },
  PAYMENT_REVIEW: {
    label: 'Cần đối soát / hoàn tiền',
    variant: 'danger',
  },
  NO_SHOW: {
    label: 'Vắng mặt (Đang giữ phòng)',
    variant: 'warning',
  },
  CLOSED_NO_SHOW: {
    label: 'Đã đóng No-show',
    variant: 'neutral',
  },
};

export default function BookingsPage() {
  const [mainTab, setMainTab] = useState<'bookings' | 'cancellations' | 'activity_logs'>('bookings');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);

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

  // Walk-in / Phone Front Desk Modal
  const [frontDeskModal, setFrontDeskModal] = useState(() => ({
    isOpen: false,
    submitting: false,
    rooms: [] as Room[],
    loadingRooms: false,
    formData: {
      roomId: '',
      bookingSource: 'WALK_IN' as 'WALK_IN' | 'PHONE',
      contactName: '',
      contactPhone: '',
      contactEmail: '',
      checkInAt: new Date().toISOString().split('T')[0],
      checkOutAt: new Date(Date.now() + 86400000).toISOString().split('T')[0],
      totalGuests: 2,
      roomCount: 1,
      specialRequest: '',
      note: '',
      callReference: '',
    },
  }));

  const handleOpenFrontDeskModal = async () => {
    setFrontDeskModal((prev) => ({
      ...prev,
      isOpen: true,
      loadingRooms: true,
      formData: {
        ...prev.formData,
        checkInAt: new Date().toISOString().split('T')[0],
        checkOutAt: new Date(Date.now() + 86400000).toISOString().split('T')[0],
      },
    }));
    try {
      const res = await roomsApi.getAll({ perPage: 100 });
      setFrontDeskModal((prev) => ({
        ...prev,
        rooms: res.data || [],
        loadingRooms: false,
      }));
    } catch {
      setFrontDeskModal((prev) => ({ ...prev, loadingRooms: false }));
    }
  };

  const handleSubmitFrontDeskBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setFrontDeskModal((prev) => ({ ...prev, submitting: true }));
      const res = await bookingApi.createFrontDeskBooking({
        roomId: frontDeskModal.formData.roomId,
        bookingSource: frontDeskModal.formData.bookingSource,
        contactName: frontDeskModal.formData.contactName,
        contactPhone: frontDeskModal.formData.contactPhone,
        contactEmail: frontDeskModal.formData.contactEmail,
        checkInAt: frontDeskModal.formData.checkInAt,
        checkOutAt: frontDeskModal.formData.checkOutAt,
        totalGuests: Number(frontDeskModal.formData.totalGuests),
        roomCount: Number(frontDeskModal.formData.roomCount),
        specialRequest: frontDeskModal.formData.specialRequest || undefined,
        note: frontDeskModal.formData.note || undefined,
        callReference: frontDeskModal.formData.callReference || undefined,
      });
      setActionNotice({
        type: 'success',
        message: res.message || 'Tạo đơn đặt phòng tại quầy thành công.',
      });
      setFrontDeskModal((prev) => ({ ...prev, isOpen: false, submitting: false }));
      fetchBookings();
    } catch (err: unknown) {
      setActionNotice({
        type: 'error',
        message: extractErrorMessage(err, 'Không thể tạo đơn đặt phòng tại quầy.'),
      });
      setFrontDeskModal((prev) => ({ ...prev, submitting: false }));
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
      if (mainTab === 'activity_logs') {
        fetchActivityLogs();
      }
      if (mainTab === 'cancellations') {
        fetchCancellations();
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

  const handleOpenCancellationModal = (booking: AdminBookingItem | AdminBookingDetail) => {
    if (new Date() >= new Date(booking.checkInAt)) {
      setActionNotice({
        type: 'error',
        message: 'Đơn đã đến hoặc qua giờ nhận phòng nên không thể yêu cầu hủy/hoàn.',
      });
      return;
    }
    setCancellationModal({
      isOpen: true,
      booking,
      reason: '',
      submitting: false,
    });
  };

  const handleSubmitCancellation = async () => {
    if (!cancellationModal.booking || !cancellationModal.reason.trim()) return;
    try {
      setCancellationModal((prev) => ({ ...prev, submitting: true }));
      await cancellationApi.requestCancellation({
        bookingId: cancellationModal.booking.id,
        reason: cancellationModal.reason.trim(),
      });
      setActionNotice({
        type: 'success',
        message: `Đã gửi yêu cầu hủy và hoàn tiền cho đơn ${cancellationModal.booking.bookingCode}. Đang chờ cấp quản lý duyệt hoàn tiền.`,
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
      console.error('Lỗi gửi yêu cầu hủy:', err);
      setActionNotice({
        type: 'error',
        message: extractErrorMessage(err, 'Không thể gửi yêu cầu hủy đơn.'),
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

  const handleConfirmReview = async () => {
    if (!reviewModal.request) return;
    try {
      setReviewModal((prev) => ({ ...prev, submitting: true }));
      await cancellationApi.reviewCancellation(reviewModal.request.id, {
        action: reviewModal.action,
        reviewNote: reviewModal.reviewNote.trim() || undefined,
      });
      setActionNotice({
        type: 'success',
        message:
          reviewModal.action === 'APPROVE'
            ? `Đã duyệt yêu cầu hủy cho đơn ${reviewModal.request.bookingCode || reviewModal.request.bookingId}. Hệ thống đang giải phóng phòng và hoàn tiền qua VNPay.`
            : 'Đã từ chối yêu cầu hủy đơn.',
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
    } catch (err: unknown) {
      console.error('Lỗi xét duyệt yêu cầu hủy:', err);
      setActionNotice({
        type: 'error',
        message: extractErrorMessage(err, 'Không thể xét duyệt yêu cầu hủy.'),
      });
      setReviewModal((prev) => ({ ...prev, submitting: false }));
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
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={handleOpenFrontDeskModal}
            >
              Tạo đơn tại quầy / ĐT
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
            <span>Yêu cầu hủy & Hoàn tiền</span>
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
                { key: 'PENDING', label: 'Chờ duyệt' },
                { key: 'CONFIRMED', label: 'Đã xác nhận' },
                { key: 'CHECKED_IN', label: 'Đang lưu trú' },
                { key: 'NO_SHOW', label: 'Vắng mặt (Giữ phòng)' },
                { key: 'CLOSED_NO_SHOW', label: 'Đã đóng No-show' },
                { key: 'COMPLETED', label: 'Hoàn thành' },
                { key: 'REJECTED', label: 'Từ chối' },
                { key: 'CANCELLED', label: 'Đã hủy' },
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
                              {b.requestedRoomCount} phòng · {b.totalGuests} khách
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
                              <Badge variant={cfg.variant} dot>
                                {cfg.label}
                              </Badge>
                              {b.paymentStatus === 'PAID' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                                  <span>
                                    VNPay đã thu {b.vnpTransactionNo ? `(#${b.vnpTransactionNo})` : ''}
                                  </span>
                                </span>
                              ) : b.paymentStatus === 'PENDING' || b.status === 'PAYMENT_PENDING' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                                  <Clock className="h-3 w-3 shrink-0" />
                                  <span>Chờ thanh toán (15p)</span>
                                </span>
                              ) : b.paymentStatus === 'EXPIRED' || b.status === 'PAYMENT_EXPIRED' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                  <XCircle className="h-3 w-3 shrink-0" />
                                  <span>Hết hạn thanh toán</span>
                                </span>
                              ) : null}
                              {b.holdStatus && (
                                <span className="text-[10px] text-slate-400">
                                  Quỹ phòng: {b.holdStatus === 'COMMITTED' ? 'Đã khóa giữ' : 'Tạm giữ'}
                                </span>
                              )}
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

                                  {!arrivalWin.isBlockedPastCutoff && (
                                    <Button
                                      variant="danger"
                                      size="sm"
                                      disabled={new Date(nowMs) >= new Date(b.checkInAt)}
                                      leftIcon={<Ban className="h-3.5 w-3.5" />}
                                      onClick={() => handleOpenCancellationModal(b)}
                                    >
                                      Yêu cầu hủy
                                    </Button>
                                  )}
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
                                      <Button
                                        variant="danger"
                                        size="sm"
                                        disabled={new Date(nowMs) >= new Date(b.checkInAt)}
                                        leftIcon={<Ban className="h-3.5 w-3.5" />}
                                        onClick={() => handleOpenCancellationModal(b)}
                                      >
                                        Yêu cầu hủy
                                      </Button>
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

        {/* TAB 2: YÊU CẦU HỦY & HOÀN TIỀN */}
        {mainTab === 'cancellations' && (
          <div>
            <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <RotateCcw className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Danh sách yêu cầu hủy đơn & hoàn tiền VNPay từ khách hàng và nhân viên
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
                  placeholder="Lọc theo mã đơn, lý do, người yêu cầu..."
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-semibold">
                  <tr>
                    <th className="px-5 py-3">Mã yêu cầu & Thời gian</th>
                    <th className="px-5 py-3">Mã đơn đặt phòng</th>
                    <th className="px-5 py-3">Người gửi</th>
                    <th className="px-5 py-3">Lý do hủy</th>
                    <th className="px-5 py-3 text-right">Số tiền hoàn</th>
                    <th className="px-5 py-3">Trạng thái</th>
                    <th className="px-5 py-3">Xét duyệt</th>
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
                        Chưa có yêu cầu hủy đơn nào.
                      </td>
                    </tr>
                  ) : (
                    cancellationRequests
                      .filter((r) => {
                        if (!cancellationSearch.trim()) return true;
                        const q = cancellationSearch.toLowerCase();
                        return (
                          r.bookingCode?.toLowerCase().includes(q) ||
                          r.bookingId?.toLowerCase().includes(q) ||
                          r.reason?.toLowerCase().includes(q) ||
                          r.requesterType?.toLowerCase().includes(q) ||
                          r.requestedBy?.toLowerCase().includes(q)
                        );
                      })
                      .map((req) => (
                        <tr
                          key={req.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="px-5 py-3.5 whitespace-nowrap font-mono tabular-nums">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              #{req.id.slice(0, 8)}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {new Date(req.createdAt).toLocaleString('vi-VN')}
                            </div>
                          </td>

                          <td className="px-5 py-3.5">
                            <div className="font-mono font-bold text-brand-700 dark:text-brand-300 tabular-nums">
                              {req.bookingCode || req.bookingId}
                            </div>
                            {req.hotelName && (
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {req.hotelName}
                              </div>
                            )}
                          </td>

                          <td className="px-5 py-3.5">
                            <div className="font-medium text-slate-900 dark:text-slate-100 mb-1">
                              {req.requestedBy}
                            </div>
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
                              {req.requesterType}
                            </Badge>
                          </td>

                          <td className="px-5 py-3.5 max-w-xs text-slate-700 dark:text-slate-300">
                            {req.reason}
                          </td>

                          <td className="px-5 py-3.5 text-right font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                            {formatCurrency(Number(req.refundAmount || 0))}
                          </td>

                          <td className="px-5 py-3.5">
                            <Badge
                              size="sm"
                              variant={
                                req.status === 'PENDING'
                                  ? 'warning'
                                  : req.status === 'APPROVED'
                                    ? 'success'
                                    : 'danger'
                              }
                            >
                              {req.status === 'PENDING'
                                ? 'Chờ duyệt'
                                : req.status === 'APPROVED'
                                  ? 'Đã duyệt hoàn tiền'
                                  : req.status === 'REJECTED'
                                    ? 'Đã từ chối'
                                    : req.status}
                            </Badge>
                          </td>

                          <td className="px-5 py-3.5 max-w-xs text-slate-600 dark:text-slate-400 text-[11px]">
                            {req.reviewedBy ? (
                              <div>
                                <div>
                                  Duyệt bởi: <strong className="text-slate-900 dark:text-slate-100">{req.reviewedBy}</strong>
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
                              <span className="text-slate-400">Chưa xét duyệt</span>
                            )}
                          </td>

                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            {req.status === 'PENDING' ? (
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  variant="success"
                                  size="sm"
                                  leftIcon={<Check className="h-3.5 w-3.5" />}
                                  onClick={() => handleOpenReviewModal(req, 'APPROVE')}
                                >
                                  Duyệt hoàn tiền
                                </Button>
                                <Button
                                  variant="danger"
                                  size="sm"
                                  leftIcon={<Ban className="h-3.5 w-3.5" />}
                                  onClick={() => handleOpenReviewModal(req, 'REJECT')}
                                >
                                  Từ chối
                                </Button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400">Đã chốt</span>
                            )}
                          </td>
                        </tr>
                      ))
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
                            {log.operatorRole ? `Vai trò: ${log.operatorRole}` : log.operatorEmail}
                          </div>
                        </td>

                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {log.oldStatus && (
                              <>
                                <Badge size="sm" variant={STATUS_CONFIG[log.oldStatus]?.variant || 'neutral'}>
                                  {STATUS_CONFIG[log.oldStatus]?.label || log.oldStatus}
                                </Badge>
                                <ArrowRight className="h-3 w-3 text-slate-400" />
                              </>
                            )}
                            <Badge size="sm" variant={STATUS_CONFIG[log.newStatus]?.variant || 'neutral'}>
                              {STATUS_CONFIG[log.newStatus]?.label || log.newStatus}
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

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">Trạng thái:</span>
                <Badge
                  variant={STATUS_CONFIG[selectedBookingDetail.status]?.variant || 'neutral'}
                  dot
                >
                  {STATUS_CONFIG[selectedBookingDetail.status]?.label || selectedBookingDetail.status}
                </Badge>
              </div>
            </div>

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
                    {selectedBookingDetail.totalGuests} khách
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

            {/* Tổng tiền */}
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40">
              <div className="flex items-center justify-between font-semibold">
                <span className="text-slate-600 dark:text-slate-300">Tổng giá trị đơn lưu trú:</span>
                <span className="text-base font-bold font-mono tabular-nums text-brand-700 dark:text-brand-300">
                  {formatCurrency(Number(selectedBookingDetail.estimatedTotal))}
                </span>
              </div>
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
                            {STATUS_CONFIG[log.newStatus]?.label || log.newStatus}
                          </Badge>
                          {log.oldStatus && (
                            <span className="text-[11px] text-slate-400">
                              (từ {STATUS_CONFIG[log.oldStatus]?.label || log.oldStatus})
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
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={new Date(nowMs) >= new Date(selectedBookingDetail.checkInAt)}
                          onClick={() => {
                            setIsDetailModalOpen(false);
                            handleOpenCancellationModal(selectedBookingDetail);
                          }}
                        >
                          Yêu cầu hủy & hoàn tiền
                        </Button>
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
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={new Date(nowMs) >= new Date(selectedBookingDetail.checkInAt)}
                              onClick={() => {
                                setIsDetailModalOpen(false);
                                handleOpenCancellationModal(selectedBookingDetail);
                              }}
                            >
                              Yêu cầu hủy & hoàn tiền
                            </Button>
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
      {/* MODAL 4: YÊU CẦU HỦY ĐƠN & HOÀN TIỀN */}
      {/* ======================================================== */}
      <Modal
        isOpen={cancellationModal.isOpen}
        onClose={() =>
          !cancellationModal.submitting &&
          setCancellationModal((prev) => ({ ...prev, isOpen: false }))
        }
        title="Yêu Cầu Hủy Đơn & Hoàn Tiền VNPay"
        subtitle={`Đơn đặt phòng: ${cancellationModal.booking?.bookingCode}`}
        maxWidth="md"
      >
        <div className="space-y-4 text-xs">
          <div className="rounded-xl bg-amber-50 p-3 text-amber-900 border border-amber-200 dark:bg-amber-950/30 dark:border-amber-800/60 dark:text-amber-200">
            <p className="font-semibold flex items-center gap-1.5">
              <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <span>Quy trình hủy đơn và hoàn trả thanh toán:</span>
            </p>
            <p className="mt-1 leading-relaxed">
              Sau khi gửi yêu cầu, Quản lý khách sạn hoặc Quản trị viên sẽ thẩm định. Khi được phê duyệt, quỹ
              phòng giữ được giải phóng ngay và hệ thống tự động thực hiện lệnh hoàn tiền qua cổng VNPay.
            </p>
          </div>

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
              placeholder="Nhập lý do chi tiết (VD: Khách thay đổi lịch trình công tác đột xuất...)"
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
              disabled={!cancellationModal.reason.trim()}
              isLoading={cancellationModal.submitting}
              onClick={handleSubmitCancellation}
            >
              Gửi yêu cầu hủy
            </Button>
          </div>
        </div>
      </Modal>

      {/* ======================================================== */}
      {/* MODAL 5: XÉT DUYỆT YÊU CẦU HỦY */}
      {/* ======================================================== */}
      <Modal
        isOpen={reviewModal.isOpen}
        onClose={() =>
          !reviewModal.submitting &&
          setReviewModal((prev) => ({ ...prev, isOpen: false }))
        }
        title={
          reviewModal.action === 'APPROVE'
            ? 'Duyệt Hủy Đơn & Kích Hoạt Hoàn Tiền'
            : 'Từ Chối Yêu Cầu Hủy Đơn'
        }
        subtitle={`Mã đơn: ${reviewModal.request?.bookingCode || reviewModal.request?.bookingId}`}
        maxWidth="md"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
            {reviewModal.action === 'APPROVE' ? (
              <span>
                Bạn sắp phê duyệt hủy đơn đặt phòng này. Trạng thái đơn sẽ chuyển sang{' '}
                <strong className="text-rose-600 dark:text-rose-400">Đã hủy</strong>, giải phóng phòng về kho
                khả dụng và kích hoạt hoàn tiền{' '}
                <strong className="text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                  {formatCurrency(Number(reviewModal.request?.refundAmount || 0))}
                </strong>{' '}
                qua VNPay.
              </span>
            ) : (
              <span>
                Bạn sắp từ chối yêu cầu hủy đơn này. Đơn đặt phòng sẽ giữ nguyên trạng thái lưu trú hiện tại.
              </span>
            )}
          </p>

          <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
            <span className="font-semibold">Lý do gửi kèm:</span> {reviewModal.request?.reason}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Ghi chú xét duyệt
            </label>
            <textarea
              rows={2}
              value={reviewModal.reviewNote}
              onChange={(e) =>
                setReviewModal((prev) => ({ ...prev, reviewNote: e.target.value }))
              }
              placeholder="Ghi chú nội bộ đối soát kế toán..."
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
              Hủy
            </Button>
            <Button
              variant={reviewModal.action === 'APPROVE' ? 'primary' : 'danger'}
              size="sm"
              isLoading={reviewModal.submitting}
              onClick={handleConfirmReview}
            >
              {reviewModal.action === 'APPROVE' ? 'Xác nhận duyệt hoàn tiền' : 'Xác nhận từ chối'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* ======================================================== */}
      {/* MODAL 6: TẠO ĐƠN TRỰC TIẾP TẠI QUẦY / ĐIỆN THOẠI */}
      {/* ======================================================== */}
      <Modal
        isOpen={frontDeskModal.isOpen}
        onClose={() => setFrontDeskModal((prev) => ({ ...prev, isOpen: false }))}
        title="Tạo Đơn Đặt Phòng Trực Tiếp Tại Quầy / Điện Thoại"
        maxWidth="2xl"
      >
        <form onSubmit={handleSubmitFrontDeskBooking} className="space-y-4 text-xs">
          <div className="rounded-xl bg-brand-50/60 p-3 text-slate-700 dark:bg-brand-950/30 dark:text-slate-300 border border-brand-200/70 dark:border-brand-800/50">
            <p className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              <span>Ghi nhận đơn đặt phòng trực tiếp bởi lễ tân</span>
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed">
              Đơn tạo trực tiếp được gắn trách nhiệm phục vụ cho tài khoản lễ tân hiện tại, chuyển trạng thái
              sang Đã xác nhận và khấu trừ ngay quỹ phòng khả dụng.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Kênh tiếp nhận <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={frontDeskModal.formData.bookingSource}
                onChange={(e) =>
                  setFrontDeskModal((prev) => ({
                    ...prev,
                    formData: {
                      ...prev.formData,
                      bookingSource: e.target.value as 'WALK_IN' | 'PHONE',
                    },
                  }))
                }
                className={controlClass}
              >
                <option value="WALK_IN">Khách vãng lai tại quầy (Walk-in)</option>
                <option value="PHONE">Khách đặt qua điện thoại</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Chọn hạng phòng <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={frontDeskModal.formData.roomId}
                onChange={(e) =>
                  setFrontDeskModal((prev) => ({
                    ...prev,
                    formData: { ...prev.formData, roomId: e.target.value },
                  }))
                }
                className={controlClass}
              >
                <option value="">
                  -- {frontDeskModal.loadingRooms ? 'Đang tải danh sách phòng...' : 'Chọn phòng khả dụng'} --
                </option>
                {frontDeskModal.rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} · {formatCurrency(Number(r.pricePerNight || 0))}/đêm (Còn{' '}
                    {r.availableRooms ?? 0} phòng)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Họ tên khách hàng <span className="text-rose-500">*</span>
              </label>
              <input
                required
                type="text"
                placeholder="Nguyễn Văn A"
                value={frontDeskModal.formData.contactName}
                onChange={(e) =>
                  setFrontDeskModal((prev) => ({
                    ...prev,
                    formData: { ...prev.formData, contactName: e.target.value },
                  }))
                }
                className={controlClass}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Số điện thoại <span className="text-rose-500">*</span>
              </label>
              <input
                required
                type="tel"
                placeholder="0912345678"
                value={frontDeskModal.formData.contactPhone}
                onChange={(e) =>
                  setFrontDeskModal((prev) => ({
                    ...prev,
                    formData: { ...prev.formData, contactPhone: e.target.value },
                  }))
                }
                className={`${controlClass} tabular-nums`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Email khách hàng <span className="text-rose-500">*</span>
              </label>
              <input
                required
                type="email"
                placeholder="khach@gmail.com"
                value={frontDeskModal.formData.contactEmail}
                onChange={(e) =>
                  setFrontDeskModal((prev) => ({
                    ...prev,
                    formData: { ...prev.formData, contactEmail: e.target.value },
                  }))
                }
                className={controlClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Ngày nhận phòng
              </label>
              <input
                required
                type="date"
                value={frontDeskModal.formData.checkInAt}
                onChange={(e) =>
                  setFrontDeskModal((prev) => ({
                    ...prev,
                    formData: { ...prev.formData, checkInAt: e.target.value },
                  }))
                }
                className={`${controlClass} tabular-nums`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Ngày trả phòng
              </label>
              <input
                required
                type="date"
                value={frontDeskModal.formData.checkOutAt}
                onChange={(e) =>
                  setFrontDeskModal((prev) => ({
                    ...prev,
                    formData: { ...prev.formData, checkOutAt: e.target.value },
                  }))
                }
                className={`${controlClass} tabular-nums`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Số lượng phòng
              </label>
              <input
                type="number"
                min={1}
                value={frontDeskModal.formData.roomCount}
                onChange={(e) =>
                  setFrontDeskModal((prev) => ({
                    ...prev,
                    formData: { ...prev.formData, roomCount: Number(e.target.value) },
                  }))
                }
                className={`${controlClass} font-mono tabular-nums`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Số lượng khách
              </label>
              <input
                type="number"
                min={1}
                value={frontDeskModal.formData.totalGuests}
                onChange={(e) =>
                  setFrontDeskModal((prev) => ({
                    ...prev,
                    formData: { ...prev.formData, totalGuests: Number(e.target.value) },
                  }))
                }
                className={`${controlClass} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Mã tham chiếu cuộc gọi (nếu có)
              </label>
              <input
                type="text"
                placeholder="VD: CALL-2026-1025"
                value={frontDeskModal.formData.callReference}
                onChange={(e) =>
                  setFrontDeskModal((prev) => ({
                    ...prev,
                    formData: { ...prev.formData, callReference: e.target.value },
                  }))
                }
                className={`${controlClass} font-mono`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Yêu cầu đặc biệt
              </label>
              <input
                type="text"
                placeholder="Tầng cao, không hút thuốc..."
                value={frontDeskModal.formData.specialRequest}
                onChange={(e) =>
                  setFrontDeskModal((prev) => ({
                    ...prev,
                    formData: { ...prev.formData, specialRequest: e.target.value },
                  }))
                }
                className={controlClass}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Ghi chú vận hành của lễ tân
            </label>
            <textarea
              rows={2}
              placeholder="Khách thanh toán tại quầy / Đã kiểm tra giấy tờ..."
              value={frontDeskModal.formData.note}
              onChange={(e) =>
                setFrontDeskModal((prev) => ({
                  ...prev,
                  formData: { ...prev.formData, note: e.target.value },
                }))
              }
              className={controlClass}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              size="sm"
              disabled={frontDeskModal.submitting}
              onClick={() => setFrontDeskModal((prev) => ({ ...prev, isOpen: false }))}
            >
              Hủy
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={frontDeskModal.submitting}
              type="submit"
            >
              Xác nhận tạo đơn phòng
            </Button>
          </div>
        </form>
      </Modal>

      {/* ======================================================== */}
      {/* MODAL 7: LỊCH SỬ PHÂN CÔNG NHÂN SỰ */}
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
                            : item.type === 'FRONT_DESK'
                              ? 'Lễ tân tạo tại quầy'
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
