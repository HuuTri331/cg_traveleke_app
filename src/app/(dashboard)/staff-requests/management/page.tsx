'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  RefreshCw,
  Building2,
  Filter,
  AlertTriangle,
  FileCheck2,
} from 'lucide-react';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  staffAvailabilityApi,
  StaffAbsenceRequestItem,
  AbsenceRequestStatus,
} from '@/services/api/staff-availability.api';
import { hotelsApi } from '@/services/api/hotels.api';
import { Hotel } from '@/types/hotel';
import {
  translateBookingStatusVi,
  translateWorkTaskStatusVi,
} from '@/utils/status-labels-vi';

interface AffectedBookingItem {
  id: string | number;
  bookingCode?: string;
  contactName?: string;
  status?: string;
  checkInAt: string;
}

interface AffectedTaskItem {
  id: string | number;
  title?: string;
  type?: string;
  status?: string;
  bookingId?: string | number;
}

function extractApiErr(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybe = err as { response?: { data?: { message?: string | string[] } }; message?: string };
    const msg = maybe.response?.data?.message;
    if (Array.isArray(msg) && msg.length > 0) return msg.join(', ');
    if (typeof msg === 'string' && msg.trim()) return msg;
    if (typeof maybe.message === 'string' && maybe.message.trim()) return maybe.message;
  }
  return fallback;
}

