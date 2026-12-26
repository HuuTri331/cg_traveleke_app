'use client';

import React, { Suspense, useEffect, useState, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  User,
  Mail,
  CheckCircle2,
  FileText,
  Clock,
  Users,
  BedDouble,
  UtensilsCrossed,
  CalendarCheck,
  RotateCcw,
  Info,
  Tag,
  ChevronUp,
  ChevronDown,
  MapPin,
  Star,
  ShieldCheck,
  ShieldAlert,
  Building2,
  ArrowRight,
  Sparkles,
  Plus,
  Minus,
  Baby,
  Receipt,
  Lock,
  AlertTriangle,
} from 'lucide-react';

import HeaderCommon from '@/components/common/HeaderCommon';
import FooterCommon from '@/components/common/FooterCommon';
import { useToast } from '@/components/ui/Toast';
import { useCustomerAuth } from '@/features/auth/context/CustomerAuthContext';
import { hotelDetailApi, type HotelDetail } from '@/services/api/hotel-detail.api';
import {
  bookingApi,
  type BookingPaymentGateStatus,
  type CreateBookingData,
} from '@/services/api/booking.api';
import {
  promotionsApi,
  type PriceQuoteResponse,
  type PromotionCampaignItem,
  type SelectedServiceSelectionPayload,
} from '@/services/api/promotions.api';
import {
  countStayNightsInCampaign,
  formatCampaignStayPeriod,
} from '@/components/promotions/campaign-stay-nights';
import { roomsApi } from '@/services/api/rooms.api';
import type { RoomAssignedService } from '@/types/room';
import { MultiRoomInvoiceCheckoutView } from '@/features/checkout/components/MultiRoomInvoiceCheckoutView';
import { writeInvoiceCart } from '@/utils/invoice-cart-storage';
import { useCustomerWallet, WalletPaymentOption } from '@/components/booking/CustomerWallet';
import { walletAmountForInvoice } from '@/services/api/customer-wallet.api';
import { CHILD_UNDER_AGE, maxGuestsOf } from '@/utils/room-capacity';

interface PendingBookingData {
  hotelId?: string | number | null;
  hotelName?: string;
  hotelAddress?: string;
  hotelStar?: number | null;
  hotelImage?: string | null;
  roomId?: string | number;
  roomName?: string;
  roomPrice?: number | string;
  bedCount?: number;
  bedType?: string;
  maxAdults?: number;
  maxChildren?: number;
  maxGuests?: number | null;
  includedServices?: RoomAssignedService[];
  availableRooms?: number;
  checkInTime?: string;
  checkOutTime?: string;
  checkInAt?: string;
  checkOutAt?: string;
  roomCount?: number;
  totalGuests?: number;
}

interface CheckoutApiResponse {
  paymentUrl?: string;
  holdExpiresAt?: string;
  data?: {
    paymentUrl?: string;
    holdExpiresAt?: string;
  };
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null) {
    const maybeAxios = err as {
      response?: { data?: { message?: string | string[] }; status?: number };
      message?: string;
    };
    const apiMsg = maybeAxios.response?.data?.message;
    if (Array.isArray(apiMsg) && apiMsg.length > 0) {
      return apiMsg.join(', ');
    }
    if (typeof apiMsg === 'string' && apiMsg.trim()) {
      return apiMsg;
    }
    if (typeof maybeAxios.message === 'string' && maybeAxios.message.trim()) {
      return maybeAxios.message;
    }
  }
  return fallback;
}

function extractErrorStatus(err: unknown): number | undefined {
  if (typeof err === 'object' && err !== null) {
    const maybeAxios = err as { response?: { status?: number } };
    return maybeAxios.response?.status;
  }
  return undefined;
}

function readInitialOrderCutoffSeconds(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = sessionStorage.getItem('traveleke_order_cutoff');
    if (stored && Number(stored) > Date.now()) {
      return Math.max(0, Math.floor((Number(stored) - Date.now()) / 1000));
    }
  } catch {}
  return null;
}

function ProcessOrderContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const { customer, isCustomerAuthenticated, isCustomerLoading } = useCustomerAuth();
  const wallet = useCustomerWallet(isCustomerAuthenticated);

  const bookingIdParam = searchParams.get('bookingId');
  const roomIdParam = searchParams.get('roomId');
  const hotelIdParam = searchParams.get('hotelId');
  const checkInParam = searchParams.get('checkInAt');
  const checkOutParam = searchParams.get('checkOutAt');
  const roomCountParam = searchParams.get('roomCount');
  const totalGuestsParam = searchParams.get('totalGuests');
  const childrenParam = searchParams.get('childrenCount');

  // Existing booking payment gate (khi khách truy cập /process-order?bookingId=... hoặc spam link đơn cũ)
  const [existingOrderGate, setExistingOrderGate] = useState<BookingPaymentGateStatus | null>(null);
  const [gateLoading, setGateLoading] = useState<boolean>(Boolean(bookingIdParam));
  const [gateError, setGateError] = useState<string | null>(null);
  const [resumingExistingOrder, setResumingExistingOrder] = useState(false);

  // Booking context state (bắt buộc phải có khách sạn + loại phòng hợp lệ)
  const [bookingData, setBookingData] = useState<PendingBookingData | null>(null);
  const [loadingDetails, setLoadingDetails] = useState<boolean>(!bookingIdParam);
  const [selectionInvalidReason, setSelectionInvalidReason] = useState<string | null>(null);

  // Guest composition & room count state
  const [roomCountInput, setRoomCountInput] = useState<number | null>(null);
  const [adultsInput, setAdultsInput] = useState<number | null>(null);
  const [hasChildrenToggle, setHasChildrenToggle] = useState<boolean>(() => Number(childrenParam || 0) > 0);
  const [childrenCount, setChildrenCount] = useState<number>(() => Math.max(0, Number(childrenParam || 0)));

  // Authoritative room tier services & active promotions state (chỉ lấy đúng dịch vụ được gắn cho hạng phòng này)
  const [roomTierServices, setRoomTierServices] = useState<RoomAssignedService[]>([]);
  const [roomServicesLoadError, setRoomServicesLoadError] = useState<string | null>(null);
  const [roomServicesReloadTick, setRoomServicesReloadTick] = useState(0);
  const [activeCampaigns, setActiveCampaigns] = useState<Partial<PromotionCampaignItem>[]>([]);
  const [perRoomDesiredQuantities, setPerRoomDesiredQuantities] = useState<Record<string, number[]>>({});
  const [expiredPromoNotice, setExpiredPromoNotice] = useState<string | null>(null);

  // Guest details form state (user overrides on top of authenticated profile defaults)
  const [surnameOverride, setSurnameOverride] = useState<string | null>(null);
  const [givenNameOverride, setGivenNameOverride] = useState<string | null>(null);
  const [emailOverride, setEmailOverride] = useState<string | null>(null);
  const [countryCode, setCountryCode] = useState('+84');
  const [mobileOverride, setMobileOverride] = useState<string | null>(null);

  // Special requests
  const [nonSmoking, setNonSmoking] = useState(false);
  const [connectingRooms, setConnectingRooms] = useState(false);
  const [highFloor, setHighFloor] = useState(false);

  // Countdown timer
  const [secondsLeft, setSecondsLeft] = useState<number | null>(() => readInitialOrderCutoffSeconds());

  // UI state
  const [isPriceOpen, setIsPriceOpen] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [useWallet, setUseWallet] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Pre-filled defaults derived cleanly from authenticated customer without setState-in-effect
  const defaultNameParts = useMemo(() => {
    const full = customer?.fullName?.trim() || '';
    if (!full) return { surname: '', givenName: '' };
    const parts = full.split(/\s+/);
    if (parts.length > 1) {
      return { surname: parts[0], givenName: parts.slice(1).join(' ') };
    }
    return { surname: full, givenName: full };
  }, [customer?.fullName]);

  const surname = surnameOverride ?? defaultNameParts.surname;
  const givenName = givenNameOverride ?? defaultNameParts.givenName;
  const email = emailOverride ?? (customer?.email || '');
  const mobileNumber =
    mobileOverride ?? (customer?.phone ? customer.phone.replace(/^\+84/, '').replace(/^0/, '') : '');

  // Full redirect path preserving all query params
  const fullCurrentPath = useMemo(() => {
    const qs = searchParams.toString();
    return qs ? `/process-order?${qs}` : '/process-order';
  }, [searchParams]);

  // 1. BẮT BUỘC ĐĂNG NHẬP TRƯỚC KHI VÀO TRANG CHECKOUT
  useEffect(() => {
    if (!isCustomerLoading && !isCustomerAuthenticated) {
      router.replace(`/customer-login?redirect=${encodeURIComponent(fullCurrentPath)}`);
    }
  }, [isCustomerLoading, isCustomerAuthenticated, fullCurrentPath, router]);

  // 2. KIỂM TRA TRẠNG THÁI ĐƠN HÀNG ĐÃ TỒN TẠI (CHẶN SPAM ĐƠN CŨ ĐÃ THANH TOÁN / HỖ TRỢ TIẾP TỤC HOẶC MỞ LẠI)
  useEffect(() => {
    if (!bookingIdParam || isCustomerLoading || !isCustomerAuthenticated) return;

    let cancelled = false;
    bookingApi
      .getPaymentStatus(bookingIdParam)
      .then((statusData) => {
        if (cancelled) return;
        const alreadyPaid =
          Boolean(statusData.isAlreadyPaid) ||
          statusData.paymentStatus === 'PAID' ||
          ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW', 'CLOSED_NO_SHOW'].includes(
            statusData.bookingStatus || '',
          );

        // Đơn đã thanh toán thành công: tuyệt đối không cho quay lại trang thanh toán -> đá thẳng về danh sách đơn hàng!
        if (alreadyPaid) {
          if (typeof window !== 'undefined') {
            sessionStorage.removeItem('traveleke_pending_order');
            sessionStorage.removeItem('traveleke_order_cutoff');
            sessionStorage.removeItem('traveleke_checkout_idempotency_key');
            sessionStorage.removeItem('traveleke_checkout_idempotency_context');
          }
          toast.info(
            'Đơn hàng đã thanh toán',
            `Đơn ${statusData.bookingCode} đã thanh toán hoàn tất. Đang chuyển về Danh sách đơn hàng.`,
          );
          router.replace('/booking-history');
          return;
        }

        setExistingOrderGate(statusData);
        setGateError(null);
        const cutoff = statusData.paymentCutoffAt || statusData.holdExpiresAt;
        if (statusData.canResumePayment && cutoff) {
          const rem = Math.max(0, Math.floor((new Date(cutoff).getTime() - Date.now()) / 1000));
          setSecondsLeft(rem);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setGateError(extractErrorMessage(err, 'Không tìm thấy hoặc bạn không có quyền truy cập đơn hàng này.'));
      })
      .finally(() => {
        if (!cancelled) setGateLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [bookingIdParam, isCustomerLoading, isCustomerAuthenticated, router, toast]);

  // Countdown clock effect
  useEffect(() => {
    const cutoffStr =
      existingOrderGate?.canResumePayment
        ? existingOrderGate.paymentCutoffAt || existingOrderGate.holdExpiresAt
        : typeof window !== 'undefined'
          ? sessionStorage.getItem('traveleke_order_cutoff')
          : null;

    if (!cutoffStr) return;
    const targetTime = /^\d+$/.test(cutoffStr) ? Number(cutoffStr) : new Date(cutoffStr).getTime();
    if (!Number.isFinite(targetTime) || targetTime <= Date.now()) return;

    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.floor((targetTime - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        clearInterval(timer);
        if (bookingIdParam) {
          setExistingOrderGate((prev) =>
            prev
              ? {
                  ...prev,
                  bookingStatus: 'PAYMENT_EXPIRED',
                  paymentStatus: 'EXPIRED',
                  canResumePayment: false,
                  canRetryExpiredPayment: true,
                }
              : prev,
          );
          bookingApi
            .getPaymentStatus(bookingIdParam)
            .then((fresh) => setExistingOrderGate(fresh))
            .catch(() => {});
          toast.warning(
            'Đã hết thời hạn thanh toán 20 phút',
            'Đơn hàng đã hết hạn giữ chỗ. Bạn có thể bấm "Thanh toán lại" ngay bên dưới.',
          );
        } else {
          if (typeof window !== 'undefined') {
            sessionStorage.removeItem('traveleke_order_cutoff');
          }
          toast.warning(
            'Đã quá thời hạn giữ chỗ 20 phút',
            'Phiên giữ hạn thanh toán 20 phút đã hết hạn. Vui lòng kiểm tra tại Đơn hàng của tôi để Thanh toán lại hoặc chọn lại phòng.',
          );
          router.push('/booking-history');
        }
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [bookingIdParam, existingOrderGate, router, toast]);

  const timerDisplay = useMemo(() => {
    if (secondsLeft === null) return '20:00';
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }, [secondsLeft]);

  // 3. XÁC MINH KHÁCH SẠN & LOẠI PHÒNG HỢP LỆ KHI TẠO ĐƠN MỚI (TUYỆT ĐỐI KHÔNG TỰ CHỌN roomsList[0])
  useEffect(() => {
    if (bookingIdParam || isCustomerLoading || !isCustomerAuthenticated) return;

    let cancelled = false;
    Promise.resolve().then(async () => {
      let sessionCandidate: PendingBookingData | null = null;
      if (typeof window !== 'undefined') {
        try {
          const cachedStr = sessionStorage.getItem('traveleke_pending_order');
          if (cachedStr) {
            const parsed = JSON.parse(cachedStr) as PendingBookingData;
            const roomMatches = !roomIdParam || String(parsed?.roomId) === String(roomIdParam);
            const hotelMatches = !hotelIdParam || String(parsed?.hotelId) === String(hotelIdParam);
            if (parsed && roomMatches && hotelMatches && parsed.roomId && parsed.hotelId) {
              sessionCandidate = parsed;
            } else {
              sessionStorage.removeItem('traveleke_pending_order');
              sessionStorage.removeItem('traveleke_checkout_idempotency_key');
              sessionStorage.removeItem('traveleke_checkout_idempotency_context');
            }
          }
        } catch {}
      }

      const targetHotelId = String(hotelIdParam || sessionCandidate?.hotelId || '').trim();
      const targetRoomId = String(roomIdParam || sessionCandidate?.roomId || '').trim();

      if (!targetHotelId || !targetRoomId) {
        if (!cancelled) {
          setBookingData(null);
          setSelectionInvalidReason(
            !targetHotelId
              ? 'Quý khách chưa chọn khách sạn và loại phòng cụ thể. Vui lòng chọn một loại phòng tại khách sạn trước khi vào trang thanh toán.'
              : 'Quý khách đã chọn khách sạn nhưng chưa chọn loại phòng cụ thể. Vui lòng chọn loại phòng muốn đặt trước khi thanh toán.',
          );
          setLoadingDetails(false);
        }
        return;
      }

      try {
        const [hotelDetail, roomsList] = await Promise.all([
          hotelDetailApi.getHotelDetail(targetHotelId).catch(() => null),
          hotelDetailApi.getRoomsOfHotel(targetHotelId).catch(() => []),
        ]);

        if (cancelled) return;

        const h = hotelDetail as HotelDetail | null;
        const matchedRoom = Array.isArray(roomsList)
          ? roomsList.find((r) => String(r.id) === targetRoomId) || null
          : null;

        if (!h || !matchedRoom) {
          setBookingData(null);
          setSelectionInvalidReason(
            !h
              ? 'Không tìm thấy khách sạn đã chọn hoặc khách sạn hiện đang tạm ngưng hoạt động.'
              : 'Loại phòng đã chọn không thuộc khách sạn này hoặc hiện không còn khả dụng. Vui lòng chọn lại loại phòng hợp lệ.',
          );
          setLoadingDetails(false);
          return;
        }

        const verifiedData: PendingBookingData = {
          hotelId: h.id,
          hotelName: h.name,
          hotelAddress: h.address,
          hotelStar: h.starRating || 5,
          hotelImage: h.images?.[0]?.imageUrl || h.coverImageUrl || sessionCandidate?.hotelImage || null,
          roomId: matchedRoom.id,
          roomName: matchedRoom.name,
          roomPrice: matchedRoom.pricePerNight,
          bedCount: matchedRoom.bedCount || 1,
          bedType: matchedRoom.bedType || 'Giường Đôi',
          maxAdults: matchedRoom.maxAdults || 2,
          maxChildren: matchedRoom.maxChildren ?? 0,
          maxGuests: maxGuestsOf(matchedRoom),
          includedServices: matchedRoom.services || sessionCandidate?.includedServices || [],
          availableRooms: matchedRoom.availableRooms ?? 1,
          checkInTime: h.checkInTime || '14:00:00',
          checkOutTime: h.checkOutTime || '12:00:00',
          checkInAt: checkInParam || sessionCandidate?.checkInAt,
          checkOutAt: checkOutParam || sessionCandidate?.checkOutAt,
          roomCount: Number(roomCountParam || sessionCandidate?.roomCount || 1),
          totalGuests: Number(totalGuestsParam || sessionCandidate?.totalGuests || Math.min(2, matchedRoom.maxAdults || 2)),
        };

        setBookingData(verifiedData);
        setSelectionInvalidReason(null);
      } finally {
        if (!cancelled) {
          setLoadingDetails(false);
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [bookingIdParam, isCustomerLoading, isCustomerAuthenticated, hotelIdParam, roomIdParam, checkInParam, checkOutParam, roomCountParam, totalGuestsParam]);

  // 4. TẢI ĐÚNG DANH MỤC QUYỀN LỢI & DỊCH VỤ BÁN THÊM CỦA HẠNG PHÒNG ĐÃ CHỌN (TUYỆT ĐỐI KHÔNG LẤY TOÀN BỘ DỊCH VỤ KHÁCH SẠN)
  useEffect(() => {
    const hid = bookingData?.hotelId;
    const rid = bookingData?.roomId;
    if (!hid || !rid || bookingIdParam) return;
    let cancelled = false;

    Promise.all([
      roomsApi.getRoomServices(String(rid)),
      promotionsApi.getPublicActiveCampaigns(String(hid)).catch(() => [] as Partial<PromotionCampaignItem>[]),
    ])
      .then(([assignedSvcs, camps]) => {
        if (cancelled) return;
        setRoomTierServices(Array.isArray(assignedSvcs) ? assignedSvcs : []);
        setRoomServicesLoadError(null);
        setActiveCampaigns(Array.isArray(camps) ? camps : []);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        // Mục 01.5.6 & 01.7: Lỗi tải quyền lợi phải báo lại và cho thử lại, không tự hiển thị toàn bộ dịch vụ thay thế
        setRoomTierServices([]);
        setRoomServicesLoadError(
          extractErrorMessage(
            err,
            'Không thể tải quyền lợi và danh mục dịch vụ của hạng phòng. Vui lòng bấm Thử lại.',
          ),
        );
      });

    return () => {
      cancelled = true;
    };
  }, [bookingData?.hotelId, bookingData?.roomId, bookingIdParam, roomServicesReloadTick]);

  // Derived room quantity, adults, children & capacity checks
  const effectiveQty = Math.max(1, roomCountInput ?? (bookingData?.roomCount || Number(roomCountParam) || 1));
  const maxAdultsPerRoom = Math.max(1, Number(bookingData?.maxAdults || 2));
  const maxChildrenPerRoom = Math.max(0, Number(bookingData?.maxChildren ?? 0));
  const maxAdultsTotal = maxAdultsPerRoom * effectiveQty;
  const maxGuestsPerRoom = maxGuestsOf({ ...bookingData, maxAdults: maxAdultsPerRoom });

  const defaultAdults = Math.min(
    maxAdultsTotal,
    Math.max(1, (bookingData?.totalGuests || Number(totalGuestsParam) || 2) - (hasChildrenToggle ? childrenCount : 0)),
  );
  const effectiveAdults = Math.max(1, adultsInput ?? defaultAdults);
  const effectiveChildren = hasChildrenToggle ? Math.max(0, childrenCount) : 0;
  const effectiveTotalGuests = effectiveAdults + effectiveChildren;
  const maxCombinedCapacity = Math.min(effectiveAdults, effectiveQty) * maxGuestsPerRoom;

  const capacityError = useMemo(() => {
    if (!bookingData) return null;
    if (effectiveAdults < 1) {
      return 'Bắt buộc phải có ít nhất 1 người lớn (từ đủ 18 tuổi) làm thủ tục nhận phòng.';
    }
    if (effectiveAdults > maxAdultsTotal) {
      return `Số người lớn (${effectiveAdults}) vượt quá sức chứa tối đa của ${effectiveQty} phòng "${bookingData.roomName}" (tối đa ${maxAdultsTotal} người lớn). Vui lòng tăng số lượng phòng.`;
    }
    if (effectiveTotalGuests > maxCombinedCapacity) {
      return `Tổng số khách (${effectiveAdults} người lớn + ${effectiveChildren} trẻ em = ${effectiveTotalGuests} người) vượt quá sức chứa của ${effectiveQty} phòng "${bookingData.roomName}" (tối đa ${maxGuestsPerRoom} người mỗi phòng${
        effectiveAdults < effectiveQty ? `, trẻ dưới ${CHILD_UNDER_AGE} tuổi phải ở cùng phòng với người lớn` : ''
      }). Vui lòng ${effectiveAdults < effectiveQty ? 'giảm số phòng hoặc thêm người lớn' : 'đặt thêm phòng'}.`;
    }
    return null;
  }, [bookingData, effectiveAdults, effectiveChildren, effectiveTotalGuests, effectiveQty, maxAdultsTotal, maxGuestsPerRoom, maxCombinedCapacity]);

  // Dates
  const bookingCheckInAt = bookingData?.checkInAt;
  const bookingCheckOutAt = bookingData?.checkOutAt;

  const checkInDateObj = useMemo(() => {
    if (bookingCheckInAt) return new Date(bookingCheckInAt);
    if (checkInParam) return new Date(checkInParam);
    const d = new Date();
    d.setHours(14, 0, 0, 0);
    return d;
  }, [bookingCheckInAt, checkInParam]);

  const checkOutDateObj = useMemo(() => {
    if (bookingCheckOutAt) return new Date(bookingCheckOutAt);
    if (checkOutParam) return new Date(checkOutParam);
    const d = new Date(checkInDateObj);
    d.setDate(d.getDate() + 1);
    d.setHours(12, 0, 0, 0);
    return d;
  }, [bookingCheckOutAt, checkOutParam, checkInDateObj]);

  const preliminaryNights = useMemo(
    () => Math.max(1, Math.round((checkOutDateObj.getTime() - checkInDateObj.getTime()) / 86400000)),
    [checkInDateObj, checkOutDateObj],
  );

  const getIncludedUnitsPerRoomForStay = (svc: RoomAssignedService, nightsCount: number): number => {
    const mode =
      svc.offerMode ||
      (svc.isGlobalComplimentary
        ? 'GLOBAL_INCLUDED'
        : svc.isComplimentary
          ? svc.includedQuantity && svc.includedQuantity > 0
            ? 'INCLUDED_QUOTA'
            : 'INCLUDED_ALL'
          : 'PAID_ADDON');
    if (mode !== 'INCLUDED_QUOTA' || !svc.includedQuantity) return 0;
    return svc.quotaCycle === 'PER_STAY'
      ? Number(svc.includedQuantity)
      : Number(svc.includedQuantity) * Math.max(1, nightsCount);
  };

  // Phân nhóm rõ: 1) Quyền lợi đã bao gồm theo phòng (chung + riêng theo hạng), 2) Dịch vụ được phép mua thêm / mua vượt định mức
  const complimentaryServices = useMemo(() => {
    return roomTierServices.filter((s) => {
      const mode =
        s.offerMode ||
        (s.isGlobalComplimentary
          ? 'GLOBAL_INCLUDED'
          : s.isComplimentary
            ? 'INCLUDED_ALL'
            : 'PAID_ADDON');
      return mode !== 'PAID_ADDON';
    });
  }, [roomTierServices]);

  const selectablePaidServices = useMemo(() => {
    return roomTierServices.filter((s) => {
      const unitPrice = Number(s.effectiveUnitPrice ?? s.basePrice ?? 0);
      if (s.canPurchase !== undefined) {
        return Boolean(s.canPurchase) && unitPrice > 0;
      }
      const mode = s.offerMode || (s.isComplimentary ? 'INCLUDED_ALL' : 'PAID_ADDON');
      if (mode === 'PAID_ADDON') return unitPrice > 0;
      if (mode === 'INCLUDED_QUOTA') return Boolean(s.allowExtraPurchase) && unitPrice > 0;
      return false;
    });
  }, [roomTierServices]);

  const getRoomQuantitiesForService = (svc: RoomAssignedService): number[] => {
    const sid = String(svc.serviceId ?? svc.id);
    const defaultPerRoom = getIncludedUnitsPerRoomForStay(svc, preliminaryNights);
    const existing = perRoomDesiredQuantities[sid];
    return Array.from({ length: effectiveQty }, (_, idx) => {
      if (Array.isArray(existing) && existing[idx] !== undefined) {
        return Math.max(0, existing[idx]);
      }
      return defaultPerRoom;
    });
  };

  const updateRoomDesiredQuantity = (
    svc: RoomAssignedService,
    roomIndex: number,
    maxPerRoom: number,
    delta: number,
  ) => {
    const sid = String(svc.serviceId ?? svc.id);
    const defaultPerRoom = getIncludedUnitsPerRoomForStay(svc, preliminaryNights);
    setPerRoomDesiredQuantities((prev) => {
      const currentArr = Array.from({ length: effectiveQty }, (_, idx) =>
        prev[sid]?.[idx] !== undefined ? Math.max(0, prev[sid][idx]) : defaultPerRoom,
      );
      currentArr[roomIndex] = Math.max(0, Math.min(maxPerRoom, currentArr[roomIndex] + delta));
      return { ...prev, [sid]: currentArr };
    });
  };

  const selectedServicesPayload = useMemo<SelectedServiceSelectionPayload[]>(() => {
    const items: SelectedServiceSelectionPayload[] = [];
    for (const svc of selectablePaidServices) {
      const sid = String(svc.serviceId ?? svc.id);
      const defaultPerRoom = getIncludedUnitsPerRoomForStay(svc, preliminaryNights);
      const quantities = Array.from({ length: effectiveQty }, (_, idx) =>
        perRoomDesiredQuantities[sid]?.[idx] !== undefined
          ? Math.max(0, perRoomDesiredQuantities[sid][idx])
          : defaultPerRoom,
      );
      const hasChangeOrExtra = quantities.some((q) => q !== defaultPerRoom || q > defaultPerRoom);
      if (!hasChangeOrExtra) continue;

      if (effectiveQty === 1) {
        items.push({
          serviceId: sid,
          totalQuantity: quantities[0],
        });
      } else {
        items.push({
          serviceId: sid,
          roomQuantities: quantities,
        });
      }
    }
    return items.sort((a, b) => a.serviceId.localeCompare(b.serviceId, 'en', { numeric: true }));
  }, [selectablePaidServices, perRoomDesiredQuantities, effectiveQty, preliminaryNights]);

  // 5. TỰ ĐỘNG TÍNH LẠI TỔNG TIỀN HÓA ĐƠN TỪ SERVER (PHÒNG + SỐ NGƯỜI + TRẺ EM + DỊCH VỤ ĐI KÈM + KHUYẾN MÃI PHÒNG & DỊCH VỤ)
  const [serverQuote, setServerQuote] = useState<PriceQuoteResponse | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  useEffect(() => {
    const rid = bookingData?.roomId;
    const hid = bookingData?.hotelId;
    if (!rid || !hid || bookingIdParam || capacityError) return;

    let isCancelled = false;
    Promise.resolve().then(() => {
      if (!isCancelled) {
        setQuoteLoading(true);
        setQuoteError(null);
      }
    });

    promotionsApi
      .calculateQuote({
        roomId: String(rid),
        hotelId: String(hid),
        checkInAt: checkInDateObj.toISOString(),
        checkOutAt: checkOutDateObj.toISOString(),
        roomCount: effectiveQty,
        totalGuests: effectiveTotalGuests,
        adultsCount: effectiveAdults,
        childrenCount: effectiveChildren,
        selectedServices: selectedServicesPayload,
      })
      .then((q) => {
        if (!isCancelled) {
          setServerQuote(q);
          setQuoteError(null);
        }
      })
      .catch((err: unknown) => {
        if (!isCancelled) {
          setServerQuote(null);
          setQuoteError(extractErrorMessage(err, 'Không thể tính báo giá hóa đơn từ máy chủ.'));
        }
      })
      .finally(() => {
        if (!isCancelled) setQuoteLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [
    bookingIdParam,
    bookingData?.roomId,
    bookingData?.hotelId,
    checkInDateObj,
    checkOutDateObj,
    effectiveQty,
    effectiveTotalGuests,
    effectiveAdults,
    effectiveChildren,
    selectedServicesPayload,
    capacityError,
  ]);

  // 5b. TỰ ĐỘNG PHÁT HIỆN KHI CHƯƠNG TRÌNH GIẢM GIÁ VỪA HẾT THỜI GIAN HIỆU LỰC TRÊN TRANG CHECKOUT -> REVALIDATE TAG & CẬP NHẬT HÓA ĐƠN
  useEffect(() => {
    const hid = bookingData?.hotelId;
    const rid = bookingData?.roomId;
    if (!hid || !rid || bookingIdParam || activeCampaigns.length === 0) return;

    const nowMs = Date.now();
    const upcomingExpirations = activeCampaigns
      .map((c) => ({
        camp: c,
        endMs: c.bookableEndAt ? new Date(c.bookableEndAt).getTime() : NaN,
      }))
      .filter((item) => Number.isFinite(item.endMs) && item.endMs > nowMs && item.endMs - nowMs <= 6 * 3600 * 1000)
      .sort((a, b) => a.endMs - b.endMs);

    if (upcomingExpirations.length === 0) return;

    const earliest = upcomingExpirations[0];
    const waitMs = Math.max(250, earliest.endMs - nowMs + 150);

    const timer = setTimeout(() => {
      const endedTitle = earliest.camp.name || earliest.camp.code || 'Khuyến mãi';
      void promotionsApi.revalidateHotelPromotions(String(hid), 'PROMOTION_JUST_ENDED');
      router.refresh();
      Promise.all([
        promotionsApi.getPublicActiveCampaigns(String(hid)).catch(() => [] as Partial<PromotionCampaignItem>[]),
        promotionsApi
          .calculateQuote({
            roomId: String(rid),
            hotelId: String(hid),
            checkInAt: checkInDateObj.toISOString(),
            checkOutAt: checkOutDateObj.toISOString(),
            roomCount: effectiveQty,
            totalGuests: effectiveTotalGuests,
            adultsCount: effectiveAdults,
            childrenCount: effectiveChildren,
            selectedServices: selectedServicesPayload,
          })
          .catch(() => null),
      ]).then(([freshCamps, freshQuote]) => {
        setActiveCampaigns(Array.isArray(freshCamps) ? freshCamps : []);
        if (freshQuote) setServerQuote(freshQuote);
        const alertText = `Chương trình giảm giá "${endedTitle}" vừa kết thúc thời gian hiệu lực! Hệ thống đã tự động cập nhật lại bảng giá hóa đơn mới nhất.`;
        setExpiredPromoNotice(alertText);
        toast.warning('Chương trình giảm giá vừa kết thúc!', alertText);
      });
    }, waitMs);

    return () => clearTimeout(timer);
  }, [
    activeCampaigns,
    bookingData?.hotelId,
    bookingData?.roomId,
    bookingIdParam,
    checkInDateObj,
    checkOutDateObj,
    effectiveQty,
    effectiveTotalGuests,
    effectiveAdults,
    effectiveChildren,
    selectedServicesPayload,
    router,
    toast,
  ]);

  const roomPricePerNight = Math.round(parseFloat(String(bookingData?.roomPrice || '0')) || 0);
  const fallbackNights = Math.max(
    1,
    Math.round((checkOutDateObj.getTime() - checkInDateObj.getTime()) / 86400000),
  );
  const effectiveNights = serverQuote
    ? Math.max(1, Number(serverQuote.nightsCount || fallbackNights))
    : fallbackNights;

  const roomBaseTotal = serverQuote
    ? Math.round(Number(serverQuote.roomBaseTotal ?? serverQuote.baseTotal))
    : roomPricePerNight * effectiveNights * effectiveQty;
  const roomMonetaryDiscountTotal = serverQuote
    ? Math.round(
        Number(
          serverQuote.roomMonetaryDiscountTotal ??
            Math.max(0, Number(serverQuote.baseTotal) - Number(serverQuote.payableTotal)),
        ),
      )
    : 0;
  const servicesGrossTotal = serverQuote ? Math.round(Number(serverQuote.servicesGrossTotal ?? 0)) : 0;
  const servicesDiscountTotal = serverQuote ? Math.round(Number(serverQuote.servicesDiscountTotal ?? 0)) : 0;
  const servicesNetTotal = serverQuote ? Math.round(Number(serverQuote.servicesNetTotal ?? 0)) : 0;
  const noncashBenefitValue = serverQuote ? Math.round(Number(serverQuote.noncashBenefitValue ?? 0)) : 0;
  const totalPrice = serverQuote ? Math.round(Number(serverQuote.payableTotal)) : roomBaseTotal;
  const payWithWallet = useWallet && walletAmountForInvoice(wallet, totalPrice) > 0;

  const checkInDateStr = useMemo(
    () =>
      checkInDateObj.toLocaleDateString('vi-VN', {
        weekday: 'long',
        day: '2-digit',
        month: '2-digit',
      }),
    [checkInDateObj],
  );

  const checkOutDateStr = useMemo(
    () =>
      checkOutDateObj.toLocaleDateString('vi-VN', {
        weekday: 'long',
        day: '2-digit',
        month: '2-digit',
      }),
    [checkOutDateObj],
  );

  // Resume or reopen payment for an existing booking (?bookingId=...)
  const handleResumeOrRetryExistingOrder = async () => {
    if (!bookingIdParam) return;
    setResumingExistingOrder(true);
    try {
      const res = (await bookingApi.retryPayment(bookingIdParam)) as CheckoutApiResponse;
      const paymentUrl = res.paymentUrl || res.data?.paymentUrl;
      if (paymentUrl && typeof window !== 'undefined') {
        window.location.assign(paymentUrl);
      } else {
        toast.error('Không nhận được liên kết thanh toán từ cổng VNPay.');
      }
    } catch (err: unknown) {
      const msg = extractErrorMessage(err, 'Không thể mở phiên thanh toán cho đơn hàng này.');
      toast.error('Chưa thể thanh toán', msg);
      bookingApi
        .getPaymentStatus(bookingIdParam)
        .then((fresh) => setExistingOrderGate(fresh))
        .catch(() => {});
    } finally {
      setResumingExistingOrder(false);
    }
  };

  // Validation & Continue handler for creating checkout session
  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (capacityError) {
      toast.warning('Vượt sức chứa phòng', capacityError);
      return;
    }

    if (quoteLoading) {
      toast.info('Đang tính hóa đơn', 'Hệ thống đang tính lại hóa đơn và chương trình khuyến mãi từ máy chủ, vui lòng đợi trong giây lát.');
      return;
    }

    if (roomServicesLoadError) {
      toast.error(
        'Chưa tải được quyền lợi phòng',
        'Vui lòng bấm Thử lại để tải đầy đủ quyền lợi hạng phòng trước khi thanh toán.',
      );
      return;
    }

    if (quoteError || !serverQuote || roomBaseTotal <= 0) {
      toast.error(
        'Chưa thể xác nhận báo giá',
        quoteError ||
          'Vui lòng kiểm tra lại thông tin phòng trước khi thanh toán.',
      );
      return;
    }

    if (!surname.trim()) {
      newErrors.surname = 'Vui lòng nhập họ của khách lưu trú';
    }
    if (!givenName.trim()) {
      newErrors.givenName = 'Vui lòng nhập tên đệm và tên của khách';
    }
    if (!email.trim()) {
      newErrors.email = 'Vui lòng nhập địa chỉ email nhận xác nhận';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = 'Địa chỉ email không hợp lệ';
    }
    if (!mobileNumber.trim()) {
      newErrors.mobileNumber = 'Vui lòng nhập số điện thoại liên hệ';
    } else if (!/^[0-9]{8,12}$/.test(mobileNumber.trim().replace(/\s+/g, ''))) {
      newErrors.mobileNumber = 'Số điện thoại phải từ 8 - 12 chữ số';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      window.scrollTo({ top: 100, behavior: 'smooth' });
      return;
    }

    const resolvedRoomIdValue = bookingData?.roomId;
    const resolvedHotelIdValue = bookingData?.hotelId;
    if (!resolvedRoomIdValue || !resolvedHotelIdValue) {
      toast.warning('Thiếu thông tin phòng', 'Vui lòng chọn khách sạn và loại phòng hợp lệ trước khi thanh toán.');
      router.push('/hotels_home');
      return;
    }

    setIsSubmitting(true);

    const effectiveCheckIn = checkInDateObj.toISOString();
    const effectiveCheckOut = checkOutDateObj.toISOString();
    const specialReqs = [
      nonSmoking ? 'Phòng không hút thuốc' : null,
      connectingRooms ? 'Phòng thông nhau' : null,
      highFloor ? 'Phòng tầng cao' : null,
    ]
      .filter(Boolean)
      .join(', ');

    const effectiveRoomId = String(resolvedRoomIdValue).trim();
    const effectiveHotelId = String(resolvedHotelIdValue).trim();
    const quoteHashPart = serverQuote.priceHash || 'noquote';
    const servicesKey = selectedServicesPayload
      .map((s) =>
        Array.isArray(s.roomQuantities)
          ? `${s.serviceId}xR(${s.roomQuantities.join('|')})`
          : s.totalQuantity !== undefined
            ? `${s.serviceId}xT${s.totalQuantity}`
            : `${s.serviceId}x${s.quantity}`,
      )
      .join(',');
    const idempotencyContext = `${effectiveHotelId}_${effectiveRoomId}_${effectiveCheckIn}_${effectiveCheckOut}_${effectiveQty}_a${effectiveAdults}_c${effectiveChildren}_${servicesKey}_${quoteHashPart}${payWithWallet ? '_wallet' : ''}`;

    let stableIdempotencyKey = '';
    if (typeof window !== 'undefined') {
      try {
        const storedKey = sessionStorage.getItem('traveleke_checkout_idempotency_key');
        const storedContext = sessionStorage.getItem('traveleke_checkout_idempotency_context');
        if (storedKey && storedContext === idempotencyContext) {
          stableIdempotencyKey = storedKey;
        } else {
          stableIdempotencyKey =
            typeof crypto !== 'undefined' && crypto.randomUUID
              ? crypto.randomUUID()
              : `idemp-${Date.now()}-${Math.random()}`;
          sessionStorage.setItem('traveleke_checkout_idempotency_key', stableIdempotencyKey);
          sessionStorage.setItem('traveleke_checkout_idempotency_context', idempotencyContext);
        }
      } catch {
        stableIdempotencyKey =
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `idemp-${Date.now()}-${Math.random()}`;
      }
    }

    const payload: CreateBookingData = {
      roomId: effectiveRoomId,
      hotelId: effectiveHotelId,
      checkInAt: effectiveCheckIn,
      checkOutAt: effectiveCheckOut,
      totalGuests: effectiveTotalGuests,
      adultsCount: effectiveAdults,
      childrenCount: effectiveChildren,
      selectedServices: selectedServicesPayload.length > 0 ? selectedServicesPayload : undefined,
      roomCount: effectiveQty,
      contactName: `${surname.trim()} ${givenName.trim()}`,
      contactEmail: email.trim(),
      contactPhone: `${countryCode}${mobileNumber.trim().replace(/\s+/g, '')}`,
      specialRequest: specialReqs || undefined,
      idempotencyKey: stableIdempotencyKey,
      quoteId: serverQuote.id ? String(serverQuote.id) : serverQuote.quoteCode ? String(serverQuote.quoteCode) : undefined,
      quoteVersion: serverQuote.version ? Number(serverQuote.version) : undefined,
      priceHash: serverQuote.priceHash ? String(serverQuote.priceHash) : undefined,
      useWalletBalance: payWithWallet || undefined,
    };

    bookingApi
      .create(payload)
      .then((res: CheckoutApiResponse) => {
        const paymentUrl = res.data?.paymentUrl || res.paymentUrl;
        const holdExpiresAtRes = res.data?.holdExpiresAt || res.holdExpiresAt;
        if (paymentUrl) {
          if (typeof window !== 'undefined') {
            sessionStorage.removeItem('traveleke_pending_order');
            sessionStorage.removeItem('traveleke_checkout_idempotency_key');
            sessionStorage.removeItem('traveleke_checkout_idempotency_context');
            if (holdExpiresAtRes) {
              sessionStorage.setItem(
                'traveleke_order_cutoff',
                String(new Date(holdExpiresAtRes).getTime()),
              );
            }
            window.location.assign(paymentUrl);
          }
        } else {
          throw new Error('Không nhận được liên kết thanh toán từ cổng VNPay.');
        }
      })
      .catch((err: unknown) => {
        setIsSubmitting(false);
        const status = extractErrorStatus(err);
        const msg = extractErrorMessage(err, 'Có lỗi xảy ra trong quá trình khởi tạo thanh toán VNPay.');

        // Chặn tuyệt đối nếu đơn hàng tương ứng với phiên này đã được thanh toán hoàn tất!
        if (msg.includes('ORDER_ALREADY_PAID')) {
          if (typeof window !== 'undefined') {
            sessionStorage.removeItem('traveleke_pending_order');
            sessionStorage.removeItem('traveleke_checkout_idempotency_key');
            sessionStorage.removeItem('traveleke_checkout_idempotency_context');
          }
          toast.info('Đơn hàng đã thanh toán', msg);
          router.replace('/booking-history');
          return;
        }

        const isPromotionJustEnded = msg.includes('PROMOTION_JUST_ENDED');
        const isQuoteOrPriceConflict =
          isPromotionJustEnded ||
          msg.includes('PRICE_QUOTE_EXPIRED') ||
          msg.includes('PRICE_CHANGED') ||
          msg.includes('PROMO_BUDGET_EXHAUSTED') ||
          msg.includes('PRICE_QUOTE_PARAMETER_MISMATCH') ||
          msg.includes('QUOTE_OWNER_MISMATCH') ||
          msg.includes('HOLD_EXPIRED');

        if (status === 409 && isQuoteOrPriceConflict) {
          if (typeof window !== 'undefined') {
            sessionStorage.removeItem('traveleke_checkout_idempotency_key');
            sessionStorage.removeItem('traveleke_checkout_idempotency_context');
          }
          if (msg.includes('HOLD_EXPIRED')) {
            toast.warning('Phiên giữ phòng đã hết hạn', msg);
            router.push('/booking-history');
            return;
          }

          // Đồng bộ Next.js revalidateTag & làm mới dữ liệu khuyến mãi + báo giá hóa đơn ngay lập tức
          void promotionsApi.revalidateHotelPromotions(
            effectiveHotelId,
            isPromotionJustEnded ? 'PROMOTION_JUST_ENDED' : 'PRICE_QUOTE_REFRESHED',
          );
          router.refresh();

          Promise.all([
            promotionsApi
              .getPublicActiveCampaigns(effectiveHotelId)
              .catch(() => [] as Partial<PromotionCampaignItem>[]),
            promotionsApi
              .calculateQuote({
                roomId: effectiveRoomId,
                hotelId: effectiveHotelId,
                checkInAt: checkInDateObj.toISOString(),
                checkOutAt: checkOutDateObj.toISOString(),
                roomCount: effectiveQty,
                totalGuests: effectiveTotalGuests,
                adultsCount: effectiveAdults,
                childrenCount: effectiveChildren,
                selectedServices: selectedServicesPayload,
              })
              .catch(() => null),
          ]).then(([freshCamps, freshQuote]) => {
            setActiveCampaigns(Array.isArray(freshCamps) ? freshCamps : []);
            if (freshQuote) setServerQuote(freshQuote);
          });

          if (isPromotionJustEnded) {
            const cleanEndedMsg = msg.replace(/^PROMOTION_JUST_ENDED:\s*/i, '').trim();
            setExpiredPromoNotice(
              cleanEndedMsg ||
                'Chương trình giảm giá vừa kết thúc! Hệ thống đã tự động cập nhật lại tổng tiền hóa đơn mới nhất.',
            );
            if (typeof window !== 'undefined') {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
            toast.warning(
              'Chương trình giảm giá vừa kết thúc!',
              cleanEndedMsg ||
                'Chương trình giảm giá vừa kết thúc ngay khi tạo đơn. Vui lòng kiểm tra hóa đơn mới trước khi thanh toán.',
            );
            return;
          }

          toast.warning(
            'Đã cập nhật báo giá mới',
            msg ||
              'Báo giá hoặc chương trình khuyến mãi vừa thay đổi. Hệ thống đã tính lại hóa đơn mới nhất, vui lòng kiểm tra và bấm xác nhận lại.',
          );
          return;
        }

        if (status === 409) {
          toast.error(
            'Phòng vừa hết chỗ',
            msg ||
              'Loại phòng này vừa được khách khác đặt hết trong thời gian bạn chọn. Hệ thống sẽ đưa bạn quay lại trang khách sạn để chọn hạng phòng khác.',
          );
          if (typeof window !== 'undefined') {
            sessionStorage.removeItem('traveleke_pending_order');
            sessionStorage.removeItem('traveleke_order_cutoff');
          }
          router.push(`/hotels_home/${effectiveHotelId}`);
        } else {
          toast.error('Lỗi khởi tạo thanh toán', msg);
        }
      });
  };

  // Loading or unauthenticated redirect guard
  if (isCustomerLoading || !isCustomerAuthenticated || (bookingIdParam ? gateLoading : loadingDetails)) {
    return (
      <div className="luxury-site min-h-dvh bg-white flex flex-col">
        <HeaderCommon />
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
          <p className="text-xs font-medium text-[#1E4752]/70 mb-4">
            {!isCustomerLoading && !isCustomerAuthenticated
              ? 'Đang chuyển hướng tới trang đăng nhập khách hàng...'
              : 'Đang kiểm tra thông tin đơn đặt phòng & khuyến mãi...'}
          </p>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-5">
              <div className="h-44 rounded-2xl lux-shimmer" />
              <div className="h-56 rounded-2xl lux-shimmer" />
              <div className="h-48 rounded-2xl lux-shimmer" />
            </div>
            <div className="lg:col-span-5 space-y-5">
              <div className="h-64 rounded-2xl lux-shimmer" />
              <div className="h-52 rounded-2xl lux-shimmer" />
            </div>
          </div>
        </main>
        <FooterCommon />
      </div>
    );
  }

  // ============================================================================
  // CHẾ ĐỘ KIỂM TRA ĐƠN HÀNG ĐÃ TỒN TẠI (/process-order?bookingId=...)
  // Chặn tuyệt đối spam thanh toán lại đơn đã PAID; hỗ trợ quay lại đơn đang chờ hoặc hết hạn
  // ============================================================================
  if (bookingIdParam) {
    const isOrderPaid =
      Boolean(existingOrderGate?.isAlreadyPaid) ||
      existingOrderGate?.paymentStatus === 'PAID' ||
      ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW', 'CLOSED_NO_SHOW'].includes(
        existingOrderGate?.bookingStatus || '',
      );

    return (
      <div className="luxury-site min-h-screen bg-white font-sans antialiased text-[#1E4752] flex flex-col">
        <HeaderCommon />
        <main className="flex-1 flex items-center justify-center px-4 py-14">
          <div className="lux-fade-up max-w-xl w-full rounded-3xl border border-[#1E4752]/15 bg-white p-7 sm:p-9 shadow-[0_18px_45px_rgba(30,71,82,0.08)]">
            {gateError || !existingOrderGate ? (
              <div className="text-center">
                <div className="w-14 h-14 rounded-2xl bg-[#E8A700]/15 flex items-center justify-center mx-auto mb-4">
                  <ShieldAlert className="w-7 h-7 text-[#E8A700]" />
                </div>
                <h1 className="font-display text-xl font-bold text-[#1E4752] mb-2">
                  Không thể mở đơn đặt phòng này
                </h1>
                <p className="text-sm text-[#1E4752]/75 mb-6">
                  {gateError || 'Đơn đặt phòng không tồn tại hoặc không thuộc tài khoản của bạn.'}
                </p>
                <Link
                  href="/booking-history"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1E4752] px-6 py-3 text-sm font-bold text-white hover:bg-[#E8A700] hover:text-[#1E4752] transition"
                >
                  Về Lịch sử đơn hàng
                </Link>
              </div>
            ) : isOrderPaid ? (
              <div className="text-center">
                <div className="w-16 h-16 rounded-2xl bg-[#1E4752] text-[#E8A700] flex items-center justify-center mx-auto mb-4 shadow-md">
                  <Lock className="w-8 h-8" />
                </div>
                <span className="inline-block rounded-full bg-[#E8A700]/20 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[#1E4752] mb-2">
                  Đã khóa thanh toán lặp lại
                </span>
                <h1 className="font-display text-2xl font-bold text-[#1E4752] mb-2">
                  Đơn hàng {existingOrderGate.bookingCode} đã thanh toán hoàn tất
                </h1>
                <p className="text-sm text-[#1E4752]/80 leading-relaxed mb-5">
                  Hệ thống xác nhận đơn đặt phòng này <strong>đã chuyển tiền thanh toán thành công</strong>
                  {existingOrderGate.vnpTransactionNo ? ` (Mã GD VNPay: #${existingOrderGate.vnpTransactionNo})` : ''}.
                  Quý khách <strong>không được phép thanh toán thêm lần nữa</strong> trên đơn hàng này.
                </p>
                <div className="rounded-2xl border border-[#1E4752]/15 bg-[#1E4752]/4 p-4 text-left text-xs text-[#1E4752] leading-relaxed mb-6">
                  <p className="font-bold text-[#1E4752] mb-1">Quy trình phục vụ tiếp theo:</p>
                  <p>
                    Bộ phận Lễ tân khách sạn đang phân công nhân viên phụ trách để hỗ trợ thủ tục{' '}
                    <strong>Check-in / Check-out và bàn giao phòng</strong> cho quý khách khi tới ngày bắt đầu nhận phòng.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <Link
                    href="/booking-history"
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1E4752] px-6 py-3 text-sm font-bold text-white hover:bg-[#E8A700] hover:text-[#1E4752] transition"
                  >
                    Xem đơn hàng & Lễ tân phụ trách
                  </Link>
                  <Link
                    href="/home"
                    className="inline-flex items-center justify-center rounded-2xl border border-[#1E4752]/20 px-5 py-3 text-sm font-bold text-[#1E4752] hover:bg-[#1E4752]/5 transition"
                  >
                    Về trang chủ
                  </Link>
                </div>
              </div>
            ) : existingOrderGate.cancellationStatus === 'PENDING' &&
              existingOrderGate.bookingStatus !== 'CANCELLED' ? (
              <div className="text-center">
                <div className="w-14 h-14 rounded-2xl bg-[#E8A700]/20 text-[#1E4752] flex items-center justify-center mx-auto mb-4">
                  <Clock className="w-7 h-7" />
                </div>
                <span className="inline-block rounded-full bg-[#E8A700]/25 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[#1E4752] mb-2">
                  Chờ xác nhận hủy
                </span>
                <h1 className="font-display text-2xl font-bold text-[#1E4752] mb-2">
                  Đơn hàng {existingOrderGate.bookingCode} đang chờ lễ tân xác nhận hủy
                </h1>
                <p className="text-sm text-[#1E4752]/80 leading-relaxed mb-4">
                  Quý khách đã gửi yêu cầu hủy đơn đặt phòng này. Trong thời gian chờ nhân viên lễ tân khách sạn phản hồi xác nhận hủy đơn, cổng thanh toán tạm khóa để tránh thanh toán nhầm.
                </p>
                {existingOrderGate.cancellationReason && (
                  <div className="rounded-2xl border border-[#1E4752]/15 bg-[#1E4752]/4 p-4 text-left text-xs text-[#1E4752] leading-relaxed mb-6">
                    <span className="font-bold">Lý do hủy đã gửi:</span>{' '}
                    <span>{existingOrderGate.cancellationReason}</span>
                  </div>
                )}
                <Link
                  href="/booking-history"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1E4752] px-6 py-3 text-sm font-bold text-white hover:bg-[#E8A700] hover:text-[#1E4752] transition"
                >
                  Theo dõi trạng thái tại Đơn hàng của tôi
                </Link>
              </div>
            ) : existingOrderGate.bookingStatus === 'CANCELLED' ? (
              <div className="text-center">
                <div className="w-14 h-14 rounded-2xl bg-[#1E4752]/10 text-[#1E4752] flex items-center justify-center mx-auto mb-4">
                  <AlertTriangle className="w-7 h-7 text-[#E8A700]" />
                </div>
                <span className="inline-block rounded-full bg-[#1E4752]/10 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[#1E4752] mb-2">
                  Đã hủy bỏ
                </span>
                <h1 className="font-display text-2xl font-bold text-[#1E4752] mb-2">
                  Đơn đặt phòng {existingOrderGate.bookingCode} đã được hủy bỏ
                </h1>
                <p className="text-sm text-[#1E4752]/75 leading-relaxed mb-6">
                  Hóa đơn đặt phòng này đã được xác nhận hủy bỏ và hoàn trả phòng trống cùng dịch vụ đi kèm. Quý khách có thể kiểm tra thông tin đối chiếu tại mục Đơn hàng của tôi hoặc đặt đơn mới.
                </p>
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <Link
                    href="/booking-history"
                    className="inline-flex items-center justify-center rounded-2xl bg-[#1E4752] px-6 py-3 text-sm font-bold text-white hover:bg-[#E8A700] hover:text-[#1E4752] transition"
                  >
                    Xem đối chiếu tại Đơn hàng của tôi
                  </Link>
                  <Link
                    href="/hotels_home"
                    className="inline-flex items-center justify-center rounded-2xl border border-[#1E4752]/20 px-5 py-3 text-sm font-bold text-[#1E4752] hover:bg-[#1E4752]/5 transition"
                  >
                    Đặt phòng mới
                  </Link>
                </div>
              </div>
            ) : existingOrderGate.canResumePayment ? (
              <div className="text-center">
                <div className="w-14 h-14 rounded-2xl bg-[#E8A700]/20 text-[#1E4752] flex items-center justify-center mx-auto mb-4">
                  <Clock className="w-7 h-7" />
                </div>
                <h1 className="font-display text-2xl font-bold text-[#1E4752] mb-2">
                  Tiếp tục thanh toán đơn {existingOrderGate.bookingCode}
                </h1>
                <p className="text-sm text-[#1E4752]/75 leading-relaxed mb-4">
                  Đơn đặt phòng của quý khách đang được giữ chỗ và chờ hoàn tất chuyển khoản. Thời gian còn lại của phiên thanh toán hiện tại:
                </p>
                <div className="inline-block font-mono tabular-nums text-2xl font-extrabold text-[#1E4752] bg-[#E8A700]/15 px-5 py-2 rounded-2xl border border-[#E8A700]/45 mb-5">
                  {timerDisplay}
                </div>
                <div className="rounded-2xl bg-[#1E4752]/4 border border-[#1E4752]/15 p-4 mb-6 space-y-2 text-sm">
                  <ExistingOrderWalletRow gate={existingOrderGate} />
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#1E4752]/80">Tổng tiền cần thanh toán:</span>
                    <strong className="font-display text-lg font-extrabold text-[#1E4752] tabular-nums">
                      {Number(
                        existingOrderGate.gatewayAmount ?? existingOrderGate.estimatedTotal,
                      ).toLocaleString('vi-VN')} VND
                    </strong>
                  </div>
                </div>
                <div className="flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={handleResumeOrRetryExistingOrder}
                    disabled={resumingExistingOrder}
                    className="lux-press w-full rounded-2xl bg-[#1E4752] hover:bg-[#E8A700] hover:text-[#1E4752] py-3.5 px-6 text-sm font-extrabold text-white transition cursor-pointer disabled:opacity-60"
                  >
                    {resumingExistingOrder ? 'Đang kết nối cổng VNPay...' : 'Tiếp tục hoàn tất thanh toán ngay'}
                  </button>
                  <Link
                    href="/booking-history"
                    className="inline-flex items-center justify-center rounded-2xl border border-[#1E4752]/20 py-3 px-5 text-xs sm:text-sm font-bold text-[#1E4752] hover:bg-[#1E4752]/5 transition"
                  >
                    Về Đơn hàng của tôi (hoặc Hủy đơn đặt nhầm)
                  </Link>
                </div>
              </div>
            ) : existingOrderGate.canRetryExpiredPayment ? (
              <div className="text-center">
                <div className="w-14 h-14 rounded-2xl bg-[#1E4752]/10 text-[#1E4752] flex items-center justify-center mx-auto mb-4">
                  <RotateCcw className="w-7 h-7 text-[#E8A700]" />
                </div>
                <span className="inline-block rounded-full bg-[#1E4752]/10 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#1E4752] mb-2">
                  Đã hết hạn thanh toán (20 phút)
                </span>
                <h1 className="font-display text-2xl font-bold text-[#1E4752] mb-2">
                  Thanh toán lại cho đơn {existingOrderGate.bookingCode}
                </h1>
                <p className="text-sm text-[#1E4752]/75 leading-relaxed mb-4">
                  Phiên giữ hạn thanh toán 20 phút trước đó đã hết hạn. Quý khách có thể bấm <strong>Thanh toán lại</strong> bên dưới để mở lượt thanh toán VNPay 20 phút mới cho phòng và các dịch vụ trả phí đi kèm (nếu có).
                </p>

                {existingOrderGate.retryPricing?.hasAuthoritativeLines && (
                  <div className="rounded-2xl border border-[#1E4752]/15 bg-[#1E4752]/[0.03] p-4 mb-5 text-left text-xs space-y-2 tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-[#1E4752]/75">Tiền phòng ban đầu khi đặt:</span>
                      <span className="font-bold text-[#1E4752]">
                        {existingOrderGate.retryPricing.roomBaseTotal.toLocaleString('vi-VN')} ₫
                      </span>
                    </div>

                    {existingOrderGate.retryPricing.paidServiceLines.length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-[#1E4752]/10">
                        <span className="text-[#1E4752]/75 block font-semibold">
                          Dịch vụ trả phí mua kèm trong hóa đơn:
                        </span>
                        {existingOrderGate.retryPricing.paidServiceLines.map((sl) => (
                          <div key={String(sl.snapshotId)} className="flex justify-between pl-2">
                            <span>
                              • {sl.serviceName} × {sl.quantity} {sl.unit}
                            </span>
                            <span className="font-semibold">
                              {sl.baseGrossAmount.toLocaleString('vi-VN')} ₫
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Chỉ hiển thị ưu đãi nếu chương trình giảm giá hiện VẪN CÒN hiệu lực; nếu đã hết hiệu lực thì ẩn hoàn toàn! */}
                    {existingOrderGate.retryPricing.discountTotal > 0 &&
                      existingOrderGate.retryPricing.activeCampaigns.length > 0 && (
                        <div className="pt-1.5 border-t border-[#1E4752]/10 space-y-1 text-emerald-700 font-bold">
                          {existingOrderGate.retryPricing.activeCampaigns.map((ac) => (
                            <div key={ac.campaignId} className="flex justify-between">
                              <span>Ưu đãi đang áp dụng ({ac.name || ac.code}):</span>
                              <span>-{ac.discountAmount.toLocaleString('vi-VN')} ₫</span>
                            </div>
                          ))}
                        </div>
                      )}

                    <ExistingOrderWalletRow gate={existingOrderGate} />

                    <div className="pt-2 border-t border-[#1E4752]/15 flex items-center justify-between text-sm">
                      <span className="font-bold text-[#1E4752]">
                        Tổng thanh toán lại (VNPay 20 phút):
                      </span>
                      <strong className="text-base font-extrabold text-[#1E4752]">
                        {(
                          existingOrderGate.gatewayAmount ??
                          existingOrderGate.retryPricing.payableTotal
                        ).toLocaleString('vi-VN')} ₫
                      </strong>
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={handleResumeOrRetryExistingOrder}
                    disabled={resumingExistingOrder}
                    className="lux-press flex-1 rounded-2xl bg-[#E8A700] hover:bg-[#E8A700]/90 py-3.5 px-6 text-sm font-extrabold text-[#1E4752] transition cursor-pointer disabled:opacity-60"
                  >
                    {resumingExistingOrder ? 'Đang mở lượt thanh toán 20 phút mới...' : 'Thanh toán lại đơn hàng này'}
                  </button>
                  <Link
                    href="/booking-history"
                    className="inline-flex items-center justify-center rounded-2xl border border-[#1E4752]/20 px-5 py-3.5 text-sm font-bold text-[#1E4752] hover:bg-[#1E4752]/5 transition"
                  >
                    Về danh sách / Hủy đơn
                  </Link>
                </div>
              </div>
            ) : (
              <div className="text-center">
                <h1 className="font-display text-xl font-bold text-[#1E4752] mb-2">
                  Đơn đặt phòng {existingOrderGate.bookingCode} không thể thanh toán
                </h1>
                <p className="text-sm text-[#1E4752]/75 mb-6">
                  Trạng thái hiện tại của đơn ({existingOrderGate.bookingStatus}) không cho phép mở cổng thanh toán.
                </p>
                <Link
                  href="/booking-history"
                  className="inline-flex items-center justify-center rounded-2xl bg-[#1E4752] px-6 py-3 text-sm font-bold text-white"
                >
                  Về Lịch sử đặt phòng
                </Link>
              </div>
            )}
          </div>
        </main>
        <FooterCommon />
      </div>
    );
  }

  // ============================================================================
  // CHẶN NẾU KHÁCH CHƯA CHỌN ĐẦY ĐỦ KHÁCH SẠN & LOẠI PHÒNG HỢP LỆ
  // ============================================================================
  if (selectionInvalidReason || !bookingData?.hotelId || !bookingData?.roomId) {
    return (
      <div className="luxury-site min-h-screen bg-white font-sans antialiased text-[#1E4752] flex flex-col">
        <HeaderCommon />
        <main className="flex-1 flex items-center justify-center px-4 py-16">
          <div className="lux-fade-up max-w-lg w-full rounded-3xl border border-[#1E4752]/15 bg-white p-8 text-center shadow-[0_18px_45px_rgba(30,71,82,0.08)]">
            <div className="w-14 h-14 rounded-2xl bg-[#E8A700]/15 flex items-center justify-center mx-auto mb-4">
              <Building2 className="w-7 h-7 text-[#E8A700]" />
            </div>
            <h1 className="font-display text-xl font-bold text-[#1E4752] mb-2">
              Vui lòng chọn Khách sạn & Loại phòng trước khi thanh toán
            </h1>
            <p className="text-sm text-[#1E4752]/75 leading-relaxed mb-6">
              {selectionInvalidReason ||
                'Để vào trang thanh toán, quý khách cần đăng nhập và chọn cụ thể một loại phòng thuộc khách sạn muốn lưu trú.'}
            </p>
            <Link
              href={hotelIdParam ? `/hotels_home/${encodeURIComponent(hotelIdParam)}` : '/hotels_home'}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1E4752] hover:bg-[#E8A700] hover:text-[#1E4752] px-6 py-3.5 text-sm font-bold text-white transition"
            >
              <span>{hotelIdParam ? 'Chọn loại phòng tại khách sạn' : 'Khám phá khách sạn & chọn phòng'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </main>
        <FooterCommon />
      </div>
    );
  }

  // Filter active promotions into clear categories for customer visibility
  const roomPromotions = activeCampaigns.filter(
    (c) => !c.chargeComponentType || c.chargeComponentType === 'ROOM_NIGHT' || c.chargeComponentType === 'PACKAGE_COMPONENT',
  );
  const servicePromotions = activeCampaigns.filter((c) => c.chargeComponentType === 'SERVICE_ITEM');
  const renderPromotionPeriod = (camp: Partial<PromotionCampaignItem>) => (
    <span className="block text-[11px] text-[#1E4752]/75 mt-0.5 tabular-nums">
      Áp dụng cho đêm ở: {formatCampaignStayPeriod(camp)}
      {countStayNightsInCampaign(camp, checkInDateObj, checkOutDateObj) === 0 && (
        <strong className="block text-[#1E4752]">Kỳ ở của bạn không có đêm nào trong đợt này.</strong>
      )}
    </span>
  );

  return (
    <div className="luxury-site min-h-screen bg-white font-sans antialiased text-[#1E4752] selection:bg-[#E8A700]/25">
      <HeaderCommon />

      <main className="lux-fade-up max-w-6xl mx-auto px-4 sm:px-6 py-6 lg:py-8">
        {expiredPromoNotice && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border-2 border-[#E8A700] bg-[#E8A700]/12 p-4 sm:p-5 text-[#1E4752] shadow-xs flex items-start justify-between gap-3"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#E8A700] shrink-0 mt-0.5" />
              <div>
                <p className="font-display text-sm sm:text-base font-extrabold text-[#1E4752]">
                  Thông báo: Chương trình giảm giá vừa kết thúc!
                </p>
                <p className="text-xs sm:text-sm text-[#1E4752]/85 mt-1 leading-relaxed">
                  {expiredPromoNotice}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setExpiredPromoNotice(null)}
              className="text-xs font-bold underline text-[#1E4752] shrink-0 cursor-pointer"
            >
              Đã hiểu
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* ========================================================= */}
          {/* LEFT COLUMN: Room & Guest Composition, Add-ons, Guest Info */}
          {/* ========================================================= */}
          <div className="lg:col-span-7 space-y-6">
            {/* 0. Room Quantity, Adults & Children Verification Card */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-[0_12px_32px_-12px_rgba(30,71,82,0.08)] border border-[#1E4752]/15">
              <div className="flex items-center gap-3 mb-1">
                <Users className="w-5 h-5 text-[#E8A700] stroke-[2.2]" />
                <h2 className="font-display text-base sm:text-lg font-bold text-[#1E4752]">
                  Kiểm Tra Loại Phòng, Số Người & Trẻ Em Đi Kèm
                </h2>
              </div>
              <p className="text-xs text-[#1E4752]/70 ml-8 mb-4">
                Sức chứa tiêu chuẩn mỗi phòng <strong>{bookingData.roomName}</strong>: tối đa{' '}
                <strong>{maxGuestsPerRoom} người</strong>, trong đó tối đa {maxAdultsPerRoom} người lớn
                {maxChildrenPerRoom > 0 ? ` và ${maxChildrenPerRoom} trẻ em` : ''}. Trẻ dưới{' '}
                {CHILD_UNDER_AGE} tuổi ở cùng bố mẹ; từ {CHILD_UNDER_AGE} tuổi tính như người lớn.
              </p>

              <div className="bg-[#1E4752]/4 border border-[#1E4752]/15 rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  {/* Số lượng phòng */}
                  <div className="bg-white rounded-xl p-3 border border-[#1E4752]/15 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-[#1E4752] block">Số phòng</span>
                      <span className="text-[11px] text-[#1E4752]/65">Còn {bookingData.availableRooms || 1} phòng</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setRoomCountInput(Math.max(1, effectiveQty - 1))}
                        disabled={effectiveQty <= 1}
                        className="w-7 h-7 rounded-lg border border-[#1E4752]/20 flex items-center justify-center text-[#1E4752] disabled:opacity-35 hover:bg-[#1E4752]/5 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-extrabold tabular-nums">{effectiveQty}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setRoomCountInput(
                            Math.min(Math.max(1, Number(bookingData.availableRooms || 10)), effectiveQty + 1),
                          )
                        }
                        disabled={effectiveQty >= Math.max(1, Number(bookingData.availableRooms || 10))}
                        className="w-7 h-7 rounded-lg border border-[#1E4752]/20 flex items-center justify-center text-[#1E4752] disabled:opacity-35 hover:bg-[#1E4752]/5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Số người lớn */}
                  <div className="bg-white rounded-xl p-3 border border-[#1E4752]/15 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-[#1E4752] block">Người lớn</span>
                      <span className="text-[11px] text-[#1E4752]/65">Tối đa {maxAdultsTotal} người</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAdultsInput(Math.max(1, effectiveAdults - 1))}
                        disabled={effectiveAdults <= 1}
                        className="w-7 h-7 rounded-lg border border-[#1E4752]/20 flex items-center justify-center text-[#1E4752] disabled:opacity-35 hover:bg-[#1E4752]/5 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-extrabold tabular-nums">{effectiveAdults}</span>
                      <button
                        type="button"
                        onClick={() => setAdultsInput(effectiveAdults + 1)}
                        disabled={
                          effectiveAdults >= maxAdultsTotal ||
                          effectiveTotalGuests >= maxGuestsPerRoom * effectiveQty
                        }
                        className="w-7 h-7 rounded-lg border border-[#1E4752]/20 flex items-center justify-center text-[#1E4752] disabled:opacity-35 hover:bg-[#1E4752]/5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Trẻ em đi kèm */}
                  <div className="bg-white rounded-xl p-3 border border-[#1E4752]/15 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-[#1E4752] flex items-center gap-1">
                        <Baby className="w-3.5 h-3.5 text-[#E8A700]" />
                        Trẻ dưới {CHILD_UNDER_AGE} tuổi
                      </span>
                      <span className="text-[11px] text-[#1E4752]/65">
                        {hasChildrenToggle ? 'Có trẻ em đi kèm' : 'Không có trẻ em'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const next = Math.max(0, effectiveChildren - 1);
                          setChildrenCount(next);
                          setHasChildrenToggle(next > 0);
                        }}
                        disabled={effectiveChildren <= 0}
                        className="w-7 h-7 rounded-lg border border-[#1E4752]/20 flex items-center justify-center text-[#1E4752] disabled:opacity-35 hover:bg-[#1E4752]/5 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-extrabold tabular-nums">{effectiveChildren}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = effectiveChildren + 1;
                          setHasChildrenToggle(true);
                          setChildrenCount(next);
                        }}
                        disabled={effectiveAdults + effectiveChildren >= maxCombinedCapacity}
                        className="w-7 h-7 rounded-lg border border-[#1E4752]/20 flex items-center justify-center text-[#1E4752] disabled:opacity-35 hover:bg-[#1E4752]/5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {capacityError && (
                  <div className="rounded-xl bg-[#E8A700]/15 border border-[#E8A700]/50 p-3 text-xs font-bold text-[#1E4752] flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{capacityError}</span>
                  </div>
                )}
              </div>
            </div>

            {/* 0.5 Accompanying Services & Active Hotel Promotions Card */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-[0_12px_32px_-12px_rgba(30,71,82,0.08)] border border-[#1E4752]/15">
              <div className="flex items-center gap-3 mb-1">
                <Sparkles className="w-5 h-5 text-[#E8A700] stroke-[2.2]" />
                <h2 className="font-display text-base sm:text-lg font-bold text-[#1E4752]">
                  Dịch Vụ Đi Kèm & Chương Trình Giảm Giá Khách Sạn
                </h2>
              </div>
              <p className="text-xs text-[#1E4752]/70 ml-8 mb-4">
                Mọi dịch vụ chọn thêm và chương trình giảm giá phòng/dịch vụ của khách sạn đều được tự động tính lại vào tổng tiền hóa đơn trước khi thanh toán.
              </p>

              {/* Active Hotel & Service Promotions Banner */}
              {activeCampaigns.length > 0 && (
                <div className="mb-4 rounded-2xl bg-[#E8A700]/10 border border-[#E8A700]/35 p-3.5 space-y-2">
                  <div className="text-xs font-extrabold text-[#1E4752] flex items-center gap-1.5">
                    <Tag className="w-4 h-4 text-[#E8A700]" />
                    <span>Chương trình ưu đãi đang mở tại {bookingData.hotelName}:</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {roomPromotions.map((camp) => (
                      <div
                        key={String(camp.id)}
                        className="rounded-xl bg-white/90 border border-[#1E4752]/12 px-3 py-2 text-xs"
                      >
                        <span className="inline-block rounded-md bg-[#1E4752] text-white text-[10px] font-bold px-1.5 py-0.5 mr-1.5">
                          Ưu đãi phòng
                        </span>
                        <strong className="text-[#1E4752]">{camp.name}</strong>
                        <span className="block text-[11px] text-[#1E4752]/75 mt-0.5">
                          {camp.discountType === 'PERCENT'
                            ? `Giảm ${camp.discountValue}% giá phòng`
                            : camp.benefitKind === 'SERVICE_BENEFIT_CREDIT'
                              ? `Tặng ${Number(camp.discountValue || 0).toLocaleString('vi-VN')}đ tín dụng dịch vụ`
                              : camp.benefitKind === 'INCLUDED_QUOTA'
                                ? 'Tặng gói suất dịch vụ miễn phí'
                                : `Giảm ${Number(camp.discountValue || 0).toLocaleString('vi-VN')}đ / đêm`}
                        </span>
                        {renderPromotionPeriod(camp)}
                      </div>
                    ))}
                    {servicePromotions.map((camp) => (
                      <div
                        key={String(camp.id)}
                        className="rounded-xl bg-white/90 border border-[#E8A700]/40 px-3 py-2 text-xs"
                      >
                        <span className="inline-block rounded-md bg-[#E8A700] text-[#1E4752] text-[10px] font-extrabold px-1.5 py-0.5 mr-1.5">
                          Giảm giá dịch vụ
                        </span>
                        <strong className="text-[#1E4752]">{camp.name}</strong>
                        <span className="block text-[11px] text-[#1E4752]/75 mt-0.5">
                          {camp.discountType === 'PERCENT'
                            ? `Giảm ${camp.discountValue}% phí dịch vụ đi kèm`
                            : `Giảm ${Number(camp.discountValue || 0).toLocaleString('vi-VN')}đ / suất dịch vụ`}
                        </span>
                        {renderPromotionPeriod(camp)}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Error loading room services -> fail-closed & allow retry */}
              {roomServicesLoadError && (
                <div className="mb-4 rounded-2xl border border-[#E8A700] bg-[#E8A700]/15 p-3.5 text-xs text-[#1E4752] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{roomServicesLoadError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRoomServicesReloadTick((t) => t + 1)}
                    className="px-3 py-1.5 rounded-xl bg-[#1E4752] text-white font-bold text-xs cursor-pointer"
                  >
                    Thử tải lại
                  </button>
                </div>
              )}

              {/* Complimentary / Included Room Services */}
              {complimentaryServices.length > 0 && (
                <div className="mb-4">
                  <p className="text-xs font-bold text-[#1E4752] mb-2">
                    Quyền lợi miễn phí đã bao gồm trong giá phòng ({complimentaryServices.length} quyền lợi):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {complimentaryServices.map((svc) => {
                      const mode = svc.offerMode || 'INCLUDED_ALL';
                      const isQuota = mode === 'INCLUDED_QUOTA' && svc.includedQuantity;
                      const cycleText = svc.quotaCycle === 'PER_STAY' ? 'phòng/kỳ ở' : 'phòng/đêm';
                      return (
                        <span
                          key={svc.id}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold text-[#1E4752] ${
                            mode === 'GLOBAL_INCLUDED'
                              ? 'bg-[#1E4752]/5 border-[#1E4752]/15'
                              : 'bg-[#E8A700]/16 border-[#E8A700]/45 font-bold'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#E8A700] shrink-0" />
                          <span>
                            {svc.name}
                            {isQuota
                              ? ` · Đã gồm ${svc.includedQuantity} ${svc.unit}/${cycleText}`
                              : mode === 'GLOBAL_INCLUDED'
                                ? ' · Miễn phí chung'
                                : ' · Đặc quyền hạng phòng'}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Paid Add-on & Quota Overage Services Selector */}
              {selectablePaidServices.length > 0 ? (
                <div className="space-y-2.5">
                  <p className="text-xs font-bold text-[#1E4752]">
                    Chọn tổng số suất sử dụng hoặc mua thêm dịch vụ cho hạng phòng này:
                  </p>
                  <div className="space-y-2.5">
                    {selectablePaidServices.map((svc) => {
                      const sid = String(svc.serviceId ?? svc.id);
                      const unitPrice = Number(svc.effectiveUnitPrice ?? svc.basePrice ?? 0);
                      const includedPerRoom = getIncludedUnitsPerRoomForStay(svc, effectiveNights);
                      const isQuotaMode = svc.offerMode === 'INCLUDED_QUOTA' && includedPerRoom > 0;
                      const roomQuantities = getRoomQuantitiesForService(svc);
                      const maxExtraPerRoom =
                        svc.maxQuantity && Number(svc.maxQuantity) > 0
                          ? Number(svc.maxQuantity) * (svc.quotaCycle === 'PER_NIGHT' ? effectiveNights : 1)
                          : 20;
                      const maxDesiredPerRoom = includedPerRoom + maxExtraPerRoom;

                      const totalIncluded = includedPerRoom * effectiveQty;
                      const totalDesired = roomQuantities.reduce((a, b) => a + b, 0);
                      const totalPayableExtra = roomQuantities.reduce(
                        (sum, q) => sum + Math.max(0, q - includedPerRoom),
                        0,
                      );
                      const totalUnusedIncluded = roomQuantities.reduce(
                        (sum, q) => sum + Math.max(0, includedPerRoom - q),
                        0,
                      );
                      const quotedLine = serverQuote?.serviceLines?.find((l) => l.serviceId === sid);

                      return (
                        <div
                          key={svc.id}
                          className={`rounded-2xl border p-3.5 space-y-2.5 transition ${
                            totalPayableExtra > 0
                              ? 'border-[#E8A700] bg-[#E8A700]/8'
                              : 'border-[#1E4752]/15 bg-[#1E4752]/2'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs sm:text-sm font-bold text-[#1E4752]">
                                  {svc.name}
                                </span>
                                {svc.category?.name && (
                                  <span className="rounded-md bg-[#1E4752]/8 px-2 py-0.5 text-[10px] font-semibold text-[#1E4752]/75">
                                    {svc.category.name}
                                  </span>
                                )}
                                {isQuotaMode && (
                                  <span className="rounded-md bg-[#1E4752] px-2 py-0.5 text-[10px] font-bold text-white">
                                    Đã gồm {includedPerRoom} {svc.unit}/phòng ({totalIncluded} {svc.unit} miễn phí)
                                  </span>
                                )}
                                {quotedLine && quotedLine.discountAmount > 0 && (
                                  <span className="rounded-md bg-[#E8A700] px-2 py-0.5 text-[10px] font-extrabold text-[#1E4752]">
                                    Đã giảm {quotedLine.discountAmount.toLocaleString('vi-VN')}đ trên phần mua thêm
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#1E4752]/75 mt-1 tabular-nums">
                                {isQuotaMode ? (
                                  <>
                                    Giá mua vượt định mức:{' '}
                                    <strong>{unitPrice.toLocaleString('vi-VN')} VND</strong> / {svc.unit || 'lần'}
                                    {' · '}
                                    <span>
                                      Tổng chọn: <strong>{totalDesired}</strong> · Tính phí mua thêm:{' '}
                                      <strong>{totalPayableExtra} {svc.unit}</strong>
                                      {totalUnusedIncluded > 0
                                        ? ` (Còn ${totalUnusedIncluded} ${svc.unit} miễn phí chưa dùng)`
                                        : ''}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    Đơn giá bán thêm:{' '}
                                    <strong>{unitPrice.toLocaleString('vi-VN')} VND</strong> / {svc.unit || 'lần'}
                                  </>
                                )}
                              </p>
                            </div>

                            {/* Single-room inline stepper */}
                            {effectiveQty === 1 && (
                              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateRoomDesiredQuantity(svc, 0, maxDesiredPerRoom, -1)
                                  }
                                  disabled={roomQuantities[0] <= 0}
                                  className="w-8 h-8 rounded-xl border border-[#1E4752]/20 bg-white flex items-center justify-center text-[#1E4752] disabled:opacity-35 hover:bg-[#1E4752]/5 cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="w-8 text-center text-sm font-extrabold tabular-nums">
                                  {roomQuantities[0]}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateRoomDesiredQuantity(svc, 0, maxDesiredPerRoom, 1)
                                  }
                                  disabled={roomQuantities[0] >= maxDesiredPerRoom}
                                  className="w-8 h-8 rounded-xl border border-[#1E4752]/20 bg-white flex items-center justify-center text-[#1E4752] disabled:opacity-35 hover:bg-[#1E4752]/5 cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Multi-room per-room steppers (Chống gộp/bù chéo định mức giữa các phòng — GH03) */}
                          {effectiveQty > 1 && (
                            <div className="pt-2 border-t border-[#1E4752]/10 grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {roomQuantities.map((rq, rIdx) => {
                                const rExtra = Math.max(0, rq - includedPerRoom);
                                const rUnused = Math.max(0, includedPerRoom - rq);
                                return (
                                  <div
                                    key={`${sid}-r-${rIdx}`}
                                    className="flex items-center justify-between gap-2 rounded-xl bg-white/90 border border-[#1E4752]/12 px-3 py-2 text-xs"
                                  >
                                    <div className="tabular-nums">
                                      <span className="font-bold text-[#1E4752] block">
                                        Phòng {rIdx + 1}
                                      </span>
                                      <span className="text-[11px] text-[#1E4752]/70">
                                        {isQuotaMode
                                          ? rExtra > 0
                                            ? `Đã gồm ${includedPerRoom} · Mua thêm ${rExtra}`
                                            : `Đã gồm ${includedPerRoom}${rUnused > 0 ? ` (dư ${rUnused})` : ''}`
                                          : rq > 0
                                            ? `Mua thêm ${rq} ${svc.unit}`
                                            : 'Chưa chọn'}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateRoomDesiredQuantity(svc, rIdx, maxDesiredPerRoom, -1)
                                        }
                                        disabled={rq <= 0}
                                        className="w-7 h-7 rounded-lg border border-[#1E4752]/20 bg-white flex items-center justify-center text-[#1E4752] disabled:opacity-35 hover:bg-[#1E4752]/5 cursor-pointer"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="w-6 text-center text-xs font-extrabold tabular-nums">
                                        {rq}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateRoomDesiredQuantity(svc, rIdx, maxDesiredPerRoom, 1)
                                        }
                                        disabled={rq >= maxDesiredPerRoom}
                                        className="w-7 h-7 rounded-lg border border-[#1E4752]/20 bg-white flex items-center justify-center text-[#1E4752] disabled:opacity-35 hover:bg-[#1E4752]/5 cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                !roomServicesLoadError && (
                  <p className="text-xs text-[#1E4752]/65 italic">
                    Hạng phòng này đã bao gồm trọn gói các quyền lợi theo tiêu chuẩn và không mở bán thêm mục phụ phí.
                  </p>
                )
              )}
            </div>

            {/* 1. Guest Detail Card */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-[0_12px_32px_-12px_rgba(30,71,82,0.08)] border border-[#1E4752]/15">
              <div className="flex items-center gap-3 mb-1">
                <User className="w-5 h-5 text-[#E8A700] stroke-[2.2]" />
                <h2 className="font-display text-base sm:text-lg font-bold text-[#1E4752]">
                  Thông Tin Khách Lưu Trú
                </h2>
              </div>
              <p className="text-xs text-[#1E4752]/70 ml-8 mb-4">
                Điền chính xác thông tin như trên CCCD/Hộ chiếu để lễ tân đối soát khi nhận phòng
              </p>

              <div className="bg-[#1E4752]/4 border border-[#1E4752]/15 rounded-2xl p-4 sm:p-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#1E4752] mb-1.5">
                      Họ của khách (vd: NGUYEN)<span className="text-[#E8A700]">*</span>
                    </label>
                    <input
                      type="text"
                      value={surname}
                      onChange={(e) => {
                        setSurnameOverride(e.target.value);
                        if (errors.surname) setErrors((prev) => ({ ...prev, surname: '' }));
                      }}
                      className={`w-full px-3.5 py-2.5 bg-white border ${
                        errors.surname ? 'border-[#E8A700] ring-2 ring-[#E8A700]/40' : 'border-[#1E4752]/20 focus:border-[#1E4752]'
                      } rounded-xl text-sm font-medium text-[#1E4752] placeholder-[#1E4752]/40 focus:outline-none focus:ring-2 focus:ring-[#E8A700]/45 transition-all`}
                      placeholder="NGUYEN"
                    />
                    <span className="block text-xs-plus text-[#1E4752]/60 mt-1">
                      (Không bao gồm danh xưng và dấu câu)
                    </span>
                    {errors.surname && (
                      <span className="text-xs text-[#1E4752] font-bold mt-1 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{errors.surname}</span>
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#1E4752] mb-1.5">
                      Tên đệm & Tên (vd: VAN ANH)<span className="text-[#1E4752]">*</span>
                    </label>
                    <input
                      type="text"
                      value={givenName}
                      onChange={(e) => {
                        setGivenNameOverride(e.target.value);
                        if (errors.givenName) setErrors((prev) => ({ ...prev, givenName: '' }));
                      }}
                      className={`w-full px-3.5 py-2.5 bg-white border ${
                        errors.givenName ? 'border-[#E8A700] ring-2 ring-[#E8A700]/40' : 'border-[#1E4752]/20 focus:border-[#1E4752]'
                      } rounded-xl text-sm font-medium text-[#1E4752] placeholder-[#1E4752]/40 focus:outline-none focus:ring-2 focus:ring-[#E8A700]/45 transition-all`}
                      placeholder="VAN ANH"
                    />
                    <span className="block text-xs-plus text-[#1E4752]/60 mt-1">
                      (Như trên Căn cước công dân hoặc Hộ chiếu)
                    </span>
                    {errors.givenName && (
                      <span className="text-xs text-[#1E4752] font-bold mt-1 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{errors.givenName}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Booking Contact Card */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-[0_12px_32px_-12px_rgba(30,71,82,0.08)] border border-[#1E4752]/15">
              <div className="flex items-center gap-3 mb-1">
                <Mail className="w-5 h-5 text-[#E8A700] stroke-[2.2]" />
                <h2 className="font-display text-base sm:text-lg font-bold text-[#1E4752]">
                  Thông Tin Người Liên Hệ Đặt Chỗ
                </h2>
              </div>
              <p className="text-xs text-[#1E4752]/70 ml-8 mb-4">
                Thông tin này sẽ được dùng để gửi phiếu xác nhận đặt phòng (Voucher) và hóa đơn điện tử
              </p>

              <div className="bg-[#1E4752]/4 border border-[#1E4752]/15 rounded-2xl p-4 sm:p-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
                  <div className="min-w-0">
                    <label className="block text-xs font-bold text-[#1E4752] mb-1.5">
                      Email nhận xác nhận<span className="text-[#E8A700]">*</span>
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmailOverride(e.target.value);
                        if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                      }}
                      placeholder="you@gmail.com"
                      className={`w-full px-3.5 py-2.5 bg-white border ${
                        errors.email ? 'border-[#E8A700] ring-2 ring-[#E8A700]/40' : 'border-[#1E4752]/20 focus:border-[#1E4752]'
                      } rounded-xl text-sm font-medium text-[#1E4752] placeholder-[#1E4752]/40 focus:outline-none focus:ring-2 focus:ring-[#E8A700]/45 transition-all`}
                    />
                    {errors.email && (
                      <span className="text-xs text-[#1E4752] font-bold mt-1 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{errors.email}</span>
                      </span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <label className="block text-xs font-bold text-[#1E4752] mb-1.5">
                      Số điện thoại liên hệ<span className="text-[#1E4752]">*</span>
                    </label>
                    <div className="flex items-center gap-2 min-w-0 w-full">
                      <div className="relative w-24 shrink-0">
                        <select
                          value={countryCode}
                          onChange={(e) => setCountryCode(e.target.value)}
                          className="w-full appearance-none px-3 py-2.5 bg-white border border-[#1E4752]/20 rounded-xl text-sm font-semibold text-[#1E4752] focus:outline-none focus:border-[#1E4752] focus:ring-2 focus:ring-[#E8A700]/45 cursor-pointer"
                        >
                          <option value="+84">+84 (VN)</option>
                          <option value="+1">+1 (US)</option>
                          <option value="+65">+65 (SG)</option>
                          <option value="+66">+66 (TH)</option>
                          <option value="+81">+81 (JP)</option>
                          <option value="+82">+82 (KR)</option>
                        </select>
                        <ChevronDown className="w-4 h-4 text-[#1E4752]/65 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                      <input
                        type="tel"
                        value={mobileNumber}
                        onChange={(e) => {
                          setMobileOverride(e.target.value);
                          if (errors.mobileNumber) setErrors((prev) => ({ ...prev, mobileNumber: '' }));
                        }}
                        placeholder="0989 479 840"
                        className={`tabular-nums min-w-0 flex-1 px-3.5 py-2.5 bg-white border ${
                          errors.mobileNumber ? 'border-[#E8A700] ring-2 ring-[#E8A700]/40' : 'border-[#1E4752]/20 focus:border-[#1E4752]'
                        } rounded-xl text-sm font-medium text-[#1E4752] placeholder-[#1E4752]/40 focus:outline-none focus:ring-2 focus:ring-[#E8A700]/45 transition-all`}
                      />
                    </div>
                    {errors.mobileNumber && (
                      <span className="text-xs text-[#1E4752] font-bold mt-1 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{errors.mobileNumber}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Special Request Card */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-[0_12px_32px_-12px_rgba(30,71,82,0.08)] border border-[#1E4752]/15">
              <div className="flex items-center gap-3 mb-1">
                <CheckCircle2 className="w-5 h-5 text-[#E8A700] stroke-[2.2]" />
                <h2 className="font-display text-base sm:text-lg font-bold text-[#1E4752]">Yêu Cầu Đặc Biệt</h2>
              </div>
              <p className="text-xs text-[#1E4752]/70 ml-8 leading-relaxed mb-4">
                Các yêu cầu đặc biệt tùy thuộc vào tình trạng phòng thực tế tại thời điểm nhận phòng.
              </p>

              <div className="flex flex-wrap items-center gap-4 sm:gap-6 ml-1">
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={nonSmoking}
                    onChange={(e) => setNonSmoking(e.target.checked)}
                    className="w-5 h-5 rounded-md border-2 border-[#1E4752] text-[#1E4752] focus:ring-[#E8A700] cursor-pointer"
                  />
                  <span className="text-xs font-semibold text-[#1E4752]">Phòng không hút thuốc</span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={connectingRooms}
                    onChange={(e) => setConnectingRooms(e.target.checked)}
                    className="w-5 h-5 rounded-md border-2 border-[#1E4752] text-[#1E4752] focus:ring-[#E8A700] cursor-pointer"
                  />
                  <span className="text-xs font-semibold text-[#1E4752]">Phòng thông nhau</span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={highFloor}
                    onChange={(e) => setHighFloor(e.target.checked)}
                    className="w-5 h-5 rounded-md border-2 border-[#1E4752] text-[#1E4752] focus:ring-[#E8A700] cursor-pointer"
                  />
                  <span className="text-xs font-semibold text-[#1E4752]">Phòng tầng cao</span>
                </label>
              </div>
            </div>

            {/* 4. Accommodation Policies Card */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-[0_12px_32px_-12px_rgba(30,71,82,0.08)] border border-[#1E4752]/15">
              <div className="flex items-center gap-3 mb-2">
                <FileText className="w-5 h-5 text-[#E8A700] stroke-[2.2]" />
                <h2 className="font-display text-base sm:text-lg font-bold text-[#1E4752]">
                  Quy Định & Chính Sách Lưu Trú
                </h2>
              </div>
              <div className="bg-[#E8A700]/12 border border-[#E8A700]/35 rounded-2xl p-4 mt-2">
                <div className="flex items-center gap-2 text-[#1E4752] font-bold text-xs mb-1.5">
                  <Info className="w-4 h-4 shrink-0 fill-[#1E4752] text-white" />
                  <span>Lưu ý quan trọng khi nhận phòng</span>
                </div>
                <p className="text-xs text-[#1E4752]/85 leading-relaxed">
                  Khách đứng tên làm thủ tục nhận phòng bắt buộc từ đủ 18 tuổi trở lên và xuất trình CCCD/Hộ chiếu hoặc VNeID mức 2. Nếu có trẻ em đi kèm, vui lòng mang theo giấy khai sinh hoặc giấy tờ định danh của trẻ.
                </p>
              </div>
            </div>
          </div>

          {/* ========================================================= */}
          {/* RIGHT COLUMN: Verified Hotel/Room Summary & Invoice Total */}
          {/* ========================================================= */}
          <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-6">
            {/* Room & Hotel Summary Card */}
            <div className="bg-white rounded-3xl p-5 shadow-[0_12px_32px_-12px_rgba(30,71,82,0.08)] border border-[#1E4752]/15">
              <div className="bg-[#E8A700]/12 border border-[#E8A700]/35 rounded-2xl p-3.5 flex items-center justify-between shadow-xs mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8A700]/20 text-[#1E4752] shrink-0">
                    <ShieldCheck className="w-5 h-5 text-[#1E4752]" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-[#1E4752] block">
                      Khóa phòng chống đặt trùng 20 phút
                    </span>
                    <span className="text-xs-plus text-[#1E4752]/80 font-medium block">
                      Hiện còn {bookingData.availableRooms || 1} phòng trống
                    </span>
                  </div>
                </div>
                <div className="font-mono tabular-nums text-base font-extrabold text-[#1E4752] bg-white px-3 py-1.5 rounded-xl border border-[#E8A700]/40 shadow-inner">
                  {timerDisplay}
                </div>
              </div>

              <h3 className="font-display text-lg sm:text-xl font-semibold text-[#1E4752] leading-snug">
                ({effectiveQty}x) {bookingData.roomName}
              </h3>
              <p className="tabular-nums text-xs font-semibold text-[#1E4752]/80 mt-1 mb-4">
                {effectiveAdults} người lớn{effectiveChildren > 0 ? ` • ${effectiveChildren} trẻ em đi kèm` : ' • Không có trẻ em'}
              </p>

              {/* Date Box */}
              <div className="bg-[#1E4752]/4 border border-[#1E4752]/15 rounded-2xl p-3.5 flex items-center justify-between text-center mb-4">
                <div className="text-left tabular-nums">
                  <span className="text-xs-plus text-[#1E4752]/65 font-medium block">Nhận phòng</span>
                  <span className="text-xs sm:text-sm font-bold text-[#1E4752] block mt-0.5">
                    {checkInDateStr}
                  </span>
                  <span className="text-xs-plus text-[#1E4752]/65 block mt-0.5">
                    Từ {bookingData.checkInTime ? bookingData.checkInTime.slice(0, 5) : '14:00'}
                  </span>
                </div>

                <div className="flex flex-col items-center px-2">
                  <span className="tabular-nums rounded-full bg-[#E8A700]/20 px-2.5 py-0.5 text-xs text-[#1E4752] font-bold mb-1">
                    {effectiveNights} đêm
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#1E4752]/60" />
                </div>

                <div className="text-right tabular-nums">
                  <span className="text-xs-plus text-[#1E4752]/65 font-medium block">Trả phòng</span>
                  <span className="text-xs sm:text-sm font-bold text-[#1E4752] block mt-0.5">
                    {checkOutDateStr}
                  </span>
                  <span className="text-xs-plus text-[#1E4752]/65 block mt-0.5">
                    Trước {bookingData.checkOutTime ? bookingData.checkOutTime.slice(0, 5) : '12:00'}
                  </span>
                </div>
              </div>

              {/* Room Specs */}
              <div className="space-y-2.5 text-xs text-[#1E4752] pb-4 border-b border-[#1E4752]/15">
                <div className="flex items-center gap-2.5 text-[#1E4752]">
                  <Users className="w-4 h-4 text-[#E8A700] shrink-0" />
                  <span>
                    Tổng {effectiveTotalGuests} khách ({effectiveAdults} người lớn
                    {effectiveChildren > 0 ? `, ${effectiveChildren} trẻ em` : ''})
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-[#1E4752]">
                  <BedDouble className="w-4 h-4 text-[#E8A700] shrink-0" />
                  <span>{bookingData.bedCount || 1} giường ({bookingData.bedType || 'Giường Đôi'}) / phòng</span>
                </div>
                <div className="flex items-center gap-2.5 text-[#1E4752]">
                  <UtensilsCrossed className="w-4 h-4 text-[#E8A700] shrink-0" />
                  <span>
                    {selectedServicesPayload.length > 0
                      ? `Đã chọn ${selectedServicesPayload.length} dịch vụ đi kèm trong hóa đơn`
                      : complimentaryServices.length > 0
                        ? `Bao gồm ${complimentaryServices.length} tiện ích miễn phí`
                        : 'Tiện ích tiêu chuẩn theo hạng phòng'}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-[#1E4752] font-semibold">
                  <CalendarCheck className="w-4 h-4 text-[#E8A700] shrink-0" />
                  <span>Hỗ trợ hoàn/hủy theo chính sách trước giờ nhận phòng</span>
                </div>
              </div>

              {/* Hotel Information */}
              <div className="pt-4">
                <p className="text-xs-plus font-bold uppercase tracking-wider text-[#1E4752]/60 mb-2">
                  Khách sạn đã chọn
                </p>
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden bg-[#1E4752]/5 border border-[#1E4752]/15 shrink-0">
                    {bookingData.hotelImage ? (
                      <img
                        src={
                          bookingData.hotelImage.startsWith('http')
                            ? bookingData.hotelImage
                            : `${(process.env.NEXT_PUBLIC_API_BASE_URL || process.env.NEXT_PUBLIC_SOCKET_URL || '').replace(/\/api\/?$/, '')}${bookingData.hotelImage}`
                        }
                        alt={bookingData.hotelName || 'Khách sạn'}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#1E4752] bg-[#1E4752]/5">
                        <Building2 className="w-6 h-6 text-[#1E4752]" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-display text-sm font-bold text-[#1E4752] truncate">
                      {bookingData.hotelName}
                    </h4>
                    <div className="flex items-center gap-1 my-0.5">
                      {Array.from({ length: bookingData.hotelStar || 5 }).map((_, idx) => (
                        <Star key={idx} className="w-3 h-3 text-[#E8A700] fill-[#E8A700]" />
                      ))}
                    </div>
                    <p className="text-xs-plus text-[#1E4752]/70 truncate flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#E8A700] shrink-0" />
                      {bookingData.hotelAddress}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Itemized Pre-Payment Invoice Card */}
            <div className="bg-white rounded-3xl p-5 shadow-[0_12px_32px_-12px_rgba(30,71,82,0.08)] border border-[#1E4752]/15">
              <div
                onClick={() => setIsPriceOpen(!isPriceOpen)}
                className="flex items-center justify-between cursor-pointer py-1 select-none"
              >
                <div className="flex items-center gap-2.5">
                  <Receipt className="w-5 h-5 text-[#E8A700] stroke-[2.2]" />
                  <h3 className="font-display text-base font-bold text-[#1E4752]">
                    Chi Tiết Hóa Đơn Trước Thanh Toán
                  </h3>
                </div>
                {isPriceOpen ? (
                  <ChevronUp className="w-4 h-4 text-[#1E4752]/70" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#1E4752]/70" />
                )}
              </div>

              {isPriceOpen && (
                <div className="mt-4 space-y-3 pt-2">
                  {/* 1. Tiền phòng gốc */}
                  <div className="flex items-start justify-between text-xs">
                    <div>
                      <span className="font-semibold text-[#1E4752] block">Tiền phòng gốc</span>
                      <span className="text-xs-plus text-[#1E4752]/65 mt-0.5 block">
                        ({effectiveQty}x) {bookingData.roomName} × {effectiveNights} đêm
                      </span>
                    </div>
                    <span className="font-semibold text-[#1E4752] tabular-nums shrink-0">
                      {roomBaseTotal.toLocaleString('vi-VN')} VND
                    </span>
                  </div>

                  {/* 2. Giảm giá phòng khách sạn */}
                  {roomMonetaryDiscountTotal > 0 && (
                    <div className="flex items-start justify-between text-xs text-[#1E4752] bg-[#E8A700]/12 p-2.5 rounded-xl border border-[#E8A700]/35">
                      <div>
                        <span className="font-bold block">Chương trình giảm giá phòng khách sạn</span>
                        <span className="text-[11px] text-[#1E4752]/80 block">
                          {serverQuote?.appliedCampaigns
                            ?.filter((c) => c.chargeComponentType !== 'SERVICE_ITEM' && c.discountAmount > 0)
                            .map((c) => `${c.name} (${c.code})`)
                            .join(', ') || 'Áp dụng tự động theo kỳ lưu trú'}
                        </span>
                      </div>
                      <span className="font-bold text-[#1E4752] tabular-nums shrink-0">
                        -{roomMonetaryDiscountTotal.toLocaleString('vi-VN')} VND
                      </span>
                    </div>
                  )}

                  {/* 3. Dịch vụ đi kèm */}
                  {servicesGrossTotal > 0 && (
                    <div className="space-y-1.5 border-t border-dashed border-[#1E4752]/15 pt-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#1E4752]">Dịch vụ đi kèm (tạm tính)</span>
                        <span className="font-semibold text-[#1E4752] tabular-nums">
                          +{servicesGrossTotal.toLocaleString('vi-VN')} VND
                        </span>
                      </div>
                      {serverQuote?.serviceLines?.map((line) => (
                        <div
                          key={line.serviceId}
                          className="flex items-center justify-between text-[11px] text-[#1E4752]/75 pl-2"
                        >
                          <span>
                            • {line.serviceName} × {line.quantity} {line.unit}
                          </span>
                          <span className="tabular-nums">
                            {line.grossTotal.toLocaleString('vi-VN')}đ
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* 4. Giảm giá tiền dịch vụ */}
                  {servicesDiscountTotal > 0 && (
                    <div className="flex items-start justify-between text-xs text-[#1E4752] bg-[#E8A700]/15 p-2.5 rounded-xl border border-[#E8A700]/45">
                      <div>
                        <span className="font-bold block">Ưu đãi giảm giá tiền dịch vụ</span>
                        <span className="text-[11px] text-[#1E4752]/80 block">
                          {serverQuote?.serviceLines
                            ?.filter((l) => l.discountAmount > 0)
                            .map((l) => `${l.serviceName} (${l.appliedCampaignCode || 'KM'})`)
                            .join(', ')}
                        </span>
                      </div>
                      <span className="font-bold text-[#1E4752] tabular-nums shrink-0">
                        -{servicesDiscountTotal.toLocaleString('vi-VN')} VND
                      </span>
                    </div>
                  )}

                  {/* 5. Tín dụng dịch vụ tặng kèm sau thanh toán */}
                  {noncashBenefitValue > 0 && (
                    <div className="flex items-center justify-between text-xs text-[#1E4752] bg-[#1E4752]/5 p-2.5 rounded-xl border border-[#1E4752]/20">
                      <span className="font-semibold">Tặng tín dụng dịch vụ nội bộ (Cấp sau thanh toán)</span>
                      <span className="font-bold text-[#E8A700] tabular-nums">
                        +{noncashBenefitValue.toLocaleString('vi-VN')} VND
                      </span>
                    </div>
                  )}

                  {/* Chi tiết từng đêm */}
                  {Array.isArray(serverQuote?.nightlyLines) && serverQuote.nightlyLines.length > 1 && (
                    <div className="bg-[#1E4752]/4 rounded-xl p-2.5 border border-[#1E4752]/15 space-y-1 max-h-36 overflow-y-auto text-[11px]">
                      <div className="font-semibold text-[#1E4752] mb-1">Chi tiết giá phòng từng đêm:</div>
                      {serverQuote.nightlyLines.map((line) => {
                        const isMonetaryReduced = Number(line.payableSubtotal) < Number(line.baseSubtotal);
                        const isNoncashCreditNight = !isMonetaryReduced && Number(line.discountAmount) > 0;
                        return (
                          <div key={line.nightDate} className="flex items-center justify-between text-[#1E4752]/80">
                            <span className="font-mono">{line.nightDate}</span>
                            <span className="tabular-nums">
                              {isMonetaryReduced ? (
                                <>
                                  <span className="line-through text-[#1E4752]/45 mr-1.5">
                                    {Number(line.baseSubtotal).toLocaleString('vi-VN')}đ
                                  </span>
                                  <strong className="text-[#1E4752]">
                                    {Number(line.payableSubtotal).toLocaleString('vi-VN')}đ
                                  </strong>
                                </>
                              ) : (
                                <>
                                  <span>{Number(line.payableSubtotal).toLocaleString('vi-VN')}đ</span>
                                  {isNoncashCreditNight && (
                                    <span className="ml-1.5 text-[#E8A700] font-semibold">
                                      (+Voucher DV {Number(line.discountAmount).toLocaleString('vi-VN')}đ)
                                    </span>
                                  )}
                                </>
                              )}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#1E4752]">Thuế VAT & phí phục vụ</span>
                    <span className="font-bold text-[#1E4752]">Đã bao gồm</span>
                  </div>

                  {quoteError && (
                    <div className="rounded-xl bg-[#E8A700]/15 border border-[#E8A700]/45 p-2.5 text-xs font-semibold text-[#1E4752] flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{quoteError}</span>
                    </div>
                  )}

                  <div className="border-t border-[#1E4752]/15 pt-3 flex items-center justify-between">
                    <div>
                      <span className="text-sm font-bold text-[#1E4752] block">
                        Tổng tiền hóa đơn thanh toán
                      </span>
                      <span className="tabular-nums text-xs-plus text-[#1E4752]/65 block mt-0.5">
                        {effectiveQty} phòng • {effectiveNights} đêm
                        {servicesNetTotal > 0 ? ` • Kèm DV (${servicesNetTotal.toLocaleString('vi-VN')} ₫)` : ''}
                      </span>
                    </div>
                    <span className="font-display text-2xl font-bold text-[#1E4752] tabular-nums">
                      {quoteLoading ? 'Đang tính...' : `${totalPrice.toLocaleString('vi-VN')} ₫`}
                    </span>
                  </div>

                  {serverQuote && !quoteLoading && (
                    <WalletPaymentOption
                      wallet={wallet}
                      invoiceTotal={totalPrice}
                      checked={useWallet}
                      disabled={isSubmitting}
                      onChange={setUseWallet}
                    />
                  )}
                </div>
              )}
            </div>

            {/* Continue to Payment CTA */}
            <div>
              <button
                type="button"
                onClick={handleContinue}
                disabled={isSubmitting || quoteLoading || Boolean(capacityError) || Boolean(roomServicesLoadError)}
                className="w-full bg-[#1E4752] hover:bg-[#E8A700] hover:text-[#1E4752] active:scale-[0.985] disabled:opacity-60 text-white font-bold py-3.5 px-6 rounded-2xl text-sm sm:text-base shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    <span>Đang khóa phòng & chuyển cổng VNPay...</span>
                  </>
                ) : (
                  'Tiến hành thanh toán'
                )}
              </button>

              {bookingData?.hotelId && bookingData?.roomId && (
                <button
                  type="button"
                  onClick={() => {
                    const count = Math.max(1, Number(roomCountInput ?? bookingData.roomCount ?? 1));
                    const adults = Math.max(1, Number(adultsInput ?? bookingData.totalGuests ?? 2));
                    const kids = hasChildrenToggle ? Math.max(0, childrenCount) : 0;
                    writeInvoiceCart({
                      hotelId: String(bookingData.hotelId),
                      hotelName: bookingData.hotelName || 'Khách sạn Traveleke',
                      hotelAddress: bookingData.hotelAddress,
                      hotelStar: bookingData.hotelStar,
                      hotelImage: bookingData.hotelImage,
                      checkInTime: bookingData.checkInTime,
                      checkOutTime: bookingData.checkOutTime,
                      checkInAt: bookingData.checkInAt || checkInParam || new Date().toISOString(),
                      checkOutAt: bookingData.checkOutAt || checkOutParam || new Date(Date.now() + 86400000).toISOString(),
                      items: [
                        {
                          clientItemId: `line_${bookingData.roomId}_${Date.now()}`,
                          roomId: String(bookingData.roomId),
                          roomName: bookingData.roomName || 'Hạng phòng đã chọn',
                          roomPrice: Number(bookingData.roomPrice || 0),
                          roomCount: count,
                          adultsCount: adults,
                          childrenCount: kids,
                          maxAdults: Math.max(1, Number(bookingData.maxAdults || 2)),
                          maxChildren: Math.max(0, Number(bookingData.maxChildren || 0)),
                          maxGuests: maxGuestsPerRoom,
                          availableRooms: bookingData.availableRooms,
                          bedCount: bookingData.bedCount,
                          bedType: bookingData.bedType,
                          includedServices: roomTierServices,
                          perRoomDesiredQuantities,
                        },
                      ],
                      updatedAt: new Date().toISOString(),
                    });
                    router.push(`/process-order?mode=cart&hotelId=${encodeURIComponent(String(bookingData.hotelId))}`);
                  }}
                  className="w-full mt-2.5 py-2.5 px-4 rounded-xl border border-[#1E4752]/25 bg-[#F8FAFB] hover:bg-[#1E4752]/[0.05] text-xs font-bold text-[#1E4752] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Gộp thêm loại phòng khác vào chung 1 hóa đơn này</span>
                </button>
              )}

              <p className="text-xs text-[#1E4752]/70 text-center mt-3 px-3 leading-relaxed">
                Hệ thống tự động kiểm tra tồn kho phòng cuối cùng, chốt báo giá khuyến mãi và bảo vệ chống thanh toán trùng lặp qua cổng VNPay.
              </p>
            </div>
          </div>
        </div>
      </main>

      <FooterCommon />
    </div>
  );
}

function ExistingOrderWalletRow({ gate }: { gate: BookingPaymentGateStatus }) {
  if (!gate.walletAmount) return null;
  return (
    <div className="flex items-center justify-between text-[#1E4752]">
      <span>Đã trừ số dư ví:</span>
      <span className="font-bold tabular-nums">-{gate.walletAmount.toLocaleString('vi-VN')} ₫</span>
    </div>
  );
}

function ProcessOrderModeGate() {
  const searchParams = useSearchParams();
  const mode = searchParams.get('mode');
  const hotelIdParam = searchParams.get('hotelId');

  if (mode === 'cart') {
    return <MultiRoomInvoiceCheckoutView hotelIdParam={hotelIdParam} />;
  }
  return <ProcessOrderContent />;
}

export default function ProcessOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="luxury-site min-h-dvh bg-white flex flex-col">
          <HeaderCommon />
          <div className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-5">
              <div className="h-44 rounded-2xl lux-shimmer" />
              <div className="h-56 rounded-2xl lux-shimmer" />
            </div>
            <div className="lg:col-span-5 space-y-5">
              <div className="h-64 rounded-2xl lux-shimmer" />
            </div>
          </div>
          <FooterCommon />
        </div>
      }
    >
      <ProcessOrderModeGate />
    </Suspense>
  );
}
