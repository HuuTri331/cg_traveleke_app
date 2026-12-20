'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BedDouble,
  Building2,
  CheckCircle2,
  Eye,
  Lock,
  Pencil,
  Receipt,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { Breadcrumb } from '@/components/dashboard/Breadcrumb';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { PostPaymentRewardSettlementModal } from '@/components/promotions/PostPaymentRewardSettlementModal';
import NotFound from '@/app/not-found';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { hotelsApi } from '@/services/api/hotels.api';
import { hotelStaffApi } from '@/services/api/hotel-staff.api';
import {
  promotionsApi,
  PromotionCampaignItem,
  PromotionProgramKind,
  BookingBenefitFolioResponse,
  HotelPromotionEligibilityCatalog,
  HotelPromotionCatalogRoom,
  HotelPromotionCatalogService,
  PostPaymentSupportCampaignPreview,
} from '@/services/api/promotions.api';

type RoomSelectionMode = 'ALL_ROOMS' | 'SELECTED_ROOMS';
type ServiceSelectionMode = 'ALL_ROOM_SERVICES' | 'SELECTED_ROOM_SERVICES';
type StandardDiscountType = 'FIXED_AMOUNT' | 'PERCENT';
type BenefitKindType = 'ROOM_PRICE_ADJUSTMENT' | 'SERVICE_BENEFIT_CREDIT';
type KindFilter = 'ALL' | 'ROOM_RENTAL' | 'ROOM_SERVICE';

const MAX_DISCOUNT_PERCENT_EXCLUSIVE = 70;
const MIN_CAMPAIGN_DURATION_MS = 24 * 60 * 60 * 1000; // Tối thiểu 1 ngày (24 giờ)

