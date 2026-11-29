'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import {
  approvalsApi,
  ApprovalRequestItem,
  ApprovalRequestType,
  ApprovalStatus,
} from '@/services/api/approvals.api';
import { hotelsApi } from '@/services/api/hotels.api';
import { Hotel } from '@/types/hotel';
import { formatCurrency } from '@/lib/utils';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Plus,
  RefreshCw,
} from 'lucide-react';

const REQUEST_TYPE_MAP: Record<
  ApprovalRequestType,
  { label: string; variant: 'danger' | 'warning' | 'info' | 'brand' | 'success' }
> = {
  REFUND: { label: 'Hoàn tiền khách', variant: 'danger' },
  DISCOUNT: { label: 'Giảm giá / Chiết khấu', variant: 'warning' },
  RATE_OVERRIDE: { label: 'Điều chỉnh giá phòng', variant: 'info' },
  SERVICE_RECOVERY: { label: 'Bồi thường dịch vụ', variant: 'brand' },
  COMPLIMENTARY: { label: 'Tặng dịch vụ miễn phí', variant: 'success' },
};

const STATUS_MAP: Record<
  ApprovalStatus,
  { label: string; variant: 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'neutral' }
> = {
  PENDING: { label: 'Chờ quản lý duyệt', variant: 'warning' },
  APPROVED: { label: 'Đã phê duyệt', variant: 'success' },
  REJECTED: { label: 'Đã từ chối', variant: 'danger' },
  CANCELLED: { label: 'Đã hủy', variant: 'neutral' },
  EXECUTED: { label: 'Đã thực thi', variant: 'brand' },
};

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

