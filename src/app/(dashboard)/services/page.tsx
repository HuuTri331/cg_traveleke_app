'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Plus,
  Edit2,
  Trash2,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertTriangle,
  Package,
  Tag,
  WifiOff,
  Star,
  Layers,
  WashingMachine,
  UtensilsCrossed,
  Heart,
  Car,
  Wifi,
  Baby,
  Building2,
  Shield,
  Wrench,
  Lock,
  Unlock,
  ShoppingBag,
  Clock,
  Ban,
  CreditCard,
  Check,
  MailCheck,
} from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useToast } from '@/components/ui/Toast';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { cn } from '@/lib/utils';
import { hotelsApi } from '@/services/api/hotels.api';
import { hotelStaffApi } from '@/services/api/hotel-staff.api';
import {
  servicesApi,
  ServiceCategory,
  RoomService,
  ServiceStats,
  ServicePolicyImpactPreview,
} from '@/services/api/services.api';
import {
  inStayServiceOrdersApi,
  InStayServiceInvoiceItem,
} from '@/services/api/in-stay-service-orders.api';
import {
  prebookedBundledServicesApi,
  BundledPaidServiceItem,
} from '@/services/api/prebooked-bundled-services.api';
import { getSocket, REALTIME_EVENTS } from '@/lib/socket';

interface ManagedHotelOption {
  id: number;
  name: string;
}

interface StaffAssignmentLite {
  staffUserId?: string | number;
  hotelId?: string | number;
  hotelName?: string;
  staffRole?: string;
  status?: string;
}

function extractApiErrMsg(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybe = err as {
      response?: { data?: { message?: string | string[] } };
      message?: string;
    };
    const msg = maybe.response?.data?.message;
    if (Array.isArray(msg) && msg.length > 0) return msg.join(', ');
    if (typeof msg === 'string' && msg.trim()) return msg;
    if (typeof maybe.message === 'string' && maybe.message.trim()) return maybe.message;
  }
  return fallback;
}

const ICON_OPTIONS = [
  { value: 'Sparkles', label: 'Dọn phòng' },
  { value: 'WashingMachine', label: 'Giặt ủi' },
  { value: 'UtensilsCrossed', label: 'Ẩm thực tại phòng' },
  { value: 'Heart', label: 'Spa & trị liệu' },
  { value: 'Car', label: 'Đưa đón & di chuyển' },
  { value: 'Star', label: 'Hỗ trợ đặc biệt' },
  { value: 'Wifi', label: 'Hỗ trợ kỹ thuật' },
  { value: 'Baby', label: 'Chăm sóc trẻ em' },
];

