'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import {
  servicesApi,
  ServiceCategory,
  RoomService,
} from '@/services/api/services.api';
import { roomsApi } from '@/services/api/rooms.api';
import {
  RoomServiceOfferMode,
  RoomServiceQuotaCycle,
  RoomServiceTierAssignmentInput,
} from '@/types/room';
import {
  Sparkles,
  Plus,
  Search,
  ShieldCheck,
  Shirt,
  Utensils,
  Heart,
  Car,
  Star,
  Wifi,
  Baby,
  UtensilsCrossed,
  Package,
  Lock,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  HOUSEKEEPING: Sparkles,
  LAUNDRY: Shirt,
  FOOD_BEVERAGE: Utensils,
  SPA_WELLNESS: Heart,
  TRANSPORT: Car,
  CONCIERGE: Star,
  TECH_SUPPORT: Wifi,
  CHILDCARE: Baby,
  FOODFAST: UtensilsCrossed,
};

function formatPrice(val: number) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'decimal',
    maximumFractionDigits: 0,
  }).format(val) + ' ₫';
}

export interface RoomServicesPickerProps {
  assignments: RoomServiceTierAssignmentInput[];
  onChangeAssignments: (next: RoomServiceTierAssignmentInput[]) => void;
  hotelId?: number | '';
  required?: boolean;
  helperNotice?: string;
  onValidityChange?: (info: {
    isValid: boolean;
    includedCount: number;
    minRequired: 2 | 3;
    missingCount: number;
    paidAddonCount: number;
  }) => void;
}