function toLocalDateTimeInputValue(dt: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(
    dt.getHours(),
  )}:${pad(dt.getMinutes())}`;
}

function todayLocalDateStr(): string {
  const dt = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

function defaultStartDateTimeLocal(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(0, 0, 0, 0);
  return toLocalDateTimeInputValue(d);
}

function defaultEndDateTimeLocal(): string {
  const d = new Date();
  d.setDate(d.getDate() + 4);
  d.setHours(23, 59, 0, 0);
  return toLocalDateTimeInputValue(d);
}

interface ReconciliationSummary {
  isDemoMode?: boolean;
  refundProviderMode?: string;
  discrepanciesCount: number;
  financialSummary?: {
    pendingRefundIntentsCount?: number;
    totalGranted?: number;
    totalRedeemed?: number;
    totalSimulatedRefunded?: number;
    totalRefunded?: number;
  };
}

interface StaffHotelItem {
  staffUserId?: string | number;
  hotelId?: string | number;
  hotelName?: string;
  staffRole?: string;
  status?: string;
}

interface AggregatedRoomService extends HotelPromotionCatalogService {
  includedInRoomIds: string[];
  includedInRoomNames: string[];
  roomTierRuleLabels: string[];
}

function isPromotionEligiblePaidService(svc: HotelPromotionCatalogService): boolean {
  const price = Number(
    svc.paidUnitPrice ?? svc.effectiveUnitPrice ?? svc.basePrice ?? svc.catalogBasePrice ?? 0,
  );
  if (svc.eligibleForServicePromotion !== undefined) {
    return Boolean(svc.eligibleForServicePromotion) && price > 0;
  }
  const mode = String(svc.offerMode || '').toUpperCase();
  if (Boolean(svc.isGlobalComplimentary) || mode === 'GLOBAL_INCLUDED' || mode === 'NOT_OFFERED') {
    return false;
  }
  if (mode === 'INCLUDED_ALL') {
    return Boolean(svc.isFreeAllOnThisLuxuryTier) || (price > 0 && !Boolean(svc.isCatalogComplimentary));
  }
  if (mode === 'INCLUDED_QUOTA') {
    return (svc.allowExtraPurchase === true || !Boolean(svc.isCatalogComplimentary)) && price > 0;
  }
  return !svc.isComplimentary && svc.canPurchase !== false && price > 0;
}

const BENEFIT_LABELS: Record<string, string> = {
  ROOM_PRICE_ADJUSTMENT: 'Giảm trực tiếp trên đơn / hoàn tiền',
  SERVICE_BENEFIT_CREDIT: 'Tặng tín dụng dịch vụ nội bộ',
  INCLUDED_QUOTA: 'Suất dịch vụ gói',
};

const TERMINAL_STATUSES = new Set([
  'ENDED',
  'EXHAUSTED',
  'CANCELLED_BEFORE_START',
  'CANCELLED_WITH_REMEDIATION',
  'ARCHIVED',
  'REJECTED',
]);

function extractErrMsg(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybe = err as { response?: { data?: { message?: string | string[] } }; message?: string };
    const msg = maybe.response?.data?.message;
    if (Array.isArray(msg) && msg.length > 0) return msg.join(', ');
    if (typeof msg === 'string' && msg.trim()) return msg;
    if (typeof maybe.message === 'string' && maybe.message.trim()) return maybe.message;
  }
  return fallback;
}

function addDaysToIsoDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function exclusiveToInclusiveDate(exclusiveDateStr: string, fallbackStartDate: string): string {
  if (!exclusiveDateStr) return fallbackStartDate;
  const inclusive = addDaysToIsoDate(exclusiveDateStr, -1);
  return inclusive >= fallbackStartDate ? inclusive : fallbackStartDate;
}

function defaultTomorrowDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

function defaultEndDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 4);
  return d.toISOString().slice(0, 10);
}

function resolveCampaignKind(c: PromotionCampaignItem): PromotionProgramKind {
  if (c.promotionKind) return c.promotionKind;
  if (c.packageConfig?.promotionKind) return c.packageConfig.promotionKind;
  if (
    c.chargeComponentType === 'SERVICE_ITEM' ||
    (c.packageConfig?.applyServiceDiscount === true && c.packageConfig?.applyRoomDiscount !== true)
  ) {
    return 'ROOM_SERVICE';
  }
  return 'ROOM_RENTAL';
}

function resolveCampaignEditMeta(c: PromotionCampaignItem, canManage: boolean) {
  const kind = resolveCampaignKind(c);
  const hasStarted = Boolean(c.hasStarted);
  const isTerminal = Boolean(c.hasEnded) || TERMINAL_STATUSES.has(c.status);
  const usedOrdersCount = Math.max(
    Number(c.usedOrdersCount ?? 0),
    Number(c.redemptionsCount ?? 0),
    Number(c.budgetReserved ?? 0) > 0 || Number(c.budgetConsumed ?? 0) > 0 ? 1 : 0,
  );
  const hasOrdersUsed = Boolean(c.hasOrdersUsed) || usedOrdersCount > 0;
  const lockedActiveWithOrders = hasStarted && hasOrdersUsed && !isTerminal;
  const canEdit =
    canManage &&
    (c.canEdit !== undefined ? Boolean(c.canEdit) : !isTerminal && !lockedActiveWithOrders);

  const lockReason =
    c.editLockReason ||
    (isTerminal
      ? 'Chương trình đã kết thúc hoặc bị đóng nên không thể chỉnh sửa.'
      : lockedActiveWithOrders
      ? kind === 'ROOM_RENTAL'
        ? `Chương trình giảm giá thuê phòng đang diễn ra và đã có ${usedOrdersCount} đơn hàng sử dụng ưu đãi. Đã khóa chết biểu mẫu chỉnh sửa (không được sửa mức giảm, không được thêm hoặc bớt loại phòng).`
        : `Chương trình giảm giá dịch vụ đang diễn ra và đã có ${usedOrdersCount} đơn đặt dịch vụ sử dụng ưu đãi. Đã khóa chết biểu mẫu chỉnh sửa (không được sửa mức giảm, không được thêm hoặc bớt gói dịch vụ).`
      : null);

  return {
    kind,
    hasStarted,
    isTerminal,
    usedOrdersCount,
    hasOrdersUsed,
    lockedActiveWithOrders,
    canEdit,
    lockReason,
  };
}

export default function PromotionsManagementPage() {
  const { user, isAdmin } = useAuth();
  const [hotelId, setHotelId] = useState<string>('');
  const [hotelOptions, setHotelOptions] = useState<
    Array<{ id: string; name: string; staffRole?: string }>
  >([]);
  const [catalog, setCatalog] = useState<HotelPromotionEligibilityCatalog | null>(null);
  const [campaigns, setCampaigns] = useState<PromotionCampaignItem[]>([]);
  const [kindFilter, setKindFilter] = useState<KindFilter>('ALL');
  const [loading, setLoading] = useState(true);
  const [accessChecked, setAccessChecked] = useState(false);
  const [blocked404, setBlocked404] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modal Tạo mới / Chỉnh sửa (hoặc mở xem biểu mẫu bị khóa chết khi đang chạy & đã có đơn)
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [editingCampaign, setEditingCampaign] = useState<PromotionCampaignItem | null>(null);

  // Modal xem chi tiết nhanh (cho Nhân viên & Quản lý) + bảng tính xét bù cho đơn đã thanh toán trước
  const [detailCampaign, setDetailCampaign] = useState<PromotionCampaignItem | null>(null);
  const [detailSupportPreview, setDetailSupportPreview] =
    useState<PostPaymentSupportCampaignPreview | null>(null);
  const [loadingSupportPreview, setLoadingSupportPreview] = useState(false);
  const [rewardQueueOpen, setRewardQueueOpen] = useState(false);
  const [rewardFocusBookingId, setRewardFocusBookingId] = useState<string | null>(null);

  const openDetailModal = async (c: PromotionCampaignItem) => {
    setDetailCampaign(c);
    setDetailSupportPreview(null);
    try {
      setLoadingSupportPreview(true);
      const preview = await promotionsApi.getCampaignPostPaymentSupportPreview(c.id);
      setDetailSupportPreview(preview);
    } catch {
      setDetailSupportPreview(null);
    } finally {
      setLoadingSupportPreview(false);
    }
  };

  // Lựa chọn kiểu chương trình tách biệt: ROOM_RENTAL vs ROOM_SERVICE
  const [promotionKind, setPromotionKind] = useState<PromotionProgramKind>('ROOM_RENTAL');

  // Thông tin chung & thời gian (hỗ trợ cả ngày giờ chính xác bookableStartAt / bookableEndAt tối thiểu 24h)
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [startDateTimeLocal, setStartDateTimeLocal] = useState(() => defaultStartDateTimeLocal());
  const [endDateTimeLocal, setEndDateTimeLocal] = useState(() => defaultEndDateTimeLocal());
  const [minStartDateLocal] = useState(() => `${todayLocalDateStr()}T00:00`);

  // Phạm vi loại phòng của khách sạn
  const [roomSelectionMode, setRoomSelectionMode] = useState<RoomSelectionMode>('ALL_ROOMS');
  const [selectedRoomIds, setSelectedRoomIds] = useState<string[]>([]);

  // Phạm vi gói dịch vụ thuộc phòng (Chỉ dùng khi promotionKind === 'ROOM_SERVICE')
  const [serviceSelectionMode, setServiceSelectionMode] =
    useState<ServiceSelectionMode>('SELECTED_ROOM_SERVICES');
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [useCustomServiceHours, setUseCustomServiceHours] = useState<boolean>(false);
  const [serviceStartHour, setServiceStartHour] = useState<number>(14);
  const [serviceEndHour, setServiceEndHour] = useState<number>(17);

  // Hình thức giảm (chỉ FIXED_AMOUNT hoặc PERCENT) & mức giảm (< 70%, < giá gốc)
  const [discountType, setDiscountType] = useState<StandardDiscountType>('PERCENT');
  const [discountValue, setDiscountValue] = useState<number>(15);
  const [floorPrice, setFloorPrice] = useState<number>(0);

  // Điều kiện & ngân sách
  const [minNights, setMinNights] = useState<number>(1);
  const [minRooms, setMinRooms] = useState<number>(1);
  const [minGuests] = useState<number>(1);
  const [budgetTotal, setBudgetTotal] = useState<string>('');
  const [maxDiscountPerBooking, setMaxDiscountPerBooking] = useState<string>('');
  const [benefitKind, setBenefitKind] = useState<BenefitKindType>('ROOM_PRICE_ADJUSTMENT');
  const [existingBookingsEligible, setExistingBookingsEligible] = useState(true);
  const [retroactiveMode, setRetroactiveMode] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [reconciliation, setReconciliation] = useState<ReconciliationSummary | null>(null);

  const [inspectBookingId, setInspectBookingId] = useState('');
  const [folio, setFolio] = useState<BookingBenefitFolioResponse | null>(null);

  useEffect(() => {
    const loadHotels = async () => {
      try {
        if (!user || user.role === 'CUSTOMER') {
          setBlocked404(true);
          setAccessChecked(true);
          setLoading(false);
          return;
        }

        if (isAdmin) {
          const res = await hotelsApi.getAll({ perPage: 100 });
          if (res.data?.length) {
            const list = res.data.map((h) => ({
              id: String(h.id),
              name: h.name,
              staffRole: 'ADMIN',
            }));
            setHotelOptions(list);
            setHotelId(list[0].id);
          }
          setBlocked404(false);
          setAccessChecked(true);
          if (!res.data?.length) setLoading(false);
          return;
        }

        const staffRes = await hotelStaffApi.getAll();
        if (staffRes.data && Array.isArray(staffRes.data)) {
          // Chặn toàn bộ nhân viên thường (không phải MANAGER / QUAN_LY) truy cập trực tiếp URL /promotions -> trả về 404 Not Found
          const matchedManagers = (staffRes.data as StaffHotelItem[]).filter((s) => {
            const roleUpper = String(s.staffRole || '').toUpperCase();
            return (
              String(s.staffUserId) === String(user?.id) &&
              s.status === 'ACTIVE' &&
              (roleUpper === 'MANAGER' || roleUpper === 'QUAN_LY')
            );
          });
          if (matchedManagers.length > 0) {
            const list = matchedManagers.map((m) => ({
              id: String(m.hotelId),
              name: m.hotelName || `Khách sạn #${m.hotelId}`,
              staffRole: m.staffRole,
            }));
            setHotelOptions(list);
            setHotelId(list[0].id);
            setBlocked404(false);
            setAccessChecked(true);
            return;
          }
        }

        setBlocked404(true);
      } catch {
        if (!isAdmin) {
          setBlocked404(true);
        }
      }
      setAccessChecked(true);
      setLoading(false);
    };
    void Promise.resolve().then(loadHotels);
  }, [user, isAdmin]);

  const fetchHotelData = useCallback(async () => {
    if (!hotelId) return;
    try {
      setLoading(true);
      const [list, eligCatalog] = await Promise.all([
        promotionsApi.getHotelCampaigns(hotelId),
        promotionsApi.getEligibilityCatalog(hotelId).catch(() => null),
      ]);
      setCampaigns(Array.isArray(list) ? list : []);
      setCatalog(eligCatalog);

      if (isAdmin || eligCatalog?.canManage) {
        const recon = await promotionsApi.getReconciliation(hotelId).catch(() => null);
        setReconciliation(recon as ReconciliationSummary | null);
      } else {
        setReconciliation(null);
      }
    } catch (err: unknown) {
      setNotice({ type: 'error', text: extractErrMsg(err, 'Không thể tải danh sách chiến dịch') });
    } finally {
      setLoading(false);
    }
  }, [hotelId, isAdmin]);

  useEffect(() => {
    if (hotelId) {
      void Promise.resolve().then(fetchHotelData);
    }
  }, [hotelId, fetchHotelData]);

  // Chỉ ADMIN hoặc Quản lý khách sạn (MANAGER / QUAN_LY) được phép tạo / sửa / kích hoạt
  const canManage = useMemo(() => {
    if (isAdmin) return true;
    if (catalog) return Boolean(catalog.canManage);
    const activeAssignment = hotelOptions.find((h) => h.id === hotelId);
    const role = (activeAssignment?.staffRole || '').toUpperCase();
    return role === 'MANAGER' || role === 'QUAN_LY';
  }, [isAdmin, catalog, hotelOptions, hotelId]);

  const catalogRooms: HotelPromotionCatalogRoom[] = useMemo(
    () => catalog?.rooms || [],
    [catalog],
  );

  const roomNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of catalogRooms) {
      map.set(String(r.id), r.name);
    }
    return map;
  }, [catalogRooms]);

  const serviceNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of catalogRooms) {
      for (const s of r.services || []) {
        map.set(String(s.id), s.name);
      }
    }
    return map;
  }, [catalogRooms]);

  // Các loại phòng đang được chọn trong form
  const activeSelectedRooms = useMemo(() => {
    if (roomSelectionMode === 'ALL_ROOMS') return catalogRooms;
    const idSet = new Set(selectedRoomIds.map(String));
    return catalogRooms.filter((r) => idSet.has(String(r.id)));
  }, [roomSelectionMode, catalogRooms, selectedRoomIds]);

  // Giá thuê gốc thấp nhất trong các loại phòng đang chọn (để kiểm tra số tiền giảm mặc định < giá gốc phòng)
  const lowestSelectedRoom = useMemo(() => {
    if (activeSelectedRooms.length === 0) return null;
    return [...activeSelectedRooms].sort(
      (a, b) => Number(a.pricePerNight || 0) - Number(b.pricePerNight || 0),
    )[0];
  }, [activeSelectedRooms]);

  // Hợp nhất CÁC DỊCH VỤ TRẢ TIỀN (> 0₫) thuộc các loại phòng tương ứng đang được chọn:
  // - Bao gồm cả dịch vụ như Buffet / Spa mà ở hạng phòng cao cấp (Suite) có tặng sẵn 1..N suất đầu miễn phí và các suất sau mua thêm trả phí,
  //   còn ở hạng phòng như Deluxe thì thu phí ngay từ suất thứ 1.
  // - Chỉ loại bỏ các dịch vụ miễn phí mặc định hoàn toàn (Wi-Fi, Dọn phòng, Nước uống, Phòng chờ riêng 0đ).
  const billableRoomServices: AggregatedRoomService[] = useMemo(() => {
    const map = new Map<string, AggregatedRoomService>();
    for (const room of activeSelectedRooms) {
      const candidateSvcs = room.paidServices || room.services || [];
      for (const svc of candidateSvcs) {
        if (!isPromotionEligiblePaidService(svc)) {
          continue;
        }
        const sid = String(svc.id);
        const unitPrice = Number(svc.paidUnitPrice ?? svc.effectiveUnitPrice ?? svc.basePrice ?? 0);
        const freeQty = Number(svc.includedFreeUnits ?? svc.includedQuantity ?? 0);
        const isQuotaWithFreeFirst =
          Boolean(svc.hasTierSponsoredFreeQuota) ||
          (String(svc.offerMode || '').toUpperCase() === 'INCLUDED_QUOTA' && freeQty > 0);
        const tierLabel = isQuotaWithFreeFirst
          ? `${room.name} (tặng ${freeQty} ${svc.unit} đầu, giảm các ${svc.unit} mua thêm)`
          : `${room.name} (giảm từ ${svc.unit} thứ 1)`;

        const existing = map.get(sid);
        if (existing) {
          if (unitPrice > 0 && unitPrice < existing.basePrice) {
            existing.basePrice = unitPrice;
          }
          if (!existing.includedInRoomIds.includes(String(room.id))) {
            existing.includedInRoomIds.push(String(room.id));
            existing.includedInRoomNames.push(room.name);
            existing.roomTierRuleLabels.push(tierLabel);
          }
        } else {
          map.set(sid, {
            ...svc,
            id: sid,
            basePrice: unitPrice,
            includedInRoomIds: [String(room.id)],
            includedInRoomNames: [room.name],
            roomTierRuleLabels: [tierLabel],
          });
        }
      }
    }
    return [...map.values()];
  }, [activeSelectedRooms]);

  // Danh sách các dịch vụ miễn phí / mặc định hoàn toàn trên các phòng đã chọn (hiển thị khóa không cho chọn)
  const excludedComplimentaryServices: AggregatedRoomService[] = useMemo(() => {
    const paidIds = new Set(billableRoomServices.map((s) => String(s.id)));
    const map = new Map<string, AggregatedRoomService>();
    for (const room of activeSelectedRooms) {
      const rawList = room.excludedComplimentaryServices || room.services || [];
      for (const svc of rawList) {
        const sid = String(svc.id);
        if (paidIds.has(sid)) continue;
        if (isPromotionEligiblePaidService(svc)) continue;
        const existing = map.get(sid);
        if (existing) {
          if (!existing.includedInRoomIds.includes(String(room.id))) {
            existing.includedInRoomIds.push(String(room.id));
            existing.includedInRoomNames.push(room.name);
          }
        } else {
          map.set(sid, {
            ...svc,
            id: sid,
            basePrice: 0,
            includedInRoomIds: [String(room.id)],
            includedInRoomNames: [room.name],
            roomTierRuleLabels: [],
          });
        }
      }
    }
    return [...map.values()];
  }, [activeSelectedRooms, billableRoomServices]);

  // Danh sách các gói dịch vụ đang thực sự được áp dụng giảm giá (khi promotionKind === 'ROOM_SERVICE')
  const activeSelectedServices = useMemo(() => {
    if (serviceSelectionMode === 'ALL_ROOM_SERVICES') return billableRoomServices;
    const idSet = new Set(selectedServiceIds.map(String));
    return billableRoomServices.filter((s) => idSet.has(s.id));
  }, [serviceSelectionMode, billableRoomServices, selectedServiceIds]);

  // Gói dịch vụ có giá gốc thấp nhất trong danh sách dịch vụ được chọn (để kiểm tra số tiền giảm mặc định < giá gốc dịch vụ)
  const lowestSelectedService = useMemo(() => {
    if (activeSelectedServices.length === 0) return null;
    return [...activeSelectedServices].sort(
      (a, b) => Number(a.basePrice || 0) - Number(b.basePrice || 0),
    )[0];
  }, [activeSelectedServices]);

  const editingMeta = useMemo(
    () => (editingCampaign ? resolveCampaignEditMeta(editingCampaign, canManage) : null),
    [editingCampaign, canManage],
  );
  const isFormHardLocked = formMode === 'edit' && editingMeta !== null && !editingMeta.canEdit;

  const filteredCampaigns = useMemo(() => {
    if (kindFilter === 'ALL') return campaigns;
    return campaigns.filter((c) => resolveCampaignKind(c) === kindFilter);
  }, [campaigns, kindFilter]);

  const roomCampaignCount = useMemo(
    () => campaigns.filter((c) => resolveCampaignKind(c) === 'ROOM_RENTAL').length,
    [campaigns],
  );
  const serviceCampaignCount = useMemo(
    () => campaigns.filter((c) => resolveCampaignKind(c) === 'ROOM_SERVICE').length,
    [campaigns],
  );

  const handleToggleRoom = (roomId: string) => {
    if (isFormHardLocked) return;
    setSelectedRoomIds((prev) => {
      const nextRoomIds = prev.includes(roomId)
        ? prev.filter((id) => id !== roomId)
        : [...prev, roomId];
      const nextRoomSet = new Set(nextRoomIds);
      const validSvcSet = new Set<string>();
      for (const r of catalogRooms) {
        if (nextRoomSet.has(String(r.id))) {
          for (const s of r.paidServices || r.services || []) {
            if (isPromotionEligiblePaidService(s)) {
              validSvcSet.add(String(s.id));
            }
          }
        }
      }
      setSelectedServiceIds((prevSvcs) => prevSvcs.filter((sid) => validSvcSet.has(sid)));
      return nextRoomIds;
    });
  };

  const handleToggleService = (serviceId: string) => {
    if (isFormHardLocked) return;
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId) ? prev.filter((id) => id !== serviceId) : [...prev, serviceId],
    );
  };

  const openCreateModal = (initialKind: PromotionProgramKind) => {
    if (!canManage) return;
    setFormMode('create');
    setEditingCampaign(null);
    setPromotionKind(initialKind);
    setCode('');
    setName('');
    setStartDateTimeLocal(defaultStartDateTimeLocal());
    setEndDateTimeLocal(defaultEndDateTimeLocal());
    setRoomSelectionMode(initialKind === 'ROOM_SERVICE' ? 'ALL_ROOMS' : 'SELECTED_ROOMS');
    setSelectedRoomIds(catalogRooms.length > 0 ? [String(catalogRooms[0].id)] : []);
    setServiceSelectionMode('SELECTED_ROOM_SERVICES');
    setSelectedServiceIds([]);
    setUseCustomServiceHours(false);
    setServiceStartHour(14);
    setServiceEndHour(17);
    setDiscountType('PERCENT');
    setDiscountValue(20);
    setFloorPrice(0);
    setMinNights(1);
    setMinRooms(1);
    setMaxDiscountPerBooking('');
    setBudgetTotal('');
    setBenefitKind('ROOM_PRICE_ADJUSTMENT');
    setExistingBookingsEligible(true);
    setRetroactiveMode(false);
    setFormOpen(true);
  };

  const openEditModal = (c: PromotionCampaignItem) => {
    if (!canManage) return;
    const kind = resolveCampaignKind(c);
    const pkg = c.packageConfig;
    const scopedAllocatedRooms = Array.isArray(pkg?.allocatedRoomIds)
      ? pkg.allocatedRoomIds.map(String)
      : [];
    const resolvedRoomMode: RoomSelectionMode =
      pkg?.roomSelectionMode ||
      (scopedAllocatedRooms.length > 0 ||
      (Array.isArray(c.targetRoomIds) && c.targetRoomIds.length > 0)
        ? 'SELECTED_ROOMS'
        : 'ALL_ROOMS');
    const resolvedSvcMode: ServiceSelectionMode =
      pkg?.serviceSelectionMode === 'ALL_ROOM_SERVICES' || c.targetScope === 'ALL_SERVICES'
        ? 'ALL_ROOM_SERVICES'
        : 'SELECTED_ROOM_SERVICES';

    const effectiveDiscType: StandardDiscountType =
      (kind === 'ROOM_SERVICE' ? pkg?.serviceDiscountType || c.discountType : c.discountType) ===
      'PERCENT'
        ? 'PERCENT'
        : 'FIXED_AMOUNT';

    const effectiveDiscVal =
      kind === 'ROOM_SERVICE' && pkg?.serviceDiscountValue !== undefined
        ? Number(pkg.serviceDiscountValue)
        : Number(c.discountValue || 0);

    const initialStartDt = c.bookableStartAt
      ? toLocalDateTimeInputValue(new Date(c.bookableStartAt))
      : `${c.stayStartDate || defaultTomorrowDate()}T00:00`;
    const fallbackInclusiveEnd = exclusiveToInclusiveDate(
      c.stayEndExclusiveDate,
      c.stayStartDate || defaultEndDate(),
    );
    const initialEndDt = c.bookableEndAt
      ? toLocalDateTimeInputValue(new Date(c.bookableEndAt))
      : `${fallbackInclusiveEnd}T23:59`;

    setFormMode('edit');
    setEditingCampaign(c);
    setPromotionKind(kind);
    setCode(c.code);
    setName(c.name);
    setStartDateTimeLocal(initialStartDt);
    setEndDateTimeLocal(initialEndDt);
    setRoomSelectionMode(resolvedRoomMode);
    setSelectedRoomIds(
      Array.isArray(c.targetRoomIds) && c.targetRoomIds.length > 0
        ? c.targetRoomIds.map(String)
        : scopedAllocatedRooms.length > 0
        ? scopedAllocatedRooms
        : resolvedRoomMode === 'ALL_ROOMS'
        ? catalogRooms.map((r) => String(r.id))
        : [],
    );
    setServiceSelectionMode(resolvedSvcMode);
    setSelectedServiceIds(
      Array.isArray(c.targetServiceIds) ? c.targetServiceIds.map(String) : [],
    );

    const hasCustomHours =
      kind === 'ROOM_SERVICE' &&
      c.serviceStartHour !== null &&
      c.serviceStartHour !== undefined &&
      c.serviceEndHour !== null &&
      c.serviceEndHour !== undefined &&
      !(Number(c.serviceStartHour) === 0 && Number(c.serviceEndHour) === 24);
    setUseCustomServiceHours(hasCustomHours);
    setServiceStartHour(hasCustomHours ? Number(c.serviceStartHour) : 14);
    setServiceEndHour(hasCustomHours ? Number(c.serviceEndHour) : 17);

    setDiscountType(effectiveDiscType);
    setDiscountValue(effectiveDiscVal);
    setFloorPrice(Number(c.floorPrice || 0));
    setMinNights(Number(c.minNights || 1));
    setMinRooms(Number(c.minRooms || 1));
    setMaxDiscountPerBooking(
      c.maxDiscountPerBooking !== null && c.maxDiscountPerBooking !== undefined
        ? String(c.maxDiscountPerBooking)
        : '',
    );
    setBudgetTotal(
      c.budgetTotal !== null && c.budgetTotal !== undefined ? String(c.budgetTotal) : '',
    );
    setBenefitKind(
      c.benefitKind === 'SERVICE_BENEFIT_CREDIT'
        ? 'SERVICE_BENEFIT_CREDIT'
        : 'ROOM_PRICE_ADJUSTMENT',
    );
    setExistingBookingsEligible(Boolean(c.existingBookingsEligible));
    setRetroactiveMode(Boolean(c.retroactiveMode));
    setFormOpen(true);
  };

  // Kiểm tra đầy đủ ràng buộc trên giao diện theo đúng loại chương trình đã chọn
  const formValidationError = useMemo(() => {
    if (isFormHardLocked) {
      return editingMeta?.lockReason || 'Biểu mẫu chỉnh sửa đã bị khóa.';
    }
    if (!name.trim()) return 'Vui lòng nhập tên chương trình giảm giá.';
    if (formMode === 'create' && !code.trim()) return 'Vui lòng nhập mã chương trình.';
    if (!startDateTimeLocal || !endDateTimeLocal) {
      return 'Vui lòng chọn đầy đủ thời gian bắt đầu và thời gian kết thúc chương trình.';
    }

    const startDt = new Date(startDateTimeLocal);
    const endDt = new Date(endDateTimeLocal);
    if (Number.isNaN(startDt.getTime()) || Number.isNaN(endDt.getTime())) {
      return 'Định dạng thời gian bắt đầu hoặc kết thúc không hợp lệ.';
    }

    const startDatePart = startDateTimeLocal.slice(0, 10);
    const todayStr = todayLocalDateStr();
    if ((formMode === 'create' || !editingMeta?.hasStarted) && startDatePart < todayStr) {
      return 'Thời gian bắt đầu chương trình không được chọn trước ngày hiện tại.';
    }
    if (endDt.getTime() <= startDt.getTime()) {
      return 'Thời gian kết thúc chương trình bắt buộc phải sau thời gian bắt đầu.';
    }
    if (endDt.getTime() - startDt.getTime() < MIN_CAMPAIGN_DURATION_MS) {
      return 'Một chương trình giảm giá tối thiểu phải diễn ra trong vòng 1 ngày (tối thiểu đủ 24 giờ).';
    }

    if (promotionKind === 'ROOM_RENTAL' && activeSelectedRooms.length === 0) {
      return 'Chương trình giảm giá thuê phòng bắt buộc phải chọn ít nhất 1 loại phòng áp dụng.';
    }

    if (promotionKind === 'ROOM_SERVICE') {
      if (activeSelectedRooms.length === 0) {
        return 'Chương trình giảm giá dịch vụ bắt buộc phải chọn ít nhất 1 loại phòng tương ứng.';
      }
      if (billableRoomServices.length === 0) {
        return 'Các loại phòng đã chọn chỉ có dịch vụ miễn phí mặc định, không có dịch vụ trả phí nào (> 0₫) để tạo chương trình giảm giá dịch vụ.';
      }
      if (activeSelectedServices.length === 0) {
        return 'Chương trình giảm giá dịch vụ bắt buộc phải chọn ít nhất 1 dịch vụ có trả phí áp dụng.';
      }
      if (useCustomServiceHours && serviceStartHour >= serviceEndHour) {
        return 'Giờ bắt đầu áp dụng gói dịch vụ phải nhỏ hơn giờ kết thúc.';
      }
    }

    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      return 'Giá trị giảm giá phải lớn hơn 0.';
    }

    if (discountType === 'PERCENT') {
      if (discountValue >= MAX_DISCOUNT_PERCENT_EXCLUSIVE) {
        return `Tỷ lệ phần trăm giảm giá chỉ được phép dưới ${MAX_DISCOUNT_PERCENT_EXCLUSIVE}% (tối đa < ${MAX_DISCOUNT_PERCENT_EXCLUSIVE}%, không được từ ${MAX_DISCOUNT_PERCENT_EXCLUSIVE}% trở lên).`;
      }
    } else {
      // FIXED_AMOUNT: Bắt buộc nhỏ hơn giá tiền gốc của phòng hoặc của gói dịch vụ
      if (promotionKind === 'ROOM_RENTAL' && lowestSelectedRoom) {
        const minRoomPrice = Number(lowestSelectedRoom.pricePerNight || 0);
        if (discountValue >= minRoomPrice) {
          return `Số tiền giảm mặc định (${discountValue.toLocaleString('vi-VN')} ₫) bắt buộc phải ít hơn giá thuê phòng gốc của "${lowestSelectedRoom.name}" (${minRoomPrice.toLocaleString('vi-VN')} ₫/đêm).`;
        }
      }
      if (promotionKind === 'ROOM_SERVICE' && lowestSelectedService) {
        const minSvcPrice = Number(lowestSelectedService.basePrice || 0);
        if (discountValue >= minSvcPrice) {
          return `Số tiền giảm mặc định (${discountValue.toLocaleString('vi-VN')} ₫) bắt buộc phải ít hơn giá gốc của gói dịch vụ "${lowestSelectedService.name}" (${minSvcPrice.toLocaleString('vi-VN')} ₫/${lowestSelectedService.unit}).`;
        }
      }
    }

    return null;
  }, [
    isFormHardLocked,
    editingMeta,
    name,
    formMode,
    code,
    startDateTimeLocal,
    endDateTimeLocal,
    activeSelectedRooms.length,
    promotionKind,
    billableRoomServices.length,
    activeSelectedServices.length,
    useCustomServiceHours,
    serviceStartHour,
    serviceEndHour,
    discountValue,
    discountType,
    lowestSelectedRoom,
    lowestSelectedService,
  ]);

  const handleSubmitCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !hotelId || isFormHardLocked) return;
    if (formValidationError) {
      setNotice({ type: 'error', text: formValidationError });
      return;
    }

    const isRoomRental = promotionKind === 'ROOM_RENTAL';
    const effectiveTargetServiceIds = !isRoomRental
      ? activeSelectedServices.map((s) => s.id)
      : undefined;

    const startDtIso = new Date(startDateTimeLocal).toISOString();
    const endDtIso = new Date(endDateTimeLocal).toISOString();
    const derivedStartDate = startDateTimeLocal.slice(0, 10);
    const derivedEndDate = endDateTimeLocal.slice(0, 10);

    const payload = {
      name: name.trim(),
      promotionKind,
      roomSelectionMode,
      applyRoomDiscount: isRoomRental,
      applyServiceDiscount: !isRoomRental,
      serviceSelectionMode: isRoomRental ? ('NONE' as const) : serviceSelectionMode,
      serviceDiscountType: isRoomRental ? undefined : discountType,
      serviceDiscountValue: isRoomRental ? undefined : Number(discountValue),
      chargeComponentType: isRoomRental ? 'ROOM_NIGHT' : 'SERVICE_ITEM',
      targetScope: isRoomRental
        ? roomSelectionMode === 'ALL_ROOMS'
          ? ('ALL_ROOMS' as const)
          : ('ROOM_IDS' as const)
        : ('SERVICE_IDS' as const),
      targetRoomIds: roomSelectionMode === 'SELECTED_ROOMS' ? selectedRoomIds : undefined,
      targetServiceIds: effectiveTargetServiceIds,
      stayStartDate:
        formMode === 'edit' && editingMeta?.hasStarted
          ? editingCampaign?.stayStartDate
          : derivedStartDate,
      stayEndDate: derivedEndDate > derivedStartDate ? derivedEndDate : undefined,
      bookableStartAt:
        formMode === 'edit' && editingMeta?.hasStarted ? undefined : startDtIso,
      bookableEndAt: endDtIso,
      serviceStartHour: !isRoomRental ? (useCustomServiceHours ? Number(serviceStartHour) : 0) : undefined,
      serviceEndHour: !isRoomRental ? (useCustomServiceHours ? Number(serviceEndHour) : 24) : undefined,
      discountType,
      discountValue: Number(discountValue),
      floorPrice: isRoomRental ? Number(floorPrice || 0) : 0,
      minNights: Number(minNights || 1),
      minRooms: Number(minRooms || 1),
      minGuests: Number(minGuests || 1),
      maxDiscountPerBooking: maxDiscountPerBooking ? Number(maxDiscountPerBooking) : undefined,
      budgetTotal: budgetTotal ? Number(budgetTotal) : undefined,
      benefitKind,
      existingBookingsEligible,
      retroactiveMode,
      packageConfig: {
        promotionKind,
        roomSelectionMode,
        allocatedRoomIds:
          !isRoomRental && roomSelectionMode === 'SELECTED_ROOMS'
            ? selectedRoomIds
            : undefined,
        applyRoomDiscount: isRoomRental,
        applyServiceDiscount: !isRoomRental,
        serviceSelectionMode: isRoomRental ? ('NONE' as const) : serviceSelectionMode,
        serviceDiscountType: isRoomRental ? undefined : discountType,
        serviceDiscountValue: isRoomRental ? 0 : Number(discountValue),
      },
    };

    try {
      setSubmitting(true);
      if (formMode === 'edit' && editingCampaign) {
        const res = await promotionsApi.updateCampaign(hotelId, editingCampaign.id, payload);
        void promotionsApi.revalidateHotelPromotions(hotelId, 'PROMOTION_UPDATED');
        const warnCount = res.conflictWarnings?.length || 0;
        setNotice({
          type: 'success',
          text:
            warnCount > 0
              ? `Đã cập nhật chương trình "${res.campaign.name}" (v${res.campaign.version}) kèm ${warnCount} cảnh báo xung đột cần lưu ý.`
              : `Đã cập nhật chương trình "${res.campaign.name}" (phiên bản v${res.campaign.version}) thành công.`,
        });
      } else {
        const res = await promotionsApi.createCampaign({
          ...payload,
          stayStartDate: derivedStartDate,
          hotelId,
          code: code.trim(),
        });
        void promotionsApi.revalidateHotelPromotions(hotelId, 'PROMOTION_CREATED');
        const warnCount = res.conflictWarnings?.length || 0;
        setNotice({
          type: 'success',
          text:
            warnCount > 0
              ? `Đã tạo chương trình nháp nhưng phát hiện ${warnCount} cảnh báo trùng phạm vi/ngày. Vui lòng kiểm tra trước khi kích hoạt.`
              : `Đã tạo chương trình ${
                  isRoomRental ? 'giảm giá thuê phòng' : 'giảm giá dịch vụ của phòng'
                } thành công.`,
        });
      }
      setFormOpen(false);
      await fetchHotelData();
    } catch (err: unknown) {
      setNotice({
        type: 'error',
        text: extractErrMsg(
          err,
          formMode === 'edit'
            ? 'Không thể cập nhật chương trình giảm giá'
            : 'Không thể tạo chương trình giảm giá',
        ),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePreview = async (id: string) => {
    try {
      const res = await promotionsApi.previewCampaign(id);
      if (res.canPublish) {
        setNotice({
          type: 'success',
          text: `Chiến dịch #${id} hợp lệ, không có xung đột giảm chồng và sẵn sàng kích hoạt.`,
        });
      } else {
        setNotice({
          type: 'error',
          text: `Phát hiện xung đột giảm chồng: ${res.conflicts.map((c) => c.reason).join('; ')}`,
        });
      }
    } catch (err: unknown) {
      setNotice({ type: 'error', text: extractErrMsg(err, 'Không thể kiểm tra chiến dịch') });
    }
  };

  const handleActivate = async (id: string) => {
    try {
      await promotionsApi.activateCampaign(id);
      setNotice({
        type: 'success',
        text: `Đã kích hoạt chiến dịch #${id} và tự động cộng bù giá trị giảm vào số dư các khách hàng đang lưu trú thực tế tại phòng / có dùng dịch vụ trả phí hợp lệ.`,
      });
      await fetchHotelData();
    } catch (err: unknown) {
      setNotice({
        type: 'error',
        text: extractErrMsg(err, 'Chặn kích hoạt do xung đột chồng chương trình'),
      });
    }
  };

  const handleCompensateInStayHotel = async () => {
    if (!hotelId || !canManage) return;
    try {
      setSubmitting(true);
      const res = await promotionsApi.compensateInStayHotel(hotelId);
      setNotice({
        type: 'success',
        text:
          res.totalCompensatedAmount > 0
            ? `Đã quét ${res.evaluatedInStayBookings} đơn đang lưu trú thực tế: cộng bù ${res.totalCompensatedAmount.toLocaleString('vi-VN')} ₫ vào số dư của ${res.compensatedBookingsCount} đơn đủ điều kiện.`
            : `Đã quét ${res.evaluatedInStayBookings} đơn đang lưu trú thực tế: chưa phát sinh khoản giảm giá mới cần bù thêm vào số dư khách hàng.`,
      });
      await fetchHotelData();
    } catch (err: unknown) {
      setNotice({
        type: 'error',
        text: extractErrMsg(err, 'Không thể đồng bộ bù số dư ưu đãi khách đang ở'),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePause = async (id: string) => {
    try {
      await promotionsApi.pauseCampaign(id, 'Tạm dừng cấp mới từ Dashboard');
      setNotice({
        type: 'success',
        text: `Đã tạm dừng chiến dịch #${id} (giữ nguyên các quyền lợi đã cấp).`,
      });
      await fetchHotelData();
    } catch (err: unknown) {
      setNotice({ type: 'error', text: extractErrMsg(err, 'Không thể tạm dừng chiến dịch') });
    }
  };

  const handleInspectBooking = async () => {
    if (!inspectBookingId.trim()) return;
    try {
      const data = await promotionsApi.getBookingFolio(inspectBookingId.trim());
      setFolio(data);
    } catch (err: unknown) {
      setNotice({
        type: 'error',
        text: extractErrMsg(err, 'Không thể tra cứu sổ quyền lợi đơn đặt phòng'),
      });
    }
  };

  const getCampaignStatusBadge = (status: string) => {
    if (status === 'ACTIVE') return <Badge variant="success" size="sm" dot>Đang chạy</Badge>;
    if (status === 'PAUSED') return <Badge variant="warning" size="sm">Tạm dừng</Badge>;
    if (status === 'DRAFT') return <Badge variant="default" size="sm">Bản nháp</Badge>;
    return <Badge variant="info" size="sm">{status}</Badge>;
  };

  const renderCampaignSummary = (c: PromotionCampaignItem) => {
    const meta = resolveCampaignEditMeta(c, canManage);
    const pkg = c.packageConfig;
    const effectiveRoomIds =
      Array.isArray(c.targetRoomIds) && c.targetRoomIds.length > 0
        ? c.targetRoomIds
        : Array.isArray(pkg?.allocatedRoomIds)
        ? pkg.allocatedRoomIds
        : [];
    const isRoomModeAll =
      pkg?.roomSelectionMode === 'ALL_ROOMS' ||
      c.targetScope === 'ALL_ROOMS' ||
      (c.targetScope === 'ALL_SERVICES' && effectiveRoomIds.length === 0) ||
      effectiveRoomIds.length === 0;

    const roomSummary = isRoomModeAll
      ? `Tất cả loại phòng (${catalogRooms.length || 'toàn khách sạn'})`
      : `${effectiveRoomIds.length} loại phòng: ${effectiveRoomIds
          .map((id) => roomNameMap.get(String(id)) || `#${id}`)
          .slice(0, 3)
          .join(', ')}${effectiveRoomIds.length > 3 ? '…' : ''}`;

    const serviceSummary =
      meta.kind === 'ROOM_SERVICE'
        ? pkg?.serviceSelectionMode === 'ALL_ROOM_SERVICES' || c.targetScope === 'ALL_SERVICES'
          ? 'Tất cả dịch vụ thu phí thuộc phòng đã chọn'
          : `${(c.targetServiceIds || []).length} gói dịch vụ: ${(c.targetServiceIds || [])
              .map((id) => serviceNameMap.get(String(id)) || `#${id}`)
              .slice(0, 3)
              .join(', ')}${(c.targetServiceIds || []).length > 3 ? '…' : ''}`
        : null;

    const effectiveDiscType =
      meta.kind === 'ROOM_SERVICE' ? pkg?.serviceDiscountType || c.discountType : c.discountType;
    const effectiveDiscVal =
      meta.kind === 'ROOM_SERVICE' && pkg?.serviceDiscountValue !== undefined
        ? Number(pkg.serviceDiscountValue)
        : Number(c.discountValue || 0);

    return { meta, roomSummary, serviceSummary, effectiveDiscType, effectiveDiscVal };
  };

  const fieldCls =
    'w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/25 disabled:opacity-60 disabled:cursor-not-allowed';

  if (!accessChecked) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-72 rounded-xl ops-skeleton" />
        <div className="h-64 w-full rounded-2xl ops-skeleton" />
      </div>
    );
  }

  if (blocked404 || (!isAdmin && !canManage)) {
    return <NotFound />;
  }

  return (
    <div className="space-y-6">
      <Breadcrumb
        pageTitle="Quản lý chương trình giảm giá & sổ quyền lợi"
        description="Tách biệt rõ 2 loại chương trình: (1) Giảm giá thuê phòng khách sạn và (2) Giảm giá gói dịch vụ của phòng. Trần giảm dưới 70%, nhỏ hơn giá gốc, tự khóa sửa khi đang diễn ra & đã có đơn sử dụng."
        actions={
          <>
            {hotelOptions.length > 0 && (
              <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 h-9 text-xs">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={hotelId}
                  onChange={(e) => setHotelId(e.target.value)}
                  className="outline-none font-medium text-slate-800 dark:text-slate-100 bg-transparent"
                >
                  {hotelOptions.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} (#{h.id})
                    </option>
                  ))}
                </select>
              </div>
            )}
            {canManage && (
              <>
                <Button
                  size="sm"
                  onClick={() => openCreateModal('ROOM_RENTAL')}
                  leftIcon={<BedDouble className="w-4 h-4" />}
                >
                  + Giảm giá thuê phòng
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openCreateModal('ROOM_SERVICE')}
                  leftIcon={<Sparkles className="w-4 h-4 text-sky-600 dark:text-sky-400" />}
                >
                  + Giảm giá dịch vụ trả phí
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setRewardFocusBookingId(null);
                    setRewardQueueOpen(true);
                  }}
                  disabled={submitting || loading}
                >
                  Xét bù trừ thưởng KM
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCompensateInStayHotel}
                  disabled={submitting || loading}
                >
                  Bù số dư khách đang ở
                </Button>
              </>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={fetchHotelData}
              disabled={loading}
              aria-label="Làm mới danh sách khuyến mãi"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </>
        }
      />

      {!loading && !canManage && (
        <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              Chế độ Chỉ Xem dành cho Nhân viên:
            </span>{' '}
            Nhân viên chỉ được xem danh sách chương trình giảm giá và tra cứu sổ quyền lợi. Quyền tạo mới và chỉnh sửa chỉ dành cho{' '}
            <strong>Quản lý khách sạn</strong> hoặc <strong>Quản trị viên</strong>.
          </div>
        </div>
      )}

      {notice && (
        <div
          className={`p-3.5 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="underline ml-3 cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {canManage && reconciliation && (
        <div className="space-y-3 tabular-nums">
          {reconciliation.isDemoMode !== false && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 text-xs text-amber-900 dark:text-amber-200 font-medium flex flex-wrap items-center justify-between gap-2">
              <span>
                Chế độ đối soát hoàn tiền:{' '}
                <strong>{reconciliation.refundProviderMode || 'MOCK'}</strong>
              </span>
              <span>
                Đang chờ xử lý / đối soát:{' '}
                <strong>
                  {Number(reconciliation.financialSummary?.pendingRefundIntentsCount || 0)} lệnh
                </strong>
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 text-xs">
              <span className="text-slate-500 dark:text-slate-400 block">Tổng quyền lợi đã cấp</span>
              <span className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5 block">
                {Number(reconciliation.financialSummary?.totalGranted || 0).toLocaleString('vi-VN')} ₫
              </span>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 text-xs">
              <span className="text-slate-500 dark:text-slate-400 block">Đã cấn trừ dịch vụ</span>
              <span className="text-base font-bold text-emerald-700 dark:text-emerald-400 mt-0.5 block">
                {Number(reconciliation.financialSummary?.totalRedeemed || 0).toLocaleString('vi-VN')} ₫
              </span>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 rounded-xl p-3.5 text-xs">
              <span className="text-slate-500 dark:text-slate-400 block">Đã mô phỏng hoàn</span>
              <span className="text-base font-bold text-amber-700 dark:text-amber-300 mt-0.5 block">
                {Number(
                  reconciliation.financialSummary?.totalSimulatedRefunded || 0,
                ).toLocaleString('vi-VN')}{' '}
                ₫
              </span>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 text-xs">
              <span className="text-slate-500 dark:text-slate-400 block">Đã xác nhận hoàn</span>
              <span className="text-base font-bold text-sky-700 dark:text-sky-400 mt-0.5 block">
                {Number(reconciliation.financialSummary?.totalRefunded || 0).toLocaleString('vi-VN')} ₫
              </span>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 text-xs">
              <span className="text-slate-500 dark:text-slate-400 block">Đối soát sổ cái</span>
              <span
                className={`text-base font-bold mt-0.5 block ${
                  reconciliation.discrepanciesCount > 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {reconciliation.discrepanciesCount === 0
                  ? 'Khớp 100%'
                  : `Lệch ${reconciliation.discrepanciesCount}`}
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex flex-wrap justify-between items-center gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Danh sách chương trình giảm giá
            </h2>
            <Badge variant={canManage ? 'brand' : 'default'} size="sm">
              {canManage ? 'Quản lý / Admin' : 'Nhân viên · Chỉ xem'}
            </Badge>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 text-xs tabular-nums">
            <button
              type="button"
              onClick={() => setKindFilter('ALL')}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                kindFilter === 'ALL'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Tất cả ({campaigns.length})
            </button>
            <button
              type="button"
              onClick={() => setKindFilter('ROOM_RENTAL')}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                kindFilter === 'ROOM_RENTAL'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Giảm thuê phòng ({roomCampaignCount})
            </button>
            <button
              type="button"
              onClick={() => setKindFilter('ROOM_SERVICE')}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                kindFilter === 'ROOM_SERVICE'
                  ? 'bg-sky-700 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Giảm dịch vụ phòng ({serviceCampaignCount})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3">Chương trình & Loại</th>
                <th className="px-3 py-3">Thời gian & Lượt đơn</th>
                <th className="px-3 py-3">Phạm vi áp dụng</th>
                <th className="px-3 py-3">Mức giảm</th>
                <th className="px-3 py-3 text-center">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
              {loading ? (
                [0, 1, 2].map((i) => (
                  <tr key={i}>
                    <td colSpan={6} className="p-3">
                      <div className="h-10 w-full rounded-lg ops-skeleton" />
                    </td>
                  </tr>
                ))
              ) : filteredCampaigns.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center text-slate-500 dark:text-slate-400 text-xs sm:text-sm"
                  >
                    Chưa có chương trình giảm giá nào trong phân loại này.
                  </td>
                </tr>
              ) : (
                filteredCampaigns.map((c) => {
                  const {
                    meta,
                    roomSummary,
                    serviceSummary,
                    effectiveDiscType,
                    effectiveDiscVal,
                  } = renderCampaignSummary(c);

                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {c.name}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-mono text-brand-600 dark:text-brand-300">
                            {c.code} · v{c.version}
                          </span>
                          {meta.kind === 'ROOM_RENTAL' ? (
                            <Badge variant="success" size="sm">
                              Giảm thuê phòng
                            </Badge>
                          ) : (
                            <Badge variant="info" size="sm">
                              Giảm dịch vụ phòng
                            </Badge>
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-3.5 text-xs text-slate-700 dark:text-slate-300">
                        <div className="font-mono">
                          [{c.stayStartDate}, {c.stayEndExclusiveDate})
                        </div>
                        <div className="mt-1 text-[11px]">
                          {meta.lockedActiveWithOrders ? (
                            <span className="text-red-600 dark:text-red-400 font-semibold">
                              Đang diễn ra · {meta.usedOrdersCount} đơn đã dùng (Khóa sửa)
                            </span>
                          ) : meta.hasStarted ? (
                            <span className="text-amber-700 dark:text-amber-400 font-medium">
                              Đang diễn ra · Chưa có đơn dùng
                            </span>
                          ) : (
                            <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                              Chưa bắt đầu · Cho phép sửa
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-3.5 text-xs text-slate-700 dark:text-slate-300 max-w-xs">
                        <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          Phòng: {roomSummary}
                        </div>
                        {serviceSummary && (
                          <div className="text-[11px] text-sky-700 dark:text-sky-300 truncate mt-0.5">
                            Dịch vụ: {serviceSummary}
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-3.5 text-xs">
                        <div
                          className={`font-bold ${
                            meta.kind === 'ROOM_RENTAL'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-sky-700 dark:text-sky-400'
                          }`}
                        >
                          {effectiveDiscType === 'PERCENT'
                            ? `-${effectiveDiscVal}%`
                            : `-${effectiveDiscVal.toLocaleString('vi-VN')} ₫`}
                          {meta.kind === 'ROOM_RENTAL' ? ' / đêm' : ' / gói DV'}
                        </div>
                      </td>

                      <td className="px-3 py-3.5 text-center">{getCampaignStatusBadge(c.status)}</td>

                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void openDetailModal(c)}
                            leftIcon={<Eye className="w-3.5 h-3.5" />}
                          >
                            Xem
                          </Button>

                          {canManage && meta.canEdit && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openEditModal(c)}
                              leftIcon={<Pencil className="w-3.5 h-3.5" />}
                            >
                              Sửa
                            </Button>
                          )}

                          {canManage && !meta.canEdit && meta.lockedActiveWithOrders && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openEditModal(c)}
                              leftIcon={<Lock className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />}
                              title={meta.lockReason || 'Đã khóa chỉnh sửa'}
                            >
                              Đã khóa sửa ({meta.usedOrdersCount} đơn)
                            </Button>
                          )}

                          {canManage && (c.status === 'DRAFT' || c.status === 'PAUSED') && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handlePreview(c.id)}
                              >
                                Kiểm tra xung đột
                              </Button>
                              {c.status === 'DRAFT' && (
                                <Button size="sm" onClick={() => handleActivate(c.id)}>
                                  Duyệt & kích hoạt
                                </Button>
                              )}
                            </>
                          )}

                          {canManage && c.status === 'ACTIVE' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handlePause(c.id)}
                            >
                              Tạm dừng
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

      {/* Tra cứu sổ quyền lợi theo Booking ID */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-brand-600 dark:text-brand-400" />
              <span>Tra cứu sổ quyền lợi hậu thanh toán & lịch sử cấn trừ dịch vụ</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Kiểm tra khoản giảm giá phát sinh sau thanh toán VNPay và số dư cấn trừ dịch vụ đi kèm.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={inspectBookingId}
              onChange={(e) => setInspectBookingId(e.target.value)}
              placeholder="Nhập mã ID đơn đặt phòng..."
              className="tabular-nums h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-brand-500/25"
            />
            <Button size="sm" onClick={handleInspectBooking}>
              Xem sổ quyền lợi
            </Button>
          </div>
        </div>

        {folio && (
          <div className="tabular-nums grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <span className="text-slate-500 dark:text-slate-400">Tiền đơn gốc trên VNPay</span>
              <div className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-1">
                {folio.originalEstimatedTotal.toLocaleString('vi-VN')} ₫
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70">
              <span className="text-amber-800 dark:text-amber-300">
                Tiền giảm giá phòng phải hoàn
              </span>
              <div className="text-lg font-bold text-amber-700 dark:text-amber-300 mt-1">
                {folio.refundReceivableAmount.toLocaleString('vi-VN')} ₫
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70">
              <span className="text-emerald-800 dark:text-emerald-300">
                Số dư khả dụng cấn trừ dịch vụ
              </span>
              <div className="text-lg font-bold text-emerald-700 dark:text-emerald-300 mt-1">
                {folio.availableServiceCredit.toLocaleString('vi-VN')} ₫
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal Xem Chi Tiết Chương Trình (Read-only) */}
      <Modal
        isOpen={Boolean(detailCampaign)}
        onClose={() => setDetailCampaign(null)}
        title={
          detailCampaign
            ? `Chi tiết chương trình: ${detailCampaign.name} (${detailCampaign.code})`
            : 'Chi tiết chương trình'
        }
        maxWidth="xl"
      >
        {detailCampaign && (() => {
          const {
            meta,
            roomSummary,
            serviceSummary,
            effectiveDiscType,
            effectiveDiscVal,
          } = renderCampaignSummary(detailCampaign);
          return (
            <div className="space-y-4 text-xs tabular-nums">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-500 dark:text-slate-400 block">Loại chương trình</span>
                  <div className="font-bold text-slate-900 dark:text-slate-100 mt-1">
                    {meta.kind === 'ROOM_RENTAL'
                      ? 'Giảm giá thuê phòng khách sạn'
                      : 'Giảm giá dịch vụ của phòng'}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-500 dark:text-slate-400 block">
                    Khoảng đêm áp dụng
                  </span>
                  <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-1">
                    [{detailCampaign.stayStartDate}, {detailCampaign.stayEndExclusiveDate})
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-500 dark:text-slate-400 block">
                    Đơn hàng đã sử dụng
                  </span>
                  <div className="font-bold text-slate-900 dark:text-slate-100 mt-1">
                    {meta.usedOrdersCount} đơn
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  Phạm vi & Mức giảm ưu đãi
                </div>
                <div className="text-slate-700 dark:text-slate-300">
                  <strong>Loại phòng:</strong> {roomSummary}
                </div>
                {serviceSummary && (
                  <div className="text-slate-700 dark:text-slate-300">
                    <strong>Gói dịch vụ áp dụng:</strong> {serviceSummary}
                  </div>
                )}
                <div className="font-bold text-emerald-700 dark:text-emerald-400">
                  {effectiveDiscType === 'PERCENT'
                    ? `Giảm ${effectiveDiscVal}% (trần cho phép < 70%)`
                    : `Giảm cố định ${effectiveDiscVal.toLocaleString('vi-VN')} ₫`}
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  {BENEFIT_LABELS[detailCampaign.benefitKind] || detailCampaign.benefitKind}
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-slate-900 dark:text-slate-100">
                    Xét bù ưu đãi cho khách đã thanh toán trước (Không trừ hóa đơn gốc)
                  </div>
                  {detailSupportPreview && (
                    <Badge variant="success" size="sm">
                      Tổng hỗ trợ bổ sung:{' '}
                      {detailSupportPreview.totalCampaignSupplementarySupportAmount.toLocaleString(
                        'vi-VN',
                      )}{' '}
                      ₫
                    </Badge>
                  )}
                </div>

                <div className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {meta.kind === 'ROOM_RENTAL'
                    ? 'Luồng 1 (Độc lập): Chỉ xét bù giảm giá tiền thuê phòng mỗi đêm cho đúng loại phòng khách đang thuê có đêm lưu trú trùng đợt chương trình.'
                    : 'Luồng 2 (Độc lập): Chỉ xét bù giảm giá cho các dịch vụ CÓ TRẢ PHÍ (> 0 ₫) đang có trong chính loại phòng khách đang thuê và khách thực sự đã trả tiền trước khi chương trình diễn ra.'}
                </div>

                {loadingSupportPreview ? (
                  <div className="h-12 w-full rounded-lg ops-skeleton" />
                ) : detailSupportPreview && detailSupportPreview.bookings.length > 0 ? (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {detailSupportPreview.bookings.map((b) => (
                      <div
                        key={b.bookingId}
                        className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-[11px]"
                      >
                        <div>
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            Đơn {b.bookingCode}
                          </span>{' '}
                          <span className="text-slate-500">
                            (Hóa đơn gốc giữ nguyên:{' '}
                            {b.originalInvoicePaidAmount.toLocaleString('vi-VN')} ₫ ·{' '}
                            {b.bookingStatus})
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-emerald-700 dark:text-emerald-400">
                            Hỗ trợ bù: +{b.totalBookingSupportAmount.toLocaleString('vi-VN')} ₫
                          </span>
                          {b.additionalCalculatedSupportAmount > 0 && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setRewardFocusBookingId(b.bookingId);
                                setRewardQueueOpen(true);
                              }}
                            >
                              Xét bù trừ
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Hiện chưa có đơn đã thanh toán trước nào phát sinh khoản chênh lệch cần bù thêm cho chương trình này.
                  </div>
                )}
              </div>

              {meta.lockReason && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 flex items-start gap-2">
                  <Lock className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{meta.lockReason}</span>
                </div>
              )}

              <div className="flex justify-end pt-2">
                <Button variant="outline" size="sm" onClick={() => setDetailCampaign(null)}>
                  Đóng
                </Button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Modal Tạo Mới / Chỉnh Sửa 2 Kiểu Chương Trình Tách Biệt */}
      <Modal
        isOpen={formOpen && canManage}
        onClose={() => setFormOpen(false)}
        title={
          formMode === 'edit'
            ? isFormHardLocked
              ? `Biểu mẫu đã khóa chỉnh sửa (${editingCampaign?.code || ''})`
              : `Chỉnh sửa chương trình ${
                  promotionKind === 'ROOM_RENTAL'
                    ? 'giảm giá thuê phòng'
                    : 'giảm giá dịch vụ phòng'
                } (${editingCampaign?.code || ''})`
            : 'Tạo mới chương trình giảm giá khách sạn'
        }
        maxWidth="2xl"
      >
        <form onSubmit={handleSubmitCampaign} className="space-y-4 text-xs">
          {isFormHardLocked && editingMeta?.lockReason && (
            <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 text-red-900 dark:text-red-200 flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Đã khóa chết biểu mẫu điều chỉnh</div>
                <div className="mt-0.5">{editingMeta.lockReason}</div>
              </div>
            </div>
          )}

          {!isFormHardLocked && formMode === 'edit' && editingMeta?.hasStarted && editingMeta.usedOrdersCount === 0 && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">
                  Đang diễn ra nhưng chưa phát sinh đơn hàng sử dụng (0 đơn)
                </div>
                <div className="mt-0.5">
                  Quản lý / Admin vẫn được phép điều chỉnh mức giảm (dưới 70%, nhỏ hơn giá gốc) và cập nhật danh sách{' '}
                  {promotionKind === 'ROOM_RENTAL'
                    ? 'loại phòng áp dụng'
                    : 'gói dịch vụ áp dụng'}
                  .
                </div>
              </div>
            </div>
          )}

          <fieldset disabled={isFormHardLocked} className="space-y-4">
            {/* Bước 1: Chọn đúng 1 trong 2 loại chương trình giảm giá tách biệt */}
            <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="font-bold text-slate-900 dark:text-slate-100">
                1. Chọn loại chương trình giảm giá (2 loại độc lập) *
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={formMode === 'edit' || isFormHardLocked}
                  onClick={() => setPromotionKind('ROOM_RENTAL')}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    promotionKind === 'ROOM_RENTAL'
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30 text-slate-900 dark:text-slate-100'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                  } ${
                    formMode === 'edit' || isFormHardLocked
                      ? 'opacity-75 cursor-not-allowed'
                      : 'cursor-pointer hover:border-emerald-500'
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5">
                    <BedDouble className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Loại 1: Giảm giá thuê phòng khách sạn</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Áp dụng giảm tiền thuê theo đêm cho ít nhất 1 loại phòng của khách sạn.
                  </div>
                </button>

                <button
                  type="button"
                  disabled={formMode === 'edit' || isFormHardLocked}
                  onClick={() => setPromotionKind('ROOM_SERVICE')}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    promotionKind === 'ROOM_SERVICE'
                      ? 'border-sky-600 bg-sky-50/70 dark:bg-sky-950/30 text-slate-900 dark:text-slate-100'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                  } ${
                    formMode === 'edit' || isFormHardLocked
                      ? 'opacity-75 cursor-not-allowed'
                      : 'cursor-pointer hover:border-sky-500'
                  }`}
                >
                  <div className="font-bold flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    <span>Loại 2: Giảm giá gói dịch vụ của từng phòng</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Áp dụng cho ít nhất 1 gói dịch vụ khi khách lưu trú tại loại phòng có dịch vụ đó.
                  </div>
                </button>
              </div>
            </div>

            {/* Bước 2: Mã, tên & thời gian */}
            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="font-bold text-slate-900 dark:text-slate-100">
                2. Thông tin định danh & Thời gian diễn ra
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Mã chương trình *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={formMode === 'edit'}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder={
                      promotionKind === 'ROOM_RENTAL'
                        ? 'VD: ROOM_DELUXE_25'
                        : 'VD: SVC_SPA_DELUXE_20'
                    }
                    className={`font-mono ${fieldCls}`}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tên chương trình *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={
                      promotionKind === 'ROOM_RENTAL'
                        ? 'VD: Ưu đãi thuê phòng Deluxe mùa hè'
                        : 'VD: Ưu đãi gói Spa & Ăn sáng cho khách lưu trú'
                    }
                    className={fieldCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Thời gian bắt đầu (Không chọn trước ngày hiện tại) *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    min={formMode === 'create' ? minStartDateLocal : undefined}
                    disabled={formMode === 'edit' && Boolean(editingMeta?.hasStarted)}
                    value={startDateTimeLocal}
                    onChange={(e) => setStartDateTimeLocal(e.target.value)}
                    className={`tabular-nums ${fieldCls}`}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Thời gian kết thúc (Sau bắt đầu ≥ 1 ngày / 24h) *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={endDateTimeLocal}
                    onChange={(e) => setEndDateTimeLocal(e.target.value)}
                    className={`tabular-nums ${fieldCls}`}
                  />
                </div>
              </div>
            </div>

            {/* Bước 3: Tách biệt đối tượng áp dụng theo đúng Loại 1 (Loại phòng) vs Loại 2 (Gói dịch vụ áp cho mọi phòng có cộng thêm) */}
            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-3">
              {promotionKind === 'ROOM_RENTAL' ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold text-slate-900 dark:text-slate-100">
                      3. Chọn các loại phòng áp dụng giảm giá thuê phòng (Ít nhất 1 loại phòng) *
                    </div>
                    <Badge variant="brand" size="sm">
                      {activeSelectedRooms.length}/{catalogRooms.length} loại phòng
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setRoomSelectionMode('ALL_ROOMS')}
                      className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer disabled:cursor-not-allowed ${
                        roomSelectionMode === 'ALL_ROOMS'
                          ? 'border-brand-600 bg-brand-50/60 dark:bg-brand-950/30 text-slate-900 dark:text-slate-100'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="font-semibold">
                        Tất cả loại phòng của khách sạn ({catalogRooms.length})
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoomSelectionMode('SELECTED_ROOMS')}
                      className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer disabled:cursor-not-allowed ${
                        roomSelectionMode === 'SELECTED_ROOMS'
                          ? 'border-brand-600 bg-brand-50/60 dark:bg-brand-950/30 text-slate-900 dark:text-slate-100'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="font-semibold">
                        Chọn từng loại phòng cụ thể (≥ 1 loại phòng)
                      </div>
                    </button>
                  </div>

                  {roomSelectionMode === 'SELECTED_ROOMS' && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 dark:text-slate-400">
                          Chọn ít nhất 1 loại phòng của khách sạn:
                        </span>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedRoomIds(catalogRooms.map((r) => String(r.id)))
                            }
                            className="text-brand-600 dark:text-brand-400 font-semibold hover:underline cursor-pointer disabled:cursor-not-allowed"
                          >
                            Chọn hết ({catalogRooms.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedRoomIds([])}
                            className="text-slate-500 hover:underline cursor-pointer disabled:cursor-not-allowed"
                          >
                            Bỏ chọn
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                        {catalogRooms.map((room) => {
                          const checked = selectedRoomIds.includes(String(room.id));
                          return (
                            <label
                              key={room.id}
                              className={`flex items-start gap-2.5 p-2.5 rounded-lg border transition-colors tabular-nums ${
                                isFormHardLocked ? 'cursor-not-allowed' : 'cursor-pointer'
                              } ${
                                checked
                                  ? 'border-brand-500 bg-brand-50/40 dark:bg-brand-950/25'
                                  : 'border-slate-200 dark:border-slate-800'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleToggleRoom(String(room.id))}
                                className="mt-0.5 rounded border-slate-300 dark:border-slate-700"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                  {room.name}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  Giá gốc: {room.pricePerNight.toLocaleString('vi-VN')} ₫/đêm
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold text-slate-900 dark:text-slate-100">
                      3. Chọn loại phòng tương ứng &amp; dịch vụ CÓ TRẢ PHÍ được giảm giá *
                    </div>
                    <Badge variant="info" size="sm">
                      {activeSelectedServices.length}/{billableRoomServices.length} dịch vụ trả phí
                    </Badge>
                  </div>

                  <div className="p-2.5 rounded-lg bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/70 text-[11px] text-sky-900 dark:text-sky-200 leading-relaxed space-y-1">
                    <div>
                      <strong>Ràng buộc dịch vụ trả phí:</strong> Chỉ áp dụng cho các dịch vụ bản chất là dịch vụ trả tiền (&gt; 0 ₫); không áp dụng cho tiện ích miễn phí mặc định hoàn toàn (Wi-Fi, dọn phòng, nước uống, phòng chờ 0 ₫).
                    </div>
                    <div>
                      <strong>Quy tắc phân tầng (VD: Suite vs Deluxe cho Buffet / Spa):</strong> Nếu hạng phòng cao cấp (như <em>Suite</em>) có tặng sẵn 1 suất miễn phí đầu và các suất sau phải mua, dịch vụ đó <strong>vẫn được phép tạo chương trình giảm giá</strong> — hệ thống tự miễn phí suất tặng đầu của Suite và áp giảm giá cho các suất mua thêm; phòng không tặng suất miễn phí (như <em>Deluxe</em>) sẽ giảm ngay từ suất thứ 1.
                    </div>
                  </div>

                  {/* Cho phép lọc phạm vi loại phòng tương ứng của chương trình giảm giá dịch vụ */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setRoomSelectionMode('ALL_ROOMS')}
                      className={`p-2 rounded-lg border text-left transition-colors cursor-pointer disabled:cursor-not-allowed ${
                        roomSelectionMode === 'ALL_ROOMS'
                          ? 'border-sky-600 bg-sky-50/60 dark:bg-sky-950/30 text-slate-900 dark:text-slate-100'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="font-semibold">
                        Áp dụng cho tất cả loại phòng ({catalogRooms.length})
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoomSelectionMode('SELECTED_ROOMS')}
                      className={`p-2 rounded-lg border text-left transition-colors cursor-pointer disabled:cursor-not-allowed ${
                        roomSelectionMode === 'SELECTED_ROOMS'
                          ? 'border-sky-600 bg-sky-50/60 dark:bg-sky-950/30 text-slate-900 dark:text-slate-100'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="font-semibold">
                        Chọn loại phòng tương ứng cụ thể (≥ 1 phòng)
                      </div>
                    </button>
                  </div>

                  {roomSelectionMode === 'SELECTED_ROOMS' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 max-h-36 overflow-y-auto pr-1">
                      {catalogRooms.map((room) => {
                        const checked = selectedRoomIds.includes(String(room.id));
                        return (
                          <label
                            key={room.id}
                            className={`flex items-center gap-2 p-2 rounded-lg border transition-colors ${
                              isFormHardLocked ? 'cursor-not-allowed' : 'cursor-pointer'
                            } ${
                              checked
                                ? 'border-sky-500 bg-sky-50/40 dark:bg-sky-950/25'
                                : 'border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleRoom(String(room.id))}
                              className="rounded border-slate-300 dark:border-slate-700"
                            />
                            <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {room.name}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {billableRoomServices.length === 0 ? (
                    <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200">
                      Các loại phòng đã chọn hiện chỉ có dịch vụ miễn phí mặc định, chưa có dịch vụ có trả phí nào (&gt; 0 ₫) để tạo chương trình giảm giá.
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setServiceSelectionMode('ALL_ROOM_SERVICES')}
                          className={`p-2 rounded-lg border text-left transition-colors cursor-pointer disabled:cursor-not-allowed ${
                            serviceSelectionMode === 'ALL_ROOM_SERVICES'
                              ? 'border-sky-600 bg-sky-50/60 dark:bg-sky-950/30 text-slate-900 dark:text-slate-100'
                              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <div className="font-semibold">
                            Tất cả dịch vụ TRẢ PHÍ của phòng đã chọn ({billableRoomServices.length})
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setServiceSelectionMode('SELECTED_ROOM_SERVICES')}
                          className={`p-2 rounded-lg border text-left transition-colors cursor-pointer disabled:cursor-not-allowed ${
                            serviceSelectionMode === 'SELECTED_ROOM_SERVICES'
                              ? 'border-sky-600 bg-sky-50/60 dark:bg-sky-950/30 text-slate-900 dark:text-slate-100'
                              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <div className="font-semibold">
                            Chọn từng dịch vụ TRẢ PHÍ cụ thể (≥ 1 dịch vụ)
                          </div>
                        </button>
                      </div>

                      {serviceSelectionMode === 'SELECTED_ROOM_SERVICES' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                          {billableRoomServices.map((svc) => {
                            const checked = selectedServiceIds.includes(svc.id);
                            return (
                              <label
                                key={svc.id}
                                className={`flex items-start gap-2.5 p-2.5 rounded-lg border transition-colors tabular-nums ${
                                  isFormHardLocked ? 'cursor-not-allowed' : 'cursor-pointer'
                                } ${
                                  checked
                                    ? 'border-sky-500 bg-sky-50/40 dark:bg-sky-950/25'
                                    : 'border-slate-200 dark:border-slate-800'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => handleToggleService(svc.id)}
                                  className="mt-0.5 rounded border-slate-300 dark:border-slate-700"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                    {svc.name}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                    Đơn giá trả phí: {svc.basePrice.toLocaleString('vi-VN')} ₫ / {svc.unit}
                                  </div>
                                  <div className="text-[10px] text-sky-700 dark:text-sky-300 mt-0.5 leading-snug">
                                    {svc.roomTierRuleLabels.join(' · ')}
                                  </div>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      <div className="pt-1 space-y-2">
                        <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={useCustomServiceHours}
                            onChange={(e) => setUseCustomServiceHours(e.target.checked)}
                            className="rounded border-slate-300 dark:border-slate-700"
                          />
                          <span>Giới hạn khung giờ sử dụng dịch vụ trong ngày (mặc định 00:00–24:00)</span>
                        </label>
                        {useCustomServiceHours && (
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                Từ giờ (0–23)
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={23}
                                value={serviceStartHour}
                                onChange={(e) => setServiceStartHour(Number(e.target.value))}
                                className={`tabular-nums ${fieldCls}`}
                              />
                            </div>
                            <div>
                              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                Đến giờ (1–24)
                              </label>
                              <input
                                type="number"
                                min={1}
                                max={24}
                                value={serviceEndHour}
                                onChange={(e) => setServiceEndHour(Number(e.target.value))}
                                className={`tabular-nums ${fieldCls}`}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {excludedComplimentaryServices.length > 0 && (
                    <div className="p-2.5 rounded-lg bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>
                          Đã loại trừ {excludedComplimentaryServices.length} dịch vụ miễn phí / mặc định có sẵn (không áp dụng giảm giá):
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {excludedComplimentaryServices.map((freeSvc) => (
                          <span
                            key={freeSvc.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] text-slate-500 dark:text-slate-400"
                          >
                            <span>{freeSvc.name}</span>
                            <span className="text-slate-400 dark:text-slate-500">(Miễn phí mặc định)</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bước 4: Hình thức giảm giá & Ràng buộc trần (< 70%, < Giá gốc) */}
            <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="font-bold text-slate-900 dark:text-slate-100">
                4. Thiết lập kiểu giảm giá & Kiểm soát mức trần *
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Kiểu giảm giá *
                  </label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as StandardDiscountType)}
                    className={fieldCls}
                  >
                    <option value="PERCENT">Giảm theo tỷ lệ phần trăm (%)</option>
                    <option value="FIXED_AMOUNT">Giảm số tiền mặc định cố định (₫)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {discountType === 'PERCENT'
                      ? 'Tỷ lệ giảm (%) — Dưới 70% *'
                      : 'Số tiền giảm mặc định (₫) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={discountType === 'PERCENT' ? 69.99 : undefined}
                    step={discountType === 'PERCENT' ? 'any' : 1000}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(Number(e.target.value))}
                    className={`tabular-nums ${fieldCls}`}
                  />
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                    {discountType === 'PERCENT'
                      ? 'Quy định: Chỉ cho phép dưới 70% (< 70%).'
                      : promotionKind === 'ROOM_RENTAL' && lowestSelectedRoom
                      ? `Phải < ${lowestSelectedRoom.pricePerNight.toLocaleString('vi-VN')} ₫ (giá gốc ${lowestSelectedRoom.name}).`
                      : promotionKind === 'ROOM_SERVICE' && lowestSelectedService
                      ? `Phải < ${lowestSelectedService.basePrice.toLocaleString('vi-VN')} ₫ (giá gốc ${lowestSelectedService.name}).`
                      : 'Phải nhỏ hơn giá tiền gốc.'}
                  </div>
                </div>

                {promotionKind === 'ROOM_RENTAL' ? (
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Giá sàn phòng tối thiểu (₫)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={floorPrice}
                      onChange={(e) => setFloorPrice(Number(e.target.value))}
                      className={`tabular-nums ${fieldCls}`}
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Trần giảm tối đa / đơn (₫)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={maxDiscountPerBooking}
                      onChange={(e) => setMaxDiscountPerBooking(e.target.value)}
                      placeholder="Không giới hạn"
                      className={`tabular-nums ${fieldCls}`}
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Số đêm tối thiểu
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={minNights}
                    onChange={(e) => setMinNights(Number(e.target.value))}
                    className={`tabular-nums ${fieldCls}`}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Số phòng tối thiểu
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={minRooms}
                    onChange={(e) => setMinRooms(Number(e.target.value))}
                    className={`tabular-nums ${fieldCls}`}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tổng ngân sách (₫)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={budgetTotal}
                    onChange={(e) => setBudgetTotal(e.target.value)}
                    placeholder="Không giới hạn"
                    className={`tabular-nums ${fieldCls}`}
                  />
                </div>
              </div>
            </div>
          </fieldset>

          {/* Trạng thái hợp lệ trước khi lưu */}
          {!isFormHardLocked && (
            <div
              className={`p-3 rounded-lg border flex items-start gap-2 tabular-nums ${
                formValidationError
                  ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                  : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                {formValidationError ? (
                  <span>{formValidationError}</span>
                ) : promotionKind === 'ROOM_RENTAL' ? (
                  <span>
                    Hợp lệ (Loại 1 — Giảm giá thuê phòng): Áp dụng cho{' '}
                    <strong>{activeSelectedRooms.length} loại phòng</strong>, mức giảm{' '}
                    <strong>
                      {discountType === 'PERCENT'
                        ? `${discountValue}% (< 70%)`
                        : `${discountValue.toLocaleString('vi-VN')} ₫ (< giá gốc phòng)`}
                    </strong>
                    .
                  </span>
                ) : (
                  <span>
                    Hợp lệ (Loại 2 — Giảm giá dịch vụ cho các phòng): Áp dụng cho{' '}
                    <strong>{activeSelectedServices.length} gói dịch vụ</strong> (tự động giảm cho mọi loại phòng có cộng thêm dịch vụ này), mức giảm{' '}
                    <strong>
                      {discountType === 'PERCENT'
                        ? `${discountValue}% (< 70%)`
                        : `${discountValue.toLocaleString('vi-VN')} ₫ (< giá gốc dịch vụ)`}
                    </strong>
                    .
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              {isFormHardLocked ? 'Đóng' : 'Hủy'}
            </Button>
            {!isFormHardLocked && (
              <Button type="submit" isLoading={submitting} disabled={Boolean(formValidationError)}>
                {formMode === 'edit' ? 'Lưu cập nhật chương trình' : 'Tạo chương trình mới'}
              </Button>
            )}
          </div>
        </form>
      </Modal>

      <PostPaymentRewardSettlementModal
        isOpen={rewardQueueOpen}
        onClose={() => {
          setRewardQueueOpen(false);
          setRewardFocusBookingId(null);
        }}
        hotelId={hotelId}
        focusBookingId={rewardFocusBookingId}
        onSettled={() => {
          void fetchHotelData();
          if (detailCampaign) {
            void openDetailModal(detailCampaign);
          }
        }}
      />
    </div>
  );
}
