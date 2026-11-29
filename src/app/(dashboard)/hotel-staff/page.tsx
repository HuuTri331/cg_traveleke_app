'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { hotelStaffApi, HotelStaffItem } from '@/services/api/hotel-staff.api';
import { hotelsApi } from '@/services/api/hotels.api';
import { usersApi } from '@/services/api/users.api';
import { Hotel } from '@/types/hotel';
import { UserProfile } from '@/types/auth';
import { useAuth } from '@/features/auth/hooks/useAuth';
import {
  Users,
  Building2,
  Plus,
  Trash2,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertCircle,
  Phone,
  Mail,
} from 'lucide-react';

const STAFF_ROLE_MAP: Record<string, { label: string; variant: 'brand' | 'info' | 'success' | 'warning' }> = {
  MANAGER: { label: 'Quản lý khách sạn', variant: 'brand' },
  EMPLOYEE: { label: 'Lễ tân khách sạn', variant: 'info' },
  QUAN_LY: { label: 'Quản lý khách sạn', variant: 'brand' },
  LE_TAN: { label: 'Lễ tân khách sạn', variant: 'info' },
  BUONG_PHONG: { label: 'Bộ phận buồng phòng', variant: 'warning' },
  KE_TOAN: { label: 'Kế toán / Thu ngân', variant: 'success' },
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

export default function HotelStaffPage() {
  const { isAdmin } = useAuth();
  const [assignments, setAssignments] = useState<HotelStaffItem[]>([]);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [staffUsers, setStaffUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedHotelFilter, setSelectedHotelFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Modal State
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({
    hotelId: '',
    staffUserId: '',
    staffRole: 'LE_TAN',
  });
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Delete Confirm State
  const [deleteTarget, setDeleteTarget] = useState<HotelStaffItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [assignmentsRes, hotelsRes, usersRes] = await Promise.all([
        hotelStaffApi.getAll(),
        hotelsApi.getAll({ perPage: 100 }),
        usersApi.getAllStaff().catch(() => []),
      ]);
      setAssignments(assignmentsRes.data || []);
      setHotels(hotelsRes.data || []);
      setStaffUsers(usersRes || []);
    } catch (err: unknown) {
      console.error('Lỗi tải danh sách phân công:', err);
      setNotice({
        type: 'error',
        message: extractErrorMessage(err, 'Không thể tải dữ liệu phân công nhân sự.'),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(fetchData);
  }, [fetchData]);

  // Handle assign staff
  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignForm.hotelId || !assignForm.staffUserId) {
      setNotice({
        type: 'error',
        message: 'Vui lòng chọn khách sạn và nhân viên được phân công.',
      });
      return;
    }

    try {
      setSubmitting(true);
      await hotelStaffApi.assign({
        hotelId: assignForm.hotelId,
        staffUserId: assignForm.staffUserId,
        staffRole: assignForm.staffRole,
      });

      setNotice({
        type: 'success',
        message: 'Phân công nhân viên vào khách sạn thành công.',
      });
      setIsAssignModalOpen(false);
      setAssignForm({ hotelId: '', staffUserId: '', staffRole: 'LE_TAN' });
      fetchData();
    } catch (err: unknown) {
      console.error('Lỗi phân công nhân viên:', err);
      setNotice({
        type: 'error',
        message: extractErrorMessage(err, 'Không thể phân công nhân viên.'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Handle remove assignment
  const handleRemove = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await hotelStaffApi.remove(deleteTarget.id);
      setNotice({
        type: 'success',
        message: `Đã gỡ phân công của nhân viên ${deleteTarget.staffName} khỏi ${deleteTarget.hotelName}.`,
      });
      setDeleteTarget(null);
      fetchData();
    } catch (err: unknown) {
      console.error('Lỗi gỡ phân công:', err);
      setNotice({
        type: 'error',
        message: extractErrorMessage(err, 'Không thể gỡ phân công.'),
      });
    } finally {
      setDeleting(false);
    }
  };

  // Filtered assignments
  const filteredAssignments = assignments.filter((item) => {
    if (selectedHotelFilter !== 'ALL' && String(item.hotelId) !== String(selectedHotelFilter)) {
      return false;
    }
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      item.staffName?.toLowerCase().includes(q) ||
      item.staffEmail?.toLowerCase().includes(q) ||
      item.hotelName?.toLowerCase().includes(q) ||
      item.staffRole?.toLowerCase().includes(q)
    );
  });

  const controlClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

  return (
    <div className="space-y-5">
      <Breadcrumb
        pageTitle="Phân Công Nhân Sự Khách Sạn"
        description="Gán nhân sự phụ trách vận hành lễ tân, buồng phòng, kế toán và quản lý theo từng cơ sở lưu trú"
        items={[{ label: 'Quản lý nhân sự' }, { label: 'Phân công cơ sở' }]}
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
            {isAdmin && (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => setIsAssignModalOpen(true)}
              >
                Phân công mới
              </Button>
            )}
          </div>
        }
      />

      {/* Notice alert */}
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

      {/* Main Container */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        {/* Filter Bar */}
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md w-full">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <Search className="h-4 w-4" />
            </span>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm theo tên nhân viên, email, khách sạn..."
              className="h-9 w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400 shrink-0">
              Cơ sở:
            </span>
            <select
              value={selectedHotelFilter}
              onChange={(e) => setSelectedHotelFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="ALL">Tất cả khách sạn ({assignments.length})</option>
              {hotels.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-semibold">
              <tr>
                <th className="px-5 py-3">Nhân viên phụ trách</th>
                <th className="px-5 py-3">Khách sạn được giao</th>
                <th className="px-5 py-3">Vai trò</th>
                <th className="px-5 py-3">Ngày phân công</th>
                <th className="px-5 py-3">Trạng thái</th>
                {isAdmin && <th className="px-5 py-3 text-right">Thao tác</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    {Array.from({ length: isAdmin ? 6 : 5 }).map((__, colIdx) => (
                      <td key={colIdx} className="px-5 py-3.5">
                        <div className="h-4 w-full max-w-[140px] rounded ops-skeleton" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filteredAssignments.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5} className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                    <Users className="h-7 w-7 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                    Chưa có bản ghi phân công nào phù hợp với tiêu chí lọc.
                  </td>
                </tr>
              ) : (
                filteredAssignments.map((a) => {
                  const roleConfig = STAFF_ROLE_MAP[a.staffRole] || {
                    label: a.staffRole,
                    variant: 'info' as const,
                  };

                  return (
                    <tr
                      key={a.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Nhân viên */}
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2.5">
                          <div className="h-8 w-8 shrink-0 rounded-lg bg-brand-600 text-[#E8A700] flex items-center justify-center font-bold text-xs uppercase">
                            {a.staffName ? a.staffName.slice(0, 2) : 'NV'}
                          </div>
                          <div>
                            <div>{a.staffName || 'Nhân viên'}</div>
                            <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-3">
                              {a.staffPhone && (
                                <span className="flex items-center gap-1 tabular-nums">
                                  <Phone className="h-3 w-3" />
                                  {a.staffPhone}
                                </span>
                              )}
                              {a.staffEmail && (
                                <span className="flex items-center gap-1">
                                  <Mail className="h-3 w-3" />
                                  {a.staffEmail}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Khách sạn */}
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                          <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>{a.hotelName || 'Khách sạn liên kết'}</span>
                        </div>
                        {a.hotelAddress && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs mt-0.5">
                            {a.hotelAddress}
                          </div>
                        )}
                      </td>

                      {/* Vai trò */}
                      <td className="px-5 py-3.5">
                        <Badge variant={roleConfig.variant}>{roleConfig.label}</Badge>
                      </td>

                      {/* Ngày phân công */}
                      <td className="px-5 py-3.5 text-slate-600 dark:text-slate-400 tabular-nums">
                        {new Date(a.assignedAt).toLocaleDateString('vi-VN')}
                      </td>

                      {/* Trạng thái */}
                      <td className="px-5 py-3.5">
                        <Badge variant={a.status === 'ACTIVE' ? 'success' : 'neutral'} dot>
                          {a.status === 'ACTIVE' ? 'Đang hoạt động' : a.status}
                        </Badge>
                      </td>

                      {/* Hành động */}
                      {isAdmin && (
                        <td className="px-5 py-3.5 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon={<Trash2 className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />}
                            onClick={() => setDeleteTarget(a)}
                          >
                            Gỡ
                          </Button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Phân Công Mới */}
      <Modal
        isOpen={isAssignModalOpen}
        onClose={() => !submitting && setIsAssignModalOpen(false)}
        title="Phân Công Nhân Viên Phụ Trách Khách Sạn"
        subtitle="Chọn nhân sự và cơ sở lưu trú để chỉ định nhiệm vụ vận hành"
        maxWidth="lg"
      >
        <form onSubmit={handleAssign} className="space-y-4 text-xs">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Chọn khách sạn <span className="text-rose-500">*</span>
            </label>
            <select
              required
              value={assignForm.hotelId}
              onChange={(e) => setAssignForm((prev) => ({ ...prev, hotelId: e.target.value }))}
              className={controlClass}
            >
              <option value="">-- Chọn cơ sở lưu trú --</option>
              {hotels.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} ({h.address})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Chọn nhân viên <span className="text-rose-500">*</span>
            </label>
            <select
              required
              value={assignForm.staffUserId}
              onChange={(e) => setAssignForm((prev) => ({ ...prev, staffUserId: e.target.value }))}
              className={controlClass}
            >
              <option value="">-- Chọn tài khoản nhân viên --</option>
              {staffUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName} ({u.email}) · {u.role}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Vai trò phụ trách
            </label>
            <select
              value={assignForm.staffRole}
              onChange={(e) => setAssignForm((prev) => ({ ...prev, staffRole: e.target.value }))}
              className={controlClass}
            >
              <option value="QUAN_LY">Quản lý khách sạn</option>
              <option value="LE_TAN">Lễ tân khách sạn</option>
              <option value="BUONG_PHONG">Bộ phận buồng phòng</option>
              <option value="KE_TOAN">Kế toán / Thu ngân</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              size="sm"
              disabled={submitting}
              onClick={() => setIsAssignModalOpen(false)}
            >
              Hủy
            </Button>
            <Button variant="primary" size="sm" isLoading={submitting} type="submit">
              Lưu phân công
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Delete Modal */}
      <Modal
        isOpen={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Xác Nhận Gỡ Phân Công"
        maxWidth="sm"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
            Bạn có chắc chắn muốn gỡ phân công của nhân viên{' '}
            <strong className="text-slate-900 dark:text-slate-100">{deleteTarget?.staffName}</strong> khỏi
            khách sạn{' '}
            <strong className="text-slate-900 dark:text-slate-100">{deleteTarget?.hotelName}</strong>?
          </p>
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              size="sm"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Hủy
            </Button>
            <Button variant="danger" size="sm" isLoading={deleting} onClick={handleRemove}>
              Xác nhận gỡ
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
