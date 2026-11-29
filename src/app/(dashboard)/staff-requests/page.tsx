'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  CalendarClock,
  Plus,
  RefreshCw,
  FileText,
  Building2,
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
  AbsenceRequestType,
} from '@/services/api/staff-availability.api';
import { hotelStaffApi } from '@/services/api/hotel-staff.api';

interface StaffHotelRelation {
  staffUserId?: string | number;
  hotelId?: string | number;
  hotelName?: string;
  status?: string;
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

export default function StaffRequestsPage() {
  const { user } = useAuth();
  const { success, error } = useToast();

  const [requests, setRequests] = useState<StaffAbsenceRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hotelId, setHotelId] = useState<string>('');
  const [hotelName, setHotelName] = useState<string>('');

  const [requestType, setRequestType] = useState<AbsenceRequestType>('LATE_ARRIVAL');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [expectedArrivalAt, setExpectedArrivalAt] = useState('');
  const [reason, setReason] = useState('');
  const [contactInfo, setContactInfo] = useState('');

  const [withdrawModalItem, setWithdrawModalItem] = useState<StaffAbsenceRequestItem | null>(null);
  const [withdrawReason, setWithdrawReason] = useState('');

  const fetchMyRequests = useCallback(async () => {
    try {
      setLoading(true);
      const res = await staffAvailabilityApi.getMyRequests();
      if (res.success && Array.isArray(res.data)) {
        setRequests(res.data);
      }
    } catch (err: unknown) {
      error(extractApiErr(err, 'Không thể tải danh sách đơn'));
    } finally {
      setLoading(false);
    }
  }, [error]);