function formatTitleCase(str: string): string {
  if (!str) return '';
  return str
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function slugifyCategoryCode(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function formatPrice(amount: number): string {
  return (
    new Intl.NumberFormat('vi-VN', {
      style: 'decimal',
      maximumFractionDigits: 0,
    }).format(amount) + ' ₫'
  );
}

function CategoryIcon({ icon, className = 'h-4 w-4' }: { icon: string | null; className?: string }) {
  const map: Record<string, React.ComponentType<{ className?: string }>> = {
    Sparkles,
    WashingMachine,
    UtensilsCrossed,
    Heart,
    Car,
    Star,
    Wifi,
    Baby,
    Hotel: Building2,
    Shield,
  };
  const Comp = map[icon ?? ''] ?? Wrench;
  return <Comp className={className} />;
}

const fieldCls =
  'w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/25 disabled:opacity-50';

function CategoryModal({
  category,
  onClose,
  onSaved,
}: {
  category?: ServiceCategory | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { success, error } = useToast();
  const [form, setForm] = useState({
    code: category?.code ?? '',
    name: category?.name ?? '',
    description: category?.description ?? '',
    icon: category?.icon ?? 'Sparkles',
    sortOrder: category?.sortOrder ?? 0,
    status: category?.status ?? 'ACTIVE',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const formattedName = formatTitleCase(form.name);
    const formattedCode = form.code.trim().toUpperCase() || slugifyCategoryCode(formattedName);

    if (!formattedName || !formattedCode) {
      error('Lỗi', 'Vui lòng nhập mã và tên danh mục');
      return;
    }
    setSubmitting(true);
    try {
      if (category?.id) {
        await servicesApi.updateCategory(category.id, {
          name: formattedName,
          description: form.description?.trim() || undefined,
          icon: form.icon,
          sortOrder: form.sortOrder,
          status: form.status as 'ACTIVE' | 'INACTIVE',
        });
        success('Cập nhật thành công', `Đã cập nhật danh mục "${formattedName}"`);
      } else {
        await servicesApi.createCategory({
          code: formattedCode,
          name: formattedName,
          description: form.description?.trim() || undefined,
          icon: form.icon,
          sortOrder: form.sortOrder,
        });
        success('Tạo thành công', `Đã tạo danh mục "${formattedName}"`);
      }
      onSaved();
      onClose();
    } catch (err: unknown) {
      error('Lỗi', err instanceof Error ? err.message : 'Đã xảy ra lỗi');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={category?.id ? 'Chỉnh sửa danh mục dịch vụ' : 'Thêm danh mục dịch vụ mới'}
      subtitle={category?.id ? 'Cập nhật thông tin danh mục' : 'Tạo nhóm dịch vụ phòng mới'}
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Mã danh mục *
            </label>
            <input
              type="text"
              required
              value={form.code}
              onChange={(e) =>
                setForm({
                  ...form,
                  code: e.target.value.toUpperCase().replace(/\s+/g, '_').replace(/[^A-Z0-9_]/g, ''),
                })
              }
              disabled={!!category?.id}
              placeholder="VD: HOUSEKEEPING"
              spellCheck={false}
              className={`font-mono ${fieldCls}`}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Biểu tượng
            </label>
            <select
              value={form.icon}
              onChange={(e) => setForm({ ...form, icon: e.target.value })}
              className={fieldCls}
            >
              {ICON_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Tên danh mục *
          </label>
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => {
              const val = e.target.value;
              setForm((prev) => ({
                ...prev,
                name: val,
                code:
                  !category?.id && (!prev.code || prev.code === slugifyCategoryCode(prev.name))
                    ? slugifyCategoryCode(val)
                    : prev.code,
              }));
            }}
            onBlur={() => setForm((prev) => ({ ...prev, name: formatTitleCase(prev.name) }))}
            placeholder="VD: Dọn phòng & vệ sinh"
            spellCheck={false}
            className={fieldCls}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Mô tả
          </label>
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={2}
            spellCheck={false}
            placeholder="Mô tả ngắn về nhóm dịch vụ này..."
            className={`${fieldCls} resize-none`}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Thứ tự hiển thị
            </label>
            <input
              type="number"
              min={0}
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
              className={`tabular-nums ${fieldCls}`}
            />
          </div>
          {category?.id && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Trạng thái
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as 'ACTIVE' | 'INACTIVE' })}
                className={fieldCls}
              >
                <option value="ACTIVE">Hoạt động</option>
                <option value="INACTIVE">Tạm ẩn</option>
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" isLoading={submitting}>
            {category?.id ? 'Lưu thay đổi' : 'Tạo danh mục'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function RoomServiceModal({
  service,
  categories,
  hotelOptions,
  isAdmin,
  defaultHotelId,
  onClose,
  onSaved,
}: {
  service?: RoomService | null;
  categories: ServiceCategory[];
  hotelOptions: ManagedHotelOption[];
  isAdmin: boolean;
  defaultHotelId?: number | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { success, error } = useToast();
  const initialPricingMode: 'GLOBAL_COMPLIMENTARY' | 'TIER_EXCLUSIVE_COMPLIMENTARY' | 'PRICED_CATALOG' =
    service?.isGlobalComplimentary
      ? 'GLOBAL_COMPLIMENTARY'
      : service?.isComplimentary
        ? 'TIER_EXCLUSIVE_COMPLIMENTARY'
        : 'PRICED_CATALOG';

  const [form, setForm] = useState({
    hotelId:
      service?.hotelId !== undefined
        ? service.hotelId
        : isAdmin
        ? (defaultHotelId ?? null)
        : (defaultHotelId ?? hotelOptions[0]?.id ?? null),
    categoryId: service?.categoryId ?? (categories[0]?.id ?? 0),
    name: service?.name ?? '',
    description: service?.description ?? '',
    unit: service?.unit ?? 'suất',
    basePrice: service?.basePrice ?? 150000,
    pricingMode: initialPricingMode,
    maxQuantity: service?.maxQuantity ?? '',
    status: service?.status ?? 'ACTIVE',
  });
  const [submitting, setSubmitting] = useState(false);
  const [impactPreview, setImpactPreview] = useState<ServicePolicyImpactPreview | null>(null);

  const isComplimentary =
    form.pricingMode === 'GLOBAL_COMPLIMENTARY' ||
    form.pricingMode === 'TIER_EXCLUSIVE_COMPLIMENTARY';
  const isGlobalComplimentary = form.pricingMode === 'GLOBAL_COMPLIMENTARY';

  const mightReduceIncluded = Boolean(
    service?.id &&
      ((Boolean(service.isGlobalComplimentary) && !isGlobalComplimentary) ||
        (Boolean(service.isComplimentary) && !isComplimentary) ||
        (service.status === 'ACTIVE' && form.status === 'INACTIVE')),
  );

  useEffect(() => {
    if (!service?.id || !mightReduceIncluded) return;
    let cancelled = false;

    servicesApi
      .previewServicePolicyImpact(service.id, {
        isGlobalComplimentary,
        isComplimentary,
        basePrice: isComplimentary ? 0 : Number(form.basePrice || 0),
        status: form.status as 'ACTIVE' | 'INACTIVE',
      })
      .then((res) => {
        if (!cancelled) setImpactPreview(res);
      })
      .catch(() => {
        if (!cancelled) setImpactPreview(null);
      });

    return () => {
      cancelled = true;
    };
  }, [
    service?.id,
    mightReduceIncluded,
    isGlobalComplimentary,
    isComplimentary,
    form.basePrice,
    form.status,
  ]);

  const activeImpactPreview = mightReduceIncluded ? impactPreview : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const formattedName = formatTitleCase(form.name);
    if (!formattedName) {
      error('Lỗi', 'Vui lòng nhập tên dịch vụ');
      return;
    }
    if (!isAdmin && !form.hotelId) {
      error('Thiếu khách sạn', 'Vui lòng chọn khách sạn áp dụng cho dịch vụ phòng này.');
      return;
    }
    if (!isComplimentary && Number(form.basePrice || 0) <= 0) {
      error(
        'Đơn giá không hợp lệ',
        'Dịch vụ có đơn giá (dùng để bán thêm hoặc tặng định mức theo hạng) phải có giá mặc định lớn hơn 0đ.',
      );
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        hotelId: form.hotelId ? Number(form.hotelId) : undefined,
        categoryId: Number(form.categoryId),
        name: formattedName,
        description: form.description?.trim() || undefined,
        unit: form.unit.trim() || 'lần',
        basePrice: isComplimentary ? 0 : Number(form.basePrice),
        isComplimentary,
        isGlobalComplimentary,
        serviceType: (isComplimentary ? 'INCLUDED' : 'ADD_ON') as 'INCLUDED' | 'ADD_ON',
        maxQuantity: form.maxQuantity ? Number(form.maxQuantity) : undefined,
      };
      if (service?.id) {
        await servicesApi.updateRoomService(service.id, {
          ...payload,
          status: form.status as 'ACTIVE' | 'INACTIVE',
        });
        success('Cập nhật thành công', `Đã cập nhật dịch vụ "${formattedName}"`);
      } else {
        await servicesApi.createRoomService(payload);
        success('Tạo thành công', `Đã thêm dịch vụ "${formattedName}"`);
      }
      onSaved();
      onClose();
    } catch (err: unknown) {
      error('Không thể lưu dịch vụ', extractApiErrMsg(err, 'Đã xảy ra lỗi khi lưu dịch vụ'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={service?.id ? 'Chỉnh sửa dịch vụ phòng' : 'Thêm dịch vụ phòng mới'}
      subtitle="Hỗ trợ cả dịch vụ đi kèm miễn phí và gói dịch vụ phải trả thêm tiền để gắn vào các loại phòng"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Phạm vi khách sạn *
          </label>
          <select
            value={form.hotelId ?? ''}
            onChange={(e) =>
              setForm({
                ...form,
                hotelId: e.target.value ? Number(e.target.value) : null,
              })
            }
            disabled={Boolean(service?.id && !isAdmin)}
            className={fieldCls}
          >
            {isAdmin && <option value="">Dùng chung toàn hệ thống</option>}
            {hotelOptions.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name} (#{h.id})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Danh mục *
          </label>
          <select
            value={form.categoryId}
            onChange={(e) => setForm({ ...form, categoryId: Number(e.target.value) })}
            className={fieldCls}
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Tên dịch vụ *
          </label>
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            onBlur={() => setForm((prev) => ({ ...prev, name: formatTitleCase(prev.name) }))}
            placeholder="VD: Dọn phòng buổi sáng, Giặt ủi theo kg..."
            spellCheck={false}
            className={fieldCls}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Mô tả dịch vụ
          </label>
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={2}
            spellCheck={false}
            placeholder="Mô tả chi tiết về dịch vụ..."
            className={`${fieldCls} resize-none`}
          />
        </div>

        {/* Phân nhóm vai trò dịch vụ dùng chung tại khách sạn */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Cơ chế áp dụng dịch vụ cho các loại phòng *
          </label>
          <div className="grid grid-cols-1 gap-2">
            {[
              {
                value: 'GLOBAL_COMPLIMENTARY' as const,
                title: '1. Miễn phí chung cho mọi hạng phòng (Đã khóa ở mọi phòng)',
                desc: 'VD: Wi-Fi, Dọn phòng, Nước uống tiêu chuẩn. Tự động bao gồm miễn phí từ Standard đến Suite.',
              },
              {
                value: 'PRICED_CATALOG' as const,
                title: '2. Dịch vụ có đơn giá (Phân tầng theo hạng phòng hoặc Bán thêm)',
                desc: 'VD: Buffet sáng (150.000₫/suất), Massage 60 phút (350.000₫/lượt). Dùng một mã duy nhất: Standard bán lẻ, Deluxe/Suite tặng miễn phí theo định mức.',
              },
              {
                value: 'TIER_EXCLUSIVE_COMPLIMENTARY' as const,
                title: '3. Đặc quyền miễn phí riêng theo hạng phòng (0 ₫)',
                desc: 'VD: Phòng chờ cao cấp riêng (Suite Lounge). Không áp chung mọi phòng, chỉ hạng nào Quản lý chọn mới có.',
              },
            ].map((opt) => (
              <label
                key={opt.value}
                className={cn(
                  'flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors',
                  form.pricingMode === opt.value
                    ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/25'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300',
                )}
              >
                <input
                  type="radio"
                  name="pricingMode"
                  checked={form.pricingMode === opt.value}
                  onChange={() =>
                    setForm((prev) => ({
                      ...prev,
                      pricingMode: opt.value,
                      basePrice:
                        opt.value === 'PRICED_CATALOG'
                          ? prev.basePrice > 0
                            ? prev.basePrice
                            : 150000
                          : 0,
                    }))
                  }
                  className="mt-0.5"
                />
                <div>
                  <span className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                    {opt.title}
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {opt.desc}
                  </span>
                </div>
              </label>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Đơn vị tính
            </label>
            <input
              type="text"
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
              placeholder="suất, lượt, lần, ngày..."
              spellCheck={false}
              className={fieldCls}
            />
            <div className="flex flex-wrap gap-1 mt-1.5">
              {['suất', 'lượt', 'lần', 'phòng', 'ngày', 'giờ', 'kg'].map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setForm({ ...form, unit: u })}
                  className={cn(
                    'text-[11px] px-2 py-0.5 rounded border transition-colors cursor-pointer',
                    form.unit === u
                      ? 'bg-brand-50 dark:bg-brand-500/20 text-brand-700 dark:text-brand-300 border-brand-300 dark:border-brand-700 font-semibold'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100',
                  )}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Giá mặc định (₫)
            </label>
            <input
              type="number"
              min={0}
              value={isComplimentary ? 0 : form.basePrice}
              onChange={(e) => setForm({ ...form, basePrice: Number(e.target.value) })}
              disabled={isComplimentary}
              className={`tabular-nums ${fieldCls}`}
            />
            <div className="tabular-nums text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mt-1 truncate">
              {isGlobalComplimentary
                ? 'Miễn phí chung mọi phòng'
                : isComplimentary
                  ? 'Đặc quyền miễn phí (0 ₫)'
                  : formatPrice(form.basePrice || 0)}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Tối đa / lần
            </label>
            <input
              type="number"
              min={1}
              value={form.maxQuantity}
              onChange={(e) => setForm({ ...form, maxQuantity: e.target.value })}
              placeholder="Không giới hạn"
              className={`tabular-nums ${fieldCls}`}
            />
          </div>
        </div>

        {activeImpactPreview && activeImpactPreview.affectedRooms.length > 0 && (
          <div
            className={cn(
              'rounded-xl border px-3.5 py-2.5 text-xs space-y-1',
              activeImpactPreview.violatingRooms.length > 0
                ? 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
                : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200',
            )}
          >
            <p className="font-bold flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {activeImpactPreview.violatingRooms.length > 0
                ? `Cảnh báo: ${activeImpactPreview.violatingRooms.length} hạng phòng sẽ xuống dưới mức tối thiểu (${activeImpactPreview.minIncludedServices} dịch vụ đã gồm)!`
                : `Xem trước tác động trên ${activeImpactPreview.affectedRooms.length} hạng phòng:`}
            </p>
            <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
              {activeImpactPreview.affectedRooms.map((r) => (
                <li key={r.roomId}>
                  <strong>{r.roomName}</strong>: từ {r.includedBefore} → còn{' '}
                  <strong>{r.includedAfter}/{r.minRequired}</strong> dịch vụ đã bao gồm
                  {r.willDropBelowMinimum ? ` (Thiếu ${r.missingCount} dịch vụ — cần bổ sung thay thế trước!)` : ''}
                </li>
              ))}
            </ul>
          </div>
        )}

        {service?.id && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Trạng thái
            </label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as 'ACTIVE' | 'INACTIVE' })}
              className={fieldCls}
            >
              <option value="ACTIVE">Đang cung cấp</option>
              <option value="INACTIVE">Tạm ngưng</option>
            </select>
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" isLoading={submitting}>
            {service?.id ? 'Lưu thay đổi' : 'Thêm dịch vụ'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function ServicesManagementPage() {
  const { user, isAdmin } = useAuth();
  const { success, error } = useToast();

  const [roleChecked, setRoleChecked] = useState(false);
  const [hotelOptions, setHotelOptions] = useState<ManagedHotelOption[]>([]);
  const [isHotelManagerRole, setIsHotelManagerRole] = useState(false);
  const [selectedHotelId, setSelectedHotelId] = useState<number | 'ALL'>('ALL');

  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [roomServices, setRoomServices] = useState<RoomService[]>([]);
  const [serviceOrders, setServiceOrders] = useState<InStayServiceInvoiceItem[]>([]);
  const [bundledServices, setBundledServices] = useState<BundledPaidServiceItem[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('ALL');
  const [bundledPhaseFilter, setBundledPhaseFilter] = useState<string>('ALL');
  const [actingOrderId, setActingOrderId] = useState<string | null>(null);
  const [actingBundledKey, setActingBundledKey] = useState<string | null>(null);
  const [stats, setStats] = useState<ServiceStats | null>(null);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<
    'orders' | 'bundled' | 'categories' | 'services'
  >('orders');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<number | 'ALL'>('ALL');

  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [editCategory, setEditCategory] = useState<ServiceCategory | null>(null);
  const [editService, setEditService] = useState<RoomService | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<RoomService | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [minIncludedPolicy, setMinIncludedPolicy] = useState<2 | 3>(3);
  const [savingPolicy, setSavingPolicy] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      try {
        if (isAdmin) {
          const res = await hotelsApi.getAll({ perPage: 100 });
          if (!active) return;
          const list = Array.isArray(res.data)
            ? res.data.map((h) => ({ id: Number(h.id), name: h.name }))
            : [];
          setHotelOptions(list);
          setIsHotelManagerRole(true);
          setActiveTab('orders');
          setRoleChecked(true);
          return;
        }
        if (user?.id) {
          const staffRes = await hotelStaffApi.getAll();
          if (!active) return;
          const rows = Array.isArray(staffRes.data) ? (staffRes.data as StaffAssignmentLite[]) : [];
          const myActiveAssignments = rows.filter(
            (s) => String(s.staffUserId) === String(user.id) && s.status === 'ACTIVE',
          );
          const hasManager = myActiveAssignments.some((s) => {
            const roleUpper = String(s.staffRole || '').toUpperCase();
            return roleUpper === 'MANAGER' || roleUpper === 'QUAN_LY';
          });
          const uniqueHotelsMap = new Map<number, ManagedHotelOption>();
          for (const m of myActiveAssignments) {
            const hid = Number(m.hotelId);
            if (!uniqueHotelsMap.has(hid)) {
              uniqueHotelsMap.set(hid, {
                id: hid,
                name: m.hotelName || `Khách sạn #${m.hotelId}`,
              });
            }
          }
          const assignedHotels = [...uniqueHotelsMap.values()];
          setHotelOptions(assignedHotels);
          setIsHotelManagerRole(hasManager);
          if (assignedHotels.length > 0) {
            setSelectedHotelId(assignedHotels[0].id);
            setActiveTab('orders');
          }
        }
      } catch {
        // Ignore
      } finally {
        if (active) setRoleChecked(true);
      }
    });
    return () => {
      active = false;
    };
  }, [isAdmin, user?.id]);

  const canManageCatalog = isAdmin || isHotelManagerRole;
  const canAccessPage = isAdmin || hotelOptions.length > 0;

  const canModifyService = useCallback(
    (svc: RoomService) => {
      if (isAdmin) return true;
      if (!svc.hotelId) return false;
      return hotelOptions.some((h) => Number(h.id) === Number(svc.hotelId));
    },
    [isAdmin, hotelOptions],
  );

  const fetchAll = useCallback(async () => {
    if (!canAccessPage) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const effectiveHotelId =
        selectedHotelId !== 'ALL' ? Number(selectedHotelId) : undefined;
      const ordersPromise = inStayServiceOrdersApi
        .listHotelServiceOrders({
          hotelId: effectiveHotelId,
        })
        .catch(() => [] as InStayServiceInvoiceItem[]);
      const bundledPromise = prebookedBundledServicesApi
        .listHotelBundledServices({
          hotelId: effectiveHotelId,
        })
        .catch(() => [] as BundledPaidServiceItem[]);

      if (!canManageCatalog) {
        const [orders, bundled] = await Promise.all([
          ordersPromise,
          bundledPromise,
        ]);
        setServiceOrders(Array.isArray(orders) ? orders : []);
        setBundledServices(Array.isArray(bundled) ? bundled : []);
        setLoading(false);
        return;
      }

      const [orders, bundled, cats, svcs, st, policyRes] = await Promise.all([
        ordersPromise,
        bundledPromise,
        servicesApi.getCategories(true),
        servicesApi.getRoomServices({
          hotelId: effectiveHotelId,
          includeInactive: true,
        }),
        servicesApi.getStats().catch(() => null),
        effectiveHotelId
          ? servicesApi.getHotelServicePolicy(effectiveHotelId).catch(() => null)
          : Promise.resolve(null),
      ]);
      setServiceOrders(Array.isArray(orders) ? orders : []);
      setBundledServices(Array.isArray(bundled) ? bundled : []);
      setCategories(cats);
      setRoomServices(svcs);
      setStats(st);
      if (policyRes) {
        setMinIncludedPolicy(policyRes.minIncludedServices);
      }
    } catch (err: unknown) {
      error('Lỗi tải dữ liệu', extractApiErrMsg(err, 'Không thể tải dữ liệu'));
    } finally {
      setLoading(false);
    }
  }, [canAccessPage, canManageCatalog, selectedHotelId, error]);

  useEffect(() => {
    if (!roleChecked) return;
    void Promise.resolve().then(fetchAll);
  }, [roleChecked, fetchAll]);

  useEffect(() => {
    if (!canAccessPage) return;
    const socket = getSocket();
    if (!socket) return;
    if (selectedHotelId !== 'ALL') {
      socket.emit('subscribe:hotel', { hotelId: selectedHotelId });
    }
    const refreshLive = () => {
      const effectiveHotelId =
        selectedHotelId !== 'ALL' ? Number(selectedHotelId) : undefined;
      inStayServiceOrdersApi
        .listHotelServiceOrders({ hotelId: effectiveHotelId })
        .then((orders) => {
          if (Array.isArray(orders)) setServiceOrders(orders);
        })
        .catch(() => {});
      prebookedBundledServicesApi
        .listHotelBundledServices({ hotelId: effectiveHotelId })
        .then((bundled) => {
          if (Array.isArray(bundled)) setBundledServices(bundled);
        })
        .catch(() => {});
    };
    socket.on(REALTIME_EVENTS.SERVICE_REQUESTED, refreshLive);
    socket.on(REALTIME_EVENTS.BOOKING_STATUS_CHANGED, refreshLive);
    return () => {
      socket.off(REALTIME_EVENTS.SERVICE_REQUESTED, refreshLive);
      socket.off(REALTIME_EVENTS.BOOKING_STATUS_CHANGED, refreshLive);
    };
  }, [canAccessPage, selectedHotelId]);

  const handleConfirmGuestServiceOrder = async (inv: InStayServiceInvoiceItem) => {
    try {
      setActingOrderId(inv.id);
      const updated = await inStayServiceOrdersApi.confirmServiceOrder(
        inv.id,
        'Lễ tân đã kiểm tra thanh toán VNPay và xác nhận sẵn sàng phục vụ dịch vụ',
      );
      success(
        'Đã xác nhận dịch vụ phòng',
        `Hóa đơn #${updated.invoiceCode} đã chuyển sang trạng thái Sẵn sàng phục vụ!`,
      );
      void fetchAll();
    } catch (err: unknown) {
      error(
        'Không thể xác nhận đơn dịch vụ',
        extractApiErrMsg(err, 'Vui lòng kiểm tra lại trạng thái đơn dịch vụ'),
      );
    } finally {
      setActingOrderId(null);
    }
  };

  const handleConfirmBundledServiceReady = async (item: BundledPaidServiceItem) => {
    const key = `${item.bookingId}:${item.snapshotId}`;
    try {
      setActingBundledKey(key);
      await prebookedBundledServicesApi.confirmSingleReady(
        item.bookingId,
        item.snapshotId,
        'Lễ tân đã hỏi khách sau khi nhận phòng (Checked-in) và xác nhận sẵn sàng phục vụ dịch vụ mua kèm',
      );
      success(
        'Đã chuyển sang Sẵn sàng phục vụ',
        `Dịch vụ "${item.serviceName}" thuộc đơn #${item.bookingCode} đã chuyển sang trạng thái Sẵn sàng phục vụ!`,
      );
      void fetchAll();
    } catch (err: unknown) {
      error(
        'Chưa thể chuyển sang Sẵn sàng phục vụ',
        extractApiErrMsg(
          err,
          'Phòng phải hoàn tất Check-in nhận phòng trước khi kích hoạt Sẵn sàng phục vụ.',
        ),
      );
    } finally {
      setActingBundledKey(null);
    }
  };

  const handleCancelAndRefundServiceOrder = async (inv: InStayServiceInvoiceItem) => {
    const isPaid = inv.paymentStatus === 'PAID';
    const msg = isPaid
      ? `Xác nhận hủy hóa đơn dịch vụ #${inv.invoiceCode} và hoàn tiền ${inv.finalPayableAmount.toLocaleString('vi-VN')} ₫ về VNPay cho khách hàng?`
      : `Hủy hóa đơn dịch vụ chưa thanh toán #${inv.invoiceCode}?`;
    if (!confirm(msg)) return;
    try {
      setActingOrderId(inv.id);
      const updated = await inStayServiceOrdersApi.cancelServiceOrder(
        inv.id,
        isPaid
          ? 'Lễ tân / Quản lý hủy hóa đơn dịch vụ và hoàn tiền qua VNPay'
          : 'Hủy hóa đơn dịch vụ chưa thanh toán',
      );
      success(
        isPaid ? 'Đã hủy & hoàn tiền VNPay' : 'Đã hủy hóa đơn dịch vụ',
        isPaid
          ? `Hóa đơn #${updated.invoiceCode} đã hủy và hoàn ${updated.refundAmount.toLocaleString('vi-VN')} ₫ cho khách hàng.`
          : `Hóa đơn #${updated.invoiceCode} đã được hủy bỏ.`,
      );
      void fetchAll();
    } catch (err: unknown) {
      error(
        'Không thể hủy hóa đơn dịch vụ',
        extractApiErrMsg(err, 'Lỗi khi hủy / hoàn tiền hóa đơn dịch vụ'),
      );
    } finally {
      setActingOrderId(null);
    }
  };

  const handleDeleteCategory = async (cat: ServiceCategory) => {
    if (!confirm(`Xóa danh mục "${cat.name}"? Tất cả dịch vụ thuộc danh mục này sẽ bị ảnh hưởng.`)) return;
    try {
      await servicesApi.deleteCategory(cat.id);
      success('Đã xóa', `Danh mục "${cat.name}" đã được xóa`);
      void fetchAll();
    } catch (err: unknown) {
      error('Lỗi', extractApiErrMsg(err, 'Không thể xóa danh mục'));
    }
  };

  const handleToggleServiceLock = async (svc: RoomService) => {
    const nextStatus = svc.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await servicesApi.updateRoomService(svc.id, { status: nextStatus });
      success(
        nextStatus === 'INACTIVE' ? 'Đã khóa dịch vụ' : 'Đã mở khóa dịch vụ',
        nextStatus === 'INACTIVE'
          ? `Dịch vụ "${svc.name}" đã chuyển sang trạng thái tạm ngưng phục vụ (giữ nguyên toàn bộ hóa đơn lịch sử).`
          : `Dịch vụ "${svc.name}" đã được mở cung cấp trở lại.`,
      );
      void fetchAll();
    } catch (err: unknown) {
      error('Chặn khóa dịch vụ', extractApiErrMsg(err, 'Không thể thay đổi trạng thái dịch vụ'));
    }
  };

  const handleConfirmArchiveService = async () => {
    if (!archiveTarget) return;
    try {
      setArchiving(true);
      const res = await servicesApi.deleteRoomService(archiveTarget.id);
      success(
        'Đã khóa / lưu trữ mềm dịch vụ',
        res?.message || `Dịch vụ "${archiveTarget.name}" đã được khóa an toàn.`,
      );
      setArchiveTarget(null);
      void fetchAll();
    } catch (err: unknown) {
      error('Chặn xóa dịch vụ', extractApiErrMsg(err, 'Không thể khóa / xóa mềm dịch vụ'));
    } finally {
      setArchiving(false);
    }
  };

  const filteredCategories = categories.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.code.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const filteredServices = roomServices.filter((s) => {
    const matchSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.description ?? '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchCat = categoryFilter === 'ALL' || s.categoryId === categoryFilter;
    return matchSearch && matchCat;
  });

  if (!roleChecked) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-64 rounded-xl ops-skeleton" />
        <div className="h-64 w-full rounded-2xl ops-skeleton" />
      </div>
    );
  }

  if (!canAccessPage) {
    return (
      <div className="flex flex-col items-center justify-center p-8 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs text-center my-12 max-w-lg mx-auto">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 mb-3">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          Quyền truy cập bị giới hạn
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1.5 max-w-sm">
          Chỉ tài khoản <strong>Quản trị viên (Admin)</strong> hoặc <strong>Quản lý khách sạn (Manager)</strong> mới có quyền tạo, chỉnh sửa hoặc khóa dịch vụ phòng. Nhân viên lễ tân / vận hành không được phép thao tác tại đây.
        </p>
      </div>
    );
  }

  const awaitingConfirmCount = serviceOrders.filter(
    (o) => o.orderStatus === 'AWAITING_RECEPTION_CONFIRMATION',
  ).length;

  const awaitingBundledConfirmCount = bundledServices.filter(
    (b) => b.fulfillmentPhase === 'CHECKED_IN_AWAITING_GUEST_READY',
  ).length;

  const filteredBundledServices = bundledServices.filter((b) => {
    if (
      bundledPhaseFilter !== 'ALL' &&
      b.fulfillmentPhase !== bundledPhaseFilter &&
      b.fulfillmentStatus !== bundledPhaseFilter
    ) {
      return false;
    }
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      b.bookingCode.toLowerCase().includes(q) ||
      b.serviceName.toLowerCase().includes(q) ||
      (b.customerName || '').toLowerCase().includes(q) ||
      (b.roomSummaryLabel || '').toLowerCase().includes(q) ||
      (b.allocatedRoomNumbers || []).some((rn) => rn.toLowerCase().includes(q))
    );
  });

  const filteredServiceOrders = serviceOrders.filter((o) => {
    if (orderStatusFilter !== 'ALL' && o.orderStatus !== orderStatusFilter) {
      return false;
    }
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      o.invoiceCode.toLowerCase().includes(q) ||
      o.bookingCode.toLowerCase().includes(q) ||
      (o.roomNumber || '').toLowerCase().includes(q) ||
      o.roomTypeName.toLowerCase().includes(q) ||
      (o.customerName || '').toLowerCase().includes(q) ||
      o.items.some((it) => it.serviceName.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      <Breadcrumb
        pageTitle="Quản lý & Điều phối dịch vụ phòng"
        description={
          canManageCatalog
            ? 'Tiếp nhận xác nhận đơn đặt mua dịch vụ trả phí trong kỳ lưu trú và cấu hình danh mục bảng giá dịch vụ khách sạn.'
            : 'Kiểm tra các đơn khách đặt mua dịch vụ phòng đã thanh toán VNPay và xác nhận chuyển sang trạng thái Sẵn sàng đáp ứng.'
        }
        actions={
          <>
            {hotelOptions.length > 0 && (
              <select
                value={selectedHotelId}
                onChange={(e) =>
                  setSelectedHotelId(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
                }
                className="h-8 px-3 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-800 dark:text-slate-100"
              >
                {isAdmin && <option value="ALL">Tất cả khách sạn & toàn hệ thống</option>}
                {hotelOptions.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} (#{h.id})
                  </option>
                ))}
              </select>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={fetchAll}
              disabled={loading}
              leftIcon={<RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />}
            >
              Làm mới
            </Button>
            {canManageCatalog && (activeTab === 'services' || (activeTab === 'categories' && isAdmin)) && (
              <Button
                size="sm"
                onClick={() => {
                  if (activeTab === 'categories' && isAdmin) {
                    setEditCategory(null);
                    setShowCategoryModal(true);
                  } else {
                    setActiveTab('services');
                    setEditService(null);
                    setShowServiceModal(true);
                  }
                }}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                {activeTab === 'categories' && isAdmin ? 'Thêm danh mục' : 'Thêm dịch vụ'}
              </Button>
            )}
          </>
        }
      />

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5 tabular-nums">
          {[
            { label: 'Danh mục', value: stats.totalCategories, icon: Tag, cls: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300' },
            { label: 'Dịch vụ', value: stats.totalServices, icon: Package, cls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400' },
            { label: 'Tổng yêu cầu', value: stats.totalRequests, icon: Layers, cls: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400' },
            { label: 'Đang chờ', value: stats.pendingRequests, icon: AlertTriangle, cls: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400' },
            { label: 'Hoàn thành', value: stats.completedRequests, icon: CheckCircle2, cls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400' },
          ].map((item) => (
            <div
              key={item.label}
              className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-2xs"
            >
              <div className={cn('flex h-9 w-9 items-center justify-center rounded-lg mb-2.5', item.cls)}>
                <item.icon className="h-4 w-4" />
              </div>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{item.value}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Hotel Minimum Included Services Policy Panel */}
      {canManageCatalog && selectedHotelId !== 'ALL' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-emerald-600" />
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                Chính sách dịch vụ của cơ sở (#{selectedHotelId})
              </h3>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                {
                  roomServices.filter(
                    (s) => s.status === 'ACTIVE' && Boolean(s.isGlobalComplimentary),
                  ).length
                }{' '}
                dịch vụ miễn phí chung đang bật
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Quy định số lượng dịch vụ đã bao gồm tối thiểu cho mỗi hạng phòng (tính cả dịch vụ miễn phí chung và quyền lợi riêng theo hạng; không tính dịch vụ mua thêm).
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={minIncludedPolicy}
              onChange={(e) => setMinIncludedPolicy(Number(e.target.value) === 2 ? 2 : 3)}
              className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              <option value={3}>Tối thiểu 3 dịch vụ đã bao gồm (Mặc định)</option>
              <option value={2}>Tối thiểu 2 dịch vụ đã bao gồm</option>
            </select>
            <Button
              size="sm"
              isLoading={savingPolicy}
              onClick={async () => {
                try {
                  setSavingPolicy(true);
                  const saved = await servicesApi.updateHotelServicePolicy(
                    Number(selectedHotelId),
                    minIncludedPolicy,
                  );
                  setMinIncludedPolicy(saved.minIncludedServices);
                  success(
                    'Đã lưu chính sách dịch vụ',
                    `Mỗi hạng phòng tại cơ sở này cần tối thiểu ${saved.minIncludedServices} dịch vụ đã bao gồm.`,
                  );
                } catch (err: unknown) {
                  error(
                    'Không thể lưu chính sách',
                    extractApiErrMsg(err, 'Lỗi cập nhật mức tối thiểu dịch vụ'),
                  );
                } finally {
                  setSavingPolicy(false);
                }
              }}
            >
              Lưu mức tối thiểu
            </Button>
          </div>
        </div>
      )}

      {/* Tab Switcher & Search */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
          <div className="flex bg-slate-100 dark:bg-slate-800 rounded-lg p-1 gap-1 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={cn(
                'tabular-nums flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer',
                activeTab === 'orders'
                  ? 'bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-300 shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200',
              )}
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>DV mua thêm khi đang lưu trú ({serviceOrders.length})</span>
              {awaitingConfirmCount > 0 && (
                <span className="ml-1 px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-extrabold">
                  {awaitingConfirmCount} chờ xác nhận
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('bundled')}
              className={cn(
                'tabular-nums flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer',
                activeTab === 'bundled'
                  ? 'bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-300 shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200',
              )}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>DV mua kèm lúc đặt thuê phòng ({bundledServices.length})</span>
              {awaitingBundledConfirmCount > 0 && (
                <span className="ml-1 px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                  {awaitingBundledConfirmCount} đã Check-in chờ hỏi khách
                </span>
              )}
            </button>
            {canManageCatalog && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('categories')}
                  className={cn(
                    'tabular-nums flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer',
                    activeTab === 'categories'
                      ? 'bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-300 shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200',
                  )}
                >
                  <Tag className="h-3.5 w-3.5" />
                  <span>Danh mục ({categories.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('services')}
                  className={cn(
                    'tabular-nums flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer',
                    activeTab === 'services'
                      ? 'bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-300 shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200',
                  )}
                >
                  <Package className="h-3.5 w-3.5" />
                  <span>Cấu hình dịch vụ ({roomServices.length})</span>
                </button>
              </>
            )}
          </div>

          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'orders'
                  ? 'Tìm theo mã HĐ dịch vụ (SVC...), mã đợt lưu trú (BK...), số phòng, tên khách...'
                  : activeTab === 'bundled'
                    ? 'Tìm theo mã đơn đặt phòng (BK...), tên dịch vụ mua kèm, số phòng, tên khách...'
                    : activeTab === 'categories'
                      ? 'Tìm danh mục...'
                      : 'Tìm dịch vụ...'
              }
              className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/25"
            />
          </div>

          {activeTab === 'orders' && (
            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-xs sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/25 font-medium"
            >
              <option value="ALL">Tất cả trạng thái đơn dịch vụ</option>
              <option value="AWAITING_RECEPTION_CONFIRMATION">
                Đã thanh toán • Chờ lễ tân xác nhận
              </option>
              <option value="READY_TO_SERVE">Sẵn sàng phục vụ</option>
              <option value="PAYMENT_PENDING">
                Đang chờ khách thanh toán (20 phút)
              </option>
              <option value="PAYMENT_FAILED">
                Chưa hoàn tất thanh toán
              </option>
              <option value="PAYMENT_EXPIRED">
                Đã hết hạn thanh toán (20 phút)
              </option>
              <option value="CANCELLED">Đã hủy bỏ / Đã hoàn tiền</option>
            </select>
          )}

          {activeTab === 'bundled' && (
            <select
              value={bundledPhaseFilter}
              onChange={(e) => setBundledPhaseFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-xs sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/25 font-medium"
            >
              <option value="ALL">Tất cả dịch vụ mua kèm lúc đặt phòng</option>
              <option value="CHECKED_IN_AWAITING_GUEST_READY">
                Đã nhận phòng • Chờ lễ tân hỏi khách phục vụ
              </option>
              <option value="PAID_AWAITING_CHECKIN">
                Đã thanh toán • Chưa tới / Chưa làm thủ tục Check-in
              </option>
              <option value="READY_TO_SERVE">Sẵn sàng phục vụ</option>
              <option value="AWAITING_PAYMENT">Chờ khách thanh toán đơn phòng</option>
              <option value="CANCELLED">Đã hủy bỏ</option>
            </select>
          )}

          {activeTab === 'services' && canManageCatalog && (
            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
              }
              className="px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-xs sm:text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500/25 font-medium"
            >
              <option value="ALL">Tất cả danh mục</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* IN-STAY PAID SERVICE ORDERS TAB (RECEPTIONIST & MANAGER) */}
      {activeTab === 'orders' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 font-semibold">
                <tr>
                  <th className="px-4 py-3.5">Mã HĐ dịch vụ / VNPay</th>
                  <th className="px-4 py-3.5">Đợt lưu trú & Phòng đang ở</th>
                  <th className="px-4 py-3.5">Khách hàng & Phụ trách</th>
                  <th className="px-4 py-3.5">Dịch vụ đặt mua</th>
                  <th className="px-4 py-3.5 text-right">Thanh toán</th>
                  <th className="px-4 py-3.5">Trạng thái</th>
                  <th className="px-4 py-3.5 text-right">Thao tác lễ tân</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {loading ? (
                  [0, 1, 2].map((i) => (
                    <tr key={i}>
                      <td colSpan={7} className="px-4 py-4">
                        <div className="h-5 w-full rounded ops-skeleton" />
                      </td>
                    </tr>
                  ))
                ) : filteredServiceOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-12 text-center text-slate-500 dark:text-slate-400"
                    >
                      <ShoppingBag className="h-7 w-7 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                      Chưa có đơn đặt mua dịch vụ phòng trả phí nào khớp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  filteredServiceOrders.map((ord) => {
                    const isBusy = actingOrderId === ord.id;
                    const canConfirmReady =
                      ord.paymentStatus === 'PAID' &&
                      ord.orderStatus === 'AWAITING_RECEPTION_CONFIRMATION';
                    const canStaffCancel = ord.orderStatus !== 'CANCELLED';

                    return (
                      <tr
                        key={ord.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-4 py-3.5">
                          <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                            #{ord.invoiceCode}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {new Date(ord.createdAt).toLocaleString('vi-VN')}
                          </div>
                          {ord.vnpTransactionNo && (
                            <div className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-700 dark:text-emerald-400 mt-0.5">
                              <CreditCard className="h-3 w-3" />
                              <span>VNPay #{ord.vnpTransactionNo}</span>
                            </div>
                          )}
                          {ord.emailSentAt && (
                            <div className="flex items-center gap-1 text-[10px] text-sky-700 dark:text-sky-400 mt-0.5">
                              <MailCheck className="h-3 w-3" />
                              <span>Đã gửi Gmail cảm ơn</span>
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="font-mono font-bold text-brand-700 dark:text-brand-300">
                            Đợt #{ord.bookingCode}
                          </div>
                          <div className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                            {ord.roomNumber
                              ? `Phòng ${ord.roomNumber} — ${ord.roomTypeName}`
                              : ord.roomTypeName}
                          </div>
                          {ord.hotelName && (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {ord.hotelName}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {ord.customerName || 'Khách lưu trú'}
                          </div>
                          {ord.customerEmail && (
                            <div className="text-[11px] text-slate-500 truncate max-w-[170px]">
                              {ord.customerEmail}
                            </div>
                          )}
                          {ord.handledByName && (
                            <div className="text-[11px] text-brand-700 dark:text-brand-300 mt-0.5">
                              Lễ tân: {ord.handledByName}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="space-y-1">
                            {ord.items.map((line, idx) => (
                              <div key={`${ord.id}-l-${idx}`}>
                                <span className="font-semibold text-slate-900 dark:text-slate-100">
                                  {line.serviceName} × {line.requestedQuantity}{' '}
                                  {line.unit}
                                </span>
                                {line.directDiscountAmount > 0 && (
                                  <span className="ml-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                                    (-{line.directDiscountAmount.toLocaleString('vi-VN')} ₫ KM)
                                  </span>
                                )}
                              </div>
                            ))}
                            {ord.note && (
                              <div className="text-[11px] text-slate-500 italic">
                                Ghi chú: {ord.note}
                              </div>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          {ord.directDiscountAmount > 0 && (
                            <div className="text-[11px] line-through text-slate-400">
                              {ord.grossAmount.toLocaleString('vi-VN')} ₫
                            </div>
                          )}
                          <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                            {ord.finalPayableAmount.toLocaleString('vi-VN')} ₫
                          </div>
                          {ord.paymentStatus === 'REFUNDED' && (
                            <div className="text-[11px] text-rose-600 font-semibold">
                              Đã hoàn {ord.refundAmount.toLocaleString('vi-VN')} ₫
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          {ord.orderStatus === 'READY_TO_SERVE' ? (
                            <div className="space-y-0.5">
                              <Badge variant="success" dot>
                                Sẵn sàng phục vụ
                              </Badge>
                              {ord.confirmedByName && (
                                <div className="text-[10px] text-slate-500">
                                  Xác nhận: {ord.confirmedByName}
                                </div>
                              )}
                            </div>
                          ) : ord.orderStatus ===
                            'AWAITING_RECEPTION_CONFIRMATION' ? (
                            <Badge variant="warning" dot>
                              Đã TT • Chờ lễ tân xác nhận
                            </Badge>
                          ) : ord.orderStatus === 'CANCELLED' ? (
                            <div className="space-y-0.5">
                              <Badge variant="danger" dot>
                                {ord.paymentStatus === 'REFUNDED'
                                  ? 'Đã hủy & Hoàn tiền VNPay'
                                  : 'Đã hủy bỏ (0 ₫)'}
                              </Badge>
                              {ord.cancelledByName && (
                                <div className="text-[10px] text-slate-500">
                                  Bởi: {ord.cancelledByName}
                                </div>
                              )}
                            </div>
                          ) : ord.paymentStatus === 'PAYMENT_EXPIRED' ? (
                            <Badge variant="neutral">Hết hạn TT VNPay</Badge>
                          ) : ord.paymentStatus === 'PAYMENT_FAILED' ? (
                            <Badge variant="danger">TT VNPay chưa hoàn tất</Badge>
                          ) : (
                            <Badge variant="info" dot>
                              Chờ khách thanh toán VNPay
                            </Badge>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            {canConfirmReady && (
                              <Button
                                size="sm"
                                variant="success"
                                isLoading={isBusy}
                                leftIcon={<Check className="h-3.5 w-3.5" />}
                                onClick={() =>
                                  handleConfirmGuestServiceOrder(ord)
                                }
                              >
                                Xác nhận sẵn sàng phục vụ
                              </Button>
                            )}
                            {canStaffCancel && (
                              <Button
                                size="sm"
                                variant="danger"
                                disabled={isBusy}
                                leftIcon={<Ban className="h-3.5 w-3.5" />}
                                onClick={() =>
                                  handleCancelAndRefundServiceOrder(ord)
                                }
                              >
                                {ord.paymentStatus === 'PAID'
                                  ? 'Hủy & Hoàn tiền'
                                  : 'Hủy đơn'}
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
        </div>
      )}

      {/* PRE-BOOKED BUNDLED PAID SERVICES TAB (NGỮ CẢNH 2 TÁCH RIÊNG: MUA KÈM LÚC ĐẶT PHÒNG) */}
      {activeTab === 'bundled' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
          <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-xs text-slate-600 dark:text-slate-300">
            <strong>Quy trình dịch vụ trả phí mua kèm lúc đặt thuê phòng:</strong>{' '}
            Khi chưa tới thời gian nhận phòng / chưa Check-in, dịch vụ giữ nguyên trạng thái{' '}
            <strong className="text-brand-700 dark:text-brand-300">Đã thanh toán</strong>. Chỉ sau khi khách đã{' '}
            <strong>Check-in lấy chìa khóa nhận phòng</strong> và lễ tân trực tiếp hỏi khách đồng ý dùng, lễ tân mới bấm{' '}
            <strong className="text-emerald-700 dark:text-emerald-400">Xác nhận sẵn sàng phục vụ</strong>.
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 font-semibold">
                <tr>
                  <th className="px-4 py-3.5">Đơn đặt thuê phòng</th>
                  <th className="px-4 py-3.5">Phòng & Thời điểm Check-in</th>
                  <th className="px-4 py-3.5">Khách hàng & Lễ tân</th>
                  <th className="px-4 py-3.5">Dịch vụ trả phí mua kèm</th>
                  <th className="px-4 py-3.5 text-right">Thành tiền</th>
                  <th className="px-4 py-3.5">Trạng thái dịch vụ</th>
                  <th className="px-4 py-3.5 text-right">Thao tác lễ tân</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {loading ? (
                  [0, 1, 2].map((i) => (
                    <tr key={i}>
                      <td colSpan={7} className="p-3">
                        <div className="h-12 w-full rounded-lg ops-skeleton" />
                      </td>
                    </tr>
                  ))
                ) : filteredBundledServices.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="text-center py-12 text-slate-500 dark:text-slate-400"
                    >
                      Chưa có dịch vụ trả phí mua kèm lúc đặt thuê phòng nào phù hợp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  filteredBundledServices.map((item) => {
                    const rowKey = `${item.bookingId}:${item.snapshotId}`;
                    const isBusy = actingBundledKey === rowKey;
                    return (
                      <tr
                        key={rowKey}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-4 py-3.5">
                          <div className="font-mono font-bold text-brand-700 dark:text-brand-300">
                            #{item.bookingCode}
                          </div>
                          {item.hotelName && (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {item.hotelName}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {item.allocatedRoomNumbers &&
                            item.allocatedRoomNumbers.length > 0
                              ? `Phòng ${item.allocatedRoomNumbers.join(', ')}${
                                  item.roomSummaryLabel
                                    ? ` — ${item.roomSummaryLabel}`
                                    : ''
                                }`
                              : item.roomSummaryLabel || 'Chưa gán số phòng'}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {item.isRoomCheckedIn
                              ? 'Trạng thái phòng: Đang lưu trú (Đã nhận phòng)'
                              : item.fulfillmentStatus === 'CANCELLED'
                                ? 'Trạng thái phòng: Đơn đã hủy bỏ'
                                : 'Trạng thái phòng: Chưa nhận phòng Check-in'}
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {item.customerName || 'Khách đặt phòng'}
                          </div>
                          {item.handledByName && (
                            <div className="text-[11px] text-brand-700 dark:text-brand-300 mt-0.5">
                              Lễ tân: {item.handledByName}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {item.serviceName} × {item.paidQuantity} {item.unit}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {item.phaseNoteVi}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          {item.discountAmount > 0 && (
                            <div className="text-[11px] line-through text-slate-400">
                              {item.grossAmount.toLocaleString('vi-VN')} ₫
                            </div>
                          )}
                          <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                            {item.netPaidAmount.toLocaleString('vi-VN')} ₫
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          {item.fulfillmentStatus === 'READY_TO_SERVE' ? (
                            <div className="space-y-0.5">
                              <Badge variant="success" dot>
                                Sẵn sàng phục vụ
                              </Badge>
                              {item.confirmedByName && (
                                <div className="text-[10px] text-slate-500">
                                  Xác nhận: {item.confirmedByName}
                                </div>
                              )}
                            </div>
                          ) : item.fulfillmentStatus === 'PAID' ? (
                            <Badge
                              variant={item.isRoomCheckedIn ? 'warning' : 'info'}
                              dot
                            >
                              Đã thanh toán
                            </Badge>
                          ) : item.fulfillmentStatus === 'CANCELLED' ? (
                            <Badge variant="danger" dot>
                              Đã hủy bỏ
                            </Badge>
                          ) : (
                            <Badge variant="neutral">Chờ thanh toán</Badge>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-right">
                          {item.canConfirmReadyToServe ? (
                            <Button
                              size="sm"
                              variant="success"
                              isLoading={isBusy}
                              leftIcon={<Check className="h-3.5 w-3.5" />}
                              onClick={() => handleConfirmBundledServiceReady(item)}
                            >
                              Xác nhận sẵn sàng phục vụ
                            </Button>
                          ) : item.fulfillmentPhase === 'PAID_AWAITING_CHECKIN' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                              <Lock className="h-3 w-3" />
                              <span>Chờ khách Check-in</span>
                            </span>
                          ) : item.fulfillmentStatus === 'READY_TO_SERVE' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Đã kích hoạt phục vụ</span>
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400">—</span>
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
      )}

      {/* CATEGORIES TAB */}
      {canManageCatalog && activeTab === 'categories' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 font-semibold text-xs">
                <tr>
                  <th className="px-5 py-3.5">Danh mục</th>
                  <th className="px-5 py-3.5">Mã</th>
                  <th className="px-5 py-3.5">Số dịch vụ</th>
                  <th className="px-5 py-3.5">Thứ tự</th>
                  <th className="px-5 py-3.5">Trạng thái</th>
                  <th className="px-5 py-3.5 text-right">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {loading ? (
                  [0, 1, 2].map((i) => (
                    <tr key={i}>
                      <td colSpan={6} className="p-3">
                        <div className="h-11 w-full rounded-lg ops-skeleton" />
                      </td>
                    </tr>
                  ))
                ) : filteredCategories.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-slate-500 dark:text-slate-400">
                      Không tìm thấy danh mục nào.
                    </td>
                  </tr>
                ) : (
                  filteredCategories.map((cat) => {
                    const svcCount = roomServices.filter((s) => s.categoryId === cat.id).length;
                    return (
                      <tr
                        key={cat.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 dark:bg-brand-500/15 text-brand-600 dark:text-brand-300 shrink-0">
                              <CategoryIcon icon={cat.icon} className="h-4.5 w-4.5" />
                            </div>
                            <div>
                              <div className="font-semibold text-slate-900 dark:text-slate-100">
                                {cat.name}
                              </div>
                              {cat.description && (
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 max-w-[240px] truncate">
                                  {cat.description}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <code className="text-xs bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-700 dark:text-slate-300 font-mono">
                            {cat.code}
                          </code>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
                            <Package className="h-3.5 w-3.5 text-slate-400" />
                            {svcCount} dịch vụ
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-slate-600 dark:text-slate-400">
                          {cat.sortOrder}
                        </td>
                        <td className="px-5 py-3.5">
                          {cat.status === 'ACTIVE' ? (
                            <Badge variant="success" dot size="sm">Hoạt động</Badge>
                          ) : (
                            <Badge variant="default" size="sm">Tạm ẩn</Badge>
                          )}
                        </td>
                         <td className="px-5 py-3.5 text-right">
                           {isAdmin ? (
                             <div className="flex items-center justify-end gap-1">
                               <button
                                 type="button"
                                 onClick={() => {
                                   setEditCategory(cat);
                                   setShowCategoryModal(true);
                                 }}
                                 className="p-1.5 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                 title="Chỉnh sửa"
                               >
                                 <Edit2 className="h-4 w-4" />
                               </button>
                               <button
                                 type="button"
                                 onClick={() => handleDeleteCategory(cat)}
                                 className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                                 title="Xóa"
                               >
                                 <Trash2 className="h-4 w-4" />
                               </button>
                             </div>
                           ) : (
                             <span className="text-[11px] text-slate-400">Hệ thống</span>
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
      )}

      {/* SERVICES TAB */}
      {activeTab === 'services' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 font-semibold text-xs">
                <tr>
                  <th className="px-5 py-3.5">Dịch vụ</th>
                  <th className="px-5 py-3.5">Danh mục</th>
                  <th className="px-5 py-3.5">Đơn vị</th>
                  <th className="px-5 py-3.5">Đơn giá</th>
                  <th className="px-5 py-3.5">Trạng thái</th>
                  <th className="px-5 py-3.5 text-right">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {loading ? (
                  [0, 1, 2].map((i) => (
                    <tr key={i}>
                      <td colSpan={6} className="p-3">
                        <div className="h-11 w-full rounded-lg ops-skeleton" />
                      </td>
                    </tr>
                  ))
                ) : filteredServices.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-slate-500 dark:text-slate-400">
                      <div className="flex flex-col items-center gap-2.5">
                        <WifiOff className="h-8 w-8 text-slate-300 dark:text-slate-600" />
                        <p>Không tìm thấy dịch vụ nào phù hợp.</p>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditService(null);
                            setShowServiceModal(true);
                          }}
                        >
                          Thêm dịch vụ mới
                        </Button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredServices.map((svc) => {
                    const cat = categories.find((c) => c.id === svc.categoryId);
                    return (
                      <tr
                        key={svc.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {svc.name}
                          </div>
                          {svc.description && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 max-w-[240px] truncate">
                              {svc.description}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          {cat && (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-700 dark:text-brand-300 bg-brand-50 dark:bg-brand-500/15 px-2.5 py-0.5 rounded-full">
                              <CategoryIcon icon={cat.icon} className="h-3.5 w-3.5 shrink-0" />
                              <span>{cat.name}</span>
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600 dark:text-slate-400">
                          {svc.unit}
                        </td>
                        <td className="px-5 py-3.5">
                          {svc.isGlobalComplimentary ? (
                            <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                              <Lock className="h-3 w-3" />
                              Miễn phí chung mọi phòng
                            </span>
                          ) : svc.isComplimentary ? (
                            <Badge variant="success" size="sm">Đặc quyền theo hạng (0 ₫)</Badge>
                          ) : (
                            <div>
                              <span className="font-bold text-slate-900 dark:text-slate-100">
                                {formatPrice(Number(svc.basePrice))}
                              </span>
                              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                                Tặng định mức / Bán thêm theo hạng
                              </span>
                            </div>
                          )}
                          {svc.maxQuantity && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              Tối đa: {svc.maxQuantity} / {svc.unit}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          {svc.status === 'ACTIVE' ? (
                            <Badge variant="success" dot size="sm">Đang cung cấp</Badge>
                          ) : (
                            <Badge variant="warning" size="sm">Đã khóa / Tạm ngưng</Badge>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          {canModifyService(svc) ? (
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => handleToggleServiceLock(svc)}
                                className={cn(
                                  'p-1.5 rounded-lg transition-colors cursor-pointer',
                                  svc.status === 'ACTIVE'
                                    ? 'text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                                    : 'text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/30',
                                )}
                                title={
                                  svc.status === 'ACTIVE'
                                    ? 'Khóa tạm thời dịch vụ'
                                    : 'Mở khóa cung cấp lại dịch vụ'
                                }
                              >
                                {svc.status === 'ACTIVE' ? (
                                  <Lock className="h-4 w-4" />
                                ) : (
                                  <Unlock className="h-4 w-4" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditService(svc);
                                  setShowServiceModal(true);
                                }}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                title="Chỉnh sửa"
                              >
                                <Edit2 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setArchiveTarget(svc)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                                title="Khóa & Xóa mềm dịch vụ"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">Dùng chung hệ thống</span>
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
      )}

      {showCategoryModal && (
        <CategoryModal
          category={editCategory}
          onClose={() => {
            setShowCategoryModal(false);
            setEditCategory(null);
          }}
          onSaved={fetchAll}
        />
      )}
      {showServiceModal && (
        <RoomServiceModal
          service={editService}
          categories={categories.filter((c) => c.status === 'ACTIVE')}
          hotelOptions={hotelOptions}
          isAdmin={isAdmin}
          defaultHotelId={selectedHotelId !== 'ALL' ? Number(selectedHotelId) : null}
          onClose={() => {
            setShowServiceModal(false);
            setEditService(null);
          }}
          onSaved={fetchAll}
        />
      )}

      <Modal
        isOpen={!!archiveTarget}
        onClose={() => !archiving && setArchiveTarget(null)}
        title="Xác Nhận Khóa & Xóa Mềm Dịch Vụ"
        maxWidth="sm"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
            Bạn có chắc chắn muốn ngừng phục vụ dịch vụ{' '}
            <strong className="text-slate-900 dark:text-slate-100">{archiveTarget?.name}</strong>? Hệ thống{' '}
            <strong>tuyệt đối không xóa cứng</strong> mà sẽ chuyển dịch vụ sang trạng thái Khóa / Tạm ngưng
            để bảo toàn nguyên vẹn thông tin trên mọi hóa đơn hoàn thành và chương trình giảm giá trước đây.
          </p>
          <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-lg px-3 py-2">
            Lưu ý: Chỉ thực hiện được khi toàn bộ đơn hàng có sử dụng dịch vụ này đã hoàn tất thủ tục
            check-out trả phòng và sự kiện giảm giá liên quan (nếu có) đã kết thúc.
          </p>
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              size="sm"
              disabled={archiving}
              onClick={() => setArchiveTarget(null)}
            >
              Hủy
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={archiving}
              onClick={handleConfirmArchiveService}
            >
              Xác nhận khóa & xóa mềm
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