export default function StaffRequestsManagementPage() {
  const { user } = useAuth();
  const { success, error } = useToast();

  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [selectedHotelId, setSelectedHotelId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [requests, setRequests] = useState<StaffAbsenceRequestItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [decisionModalItem, setDecisionModalItem] = useState<StaffAbsenceRequestItem | null>(null);
  const [decisionAction, setDecisionAction] = useState<'APPROVE' | 'REJECT'>('APPROVE');
  const [reviewNote, setReviewNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [impactModal, setImpactModal] = useState<{
    isOpen: boolean;
    staffName: string;
    loading: boolean;
    affectedBookings: AffectedBookingItem[];
    affectedTasks: AffectedTaskItem[];
  }>({
    isOpen: false,
    staffName: '',
    loading: false,
    affectedBookings: [],
    affectedTasks: [],
  });

  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);
  const [emergencyStaffId, setEmergencyStaffId] = useState('');
  const [emergencyEndAt, setEmergencyEndAt] = useState('');
  const [emergencyReason, setEmergencyReason] = useState('');
  const [submittingEmergency, setSubmittingEmergency] = useState(false);

  const handleOpenImpact = async (item: StaffAbsenceRequestItem) => {
    setImpactModal({
      isOpen: true,
      staffName: item.staffName || `Nhân viên #${item.staffUserId}`,
      loading: true,
      affectedBookings: [],
      affectedTasks: [],
    });
    try {
      const res = await staffAvailabilityApi.getRequestImpact(item.id);
      if (res.success && res.data) {
        setImpactModal((prev) => ({
          ...prev,
          loading: false,
          affectedBookings: (res.data.affectedBookings || []) as AffectedBookingItem[],
          affectedTasks: (res.data.affectedTasks || []) as AffectedTaskItem[],
        }));
      } else {
        setImpactModal((prev) => ({ ...prev, loading: false }));
      }
    } catch {
      setImpactModal((prev) => ({ ...prev, loading: false }));
    }
  };

  const handleConfirmEmergency = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHotelId || !emergencyStaffId.trim() || !emergencyEndAt || !emergencyReason.trim()) {
      error('Vui lòng điền đầy đủ mã nhân viên, thời gian kết thúc và lý do khẩn cấp');
      return;
    }
    try {
      setSubmittingEmergency(true);
      const res = await staffAvailabilityApi.createEmergencyUnavailable({
        hotelId: selectedHotelId,
        staffUserId: emergencyStaffId.trim(),
        endAt: new Date(emergencyEndAt).toISOString(),
        reason: emergencyReason.trim(),
      });
      success(res.message || 'Đã xác nhận vắng mặt khẩn cấp có thời hạn');
      setEmergencyModalOpen(false);
      setEmergencyStaffId('');
      setEmergencyReason('');
      if (res.data && (res.data.affectedBookings?.length > 0 || res.data.affectedTasks?.length > 0)) {
        setImpactModal({
          isOpen: true,
          staffName: `Nhân viên #${emergencyStaffId}`,
          loading: false,
          affectedBookings: (res.data.affectedBookings || []) as AffectedBookingItem[],
          affectedTasks: (res.data.affectedTasks || []) as AffectedTaskItem[],
        });
      }
    } catch (err: unknown) {
      error(extractApiErr(err, 'Không thể tạo xác nhận vắng mặt khẩn cấp'));
    } finally {
      setSubmittingEmergency(false);
    }
  };

  useEffect(() => {
    const fetchHotels = async () => {
      try {
        const res = await hotelsApi.getAll({ perPage: 100 });
        if (res.data && Array.isArray(res.data)) {
          setHotels(res.data);
          if (res.data.length > 0) {
            setSelectedHotelId(String(res.data[0].id));
          } else {
            setLoading(false);
          }
        }
      } catch (err) {
        console.error('Failed to load hotels', err);
        setLoading(false);
      }
    };
    void fetchHotels();
  }, []);

  const fetchHotelRequests = useCallback(async () => {
    if (!selectedHotelId) return;
    try {
      setLoading(true);
      const filterStatus = statusFilter !== 'ALL' ? (statusFilter as AbsenceRequestStatus) : undefined;
      const res = await staffAvailabilityApi.getHotelRequests(selectedHotelId, filterStatus);
      if (res.success && Array.isArray(res.data)) {
        setRequests(res.data);
      }
    } catch (err: unknown) {
      error(extractApiErr(err, 'Không thể tải danh sách đơn của khách sạn'));
    } finally {
      setLoading(false);
    }
  }, [selectedHotelId, statusFilter, error]);

  useEffect(() => {
    void Promise.resolve().then(fetchHotelRequests);
  }, [fetchHotelRequests]);

  const handleOpenDecision = (item: StaffAbsenceRequestItem, action: 'APPROVE' | 'REJECT') => {
    setDecisionModalItem(item);
    setDecisionAction(action);
    setReviewNote(action === 'APPROVE' ? 'Đồng ý chấp thuận đơn vắng mặt' : 'Từ chối yêu cầu vắng mặt');
  };

  const handleConfirmDecision = async () => {
    if (!decisionModalItem) return;
    try {
      setIsSubmitting(true);
      const res = await staffAvailabilityApi.decideRequest(decisionModalItem.id, {
        decision: decisionAction,
        reviewNote: reviewNote.trim() || undefined,
        expectedVersion: decisionModalItem.version,
      });

      if (res.success) {
        success(res.message || 'Xử lý quyết định thành công');
        setDecisionModalItem(null);
        setReviewNote('');
        void fetchHotelRequests();
      }
    } catch (err: unknown) {
      error(extractApiErr(err, 'Không thể thực hiện phê duyệt'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING':
        return <Badge variant="warning" dot>Chờ duyệt</Badge>;
      case 'APPROVED':
        return <Badge variant="success" dot>Đã chấp thuận</Badge>;
      case 'REJECTED':
        return <Badge variant="danger" dot>Từ chối</Badge>;
      case 'WITHDRAWN':
        return <Badge variant="default">Nhân viên đã rút</Badge>;
      case 'REVOCATION_REQUESTED':
        return <Badge variant="info" dot>Yêu cầu thu hồi</Badge>;
      case 'REVOKED':
        return <Badge variant="warning">Đã thu hồi</Badge>;
      default:
        return <Badge variant="default">{status}</Badge>;
    }
  };

  const getRequestTypeName = (type: string) => {
    switch (type) {
      case 'LATE_ARRIVAL':
        return 'Đi muộn';
      case 'EARLY_LEAVE':
        return 'Về sớm';
      case 'SHORT_ABSENCE':
        return 'Vắng ngắn hạn';
      case 'LEAVE':
      default:
        return 'Nghỉ phép';
    }
  };

  return (
    <div className="space-y-6">
      <Breadcrumb
        pageTitle="Xét duyệt đơn nghỉ & khả dụng nhân sự"
        description="Phê duyệt hoặc từ chối thời gian vắng mặt của lễ tân; kiểm tra đơn đặt phòng và nhiệm vụ bị ảnh hưởng."
        items={[
          { label: 'Đơn nghỉ / đi muộn', href: '/staff-requests' },
          { label: 'Duyệt đơn & khả dụng' },
        ]}
        actions={
          <>
            <Button
              size="sm"
              variant="warning"
              onClick={() => setEmergencyModalOpen(true)}
              leftIcon={<AlertTriangle className="w-3.5 h-3.5" />}
            >
              Khóa vắng khẩn cấp
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={fetchHotelRequests}
              disabled={loading}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            >
              Làm mới
            </Button>
          </>
        }
      />

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div className="flex items-center gap-2 min-w-[260px]">
          <Building2 className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
          <Select
            value={selectedHotelId}
            onChange={(e) => setSelectedHotelId(e.target.value)}
            options={hotels.map((h) => ({
              value: String(h.id),
              label: `${h.name} (#${h.id})`,
            }))}
            className="w-full"
          />
        </div>

        <div className="flex items-center gap-2 min-w-[210px]">
          <Filter className="w-4 h-4 text-slate-400 shrink-0" />
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: 'ALL', label: 'Tất cả trạng thái' },
              { value: 'PENDING', label: 'Chờ duyệt' },
              { value: 'REVOCATION_REQUESTED', label: 'Yêu cầu thu hồi' },
              { value: 'APPROVED', label: 'Đã chấp thuận' },
              { value: 'REJECTED', label: 'Đã từ chối' },
              { value: 'WITHDRAWN', label: 'Đã tự rút' },
            ]}
            className="w-full"
          />
        </div>

        <div className="tabular-nums ml-auto text-xs text-slate-500 dark:text-slate-400">
          Tìm thấy: <strong className="text-slate-900 dark:text-slate-100">{requests.length}</strong> đơn
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
        {loading ? (
          <div className="p-5 space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-14 w-full rounded-lg ops-skeleton" />
            ))}
          </div>
        ) : requests.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <FileCheck2 className="w-10 h-10 mx-auto mb-3 text-slate-300 dark:text-slate-600" />
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Không có đơn xin phép nào theo bộ lọc hiện tại
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Các đơn xin nghỉ hoặc báo đi muộn từ nhân viên sẽ xuất hiện tại đây.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4">Nhân viên</th>
                  <th className="py-3 px-4">Loại đơn</th>
                  <th className="py-3 px-4">Thời gian vắng mặt</th>
                  <th className="py-3 px-4">Lý do</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4">Ghi chú phê duyệt</th>
                  <th className="py-3 px-4 text-right">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {requests.map((item) => {
                  const isSelf = String(item.staffUserId) === String(user?.id);
                  const isPending =
                    item.status === 'PENDING' || item.status === 'REVOCATION_REQUESTED';

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-brand-600 text-[#E8A700] flex items-center justify-center font-bold text-xs shrink-0">
                            {item.staffName ? item.staffName.charAt(0).toUpperCase() : 'NV'}
                          </div>
                          <div>
                            <span className="block text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {item.staffName || `Nhân viên #${item.staffUserId}`}
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-400">{item.staffEmail}</span>
                          </div>
                        </div>
                        {isSelf && (
                          <span className="inline-block mt-1 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                            Đơn của chính bạn
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <Badge variant="brand" size="sm">
                          {getRequestTypeName(item.requestType)}
                        </Badge>
                        <span className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400 block mt-1">
                          {new Date(item.createdAt).toLocaleString('vi-VN')}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 tabular-nums">
                        <div className="text-slate-900 dark:text-slate-100 text-xs font-medium">
                          {new Date(item.startAt).toLocaleString('vi-VN')}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          đến: {new Date(item.endAt).toLocaleString('vi-VN')}
                        </div>
                        {item.expectedArrivalAt && item.requestType === 'LATE_ARRIVAL' && (
                          <div className="text-xs font-medium text-amber-600 dark:text-amber-400 mt-0.5">
                            Dự kiến đến: {new Date(item.expectedArrivalAt).toLocaleTimeString('vi-VN')}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 max-w-xs text-xs">
                        <p className="text-slate-800 dark:text-slate-200 line-clamp-2">{item.reason}</p>
                        {item.contactInfo && (
                          <span className="tabular-nums text-slate-500 dark:text-slate-400 block mt-0.5">
                            SĐT: {item.contactInfo}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">{getStatusBadge(item.status)}</td>

                      <td className="py-3.5 px-4 max-w-xs text-xs">
                        {item.decisionNote ? (
                          <div className="bg-slate-50 dark:bg-slate-800/70 p-2 rounded-lg border border-slate-200 dark:border-slate-700">
                            <p className="text-slate-700 dark:text-slate-200 italic">&ldquo;{item.decisionNote}&rdquo;</p>
                            {item.decidedAt && (
                              <span className="tabular-nums text-[11px] text-slate-400 block mt-0.5">
                                {new Date(item.decidedAt).toLocaleString('vi-VN')}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenImpact(item)}
                          >
                            Xem tác động
                          </Button>
                          {isPending ? (
                            isSelf ? (
                              <span className="text-xs text-slate-400 italic px-1">
                                Không tự duyệt
                              </span>
                            ) : (
                              <>
                                <Button
                                  variant="success"
                                  size="sm"
                                  onClick={() => handleOpenDecision(item, 'APPROVE')}
                                >
                                  Duyệt
                                </Button>
                                <Button
                                  variant="danger"
                                  size="sm"
                                  onClick={() => handleOpenDecision(item, 'REJECT')}
                                >
                                  Từ chối
                                </Button>
                              </>
                            )
                          ) : (
                            <span className="text-xs text-slate-400 px-1">Đã xử lý</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Phê Duyệt / Từ Chối */}
      <Modal
        isOpen={Boolean(decisionModalItem)}
        onClose={() => setDecisionModalItem(null)}
        title={
          decisionAction === 'APPROVE'
            ? 'Phê duyệt đơn xin phép'
            : 'Từ chối đơn xin phép'
        }
        subtitle={
          decisionAction === 'APPROVE'
            ? 'Khi phê duyệt, hệ thống tự động khóa phân công tự động cho nhân viên trong khoảng thời gian vắng mặt.'
            : 'Nhập lý do từ chối để thông báo rõ cho nhân viên.'
        }
        maxWidth="md"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs space-y-1 text-slate-700 dark:text-slate-300">
            <p>
              Nhân viên: <strong className="text-slate-900 dark:text-slate-100">{decisionModalItem?.staffName}</strong>
            </p>
            <p>
              Loại đơn:{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {decisionModalItem && getRequestTypeName(decisionModalItem.requestType)}
              </strong>
            </p>
            <p className="tabular-nums">
              Khoảng thời gian:{' '}
              <span>
                {decisionModalItem &&
                  `${new Date(decisionModalItem.startAt).toLocaleString('vi-VN')} đến ${new Date(
                    decisionModalItem.endAt,
                  ).toLocaleString('vi-VN')}`}
              </span>
            </p>
          </div>

          <Textarea
            label="Ghi chú phê duyệt / lý do *"
            placeholder="Nhập ghi chú phản hồi..."
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            rows={3}
            required
          />

          <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button
              variant="outline"
              onClick={() => setDecisionModalItem(null)}
              disabled={isSubmitting}
            >
              Hủy
            </Button>
            <Button
              variant={decisionAction === 'APPROVE' ? 'success' : 'danger'}
              onClick={handleConfirmDecision}
              isLoading={isSubmitting}
            >
              {decisionAction === 'APPROVE' ? 'Xác nhận phê duyệt' : 'Xác nhận từ chối'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal Khóa Vắng Mặt Khẩn Cấp */}
      <Modal
        isOpen={emergencyModalOpen}
        onClose={() => setEmergencyModalOpen(false)}
        title="Xác nhận vắng mặt khẩn cấp tạm thời"
        subtitle="Dùng khi nhân sự gặp sự cố đột xuất chưa kịp tự gửi đơn để khóa phân công tự động ngay lập tức."
        maxWidth="md"
      >
        <form onSubmit={handleConfirmEmergency} className="space-y-4">
          <Input
            label="Mã nhân viên (Staff User ID) *"
            placeholder="Nhập mã ID nhân viên..."
            value={emergencyStaffId}
            onChange={(e) => setEmergencyStaffId(e.target.value)}
            required
          />
          <Input
            label="Thời điểm kết thúc vắng mặt *"
            type="datetime-local"
            value={emergencyEndAt}
            onChange={(e) => setEmergencyEndAt(e.target.value)}
            required
          />
          <Textarea
            label="Lý do vắng mặt khẩn cấp *"
            placeholder="Nhập lý do thực tế..."
            value={emergencyReason}
            onChange={(e) => setEmergencyReason(e.target.value)}
            rows={3}
            required
          />
          <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEmergencyModalOpen(false)}
              disabled={submittingEmergency}
            >
              Hủy
            </Button>
            <Button type="submit" variant="warning" isLoading={submittingEmergency}>
              Xác nhận khóa tạm thời
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Tác Động */}
      <Modal
        isOpen={impactModal.isOpen}
        onClose={() => setImpactModal((prev) => ({ ...prev, isOpen: false }))}
        title={`Tác động khi vắng mặt — ${impactModal.staffName}`}
        subtitle="Danh sách đơn đặt phòng và nhiệm vụ đang mở của nhân sự trong khoảng vắng mặt để quản lý điều phối hỗ trợ hoặc bàn giao."
        maxWidth="lg"
      >
        <div className="space-y-4 text-xs">
          {impactModal.loading ? (
            <div className="space-y-2.5 py-4">
              <div className="h-12 w-full rounded-lg ops-skeleton" />
              <div className="h-12 w-full rounded-lg ops-skeleton" />
            </div>
          ) : (
            <>
              <div>
                <h4 className="tabular-nums font-bold text-slate-900 dark:text-slate-100 mb-2">
                  1. Đơn đặt phòng trùng khoảng nghỉ ({impactModal.affectedBookings.length})
                </h4>
                {impactModal.affectedBookings.length === 0 ? (
                  <p className="text-slate-500 dark:text-slate-400">
                    Không có đơn đặt phòng nào bị ảnh hưởng trong khoảng thời gian này.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-44 overflow-y-auto">
                    {impactModal.affectedBookings.map((b) => (
                      <div
                        key={b.id}
                        className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                            #{b.bookingCode || b.id} — {b.contactName} (
                            {translateBookingStatusVi(b.status)})
                          </div>
                          <div className="tabular-nums text-slate-500 dark:text-slate-400 text-[11px]">
                            Nhận phòng: {new Date(b.checkInAt).toLocaleString('vi-VN')}
                          </div>
                        </div>
                        <Link href="/bookings">
                          <Button size="sm">Điều phối bàn giao</Button>
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="tabular-nums font-bold text-slate-900 dark:text-slate-100 mb-2">
                  2. Tác vụ phục vụ đang mở ({impactModal.affectedTasks.length})
                </h4>
                {impactModal.affectedTasks.length === 0 ? (
                  <p className="text-slate-500 dark:text-slate-400">
                    Không có tác vụ đang mở nào bị tồn đọng.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {impactModal.affectedTasks.map((t) => (
                      <div
                        key={t.id}
                        className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                            Phiếu #{t.id}: {t.title || 'Tác vụ phục vụ'} (
                            {translateWorkTaskStatusVi(t.status)})
                          </div>
                          <div className="tabular-nums text-slate-500 dark:text-slate-400 text-[11px]">
                            Đơn đặt phòng #{t.bookingId}
                          </div>
                        </div>
                        <Link href="/bookings">
                          <Button size="sm" variant="outline">Xử lý bàn giao</Button>
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}