  useEffect(() => {
    const fetchUserHotel = async () => {
      try {
        const staffRes = await hotelStaffApi.getAll();
        if (staffRes.data && Array.isArray(staffRes.data)) {
          const myRelation = (staffRes.data as StaffHotelRelation[]).find(
            (s) => String(s.staffUserId) === String(user?.id) && s.status === 'ACTIVE',
          );
          if (myRelation) {
            setHotelId(String(myRelation.hotelId));
            setHotelName(myRelation.hotelName || `Khách sạn #${myRelation.hotelId}`);
          }
        }
      } catch (err) {
        console.error('Failed to fetch staff hotel relation', err);
      }
    };

    void Promise.resolve().then(() => {
      void fetchUserHotel();
      void fetchMyRequests();
    });
  }, [user, fetchMyRequests]);

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hotelId) {
      error('Bạn chưa được gán vào khách sạn nào đang hoạt động');
      return;
    }
    if (!startAt || !endAt || !reason.trim()) {
      error('Vui lòng điền đầy đủ thời gian và lý do vắng mặt');
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await staffAvailabilityApi.submitRequest({
        hotelId,
        requestType,
        startAt: new Date(startAt).toISOString(),
        endAt: new Date(endAt).toISOString(),
        expectedArrivalAt: expectedArrivalAt ? new Date(expectedArrivalAt).toISOString() : undefined,
        reason: reason.trim(),
        contactInfo: contactInfo.trim() || undefined,
      });

      if (res.success) {
        success('Nộp đơn xin phép thành công, đang chờ quản lý phê duyệt.');
        setIsCreateModalOpen(false);
        setRequestType('LATE_ARRIVAL');
        setStartAt('');
        setEndAt('');
        setExpectedArrivalAt('');
        setReason('');
        setContactInfo('');
        void fetchMyRequests();
      }
    } catch (err: unknown) {
      error(extractApiErr(err, 'Có lỗi xảy ra khi nộp đơn'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleWithdraw = async () => {
    if (!withdrawModalItem) return;
    try {
      setIsSubmitting(true);
      const res = await staffAvailabilityApi.withdrawRequest(withdrawModalItem.id, {
        reason: withdrawReason.trim() || undefined,
        expectedVersion: withdrawModalItem.version,
      });

      if (res.success) {
        success(res.message || 'Thao tác rút đơn thành công');
        setWithdrawModalItem(null);
        setWithdrawReason('');
        void fetchMyRequests();
      }
    } catch (err: unknown) {
      error(extractApiErr(err, 'Không thể rút đơn'));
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
        return <Badge variant="default">Đã tự rút</Badge>;
      case 'REVOCATION_REQUESTED':
        return <Badge variant="info" dot>Đang xin thu hồi</Badge>;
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
        return 'Vắng mặt ngắn hạn';
      case 'LEAVE':
      default:
        return 'Nghỉ phép';
    }
  };

  return (
    <div className="space-y-6">
      <Breadcrumb
        pageTitle="Đơn xin nghỉ & báo đi muộn"
        description="Đăng ký khoảng thời gian vắng mặt có phê duyệt để hệ thống tự động điều phối phân công đơn đặt phòng công bằng."
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={fetchMyRequests}
              disabled={loading}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            >
              Làm mới
            </Button>
            <Button
              size="sm"
              onClick={() => setIsCreateModalOpen(true)}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              Tạo đơn mới
            </Button>
          </>
        }
      />

      {hotelName && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-600 dark:text-slate-300 shadow-2xs">
          <Building2 className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
          <span>
            Khách sạn công tác hiện tại:{' '}
            <strong className="text-slate-900 dark:text-slate-100">{hotelName}</strong>
          </span>
        </div>
      )}

      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FileText className="w-4 h-4 text-brand-600 dark:text-brand-400" />
            <span>Lịch sử đơn xin phép</span>
          </h2>
          <span className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
            Tổng cộng: <strong className="text-slate-900 dark:text-slate-100">{requests.length}</strong> đơn
          </span>
        </div>

        {loading ? (
          <div className="p-5 space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-14 w-full rounded-lg ops-skeleton" />
            ))}
          </div>
        ) : requests.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <CalendarClock className="w-10 h-10 mx-auto mb-3 text-slate-300 dark:text-slate-600" />
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Bạn chưa gửi đơn xin nghỉ hoặc đi muộn nào
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              Khi cần nghỉ phép, đi muộn hoặc vắng mặt giữa ca, hãy bấm &ldquo;Tạo đơn mới&rdquo; để thông báo tới quản lý khách sạn.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4">Loại đơn</th>
                  <th className="py-3 px-4">Thời gian vắng mặt</th>
                  <th className="py-3 px-4">Lý do</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4">Ghi chú phê duyệt</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {requests.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4">
                      <Badge variant="brand" size="sm">
                        {getRequestTypeName(item.requestType)}
                      </Badge>
                      <div className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        Tạo: {new Date(item.createdAt).toLocaleString('vi-VN')}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 tabular-nums">
                      <div className="font-medium text-slate-900 dark:text-slate-100 text-xs">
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

                    <td className="py-3.5 px-4 max-w-xs">
                      <p className="text-slate-800 dark:text-slate-200 line-clamp-2 text-xs">{item.reason}</p>
                      {item.contactInfo && (
                        <span className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                          Liên hệ: {item.contactInfo}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">{getStatusBadge(item.status)}</td>

                    <td className="py-3.5 px-4 max-w-xs text-xs">
                      {item.decisionNote ? (
                        <div className="bg-slate-50 dark:bg-slate-800/70 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700">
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
                      {item.status === 'PENDING' && (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setWithdrawModalItem(item)}
                        >
                          Rút đơn
                        </Button>
                      )}
                      {item.status === 'APPROVED' && (
                        <Button
                          variant="warning"
                          size="sm"
                          onClick={() => setWithdrawModalItem(item)}
                        >
                          Xin thu hồi
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Tạo đơn xin phép vắng mặt / đi muộn"
        subtitle="Hệ thống sẽ chuyển đơn tới quản lý khách sạn để phê duyệt khoảng thời gian không khả dụng"
        maxWidth="lg"
      >
        <form onSubmit={handleSubmitRequest} className="space-y-4">
          <Select
            label="Loại đơn xin phép *"
            value={requestType}
            onChange={(e) => setRequestType(e.target.value as AbsenceRequestType)}
            options={[
              { value: 'LATE_ARRIVAL', label: 'Xin đi muộn (báo thời gian đến dự kiến)' },
              { value: 'LEAVE', label: 'Xin nghỉ phép (cả ngày hoặc nhiều ngày)' },
              { value: 'EARLY_LEAVE', label: 'Xin về sớm' },
              { value: 'SHORT_ABSENCE', label: 'Vắng mặt tạm thời giữa ca' },
            ]}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Thời điểm bắt đầu *"
              type="datetime-local"
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              required
            />
            <Input
              label="Thời điểm kết thúc *"
              type="datetime-local"
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
              required
            />
          </div>

          {requestType === 'LATE_ARRIVAL' && (
            <Input
              label="Thời điểm dự kiến đến quầy"
              type="datetime-local"
              value={expectedArrivalAt}
              onChange={(e) => setExpectedArrivalAt(e.target.value)}
              helperText="Nếu để trống, hệ thống mặc định tính bằng thời điểm kết thúc vắng mặt"
            />
          )}

          <Textarea
            label="Lý do vắng mặt *"
            placeholder="Nêu rõ lý do (ví dụ: việc gia đình, khám bệnh, sự cố giao thông...)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            required
          />

          <Input
            label="Thông tin liên lạc khẩn cấp (tùy chọn)"
            placeholder="Số điện thoại hoặc phương thức liên hệ khi cần"
            value={contactInfo}
            onChange={(e) => setContactInfo(e.target.value)}
          />

          <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsCreateModalOpen(false)}
              disabled={isSubmitting}
            >
              Hủy
            </Button>
            <Button type="submit" isLoading={isSubmitting}>
              Gửi đơn xin phép
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(withdrawModalItem)}
        onClose={() => setWithdrawModalItem(null)}
        title={
          withdrawModalItem?.status === 'APPROVED'
            ? 'Yêu cầu thu hồi đơn đã duyệt'
            : 'Xác nhận rút đơn xin phép'
        }
        subtitle={
          withdrawModalItem?.status === 'APPROVED'
            ? 'Đơn này đã được quản lý duyệt. Yêu cầu thu hồi cần quản lý chấp thuận để khôi phục trạng thái sẵn sàng.'
            : 'Bạn có chắc chắn muốn hủy đơn xin phép này khi đang chờ duyệt không?'
        }
        maxWidth="md"
      >
        <div className="space-y-4">
          <Input
            label="Lý do rút / thu hồi (tùy chọn)"
            placeholder="Ví dụ: Đã sắp xếp được việc, có thể đi làm đúng giờ..."
            value={withdrawReason}
            onChange={(e) => setWithdrawReason(e.target.value)}
          />

          <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button
              variant="outline"
              onClick={() => setWithdrawModalItem(null)}
              disabled={isSubmitting}
            >
              Đóng
            </Button>
            <Button
              variant="danger"
              onClick={handleWithdraw}
              isLoading={isSubmitting}
            >
              Xác nhận rút đơn
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
