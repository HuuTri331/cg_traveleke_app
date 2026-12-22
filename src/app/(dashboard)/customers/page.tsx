'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Users,
  Search,
  CheckCircle2,
  Lock,
  Unlock,
  RefreshCw,
  Mail,
  Phone,
  Calendar,
  MapPin,
  Eye,
  UserCheck,
  Clock,
  X,
} from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { usersApi } from '@/services/api/users.api';
import { UserProfile } from '@/types/auth';
import { useToast } from '@/components/ui/Toast';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { cn } from '@/lib/utils';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001';

const getAvatarUrl = (url?: string | null) => {
  if (!url) return null;
  if (url.startsWith('http')) return url;
  return `${BACKEND_URL}${url}`;
};

type CustomerStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE' | 'BLOCKED';
type VerifiedFilter = 'ALL' | 'VERIFIED' | 'UNVERIFIED';

export default function CustomersManagementPage() {
  const { user: currentUser } = useAuth();
  const { success, error } = useToast();

  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<CustomerStatusFilter>('ALL');
  const [verifiedFilter, setVerifiedFilter] = useState<VerifiedFilter>('ALL');

  const [selectedCustomer, setSelectedCustomer] = useState<UserProfile | null>(null);
  const [statusUpdatingId, setStatusUpdatingId] = useState<string | null>(null);

  const fetchCustomers = useCallback(async (showRefreshing = false) => {
    if (showRefreshing) setRefreshing(true);
    else setLoading(true);

    try {
      const data = await usersApi.getAllCustomers();
      setCustomers(data);
    } catch (err: unknown) {
      if (err instanceof Error) {
        error('Lỗi nạp dữ liệu', err.message);
      } else {
        error('Lỗi', 'Không thể tải danh sách khách hàng.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [error]);

  useEffect(() => {
    void Promise.resolve().then(() => fetchCustomers());
  }, [fetchCustomers]);

  const handleToggleStatus = async (customer: UserProfile) => {
    const nextStatus = customer.status === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE';
    const actionLabel = nextStatus === 'BLOCKED' ? 'khóa' : 'mở khóa';

    if (!confirm(`Bạn có chắc chắn muốn ${actionLabel} tài khoản khách hàng "${customer.fullName}" không?`)) {
      return;
    }

    setStatusUpdatingId(customer.id);
    try {
      await usersApi.updateCustomerStatus(customer.id, { status: nextStatus });
      success('Thành công', `Đã ${actionLabel} tài khoản khách hàng thành công.`);
      setCustomers((prev) =>
        prev.map((c) => (c.id === customer.id ? { ...c, status: nextStatus } : c)),
      );
      if (selectedCustomer?.id === customer.id) {
        setSelectedCustomer((prev) => (prev ? { ...prev, status: nextStatus } : null));
      }
    } catch (err: unknown) {
      if (err instanceof Error) {
        error('Thao tác thất bại', err.message);
      }
    } finally {
      setStatusUpdatingId(null);
    }
  };

  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      const query = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !query ||
        c.fullName.toLowerCase().includes(query) ||
        c.email.toLowerCase().includes(query) ||
        (c.phone && c.phone.includes(query)) ||
        (c.address && c.address.toLowerCase().includes(query));

      const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;

      const matchesVerified =
        verifiedFilter === 'ALL' ||
        (verifiedFilter === 'VERIFIED' && c.isEmailVerified) ||
        (verifiedFilter === 'UNVERIFIED' && !c.isEmailVerified);

      return matchesSearch && matchesStatus && matchesVerified;
    });
  }, [customers, searchQuery, statusFilter, verifiedFilter]);

  const metrics = useMemo(() => {
    const total = customers.length;
    const active = customers.filter((c) => c.status === 'ACTIVE').length;
    const blocked = customers.filter((c) => c.status === 'BLOCKED').length;
    const verified = customers.filter((c) => c.isEmailVerified).length;
    return { total, active, blocked, verified };
  }, [customers]);

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  const formatDateTime = (dateStr?: string | null) => {
    if (!dateStr) return 'Chưa có dữ liệu';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <Breadcrumb
        pageTitle="Quản lý khách hàng"
        description="Theo dõi hồ sơ khách hàng, trạng thái xác thực email và quyền truy cập đặt phòng."
        actions={
          <Button
            size="sm"
            variant="outline"
            onClick={() => fetchCustomers(true)}
            disabled={refreshing}
            leftIcon={<RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} />}
          >
            Làm mới
          </Button>
        }
      />

      {/* Metrics Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 tabular-nums">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Tổng khách hàng</span>
            <div className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-brand-50 dark:bg-brand-500/15 text-brand-600 dark:text-brand-300">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-slate-900 dark:text-slate-100">{metrics.total}</span>
            <span className="text-xs text-slate-400">tài khoản</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Đã xác thực email</span>
            <div className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">{metrics.verified}</span>
            <span className="text-xs text-slate-400">chính chủ</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Đang hoạt động</span>
            <div className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400">
              <UserCheck className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-slate-900 dark:text-slate-100">{metrics.active}</span>
            <span className="text-xs text-slate-400">bình thường</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Tài khoản bị khóa</span>
            <div className="flex h-8.5 w-8.5 items-center justify-center rounded-lg bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400">
              <Lock className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-red-600 dark:text-red-400">{metrics.blocked}</span>
            <span className="text-xs text-slate-400">đang bị chặn</span>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Tìm kiếm theo họ tên, email, số điện thoại, địa chỉ..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-10 pr-8 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/25"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as CustomerStatusFilter)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/25"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="ACTIVE">Hoạt động</option>
            <option value="INACTIVE">Chờ xác thực email</option>
            <option value="BLOCKED">Đã khóa</option>
          </select>

          <select
            value={verifiedFilter}
            onChange={(e) => setVerifiedFilter(e.target.value as VerifiedFilter)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/25"
          >
            <option value="ALL">Tất cả email</option>
            <option value="VERIFIED">Đã xác thực</option>
            <option value="UNVERIFIED">Chưa xác thực</option>
          </select>
        </div>
      </div>

      {/* Customer Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
        {loading ? (
          <div className="p-5 space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-14 w-full rounded-lg ops-skeleton" />
            ))}
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center px-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 mb-3">
              <Users className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Không tìm thấy khách hàng nào
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
              {searchQuery
                ? 'Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái.'
                : 'Chưa có khách hàng nào đăng ký trong hệ thống.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Khách hàng</th>
                  <th className="px-5 py-3.5">Liên hệ</th>
                  <th className="px-5 py-3.5">Thông tin cá nhân</th>
                  <th className="px-5 py-3.5">Xác thực email</th>
                  <th className="px-5 py-3.5">Trạng thái</th>
                  <th className="px-5 py-3.5">Ngày đăng ký</th>
                  <th className="px-5 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {filteredCustomers.map((customer) => {
                  const avatarUrl = getAvatarUrl(customer.avatarUrl);
                  const isUpdating = statusUpdatingId === customer.id;

                  return (
                    <tr
                      key={customer.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="relative h-9.5 w-9.5 shrink-0 overflow-hidden rounded-lg bg-brand-600 text-[#E8A700] flex items-center justify-center font-bold text-sm">
                            {avatarUrl ? (
                              <img
                                src={avatarUrl}
                                alt={customer.fullName}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              customer.fullName.charAt(0).toUpperCase()
                            )}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {customer.fullName}
                            </div>
                            <div className="font-mono text-[11px] text-slate-400">ID: #{customer.id}</div>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 font-medium">
                            <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                            <span className="truncate max-w-[200px]">{customer.email}</span>
                          </div>
                          {customer.phone && (
                            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                              <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                              <span>{customer.phone}</span>
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="text-xs space-y-1">
                          <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                            <span className="text-slate-400">Giới tính:</span>
                            <span>
                              {customer.gender === 'MALE'
                                ? 'Nam'
                                : customer.gender === 'FEMALE'
                                ? 'Nữ'
                                : 'Chưa cập nhật'}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                            <Calendar className="h-3 w-3 text-slate-400" />
                            <span>{formatDate(customer.dateOfBirth)}</span>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {customer.isEmailVerified ? (
                          <Badge variant="success" size="sm">Đã xác thực</Badge>
                        ) : (
                          <Badge variant="warning" size="sm">Chưa xác thực</Badge>
                        )}
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {customer.status === 'ACTIVE' ? (
                          <Badge variant="success" dot size="sm">Hoạt động</Badge>
                        ) : customer.status === 'INACTIVE' ? (
                          <Badge variant="warning" dot size="sm">Chờ xác thực</Badge>
                        ) : (
                          <Badge variant="danger" dot size="sm">Đã khóa</Badge>
                        )}
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                        {formatDate(customer.createdAt)}
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedCustomer(customer)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-slate-800 dark:hover:text-brand-300 transition cursor-pointer"
                            title="Xem chi tiết khách hàng"
                          >
                            <Eye className="h-4 w-4" />
                          </button>

                          {currentUser?.role === 'ADMIN' && (
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(customer)}
                              disabled={isUpdating}
                              className={cn(
                                'rounded-lg p-1.5 transition cursor-pointer',
                                customer.status === 'ACTIVE'
                                  ? 'text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30 dark:hover:text-red-400'
                                  : 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800',
                              )}
                              title={customer.status === 'ACTIVE' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                            >
                              {isUpdating ? (
                                <div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-400 border-t-transparent" />
                              ) : customer.status === 'ACTIVE' ? (
                                <Lock className="h-4 w-4" />
                              ) : (
                                <Unlock className="h-4 w-4" />
                              )}
                            </button>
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

      {/* Customer Detail Modal */}
      <Modal
        isOpen={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomer(null)}
        title={selectedCustomer?.fullName || 'Chi tiết khách hàng'}
        subtitle={selectedCustomer ? `Mã khách hàng: #${selectedCustomer.id}` : undefined}
        maxWidth="lg"
      >
        {selectedCustomer && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="relative h-12 w-12 overflow-hidden rounded-xl bg-brand-600 text-[#E8A700] flex items-center justify-center font-bold text-lg shrink-0">
                {getAvatarUrl(selectedCustomer.avatarUrl) ? (
                  <img
                    src={getAvatarUrl(selectedCustomer.avatarUrl)!}
                    alt={selectedCustomer.fullName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  selectedCustomer.fullName.charAt(0).toUpperCase()
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="brand" size="sm">Khách hàng</Badge>
                {selectedCustomer.status === 'ACTIVE' ? (
                  <Badge variant="success" dot size="sm">Hoạt động</Badge>
                ) : selectedCustomer.status === 'INACTIVE' ? (
                  <Badge variant="warning" dot size="sm">Chờ xác thực email</Badge>
                ) : (
                  <Badge variant="danger" dot size="sm">Đã khóa</Badge>
                )}
              </div>
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm tabular-nums">
              <div className="flex items-start justify-between rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <Mail className="h-4 w-4" />
                  <span>Email:</span>
                </div>
                <div className="flex items-center gap-1.5 text-right">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {selectedCustomer.email}
                  </span>
                  {selectedCustomer.isEmailVerified && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-label="Đã xác thực" />
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <Phone className="h-4 w-4" />
                  <span>Số điện thoại:</span>
                </div>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {selectedCustomer.phone || 'Chưa cập nhật'}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <Calendar className="h-4 w-4" />
                  <span>Ngày sinh & giới tính:</span>
                </div>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {formatDate(selectedCustomer.dateOfBirth)} (
                  {selectedCustomer.gender === 'MALE'
                    ? 'Nam'
                    : selectedCustomer.gender === 'FEMALE'
                    ? 'Nữ'
                    : 'Chưa rõ'}
                  )
                </span>
              </div>

              <div className="flex items-start justify-between rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 shrink-0">
                  <MapPin className="h-4 w-4" />
                  <span>Địa chỉ:</span>
                </div>
                <span className="font-semibold text-right text-slate-900 dark:text-slate-100 max-w-[260px]">
                  {selectedCustomer.address || 'Chưa cập nhật'}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <Clock className="h-4 w-4" />
                  <span>Đăng nhập gần nhất:</span>
                </div>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {formatDateTime(selectedCustomer.lastLoginAt)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
              <Button type="button" variant="outline" onClick={() => setSelectedCustomer(null)}>
                Đóng
              </Button>
              {currentUser?.role === 'ADMIN' && (
                <Button
                  type="button"
                  variant={selectedCustomer.status === 'ACTIVE' ? 'danger' : 'success'}
                  onClick={() => handleToggleStatus(selectedCustomer)}
                  isLoading={statusUpdatingId === selectedCustomer.id}
                  leftIcon={
                    selectedCustomer.status === 'ACTIVE' ? (
                      <Lock className="h-3.5 w-3.5" />
                    ) : (
                      <Unlock className="h-3.5 w-3.5" />
                    )
                  }
                >
                  {selectedCustomer.status === 'ACTIVE' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