export default function ApprovalsPage() {
  const { user, isAdmin } = useAuth();

  const [requests, setRequests] = useState<ApprovalRequestItem[]>([]);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Create Modal
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    hotelId: '',
    bookingId: '',
    serviceRequestId: '',
    requestType: 'REFUND' as ApprovalRequestType,
    requestedAmount: 0,
    reason: '',
    evidenceNotes: '',
  });

  // Decide Modal
  const [selectedRequest, setSelectedRequest] = useState<ApprovalRequestItem | null>(null);
  const [decision, setDecision] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [decisionNote, setDecisionNote] = useState('');
  const [isDecideModalOpen, setIsDecideModalOpen] = useState(false);

  const [submitting, setSubmitting] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [res, hotelsRes] = await Promise.all([
        approvalsApi.getAll(),
        hotelsApi.getAll({ perPage: 100 }),
      ]);
      setRequests(res.data || []);
      setHotels(hotelsRes.data || []);
      if (hotelsRes.data?.length > 0 && !createForm.hotelId) {
        setCreateForm((prev) => ({ ...prev, hotelId: String(hotelsRes.data[0].id) }));
      }
    } catch (err: unknown) {
      console.error('Lỗi tải danh sách phê duyệt:', err);
    } finally {
      setLoading(false);
    }
  }, [createForm.hotelId]);

  useEffect(() => {
    void Promise.resolve().then(fetchData);
  }, [fetchData]);

  // Submit create
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await approvalsApi.create({
        hotelId: createForm.hotelId,
        bookingId: createForm.bookingId ? Number(createForm.bookingId) : undefined,
        serviceRequestId: createForm.serviceRequestId ? Number(createForm.serviceRequestId) : undefined,
        requestType: createForm.requestType,
        requestedAmount: Number(createForm.requestedAmount),
        reason: createForm.reason,
        evidenceNotes: createForm.evidenceNotes || undefined,
      });

      setNotice({ type: 'success', message: 'Tạo đề xuất phê duyệt thành công. Đang chờ quản lý xét duyệt.' });
      setIsCreateModalOpen(false);
      setCreateForm((prev) => ({
        ...prev,
        bookingId: '',
        serviceRequestId: '',
        requestedAmount: 0,
        reason: '',
        evidenceNotes: '',
      }));
      fetchData();
    } catch (err: unknown) {
      setNotice({ type: 'error', message: extractErrorMessage(err, 'Không thể tạo đề xuất phê duyệt.') });
    } finally {
      setSubmitting(false);
    }
  };

  // Submit decision
  const handleDecide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest) return;
    try {
      setSubmitting(true);
      await approvalsApi.decide(selectedRequest.id, {
        decision,
        decisionNote: decisionNote || undefined,
      });

      setNotice({
        type: 'success',
        message: `Đã ${decision === 'APPROVED' ? 'phê duyệt' : 'từ chối'} đề xuất #${selectedRequest.id} thành công.`,
      });
      setIsDecideModalOpen(false);
      fetchData();
    } catch (err: unknown) {
      setNotice({ type: 'error', message: extractErrorMessage(err, 'Không thể thực hiện xét duyệt.') });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredRequests = requests.filter((r) => {
    if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
    return true;
  });

  const controlClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

  return (
    <div className="space-y-5">
      <Breadcrumb
        pageTitle="Xét Duyệt Hạn Mức & Bồi Thường Tài Chính"
        description="Quy trình kiểm soát chéo hai cấp: nhân viên lễ tân lập đề xuất, quản lý khách sạn thẩm định và phê duyệt"
        items={[{ label: 'Vận hành & tài chính' }, { label: 'Xét duyệt hạn mức' }]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />}
              onClick={fetchData}
            >
              Làm mới
            </Button>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => setIsCreateModalOpen(true)}
            >
              Tạo đề xuất
            </Button>
          </div>
        }
      />

      {/* Notice */}
      {notice && (
        <div
          className={`flex items-center justify-between rounded-xl px-4 py-3 text-xs font-medium border ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800/60 dark:text-emerald-300'
              : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800/60 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            )}
            <span>{notice.message}</span>
          </div>
          <button
            onClick={() => setNotice(null)}
            className="text-xs font-semibold underline hover:opacity-80 cursor-pointer ml-3"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Main Queue Card */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-brand-200/70 bg-brand-50 text-brand-700 dark:border-brand-800/60 dark:bg-brand-950/40 dark:text-brand-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Hàng đợi xét duyệt tài chính & dịch vụ
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Người tạo đề xuất không được tự phê duyệt yêu cầu của chính mình
              </p>
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-brand-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {st === 'ALL' ? 'Tất cả' : STATUS_MAP[st]?.label || st}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 text-slate-600 dark:bg-slate-800/60 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-4 font-semibold">Mã</th>
                <th className="py-3 px-4 font-semibold">Khách sạn</th>
                <th className="py-3 px-4 font-semibold">Loại yêu cầu</th>
                <th className="py-3 px-4 font-semibold text-right">Số tiền đề xuất</th>
                <th className="py-3 px-4 font-semibold">Người đề xuất</th>
                <th className="py-3 px-4 font-semibold">Lý do</th>
                <th className="py-3 px-4 font-semibold">Trạng thái</th>
                <th className="py-3 px-4 font-semibold">Người duyệt</th>
                <th className="py-3 px-4 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx}>
                    {Array.from({ length: 9 }).map((__, colIdx) => (
                      <td key={colIdx} className="py-3.5 px-4">
                        <div className="h-4 w-full max-w-[110px] rounded ops-skeleton" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    Không có đề xuất phê duyệt nào phù hợp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                filteredRequests.map((r) => {
                  const typeCfg = REQUEST_TYPE_MAP[r.requestType] || {
                    label: r.requestType,
                    variant: 'info' as const,
                  };
                  const isRequester = String(user?.id) === String(r.requesterStaffId);
                  const canDecide =
                    (isAdmin || user?.role === 'EMPLOYEE') && !isRequester && r.status === 'PENDING';

                  return (
                    <tr
                      key={r.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        #{r.id}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-200">
                        {r.hotelName || `#${r.hotelId}`}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={typeCfg.variant}>{typeCfg.label}</Badge>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-rose-600 dark:text-rose-400">
                        {r.requestedAmount ? formatCurrency(Number(r.requestedAmount)) : '—'}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                        {r.requesterName || `#${r.requesterStaffId}`}
                        {isRequester && (
                          <span className="ml-1.5 text-[11px] text-brand-600 dark:text-brand-400 font-semibold">
                            (Bạn)
                          </span>
                        )}
                      </td>
                      <td
                        className="py-3 px-4 max-w-xs truncate text-slate-600 dark:text-slate-400"
                        title={r.reason}
                      >
                        {r.reason}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={STATUS_MAP[r.status]?.variant || 'neutral'} dot>
                          {STATUS_MAP[r.status]?.label || r.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                        {r.approverName || (r.approverStaffId ? `#${r.approverStaffId}` : '—')}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canDecide ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="success"
                              size="sm"
                              onClick={() => {
                                setSelectedRequest(r);
                                setDecision('APPROVED');
                                setDecisionNote('');
                                setIsDecideModalOpen(true);
                              }}
                            >
                              Duyệt
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => {
                                setSelectedRequest(r);
                                setDecision('REJECTED');
                                setDecisionNote('');
                                setIsDecideModalOpen(true);
                              }}
                            >
                              Từ chối
                            </Button>
                          </div>
                        ) : isRequester && r.status === 'PENDING' ? (
                          <span className="text-[11px] text-slate-400 dark:text-slate-500">
                            Chờ cấp quản lý duyệt
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400 dark:text-slate-500">Đã chốt</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Tạo Đề Xuất Phê Duyệt Tài Chính / Dịch Vụ"
        maxWidth="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4 text-xs">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Khách sạn áp dụng <span className="text-rose-500">*</span>
            </label>
            <select
              required
              value={createForm.hotelId}
              onChange={(e) => setCreateForm((prev) => ({ ...prev, hotelId: e.target.value }))}
              className={controlClass}
            >
              <option value="">-- Chọn khách sạn --</option>
              {hotels.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Loại đề xuất <span className="text-rose-500">*</span>
              </label>
              <select
                value={createForm.requestType}
                onChange={(e) =>
                  setCreateForm((prev) => ({
                    ...prev,
                    requestType: e.target.value as ApprovalRequestType,
                  }))
                }
                className={controlClass}
              >
                <option value="REFUND">Hoàn tiền khách</option>
                <option value="DISCOUNT">Giảm giá / Chiết khấu</option>
                <option value="RATE_OVERRIDE">Điều chỉnh giá phòng</option>
                <option value="SERVICE_RECOVERY">Bồi thường dịch vụ</option>
                <option value="COMPLIMENTARY">Tặng dịch vụ miễn phí</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Số tiền đề xuất (VNĐ)
              </label>
              <input
                type="number"
                min={0}
                step={50000}
                value={createForm.requestedAmount}
                onChange={(e) =>
                  setCreateForm((prev) => ({ ...prev, requestedAmount: Number(e.target.value) }))
                }
                className={`${controlClass} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Mã đơn đặt phòng (nếu có)
              </label>
              <input
                type="text"
                placeholder="ID đơn đặt phòng..."
                value={createForm.bookingId}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, bookingId: e.target.value }))}
                className={`${controlClass} font-mono tabular-nums`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Mã yêu cầu dịch vụ (nếu có)
              </label>
              <input
                type="text"
                placeholder="ID yêu cầu dịch vụ..."
                value={createForm.serviceRequestId}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, serviceRequestId: e.target.value }))}
                className={`${controlClass} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Lý do đề xuất <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={2}
              value={createForm.reason}
              onChange={(e) => setCreateForm((prev) => ({ ...prev, reason: e.target.value }))}
              placeholder="VD: Khách phản ánh điều hòa kêu to, đề xuất giảm 200.000đ bồi thường thiện chí..."
              className={controlClass}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Bằng chứng / Ghi chú đối soát kèm theo
            </label>
            <textarea
              rows={2}
              value={createForm.evidenceNotes}
              onChange={(e) => setCreateForm((prev) => ({ ...prev, evidenceNotes: e.target.value }))}
              placeholder="Ghi chú biên bản kiểm tra kỹ thuật hoặc chứng từ liên quan..."
              className={controlClass}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button variant="outline" size="sm" onClick={() => setIsCreateModalOpen(false)}>
              Hủy
            </Button>
            <Button variant="primary" size="sm" type="submit" isLoading={submitting}>
              Gửi đề xuất
            </Button>
          </div>
        </form>
      </Modal>

      {/* Decide Modal */}
      <Modal
        isOpen={isDecideModalOpen}
        onClose={() => setIsDecideModalOpen(false)}
        title={decision === 'APPROVED' ? 'Phê Duyệt Đề Xuất Tài Chính' : 'Từ Chối Đề Xuất'}
        maxWidth="md"
      >
        <form onSubmit={handleDecide} className="space-y-4 text-xs">
          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
            {decision === 'APPROVED' ? (
              <span>
                Bạn sắp phê duyệt đề xuất <strong className="font-mono">#{selectedRequest?.id}</strong> với
                số tiền{' '}
                <strong className="text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                  {formatCurrency(Number(selectedRequest?.requestedAmount || 0))}
                </strong>
                . Thao tác này sẽ ghi nhận vào nhật ký kiểm toán và kích hoạt điều chỉnh tương ứng.
              </span>
            ) : (
              <span>
                Bạn sắp từ chối đề xuất <strong className="font-mono">#{selectedRequest?.id}</strong>. Yêu
                cầu sẽ được đóng lại.
              </span>
            )}
          </p>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300">
            <span className="font-semibold">Lý do từ nhân viên đề xuất:</span> {selectedRequest?.reason}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Ghi chú xét duyệt của quản lý
            </label>
            <textarea
              rows={2}
              value={decisionNote}
              onChange={(e) => setDecisionNote(e.target.value)}
              placeholder="Ghi chú căn cứ phê duyệt hoặc lý do từ chối..."
              className={controlClass}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button variant="outline" size="sm" onClick={() => setIsDecideModalOpen(false)}>
              Hủy
            </Button>
            <Button
              variant={decision === 'APPROVED' ? 'primary' : 'danger'}
              size="sm"
              type="submit"
              isLoading={submitting}
            >
              {decision === 'APPROVED' ? 'Xác nhận phê duyệt' : 'Xác nhận từ chối'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
