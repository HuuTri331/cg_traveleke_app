'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BedDouble,
  Building2,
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
import { DiscountReviewNotice } from '@/components/promotions/DiscountReviewNotice';
import { PaidServicePromotionForm } from '@/components/promotions/PaidServicePromotionForm';
import type { PromotionFormPayload } from '@/components/promotions/promotion-form-fields';
import {
  addDays,
  busyPeriodsOfKind,
  campaignKind,
  formatDateVi,
} from '@/components/promotions/promotion-period';
import { RoomRentalPromotionForm } from '@/components/promotions/RoomRentalPromotionForm';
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
  PostPaymentSupportCampaignPreview,
} from '@/services/api/promotions.api';

type KindFilter = 'ALL' | 'ROOM_RENTAL' | 'ROOM_SERVICE';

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

/** Hiển thị khoảng ngày chạy chương trình, tính cả ngày kết thúc. */
function formatCampaignPeriod(c: PromotionCampaignItem): string {
  const lastDay = addDays(c.stayEndExclusiveDate, -1);
  return `${formatDateVi(c.stayStartDate)} – ${formatDateVi(lastDay)}`;
}

function resolveCampaignEditMeta(c: PromotionCampaignItem, canManage: boolean) {
  const kind = campaignKind(c);
  const hasStarted = Boolean(c.hasStarted);
  const isTerminal = Boolean(c.hasEnded) || TERMINAL_STATUSES.has(c.status);
  const usedOrdersCount = Math.max(
    Number(c.usedOrdersCount ?? 0),
    Number(c.redemptionsCount ?? 0),
    Number(c.budgetReserved ?? 0) > 0 || Number(c.budgetConsumed ?? 0) > 0 ? 1 : 0,
  );
  const hasOrdersUsed = Boolean(c.hasOrdersUsed) || usedOrdersCount > 0;
  const lockedActiveWithOrders =
    hasStarted && hasOrdersUsed && !isTerminal && !c.discountEditOnly;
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
        : `Chương trình giảm giá dịch vụ đang diễn ra và đã có ${usedOrdersCount} đơn đặt dịch vụ sử dụng ưu đãi. Đã khóa chết biểu mẫu chỉnh sửa (không được sửa mức giảm, không được thêm hoặc bớt dịch vụ).`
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

  const editingMeta = useMemo(
    () => (editingCampaign ? resolveCampaignEditMeta(editingCampaign, canManage) : null),
    [editingCampaign, canManage],
  );
  const isFormHardLocked = formMode === 'edit' && editingMeta !== null && !editingMeta.canEdit;

  const filteredCampaigns = useMemo(() => {
    if (kindFilter === 'ALL') return campaigns;
    return campaigns.filter((c) => campaignKind(c) === kindFilter);
  }, [campaigns, kindFilter]);

  const roomCampaignCount = useMemo(
    () => campaigns.filter((c) => campaignKind(c) === 'ROOM_RENTAL').length,
    [campaigns],
  );
  const serviceCampaignCount = useMemo(
    () => campaigns.filter((c) => campaignKind(c) === 'ROOM_SERVICE').length,
    [campaigns],
  );

  const openCreateModal = (initialKind: PromotionProgramKind) => {
    if (!canManage) return;
    setFormMode('create');
    setEditingCampaign(null);
    setPromotionKind(initialKind);
    setFormOpen(true);
  };

  const openEditModal = (c: PromotionCampaignItem) => {
    if (!canManage) return;
    setFormMode('edit');
    setEditingCampaign(c);
    setPromotionKind(campaignKind(c));
    setFormOpen(true);
  };

  const handleSubmitCampaign = async (payload: PromotionFormPayload) => {
    try {
      const isEdit = formMode === 'edit' && editingCampaign !== null;
      const res = isEdit
        ? await promotionsApi.updateCampaign(hotelId, editingCampaign.id, payload)
        : await promotionsApi.createCampaign({
            ...payload,
            hotelId,
            stayStartDate: payload.stayStartDate || '',
          });
      void promotionsApi.revalidateHotelPromotions(
        hotelId,
        isEdit ? 'PROMOTION_UPDATED' : 'PROMOTION_CREATED',
      );
      setNotice({
        type: 'success',
        text: isEdit
          ? `Đã cập nhật chương trình "${res.campaign.name}".${
              res.campaign.status === 'PAUSED' ? ' Bấm "Mở lại" để chương trình chạy tiếp.' : ''
            }`
          : `Đã tạo chương trình "${res.campaign.name}" ở dạng bản nháp. Bấm "Duyệt & kích hoạt" để bắt đầu áp dụng.`,
      });
    } catch (err: unknown) {
      throw new Error(extractErrMsg(err, 'Không thể lưu chương trình giảm giá.'));
    }
    setFormOpen(false);
    await fetchHotelData();
  };

  const handlePreview = async (id: string) => {
    try {
      const res = await promotionsApi.previewCampaign(id);
      if (res.canPublish) {
        setNotice({
          type: 'success',
          text: `Chiến dịch #${id} hợp lệ, không trùng lịch với chương trình cùng loại và sẵn sàng kích hoạt.`,
        });
      } else {
        setNotice({
          type: 'error',
          text: `Chưa thể kích hoạt: ${[
            ...res.conflicts.map((c) => c.reason),
            ...(res.discountReviewWarning ? [res.discountReviewWarning] : []),
          ].join('; ')}`,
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
        text: `Đã kích hoạt chiến dịch #${id} và khách đang lưu trú đã thanh toán trước được cộng tiền giảm vào số dư ví, tính từ ngày chương trình bắt đầu (đêm phòng trong đợt giảm giá và suất dịch vụ trả phí chưa dùng).`,
      });
      await fetchHotelData();
    } catch (err: unknown) {
      setNotice({
        type: 'error',
        text: extractErrMsg(err, 'Không thể kích hoạt chương trình giảm giá'),
      });
    }
  };

  const handleResume = async (c: PromotionCampaignItem) => {
    // Giá phòng đã đổi làm mức giảm vượt ngưỡng: mở biểu mẫu kèm cảnh báo để quản lý chỉnh trước khi chạy lại
    if (c.discountReviewWarning) {
      openEditModal(c);
      return;
    }
    try {
      await promotionsApi.resumeCampaign(c.id);
      setNotice({ type: 'success', text: `Đã mở lại chương trình "${c.name}".` });
    } catch (err: unknown) {
      setNotice({ type: 'error', text: extractErrMsg(err, 'Không thể mở lại chương trình giảm giá') });
    }
    await fetchHotelData();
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
    if (status === 'ENDED') return <Badge variant="default" size="sm">Đã kết thúc</Badge>;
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
          ? 'Tất cả dịch vụ trả phí'
          : `${(c.targetServiceIds || []).length} dịch vụ: ${(c.targetServiceIds || [])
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

  const CampaignForm =
    promotionKind === 'ROOM_RENTAL' ? RoomRentalPromotionForm : PaidServicePromotionForm;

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
        description="Có 2 loại chương trình: giảm giá thuê phòng và giảm giá dịch vụ trả phí. Chương trình đang diễn ra và đã có đơn sử dụng sẽ tự khóa sửa."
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
              Giảm dịch vụ ({serviceCampaignCount})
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
                              Giảm dịch vụ trả phí
                            </Badge>
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-3.5 text-xs text-slate-700 dark:text-slate-300">
                        <div className="font-mono">
                          {formatCampaignPeriod(c)}
                        </div>
                        <div className="mt-1 text-[11px]">
                          {meta.lockedActiveWithOrders ? (
                            <span className="text-red-600 dark:text-red-400 font-semibold">
                              Đang diễn ra · {meta.usedOrdersCount} đơn đã dùng (Khóa sửa)
                            </span>
                          ) : meta.isTerminal ? (
                            <span className="text-slate-500 dark:text-slate-400 font-medium">
                              Đã kết thúc · {meta.usedOrdersCount} đơn đã dùng
                            </span>
                          ) : c.status === 'PAUSED' ? (
                            <span className="text-amber-700 dark:text-amber-400 font-medium">
                              Đang tạm dừng · {meta.usedOrdersCount} đơn đã dùng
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
                          {meta.kind === 'ROOM_RENTAL' ? ' / đêm' : ' / suất'}
                        </div>
                        {c.discountReviewWarning && (
                          <div className="mt-1.5 min-w-56 max-w-xs">
                            <DiscountReviewNotice
                              warnings={[c.discountReviewWarning]}
                              action={
                                meta.lockedActiveWithOrders ? (
                                  <p>Hãy tạm dừng chương trình để sửa mức giảm.</p>
                                ) : undefined
                              }
                            />
                          </div>
                        )}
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

                          {canManage && c.status === 'PAUSED' && !meta.isTerminal && (
                            <Button size="sm" onClick={() => void handleResume(c)}>
                              Mở lại
                            </Button>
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
              Kiểm tra khoản giảm giá phát sinh sau thanh toán VNPay và số dư khách dùng được cho dịch vụ hoặc lần đặt phòng sau.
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
                Số dư khách còn dùng được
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
                      : 'Giảm giá dịch vụ trả phí'}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-500 dark:text-slate-400 block">
                    Thời gian áp dụng
                  </span>
                  <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-1">
                    {formatCampaignPeriod(detailCampaign)}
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
                    <strong>Dịch vụ áp dụng:</strong> {serviceSummary}
                  </div>
                )}
                <div className="font-bold text-emerald-700 dark:text-emerald-400">
                  {effectiveDiscType === 'PERCENT'
                    ? `Giảm ${effectiveDiscVal}%`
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
                    : 'giảm giá dịch vụ trả phí'
                } (${editingCampaign?.code || ''})`
            : 'Tạo mới chương trình giảm giá khách sạn'
        }
        maxWidth="2xl"
      >
        <div className="space-y-4">
          {formMode === 'create' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="group" aria-label="Loại chương trình">
              {(
                [
                  ['ROOM_RENTAL', 'Giảm giá thuê phòng', BedDouble],
                  ['ROOM_SERVICE', 'Giảm giá dịch vụ trả phí', Sparkles],
                ] as const
              ).map(([kind, label, Icon]) => (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={promotionKind === kind}
                  onClick={() => setPromotionKind(kind)}
                  className={`px-3 py-2.5 rounded-lg border text-left text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                    promotionKind === kind
                      ? 'border-brand-600 bg-brand-50/60 dark:bg-brand-950/30 text-slate-900 dark:text-slate-100'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                </button>
              ))}
            </div>
          )}
          <CampaignForm
            key={`${promotionKind}-${editingCampaign?.id ?? 'create'}`}
            rooms={catalogRooms}
            campaign={editingCampaign}
            hasStarted={Boolean(editingMeta?.hasStarted)}
            lockReason={isFormHardLocked ? editingMeta?.lockReason || 'Biểu mẫu đã bị khóa.' : null}
            discountEditOnly={Boolean(editingCampaign?.discountEditOnly)}
            discountReviewWarning={editingCampaign?.discountReviewWarning}
            busyPeriods={busyPeriodsOfKind(campaigns, promotionKind, editingCampaign?.id)}
            onSubmit={handleSubmitCampaign}
            onCancel={() => setFormOpen(false)}
          />
        </div>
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
