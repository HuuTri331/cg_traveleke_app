'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  UserPlus,
  Search,
  ShieldCheck,
  UserCheck,
  Lock,
  Unlock,
  Trash2,
  Edit2,
  RefreshCw,
  AlertTriangle,
  Phone,
  Mail,
} from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { usersApi } from '@/services/api/users.api';
import { UserProfile, CreateStaffDto, UpdateStaffDto } from '@/types/auth';
import { useToast } from '@/components/ui/Toast';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { cn } from '@/lib/utils';

const fieldCls =
  'w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/25';

export default function StaffManagementPage() {
  const { user: currentUser, isAdmin } = useAuth();
  const { success, error, info } = useToast();

  const [staffList, setStaffList] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'ADMIN' | 'EMPLOYEE'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'BLOCKED'>('ALL');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<UserProfile | null>(null);

  const [createForm, setCreateForm] = useState<CreateStaffDto>({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    role: 'EMPLOYEE',
    gender: 'MALE',
  });

  const [editForm, setEditForm] = useState<UpdateStaffDto>({
    fullName: '',
    phone: '',
    gender: 'MALE',
    password: '',
  });

  const [newRole, setNewRole] = useState<'ADMIN' | 'EMPLOYEE'>('EMPLOYEE');
  const [submitting, setSubmitting] = useState(false);

  const fetchStaffList = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const data = await usersApi.getAllStaff();
      setStaffList(data);
    } catch (err: unknown) {
      if (err instanceof Error) {
        error('Lỗi nạp dữ liệu', err.message);
      }
    } finally {
      setLoading(false);
    }
  }, [isAdmin, error]);

  useEffect(() => {
    void Promise.resolve().then(fetchStaffList);
  }, [fetchStaffList]);

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.fullName.trim() || !createForm.email.trim()) {
      error('Lỗi', 'Vui lòng nhập họ tên và email');
      return;
    }

    setSubmitting(true);
    try {
      await usersApi.createStaff({
        ...createForm,
        password: createForm.password?.trim() ? createForm.password.trim() : undefined,
      });
      success('Thành công', `Đã tạo tài khoản nhân viên "${createForm.fullName}".`);
      setShowCreateModal(false);
      setCreateForm({
        fullName: '',
        email: '',
        phone: '',
        password: '',
        role: 'EMPLOYEE',
        gender: 'MALE',
      });
      void fetchStaffList();
    } catch (err: unknown) {
      if (err instanceof Error) {
        error('Tạo tài khoản thất bại', err.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaff) return;

    setSubmitting(true);
    try {
      await usersApi.updateStaff(selectedStaff.id, {
        fullName: editForm.fullName?.trim() || undefined,
        phone: editForm.phone?.trim() || undefined,
        gender: editForm.gender,
        password: editForm.password?.trim() || undefined,
      });
      success('Thành công', `Đã cập nhật thông tin nhân viên "${selectedStaff.fullName}".`);
      setShowEditModal(false);
      setSelectedStaff(null);
      void fetchStaffList();
    } catch (err: unknown) {
      if (err instanceof Error) {
        error('Cập nhật thất bại', err.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangeRole = async () => {
    if (!selectedStaff) return;
    setSubmitting(true);
    try {
      await usersApi.assignRole(selectedStaff.id, { role: newRole });
      success('Thành công', `Đã đổi vai trò của "${selectedStaff.fullName}" thành ${newRole}.`);
      setShowRoleModal(false);
      setSelectedStaff(null);
      void fetchStaffList();
    } catch (err: unknown) {
      if (err instanceof Error) {
        error('Đổi vai trò thất bại', err.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (staff: UserProfile) => {
    if (staff.id === currentUser?.id) {
      info('Cảnh báo', 'Bạn không thể tự khóa tài khoản của mình.');
      return;
    }

    const nextStatus = staff.status === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE';
    const actionLabel = nextStatus === 'BLOCKED' ? 'khóa' : 'mở khóa';

    if (!confirm(`Bạn có chắc chắn muốn ${actionLabel} tài khoản "${staff.fullName}"?`)) return;

    try {
      await usersApi.updateStatus(staff.id, { status: nextStatus });
      success('Thành công', `Đã ${actionLabel} tài khoản "${staff.fullName}".`);
      void fetchStaffList();
    } catch (err: unknown) {
      if (err instanceof Error) {
        error('Lỗi', err.message);
      }
    }
  };

  const handleDeleteStaff = async (staff: UserProfile) => {
    if (staff.id === currentUser?.id) {
      info('Cảnh báo', 'Bạn không thể tự xóa tài khoản của mình.');
      return;
    }

    if (!confirm(`Bạn có chắc chắn muốn xóa tài khoản "${staff.fullName}"?`)) return;

    try {
      await usersApi.deleteStaff(staff.id);
      success('Thành công', `Đã xóa tài khoản "${staff.fullName}".`);
      void fetchStaffList();
    } catch (err: unknown) {
      if (err instanceof Error) {
        error('Xóa thất bại', err.message);
      }
    }
  };

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center p-8 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs text-center my-12 max-w-lg mx-auto">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 mb-3">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          Quyền truy cập bị giới hạn
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1.5 max-w-sm">
          Trang quản lý nhân sự chỉ dành cho tài khoản <strong>Quản trị viên (Admin)</strong>.
        </p>
        <Link href="/hotels" className="mt-5">
          <Button size="sm">Quay lại danh sách khách sạn</Button>
        </Link>
      </div>
    );
  }

  const getStaffRole = (s: UserProfile): 'ADMIN' | 'EMPLOYEE' => {
    if (s.role === 'ADMIN' || s.roles?.some((r) => r.name === 'ADMIN')) return 'ADMIN';
    return 'EMPLOYEE';
  };

  const filteredStaff = staffList.filter((s) => {
    const matchesSearch =
      s.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.phone && s.phone.includes(searchQuery));
    const currentRole = getStaffRole(s);
    const matchesRole = roleFilter === 'ALL' || currentRole === roleFilter;
    const matchesStatus = statusFilter === 'ALL' || s.status === statusFilter;
    return matchesSearch && matchesRole && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <Breadcrumb
        pageTitle="Quản lý nhân viên & phân quyền"
        description="Quản lý danh sách nhân sự nội bộ, cấp tài khoản vận hành và phân quyền hệ thống."
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={fetchStaffList}
              disabled={loading}
              leftIcon={<RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />}
            >
              Làm mới
            </Button>
            <Button
              size="sm"
              onClick={() => setShowCreateModal(true)}
              leftIcon={<UserPlus className="h-4 w-4" />}
            >
              Thêm nhân viên mới
            </Button>
          </>
        }
      />

      {/* Filter and Search Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên, email, SĐT..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/25"
          />
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">
            Vai trò:
          </label>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'ALL' | 'ADMIN' | 'EMPLOYEE')}
            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-xs sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/25 font-medium"
          >
            <option value="ALL">Tất cả vai trò</option>
            <option value="ADMIN">Quản trị viên (Admin)</option>
            <option value="EMPLOYEE">Nhân viên (Employee)</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">
            Trạng thái:
          </label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'BLOCKED')}
            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-xs sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/25 font-medium"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang hoạt động</option>
            <option value="BLOCKED">Đang bị khóa</option>
          </select>
        </div>
      </div>

      {/* Staff Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 font-semibold text-xs">
              <tr>
                <th className="px-5 py-3.5">Nhân sự</th>
                <th className="px-5 py-3.5">Liên hệ</th>
                <th className="px-5 py-3.5">Vai trò</th>
                <th className="px-5 py-3.5">Trạng thái</th>
                <th className="px-5 py-3.5">Đăng nhập gần nhất</th>
                <th className="px-5 py-3.5 text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
              {loading ? (
                [0, 1, 2, 3].map((i) => (
                  <tr key={i}>
                    <td colSpan={6} className="p-3">
                      <div className="h-12 w-full rounded-lg ops-skeleton" />
                    </td>
                  </tr>
                ))
              ) : filteredStaff.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-slate-500 dark:text-slate-400">
                    Không tìm thấy nhân viên nào phù hợp.
                  </td>
                </tr>
              ) : (
                filteredStaff.map((staff) => {
                  const isCurrent = staff.id === currentUser?.id;
                  const currentStaffRole = getStaffRole(staff);
                  const isStaffAdmin = currentStaffRole === 'ADMIN';

                  return (
                    <tr
                      key={staff.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div
                            className={cn(
                              'h-9 w-9 rounded-lg flex items-center justify-center font-bold text-xs uppercase shrink-0',
                              isStaffAdmin
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                                : 'bg-brand-600 text-[#E8A700]',
                            )}
                          >
                            {staff.fullName ? staff.fullName.slice(0, 2) : 'NV'}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                              <span>{staff.fullName}</span>
                              {isCurrent && (
                                <Badge variant="brand" size="sm">Bạn</Badge>
                              )}
                            </div>
                            <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                              <Mail className="h-3 w-3" /> {staff.email}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5">
                        <span className="text-slate-700 dark:text-slate-300 flex items-center gap-1 text-xs">
                          <Phone className="h-3 w-3 text-slate-400" />
                          {staff.phone || 'Chưa cập nhật'}
                        </span>
                      </td>

                      <td className="px-5 py-3.5">
                        {isStaffAdmin ? (
                          <Badge variant="warning" size="sm">Quản trị viên (Admin)</Badge>
                        ) : (
                          <Badge variant="brand" size="sm">Nhân viên (Employee)</Badge>
                        )}
                      </td>

                      <td className="px-5 py-3.5">
                        {staff.status === 'ACTIVE' ? (
                          <Badge variant="success" dot size="sm">Hoạt động</Badge>
                        ) : (
                          <Badge variant="danger" dot size="sm">Bị khóa</Badge>
                        )}
                      </td>

                      <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400 text-xs">
                        {staff.lastLoginAt
                          ? new Date(staff.lastLoginAt).toLocaleString('vi-VN')
                          : 'Chưa từng đăng nhập'}
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStaff(staff);
                              setEditForm({
                                fullName: staff.fullName,
                                phone: staff.phone || '',
                                gender: staff.gender || 'MALE',
                                password: '',
                              });
                              setShowEditModal(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Chỉnh sửa thông tin"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setSelectedStaff(staff);
                              setNewRole(currentStaffRole === 'ADMIN' ? 'EMPLOYEE' : 'ADMIN');
                              setShowRoleModal(true);
                            }}
                            disabled={isCurrent}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                            title="Phân lại vai trò"
                          >
                            <ShieldCheck className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleStatus(staff)}
                            disabled={isCurrent}
                            className={cn(
                              'p-1.5 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer',
                              staff.status === 'ACTIVE'
                                ? 'text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30'
                                : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800',
                            )}
                            title={staff.status === 'ACTIVE' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                          >
                            {staff.status === 'ACTIVE' ? (
                              <Lock className="h-4 w-4" />
                            ) : (
                              <Unlock className="h-4 w-4" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteStaff(staff)}
                            disabled={isCurrent}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                            title="Xóa nhân viên"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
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

      {/* CREATE STAFF MODAL */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Tạo tài khoản nhân viên mới"
        subtitle="Cấp tài khoản truy cập vào bảng điều khiển vận hành"
        maxWidth="lg"
      >
        <form onSubmit={handleCreateStaff} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Họ và tên nhân viên *
            </label>
            <input
              type="text"
              required
              value={createForm.fullName}
              onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })}
              placeholder="Nguyễn Văn A"
              className={fieldCls}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Email đăng nhập *
            </label>
            <input
              type="email"
              required
              value={createForm.email}
              onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
              placeholder="nhanvien@traveleke.vn"
              className={fieldCls}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Số điện thoại
              </label>
              <input
                type="tel"
                value={createForm.phone}
                onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                placeholder="0912345678"
                className={`tabular-nums ${fieldCls}`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Vai trò
              </label>
              <select
                value={createForm.role}
                onChange={(e) =>
                  setCreateForm({ ...createForm, role: e.target.value as 'EMPLOYEE' | 'ADMIN' })
                }
                className={fieldCls}
              >
                <option value="EMPLOYEE">Nhân viên (Vận hành)</option>
                <option value="ADMIN">Quản trị viên (Toàn quyền)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Mật khẩu khởi tạo
            </label>
            <input
              type="text"
              value={createForm.password}
              onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
              placeholder="Để trống để gán mặc định là 123456789"
              className={fieldCls}
            />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Nếu để trống, mật khẩu mặc định là <strong>123456789</strong>.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => setShowCreateModal(false)}>
              Hủy
            </Button>
            <Button type="submit" isLoading={submitting}>
              Tạo tài khoản
            </Button>
          </div>
        </form>
      </Modal>

      {/* EDIT STAFF MODAL */}
      <Modal
        isOpen={showEditModal && Boolean(selectedStaff)}
        onClose={() => setShowEditModal(false)}
        title="Chỉnh sửa nhân viên"
        subtitle={selectedStaff ? `Cập nhật thông tin cho ${selectedStaff.email}` : undefined}
        maxWidth="lg"
      >
        <form onSubmit={handleEditStaff} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Họ và tên *
            </label>
            <input
              type="text"
              required
              value={editForm.fullName}
              onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
              className={fieldCls}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Số điện thoại
            </label>
            <input
              type="tel"
              value={editForm.phone}
              onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
              placeholder="0912345678"
              className={`tabular-nums ${fieldCls}`}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Đổi mật khẩu mới (để trống nếu giữ nguyên)
            </label>
            <input
              type="password"
              value={editForm.password}
              onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
              placeholder="Nhập mật khẩu mới..."
              className={fieldCls}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => setShowEditModal(false)}>
              Hủy
            </Button>
            <Button type="submit" isLoading={submitting}>
              Lưu thay đổi
            </Button>
          </div>
        </form>
      </Modal>

      {/* ROLE CHANGE MODAL */}
      <Modal
        isOpen={showRoleModal && Boolean(selectedStaff)}
        onClose={() => setShowRoleModal(false)}
        title="Phân lại quyền / vai trò"
        subtitle={selectedStaff?.fullName}
        maxWidth="md"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Chọn vai trò mới cho nhân sự này trong hệ thống:
          </p>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setNewRole('EMPLOYEE')}
              className={cn(
                'w-full text-left flex items-start gap-3 p-3.5 rounded-xl border transition-colors cursor-pointer',
                newRole === 'EMPLOYEE'
                  ? 'border-brand-600 bg-brand-50/50 dark:bg-brand-500/15 dark:border-brand-400 ring-1 ring-brand-600 dark:ring-brand-400'
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50',
              )}
            >
              <UserCheck className="h-5 w-5 text-brand-600 dark:text-brand-400 mt-0.5 shrink-0" />
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Nhân viên (Employee)
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Quản lý khách sạn, phòng, duyệt đơn đặt phòng và thực hiện nhiệm vụ vận hành.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setNewRole('ADMIN')}
              className={cn(
                'w-full text-left flex items-start gap-3 p-3.5 rounded-xl border transition-colors cursor-pointer',
                newRole === 'ADMIN'
                  ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-500/15 dark:border-amber-400 ring-1 ring-amber-500'
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50',
              )}
            >
              <ShieldCheck className="h-5 w-5 text-amber-500 mt-0.5 shrink-0" />
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Quản trị viên (Admin)
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Toàn quyền hệ thống, quản lý nhân viên, phân quyền và cấu hình danh mục.
                </p>
              </div>
            </button>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => setShowRoleModal(false)}>
              Hủy
            </Button>
            <Button type="button" variant="warning" onClick={handleChangeRole} isLoading={submitting}>
              Xác nhận đổi vai trò
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