export function RoomServicesPicker({
  assignments,
  onChangeAssignments,
  hotelId,
  required = false,
  helperNotice,
  onValidityChange,
}: RoomServicesPickerProps) {
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [globalServices, setGlobalServices] = useState<RoomService[]>([]);
  const [configurableServices, setConfigurableServices] = useState<RoomService[]>([]);
  const [minIncludedServices, setMinIncludedServices] = useState<2 | 3>(3);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryTab, setSelectedCategoryTab] = useState<number | 'ALL'>('ALL');

  const fetchContextData = useCallback(async () => {
    const [cats, policyCtx] = await Promise.all([
      servicesApi.getCategories(true),
      hotelId
        ? roomsApi.getHotelServicePolicyContext(Number(hotelId))
        : Promise.resolve(null),
    ]);

    let nextMin: 2 | 3 = 3;
    let nextGlobals: RoomService[] = [];
    let nextConfigurables: RoomService[] = [];

    if (policyCtx) {
      nextMin = policyCtx.minIncludedServices === 2 ? 2 : 3;
      nextGlobals = policyCtx.globalComplimentaryServices || [];
      nextConfigurables = policyCtx.configurableServices || [];
    } else {
      const svcs = await servicesApi.getRoomServices(
        hotelId ? { hotelId: Number(hotelId) } : undefined,
      );
      const activeSvcs = svcs.filter((s) => s.status === 'ACTIVE');
      nextMin = 3;
      nextGlobals = activeSvcs.filter((s) => Boolean(s.isGlobalComplimentary));
      nextConfigurables = activeSvcs.filter((s) => !s.isGlobalComplimentary);
    }

    return {
      activeCategories: cats.filter((c) => c.status === 'ACTIVE'),
      nextMin,
      nextGlobals,
      nextConfigurables,
    };
  }, [hotelId]);

  const handleRetryLoad = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchContextData();
      setCategories(data.activeCategories);
      setMinIncludedServices(data.nextMin);
      setGlobalServices(data.nextGlobals);
      setConfigurableServices(data.nextConfigurables);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể tải danh mục và chính sách dịch vụ của khách sạn.';
      setLoadError(msg);
    } finally {
      setLoading(false);
    }
  }, [fetchContextData]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve()
      .then(async () => {
        if (cancelled) return;
        setLoading(true);
        setLoadError(null);
        const data = await fetchContextData();
        if (cancelled) return;
        setCategories(data.activeCategories);
        setMinIncludedServices(data.nextMin);
        setGlobalServices(data.nextGlobals);
        setConfigurableServices(data.nextConfigurables);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Không thể tải danh mục và chính sách dịch vụ của khách sạn.';
        setLoadError(msg);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fetchContextData]);

  const assignmentMap = useMemo(() => {
    const map = new Map<number, RoomServiceTierAssignmentInput>();
    for (const a of assignments) {
      map.set(Number(a.serviceId), a);
    }
    return map;
  }, [assignments]);

  const updateSingleAssignment = (
    svc: RoomService,
    patch: Partial<RoomServiceTierAssignmentInput> & { offerMode: RoomServiceOfferMode },
  ) => {
    const sId = Number(svc.id);
    const prev = assignmentMap.get(sId);
    const nextList = assignments.filter((a) => Number(a.serviceId) !== sId);

    if (patch.offerMode !== 'NOT_OFFERED') {
      const defaultQty =
        prev?.includedQuantity && prev.includedQuantity >= 1
          ? prev.includedQuantity
          : svc.unit.toLowerCase().includes('suất') || svc.unit.toLowerCase().includes('người')
            ? 2
            : 1;
      const defaultCycle: RoomServiceQuotaCycle =
        prev?.quotaCycle === 'PER_STAY' || prev?.quotaCycle === 'PER_NIGHT'
          ? prev.quotaCycle
          : svc.unit.toLowerCase().includes('lượt') || svc.unit.toLowerCase().includes('chuyến')
            ? 'PER_STAY'
            : 'PER_NIGHT';

      const merged: RoomServiceTierAssignmentInput = {
        serviceId: sId,
        offerMode: patch.offerMode,
        includedQuantity:
          patch.offerMode === 'INCLUDED_QUOTA'
            ? (patch.includedQuantity !== undefined ? patch.includedQuantity : defaultQty)
            : null,
        quotaCycle:
          patch.offerMode === 'INCLUDED_QUOTA'
            ? (patch.quotaCycle !== undefined ? patch.quotaCycle : defaultCycle)
            : patch.offerMode === 'INCLUDED_ALL'
              ? 'UNLIMITED'
              : null,
        allowExtraPurchase:
          patch.offerMode === 'INCLUDED_QUOTA'
            ? patch.allowExtraPurchase !== undefined
              ? patch.allowExtraPurchase
              : prev?.allowExtraPurchase !== undefined
                ? prev.allowExtraPurchase
                : Number(svc.basePrice || 0) > 0
            : patch.offerMode === 'PAID_ADDON',
        customPrice:
          patch.customPrice !== undefined
            ? patch.customPrice
            : prev?.customPrice ?? null,
        maxQuantityOverride:
          patch.maxQuantityOverride !== undefined
            ? patch.maxQuantityOverride
            : prev?.maxQuantityOverride ?? null,
      };
      nextList.push(merged);
    }

    onChangeAssignments(nextList);
  };

  // Đếm dịch vụ đã bao gồm: dịch vụ chung đã khóa + quyền lợi riêng theo hạng (INCLUDED_ALL + INCLUDED_QUOTA).
  // Không đếm dịch vụ chỉ bán thêm (PAID_ADDON).
  const configurableIdSet = useMemo(
    () => new Set(configurableServices.map((s) => Number(s.id))),
    [configurableServices],
  );

  const tierIncludedCount = useMemo(() => {
    let cnt = 0;
    for (const a of assignments) {
      if (!configurableIdSet.has(Number(a.serviceId))) continue;
      if (
        a.offerMode === 'INCLUDED_ALL' ||
        a.offerMode === 'INCLUDED_QUOTA' ||
        a.offerMode === 'GLOBAL_INCLUDED'
      ) {
        cnt += 1;
      }
    }
    return cnt;
  }, [assignments, configurableIdSet]);

  const paidAddonCount = useMemo(() => {
    let cnt = 0;
    for (const a of assignments) {
      if (!configurableIdSet.has(Number(a.serviceId))) continue;
      if (a.offerMode === 'PAID_ADDON') {
        cnt += 1;
      }
    }
    return cnt;
  }, [assignments, configurableIdSet]);

  const totalIncludedCount = globalServices.length + tierIncludedCount;
  const missingCount = Math.max(0, minIncludedServices - totalIncludedCount);
  const isPolicyMet = !loadError && totalIncludedCount >= minIncludedServices;

  useEffect(() => {
    onValidityChange?.({
      isValid: isPolicyMet,
      includedCount: totalIncludedCount,
      minRequired: minIncludedServices,
      missingCount,
      paidAddonCount,
    });
  }, [
    isPolicyMet,
    totalIncludedCount,
    minIncludedServices,
    missingCount,
    paidAddonCount,
    onValidityChange,
  ]);

  const filteredConfigurableServices = useMemo(() => {
    return configurableServices.filter((s) => {
      const matchSearch =
        !searchQuery ||
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (s.description && s.description.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchCat =
        selectedCategoryTab === 'ALL' || s.categoryId === selectedCategoryTab;
      return matchSearch && matchCat;
    });
  }, [configurableServices, searchQuery, selectedCategoryTab]);

  const groupedByCategory = useMemo(() => {
    const map = new Map<number, { category: ServiceCategory; items: RoomService[] }>();
    for (const s of filteredConfigurableServices) {
      const cat = categories.find((c) => c.id === s.categoryId) || {
        id: s.categoryId,
        code: 'OTHER',
        name: 'Dịch vụ khác',
        description: null,
        icon: 'Sparkles',
        sortOrder: 99,
        status: 'ACTIVE' as const,
        createdAt: '',
      };
      if (!map.has(s.categoryId)) {
        map.set(s.categoryId, { category: cat, items: [] });
      }
      map.get(s.categoryId)!.items.push(s);
    }
    return Array.from(map.values());
  }, [filteredConfigurableServices, categories]);

  if (loading) {
    return (
      <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700">
        <div className="inline-block animate-spin rounded-full h-5 w-5 border-2 border-emerald-500 border-t-transparent mb-2" />
        <p>Đang tải chính sách và danh mục dịch vụ của khách sạn...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="p-4 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/80 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>Lỗi tải danh mục dịch vụ: {loadError}</span>
        </div>
        <button
          type="button"
          onClick={() => void handleRetryLoad()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-800 font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Thử lại
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4">
      {/* Header & Live Minimum Counter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-600 text-white text-xs">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <label className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Quyền lợi theo hạng phòng & Dịch vụ bán thêm {required ? '*' : ''}
            </label>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {helperNotice ||
              'Mỗi mã dịch vụ dùng chung toàn khách sạn: có thể miễn phí chung mọi phòng, bao gồm theo định mức riêng cho hạng cao cấp, hoặc mở bán thêm.'}
          </p>
        </div>

        {/* Counter Pill */}
        <div className="flex flex-wrap items-center gap-2 shrink-0 tabular-nums">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border',
              isPolicyMet
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                : 'bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
            )}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Đã bao gồm {totalIncludedCount}/{minIncludedServices} dịch vụ tối thiểu
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            <Plus className="h-3.5 w-3.5 text-amber-600" />
            {paidAddonCount} dịch vụ mua thêm
          </span>
        </div>
      </div>

      {/* Warning if below minimum */}
      {!isPolicyMet && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/90 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
          <div>
            <p className="font-bold">
              Còn thiếu {missingCount} dịch vụ đã bao gồm (hiện có {globalServices.length} miễn phí chung + {tierIncludedCount} quyền lợi riêng theo hạng).
            </p>
            <p className="text-[11px] opacity-90 mt-0.5">
              Chính sách cơ sở yêu cầu tối thiểu {minIncludedServices} dịch vụ đã bao gồm. Hai suất của cùng một dịch vụ vẫn tính là 1 loại dịch vụ; dịch vụ chỉ bán thêm không tính vào mức tối thiểu.
            </p>
          </div>
        </div>
      )}

      {globalServices.length === 0 && configurableServices.length === 0 && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300 flex flex-wrap items-center justify-between gap-2">
          <span>
            Khách sạn chưa có dịch vụ đang hoạt động. Vui lòng tạo dịch vụ miễn phí chung và dịch vụ theo hạng trước.
          </span>
          <Link
            href="/services"
            className="font-semibold underline hover:text-amber-950 dark:hover:text-amber-100 shrink-0"
          >
            Đi tới Quản lý dịch vụ →
          </Link>
        </div>
      )}

      {/* GROUP 1: Locked Hotel-Wide Common Complimentary Services */}
      <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/50 bg-white dark:bg-slate-900/80 p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
            <Lock className="h-3.5 w-3.5" />
            <span>1. Quyền lợi miễn phí chung của khách sạn ({globalServices.length} dịch vụ · Đã khóa)</span>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Mọi hạng phòng tự hưởng, không thể bỏ riêng từng mục tại phòng
          </span>
        </div>

        {globalServices.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 italic">
            Chưa thiết lập dịch vụ miễn phí chung cấp khách sạn. Quản lý có thể bật &ldquo;Miễn phí chung cho mọi hạng phòng&rdquo; tại trang Dịch vụ.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {globalServices.map((gSvc) => (
              <span
                key={gSvc.id}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 text-xs font-semibold text-emerald-900 dark:text-emerald-200"
              >
                <Lock className="h-3 w-3 text-emerald-600" />
                <span>{gSvc.name}</span>
                <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
                  Đã gồm chung
                </span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* GROUP 2 & 3: Configurable Tier Perks & Paid Add-ons */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
            2. Quyền lợi riêng theo hạng phòng & Dịch vụ bán thêm ({configurableServices.length} dịch vụ)
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm buffet, massage, phòng chờ..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {/* Category Filter */}
        {configurableServices.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedCategoryTab('ALL')}
              className={cn(
                'text-xs font-semibold px-2.5 py-1 rounded-lg whitespace-nowrap transition-colors cursor-pointer',
                selectedCategoryTab === 'ALL'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100',
              )}
            >
              Tất cả ({configurableServices.length})
            </button>
            {categories.map((cat) => {
              const count = configurableServices.filter((s) => s.categoryId === cat.id).length;
              if (count === 0) return null;
              const isSelected = selectedCategoryTab === cat.id;
              const CatIcon = CATEGORY_ICONS[cat.code] || Package;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryTab(cat.id)}
                  className={cn(
                    'text-xs font-semibold px-2.5 py-1 rounded-lg whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5',
                    isSelected
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100',
                  )}
                >
                  <CatIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>{cat.name}</span>
                  <span className="opacity-70 text-[11px]">({count})</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Services Cards */}
        <div className="space-y-4 max-h-[420px] overflow-y-auto pr-1 custom-scrollbar">
          {groupedByCategory.length === 0 ? (
            <div className="text-center py-6 text-xs text-slate-500 dark:text-slate-400">
              Không có dịch vụ riêng nào khớp bộ lọc.
            </div>
          ) : (
            groupedByCategory.map(({ category, items }) => {
              const CatIcon = CATEGORY_ICONS[category.code] || Package;
              return (
                <div key={category.id} className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                    <CatIcon className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>{category.name}</span>
                  </div>

                  <div className="space-y-2.5">
                    {items.map((svc) => {
                      const current = assignmentMap.get(Number(svc.id));
                      const mode: RoomServiceOfferMode = current?.offerMode || 'NOT_OFFERED';
                      const isZeroBaseExclusivePerk =
                        Boolean(svc.isComplimentary) && Number(svc.basePrice || 0) <= 0;

                      return (
                        <div
                          key={svc.id}
                          className={cn(
                            'rounded-xl border p-3 transition-colors',
                            mode === 'INCLUDED_ALL' || mode === 'INCLUDED_QUOTA'
                              ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800'
                              : mode === 'PAID_ADDON'
                                ? 'bg-amber-50/50 dark:bg-amber-950/15 border-amber-300 dark:border-amber-800'
                                : 'bg-white dark:bg-slate-800/70 border-slate-200 dark:border-slate-700',
                          )}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                                  {svc.name}
                                </span>
                                {isZeroBaseExclusivePerk ? (
                                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
                                    Đặc quyền riêng theo hạng (0 ₫)
                                  </span>
                                ) : (
                                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200 tabular-nums">
                                    Giá mặc định: {formatPrice(Number(svc.basePrice || 0))}/{svc.unit || 'lần'}
                                  </span>
                                )}
                              </div>
                              {svc.description && (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                                  {svc.description}
                                </p>
                              )}
                            </div>

                            {/* Mode Selector */}
                            <select
                              value={mode}
                              onChange={(e) =>
                                updateSingleAssignment(svc, {
                                  offerMode: e.target.value as RoomServiceOfferMode,
                                })
                              }
                              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-600 shrink-0 cursor-pointer"
                            >
                              <option value="NOT_OFFERED">Không cung cấp</option>
                              <option value="INCLUDED_ALL">Đã gồm trọn gói (Miễn phí)</option>
                              <option value="INCLUDED_QUOTA">Đã gồm một số suất (Định mức)</option>
                              {!isZeroBaseExclusivePerk && (
                                <option value="PAID_ADDON">Bán thêm (Thu phí)</option>
                              )}
                            </select>
                          </div>

                          {/* Quota configuration controls */}
                          {mode === 'INCLUDED_QUOTA' && (
                            <div className="mt-3 pt-3 border-t border-emerald-200/80 dark:border-emerald-800/60 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                              <div className="sm:col-span-3">
                                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                  Số {svc.unit || 'suất'} đã gồm *
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  max={100}
                                  value={current?.includedQuantity ?? 1}
                                  onChange={(e) =>
                                    updateSingleAssignment(svc, {
                                      offerMode: 'INCLUDED_QUOTA',
                                      includedQuantity: Math.max(1, Number(e.target.value || 1)),
                                    })
                                  }
                                  className="w-full h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold tabular-nums text-slate-900 dark:text-white"
                                />
                              </div>

                              <div className="sm:col-span-4">
                                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                  Chu kỳ hưởng *
                                </label>
                                <select
                                  value={current?.quotaCycle === 'PER_STAY' ? 'PER_STAY' : 'PER_NIGHT'}
                                  onChange={(e) =>
                                    updateSingleAssignment(svc, {
                                      offerMode: 'INCLUDED_QUOTA',
                                      quotaCycle: e.target.value as RoomServiceQuotaCycle,
                                    })
                                  }
                                  className="w-full h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-white"
                                >
                                  <option value="PER_NIGHT">Mỗi phòng / mỗi đêm</option>
                                  <option value="PER_STAY">Mỗi phòng / cả kỳ ở</option>
                                </select>
                              </div>

                              <div className="sm:col-span-5">
                                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer select-none mb-1.5">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(current?.allowExtraPurchase)}
                                    onChange={(e) =>
                                      updateSingleAssignment(svc, {
                                        offerMode: 'INCLUDED_QUOTA',
                                        allowExtraPurchase: e.target.checked,
                                      })
                                    }
                                    className="rounded border-slate-300"
                                  />
                                  <span>Cho mua vượt định mức</span>
                                </label>
                                {current?.allowExtraPurchase && (
                                  <input
                                    type="number"
                                    min={1}
                                    placeholder={
                                      Number(svc.basePrice || 0) > 0
                                        ? `Giá vượt mặc định: ${Number(svc.basePrice).toLocaleString('vi-VN')} ₫`
                                        : 'Nhập đơn giá mua vượt (₫) *'
                                    }
                                    value={current?.customPrice ?? ''}
                                    onChange={(e) =>
                                      updateSingleAssignment(svc, {
                                        offerMode: 'INCLUDED_QUOTA',
                                        customPrice: e.target.value ? Number(e.target.value) : null,
                                      })
                                    }
                                    className="w-full h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs tabular-nums text-slate-900 dark:text-white"
                                  />
                                )}
                              </div>
                            </div>
                          )}

                          {/* Paid Add-on custom price override */}
                          {mode === 'PAID_ADDON' && (
                            <div className="mt-2.5 pt-2.5 border-t border-amber-200/80 dark:border-amber-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <span className="text-[11px] text-slate-600 dark:text-slate-300">
                                Khách chỉ trả tiền khi chọn mua thêm dịch vụ này (không tính vào bộ đếm dịch vụ tối thiểu).
                              </span>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                  Giá riêng hạng này:
                                </span>
                                <input
                                  type="number"
                                  min={1}
                                  placeholder={`Mặc định ${Number(svc.basePrice || 0).toLocaleString('vi-VN')} ₫`}
                                  value={current?.customPrice ?? ''}
                                  onChange={(e) =>
                                    updateSingleAssignment(svc, {
                                      offerMode: 'PAID_ADDON',
                                      customPrice: e.target.value ? Number(e.target.value) : null,
                                    })
                                  }
                                  className="w-44 h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs tabular-nums text-slate-900 dark:text-white"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
