'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  BedDouble,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Clock,
  FileText,
  Lock,
  Mail,
  MapPin,
  Minus,
  Plus,
  Receipt,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import HeaderCommon from '@/components/common/HeaderCommon';
import FooterCommon from '@/components/common/FooterCommon';
import { useToast } from '@/components/ui/Toast';
import { useCustomerAuth } from '@/features/auth/context/CustomerAuthContext';
import { hotelDetailApi } from '@/services/api/hotel-detail.api';
import { bookingApi } from '@/services/api/booking.api';
import {
  promotionsApi,
  type PriceQuoteResponse,
  type QuoteRoomLineItemPayload,
  type SelectedServiceSelectionPayload,
} from '@/services/api/promotions.api';
import { roomsApi } from '@/services/api/rooms.api';
import { useCustomerWallet, WalletPaymentOption } from '@/components/booking/CustomerWallet';
import { walletAmountForInvoice } from '@/services/api/customer-wallet.api';
import type { Room, RoomAssignedService } from '@/types/room';
import {
  clearInvoiceCart,
  readInvoiceCart,
  writeInvoiceCart,
  type InvoiceCartRoomItem,
  type InvoiceCartState,
} from '@/utils/invoice-cart-storage';
import {
  CHILD_UNDER_AGE,
  describeCapacity,
  fitGuests,
  maxGuestsOf,
} from '@/utils/room-capacity';

function extractApiErr(err: unknown, fallback: string): string {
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

function formatVND(amount: number): string {
  return `${Math.round(Number(amount || 0)).toLocaleString('vi-VN')} ₫`;
}

export function MultiRoomInvoiceCheckoutView({ hotelIdParam }: { hotelIdParam?: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const { customer, isCustomerAuthenticated, isCustomerLoading } = useCustomerAuth();

  const [cart, setCart] = useState<InvoiceCartState | null>(() => readInvoiceCart());
  const [hotelRoomsCatalog, setHotelRoomsCatalog] = useState<Room[]>([]);
  const [servicesByRoomId, setServicesByRoomId] = useState<Record<string, RoomAssignedService[]>>({});
  const [loadingCatalog, setLoadingCatalog] = useState<boolean>(true);

  const [serverQuote, setServerQuote] = useState<PriceQuoteResponse | null>(null);
  const [quoteLoading, setQuoteLoading] = useState<boolean>(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoteReloadTick, setQuoteReloadTick] = useState<number>(0);

  const [surnameOverride, setSurnameOverride] = useState<string | null>(null);
  const [givenNameOverride, setGivenNameOverride] = useState<string | null>(null);
  const [emailOverride, setEmailOverride] = useState<string | null>(null);
  const [mobileOverride, setMobileOverride] = useState<string | null>(null);
  const [specialNote, setSpecialNote] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [useWallet, setUseWallet] = useState<boolean>(true);
  const wallet = useCustomerWallet(isCustomerAuthenticated);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const defaultNameParts = useMemo(() => {
    const full = customer?.fullName?.trim() || '';
    if (!full) return { surname: '', givenName: '' };
    const parts = full.split(/\s+/);
    if (parts.length > 1) {
      return { surname: parts[0], givenName: parts.slice(1).join(' ') };
    }
    return { surname: full, givenName: '' };
  }, [customer?.fullName]);

  const surname = surnameOverride ?? defaultNameParts.surname;
  const givenName = givenNameOverride ?? defaultNameParts.givenName;
  const email = emailOverride ?? (customer?.email || '');
  const mobileNumber =
    mobileOverride ?? (customer?.phone ? customer.phone.replace(/^\+84/, '').replace(/^0/, '') : '');

  useEffect(() => {
    if (!isCustomerLoading && !isCustomerAuthenticated) {
      const target = hotelIdParam
        ? `/process-order?mode=cart&hotelId=${encodeURIComponent(hotelIdParam)}`
        : '/process-order?mode=cart';
      router.replace(`/customer-login?redirect=${encodeURIComponent(target)}`);
    }
  }, [isCustomerLoading, isCustomerAuthenticated, hotelIdParam, router]);

  const activeHotelId = cart?.hotelId || hotelIdParam || '';

  // Nạp danh mục loại phòng của khách sạn và dịch vụ theo từng hạng phòng trong giỏ
  useEffect(() => {
    if (!activeHotelId) {
      let cancelledEmpty = false;
      void Promise.resolve().then(() => {
        if (!cancelledEmpty) setLoadingCatalog(false);
      });
      return () => {
        cancelledEmpty = true;
      };
    }

    let cancelled = false;
    void Promise.resolve()
      .then(async () => {
        if (cancelled) return;
        setLoadingCatalog(true);
        const rooms = await hotelDetailApi.getRoomsOfHotel(activeHotelId).catch(() => []);
        if (cancelled) return;
        setHotelRoomsCatalog(Array.isArray(rooms) ? rooms : []);

        const svcMap: Record<string, RoomAssignedService[]> = {};
        await Promise.all(
          (Array.isArray(rooms) ? rooms : []).map(async (rm) => {
            const list = await roomsApi.getRoomServices(rm.id).catch(() => rm.services || []);
            svcMap[String(rm.id)] = Array.isArray(list) ? list : [];
          }),
        );
        if (!cancelled) {
          setServicesByRoomId(svcMap);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingCatalog(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeHotelId]);

  const updateCartAndPersist = useCallback((updater: (prev: InvoiceCartState) => InvoiceCartState | null) => {
    setCart((prev) => {
      if (!prev) return null;
      const next = updater(prev);
      writeInvoiceCart(next);
      return next;
    });
  }, []);

  const nightsCount = useMemo(() => {
    if (!cart?.checkInAt || !cart?.checkOutAt) return 1;
    const d1 = new Date(cart.checkInAt);
    const d2 = new Date(cart.checkOutAt);
    const diff = Math.round((d2.getTime() - d1.getTime()) / (24 * 3600 * 1000));
    return Math.max(1, diff);
  }, [cart]);

  // Xây dựng payload items[] chuẩn cho cả Báo giá (Quote) và Phiên thanh toán (Checkout)
  const quoteItemsPayload: QuoteRoomLineItemPayload[] = useMemo(() => {
    if (!cart || cart.items.length === 0) return [];
    return cart.items.map((item) => {
      const svcs = servicesByRoomId[String(item.roomId)] || item.includedServices || [];
      const selectedServices: SelectedServiceSelectionPayload[] = [];

      for (const svc of svcs) {
        const sid = String(svc.serviceId ?? svc.id);
        const mode =
          svc.offerMode ||
          (svc.isGlobalComplimentary
            ? 'GLOBAL_INCLUDED'
            : svc.isComplimentary
              ? 'INCLUDED_ALL'
              : 'PAID_ADDON');
        const canBuyExtra =
          mode === 'PAID_ADDON' || (mode === 'INCLUDED_QUOTA' && Boolean(svc.allowExtraPurchase));
        if (!canBuyExtra) continue;

        const includedPerRoom =
          mode === 'INCLUDED_QUOTA'
            ? (svc.includedQuantity || 0) * (svc.quotaCycle === 'PER_STAY' ? 1 : nightsCount)
            : 0;

        const rawRoomArr = item.perRoomDesiredQuantities?.[sid];
        const normalizedRoomQuantities = Array.from({ length: item.roomCount }, (_, idx) => {
          const val = Array.isArray(rawRoomArr) && rawRoomArr[idx] !== undefined
            ? Number(rawRoomArr[idx])
            : includedPerRoom;
          return Math.max(includedPerRoom, Math.floor(val));
        });

        const totalDesired = normalizedRoomQuantities.reduce((a, b) => a + b, 0);
        if (totalDesired > includedPerRoom * item.roomCount) {
          selectedServices.push({
            serviceId: sid,
            totalQuantity: totalDesired,
            roomQuantities: normalizedRoomQuantities,
          });
        }
      }

      return {
        clientItemId: item.clientItemId,
        roomId: String(item.roomId),
        roomCount: item.roomCount,
        adultsCount: item.adultsCount,
        childrenCount: item.childrenCount,
        totalGuests: item.adultsCount + item.childrenCount,
        selectedServices,
      };
    });
  }, [cart, servicesByRoomId, nightsCount]);

  // Tự động lấy báo giá máy chủ cho toàn bộ hóa đơn nhiều phòng
  useEffect(() => {
    if (
      !isCustomerAuthenticated ||
      !cart ||
      cart.items.length === 0 ||
      quoteItemsPayload.length === 0
    ) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      setQuoteLoading(true);
      setQuoteError(null);
      promotionsApi
        .calculateQuote({
          hotelId: String(cart.hotelId),
          checkInAt: cart.checkInAt,
          checkOutAt: cart.checkOutAt,
          items: quoteItemsPayload,
        })
        .then((res) => {
          if (!cancelled) {
            setServerQuote(res);
          }
        })
        .catch((err: unknown) => {
          if (!cancelled) {
            setQuoteError(extractApiErr(err, 'Không thể tính báo giá cho hóa đơn nhiều phòng.'));
          }
        })
        .finally(() => {
          if (!cancelled) setQuoteLoading(false);
        });
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isCustomerAuthenticated, cart, quoteItemsPayload, quoteReloadTick]);

  const handleChangeRoomCount = (clientItemId: string, nextCount: number) => {
    updateCartAndPersist((prev) => {
      const nextItems = prev.items
        .map((it) => {
          if (it.clientItemId !== clientItemId) return it;
          if (nextCount <= 0) return null;
          const maxAvail = Math.max(1, Number(it.availableRooms || 20));
          const bounded = Math.min(maxAvail, Math.max(1, nextCount));
          return {
            ...it,
            roomCount: bounded,
            ...fitGuests(it, bounded, it.adultsCount, it.childrenCount),
          };
        })
        .filter((x): x is InvoiceCartRoomItem => x !== null);
      return nextItems.length > 0 ? { ...prev, items: nextItems } : null;
    });
  };

  const handleChangeGuests = (
    clientItemId: string,
    field: 'adultsCount' | 'childrenCount',
    nextVal: number,
  ) => {
    updateCartAndPersist((prev) => ({
      ...prev,
      items: prev.items.map((it) => {
        if (it.clientItemId !== clientItemId) return it;
        if (field === 'adultsCount') {
          return { ...it, ...fitGuests(it, it.roomCount, nextVal, it.childrenCount) };
        }
        return { ...it, ...fitGuests(it, it.roomCount, it.adultsCount, nextVal) };
      }),
    }));
  };

  const handleChangeExtraServiceForRoom = (
    clientItemId: string,
    serviceId: string,
    roomIndex: number,
    includedPerRoom: number,
    nextExtraUnits: number,
  ) => {
    updateCartAndPersist((prev) => ({
      ...prev,
      items: prev.items.map((it) => {
        if (it.clientItemId !== clientItemId) return it;
        const currentMap = { ...(it.perRoomDesiredQuantities || {}) };
        const arr = Array.from({ length: it.roomCount }, (_, idx) => {
          const existing = currentMap[serviceId]?.[idx];
          return existing !== undefined ? existing : includedPerRoom;
        });
        arr[roomIndex] = includedPerRoom + Math.max(0, nextExtraUnits);
        currentMap[serviceId] = arr;
        return {
          ...it,
          perRoomDesiredQuantities: currentMap,
        };
      }),
    }));
  };

  const handleAddAnotherRoomTier = (room: Room) => {
    updateCartAndPersist((prev) => {
      const existingIdx = prev.items.findIndex((it) => String(it.roomId) === String(room.id));
      if (existingIdx >= 0) {
        const nextItems = [...prev.items];
        const cur = nextItems[existingIdx];
        const maxAvail = Math.max(1, Number(room.availableRooms || cur.availableRooms || 20));
        const nextCount = Math.min(maxAvail, cur.roomCount + 1);
        nextItems[existingIdx] = {
          ...cur,
          roomCount: nextCount,
          ...fitGuests(
            cur,
            nextCount,
            cur.adultsCount + Math.min(2, cur.maxAdults || 2),
            cur.childrenCount,
          ),
        };
        return { ...prev, items: nextItems };
      }

      const newItem: InvoiceCartRoomItem = {
        clientItemId: `line_${room.id}_${Date.now()}`,
        roomId: String(room.id),
        roomName: room.name,
        roomPrice: parseFloat(room.pricePerNight) || 0,
        roomCount: 1,
        adultsCount: Math.min(2, Math.max(1, room.maxAdults || 2)),
        childrenCount: 0,
        maxAdults: Math.max(1, room.maxAdults || 2),
        maxChildren: Math.max(0, room.maxChildren ?? 0),
        maxGuests: maxGuestsOf(room),
        availableRooms: room.availableRooms,
        bedCount: room.bedCount,
        bedType: room.bedType,
        includedServices: room.services || [],
      };
      return {
        ...prev,
        items: [...prev.items, newItem],
      };
    });
  };

  const availableOtherRoomsToAdd = useMemo(() => {
    if (!cart) return [];
    return hotelRoomsCatalog.filter((rm) => rm.status === 'AVAILABLE' && (rm.availableRooms ?? 1) > 0);
  }, [cart, hotelRoomsCatalog]);

  const totalRoomsInCart = useMemo(
    () => (cart ? cart.items.reduce((acc, i) => acc + i.roomCount, 0) : 0),
    [cart],
  );

  const handleSubmitMultiRoomPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cart || cart.items.length === 0) return;

    const errs: Record<string, string> = {};
    const fullName = `${surname.trim()} ${givenName.trim()}`.trim();
    if (!fullName || fullName.length < 2) {
      errs.name = 'Vui lòng nhập đầy đủ họ và tên người đại diện đặt hóa đơn.';
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Vui lòng nhập địa chỉ email hợp lệ để nhận bộ mã vé.';
    }
    const cleanPhone = mobileNumber.replace(/\D/g, '');
    if (cleanPhone.length < 8 || cleanPhone.length > 12) {
      errs.phone = 'Vui lòng nhập số điện thoại liên hệ hợp lệ.';
    }
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return;

    if (!serverQuote) {
      toast.error('Chưa có báo giá máy chủ', 'Vui lòng kiểm tra lại cấu hình phòng hoặc bấm tải lại báo giá.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payWithWallet =
        useWallet && walletAmountForInvoice(wallet, Number(serverQuote.payableTotal)) > 0;
      const idemKey = `multi_inv_${cart.hotelId}_${serverQuote.id}_${serverQuote.version}${payWithWallet ? '_wallet' : ''}`;
      const res = (await bookingApi.create({
        hotelId: String(cart.hotelId),
        checkInAt: cart.checkInAt,
        checkOutAt: cart.checkOutAt,
        items: quoteItemsPayload,
        contactName: fullName,
        contactEmail: email.trim(),
        contactPhone: `0${cleanPhone.replace(/^0/, '')}`,
        specialRequest: specialNote.trim() || undefined,
        idempotencyKey: idemKey,
        quoteId: String(serverQuote.id),
        quoteVersion: serverQuote.version,
        priceHash: serverQuote.priceHash,
        useWalletBalance: payWithWallet || undefined,
      })) as { paymentUrl?: string; data?: { paymentUrl?: string } };

      const paymentUrl = res.paymentUrl || res.data?.paymentUrl;
      if (paymentUrl) {
        window.location.assign(paymentUrl);
        return;
      }
      toast.error('Lỗi cổng thanh toán', 'Không nhận được đường dẫn VNPay từ máy chủ.');
    } catch (err: unknown) {
      const msg = extractApiErr(err, 'Không thể khởi tạo phiên thanh toán cho hóa đơn.');
      toast.error('Cần kiểm tra lại hóa đơn', msg);
      setQuoteReloadTick((t) => t + 1);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!cart || cart.items.length === 0) {
    return (
      <div className="luxury-site min-h-dvh bg-white flex flex-col text-[#1E4752]">
        <HeaderCommon />
        <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-16 flex flex-col justify-center text-center space-y-4">
          <div className="p-8 rounded-2xl border border-[#1E4752]/15 bg-[#1E4752]/[0.02] space-y-4">
            <Receipt className="w-12 h-12 mx-auto text-[#1E4752]" />
            <h1 className="font-display text-2xl font-bold">Giỏ hóa đơn đặt phòng đang trống</h1>
            <p className="text-sm text-[#1E4752]/75">
              Bạn có thể chọn nhiều loại phòng khác nhau (VD: 2 Deluxe + 1 Suite) hoặc đặt 3–4 phòng cùng hạng vào chung 1 hóa đơn để thanh toán một lần.
            </p>
            <Link
              href={hotelIdParam ? `/hotels_home/${hotelIdParam}` : '/hotels_home'}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1E4752] text-white text-sm font-bold hover:bg-[#16363f]"
            >
              <span>Quay lại chọn phòng khách sạn</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </main>
        <FooterCommon />
      </div>
    );
  }

  return (
    <div className="luxury-site min-h-dvh bg-[#F8FAFB] flex flex-col text-[#1E4752]">
      <HeaderCommon />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1E4752] text-[#E8A700] text-xs font-bold mb-2">
              <Receipt className="w-3.5 h-3.5" />
              <span>1 Hóa Đơn Gộp · Thanh Toán 1 Lần · Phát Hành {totalRoomsInCart} Mã Vé (VE001..VE{String(totalRoomsInCart).padStart(3, '0')})</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1E4752]">
              Xác nhận Hóa đơn & Danh sách phòng đoàn
            </h1>
            <p className="text-xs sm:text-sm text-[#1E4752]/75 mt-1 flex flex-wrap items-center gap-2">
              <Building2 className="w-4 h-4 shrink-0" />
              <strong>{cart.hotelName}</strong>
              {cart.hotelAddress ? (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {cart.hotelAddress}
                  </span>
                </>
              ) : null}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/hotels_home/${cart.hotelId}`}
              className="px-4 py-2 rounded-xl border border-[#1E4752]/20 bg-white text-xs font-bold text-[#1E4752] hover:bg-[#1E4752]/5"
            >
              ← Quay lại trang khách sạn
            </Link>
            <button
              type="button"
              onClick={() => {
                clearInvoiceCart();
                setCart(null);
              }}
              className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
            >
              Xóa giỏ
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmitMultiRoomPayment} className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* LEFT 7 COLS: DANH SÁCH HẠNG PHÒNG, DỊCH VỤ TỪNG PHÒNG & THÔNG TIN ĐẠI DIỆN */}
          <div className="lg:col-span-7 space-y-6">
            {/* Stay Dates Bar */}
            <div className="rounded-2xl bg-white border border-[#1E4752]/15 p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4 tabular-nums">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#1E4752]/8 flex items-center justify-center">
                  <CalendarCheck className="w-5 h-5 text-[#1E4752]" />
                </div>
                <div>
                  <p className="text-xs text-[#1E4752]/65 font-semibold">Kỳ lưu trú chung của hóa đơn</p>
                  <p className="text-sm font-bold text-[#1E4752]">
                    {new Date(cart.checkInAt).toLocaleDateString('vi-VN')} →{' '}
                    {new Date(cart.checkOutAt).toLocaleDateString('vi-VN')} ({nightsCount} đêm)
                  </p>
                </div>
              </div>
              <div className="text-xs font-semibold text-[#1E4752]/80 bg-[#E8A700]/15 px-3 py-1.5 rounded-lg">
                Tổng {cart.items.length} hạng phòng · {totalRoomsInCart} phòng
              </div>
            </div>

            {/* Room Tier Lines in Invoice */}
            <div className="space-y-4">
              {cart.items.map((item, lineIdx) => {
                const svcs = servicesByRoomId[String(item.roomId)] || item.includedServices || [];
                const includedPerks = svcs.filter((s) => {
                  const m = s.offerMode || (s.isGlobalComplimentary ? 'GLOBAL_INCLUDED' : s.isComplimentary ? 'INCLUDED_ALL' : 'PAID_ADDON');
                  return m === 'GLOBAL_INCLUDED' || m === 'INCLUDED_ALL' || m === 'INCLUDED_QUOTA';
                });
                const purchasableServices = svcs.filter((s) => {
                  const m = s.offerMode || (s.isGlobalComplimentary ? 'GLOBAL_INCLUDED' : s.isComplimentary ? 'INCLUDED_ALL' : 'PAID_ADDON');
                  return m === 'PAID_ADDON' || (m === 'INCLUDED_QUOTA' && Boolean(s.allowExtraPurchase));
                });

                return (
                  <div
                    key={item.clientItemId}
                    className="rounded-2xl bg-white border border-[#1E4752]/15 p-5 shadow-2xs space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#1E4752]/10">
                      <div>
                        <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-[#1E4752]/60">
                          Dòng hạng phòng #{lineIdx + 1}
                        </span>
                        <h3 className="font-display text-lg font-bold text-[#1E4752] flex items-center gap-2">
                          <BedDouble className="w-4 h-4 text-[#E8A700]" />
                          <span>{item.roomName}</span>
                        </h3>
                        <p className="text-xs text-[#1E4752]/70 tabular-nums mt-0.5">
                          Đơn giá gốc: <strong>{formatVND(item.roomPrice)}</strong> / phòng / đêm · Mỗi phòng: {describeCapacity(item)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="inline-flex items-center rounded-xl border border-[#1E4752]/20 bg-[#F8FAFB] p-1 tabular-nums">
                          <button
                            type="button"
                            onClick={() => handleChangeRoomCount(item.clientItemId, item.roomCount - 1)}
                            className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white text-[#1E4752] cursor-pointer"
                            title="Giảm số phòng"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-3 text-xs font-extrabold text-[#1E4752]">
                            {item.roomCount} phòng
                          </span>
                          <button
                            type="button"
                            onClick={() => handleChangeRoomCount(item.clientItemId, item.roomCount + 1)}
                            disabled={item.availableRooms !== undefined && item.roomCount >= item.availableRooms}
                            className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white text-[#1E4752] disabled:opacity-40 cursor-pointer"
                            title="Tăng số phòng cùng loại"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {cart.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleChangeRoomCount(item.clientItemId, 0)}
                            className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Xóa hạng phòng này khỏi hóa đơn"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Guest composition for this tier */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs tabular-nums">
                      <div className="flex items-center justify-between rounded-xl border border-[#1E4752]/12 px-3.5 py-2.5">
                        <span className="font-semibold flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5" />
                          Người lớn ({item.roomCount}–{item.maxAdults * item.roomCount})
                        </span>
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleChangeGuests(item.clientItemId, 'adultsCount', item.adultsCount - 1)
                            }
                            className="w-6 h-6 rounded border border-[#1E4752]/20 flex items-center justify-center cursor-pointer"
                          >
                            -
                          </button>
                          <strong className="w-6 text-center">{item.adultsCount}</strong>
                          <button
                            type="button"
                            onClick={() =>
                              handleChangeGuests(item.clientItemId, 'adultsCount', item.adultsCount + 1)
                            }
                            disabled={
                              item.adultsCount >= item.maxAdults * item.roomCount ||
                              item.adultsCount + item.childrenCount >= maxGuestsOf(item) * item.roomCount
                            }
                            className="w-6 h-6 rounded border border-[#1E4752]/20 flex items-center justify-center disabled:opacity-40 cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between rounded-xl border border-[#1E4752]/12 px-3.5 py-2.5">
                        <span className="font-semibold">
                          Trẻ dưới {CHILD_UNDER_AGE} tuổi (còn{' '}
                          {maxGuestsOf(item) * item.roomCount - item.adultsCount - item.childrenCount} chỗ)
                        </span>
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleChangeGuests(item.clientItemId, 'childrenCount', item.childrenCount - 1)
                            }
                            disabled={item.childrenCount <= 0}
                            className="w-6 h-6 rounded border border-[#1E4752]/20 flex items-center justify-center disabled:opacity-40 cursor-pointer"
                          >
                            -
                          </button>
                          <strong className="w-6 text-center">{item.childrenCount}</strong>
                          <button
                            type="button"
                            onClick={() =>
                              handleChangeGuests(item.clientItemId, 'childrenCount', item.childrenCount + 1)
                            }
                            disabled={
                              item.adultsCount + item.childrenCount >= maxGuestsOf(item) * item.roomCount
                            }
                            className="w-6 h-6 rounded border border-[#1E4752]/20 flex items-center justify-center disabled:opacity-40 cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Included Perks Badges */}
                    {includedPerks.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#1E4752]/60">
                          Quyền lợi đã gồm miễn phí ({item.roomCount} phòng)
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {includedPerks.map((p) => {
                            const m = p.offerMode || 'INCLUDED_ALL';
                            const label =
                              m === 'INCLUDED_QUOTA'
                                ? `${p.name} (Đã gồm ${p.includedQuantity || 1} ${p.unit || 'suất'}/phòng/${
                                    p.quotaCycle === 'PER_STAY' ? 'kỳ ở' : 'đêm'
                                  })`
                                : p.name;
                            return (
                              <span
                                key={String(p.serviceId ?? p.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-800"
                              >
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                {label}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Extra Purchasable Services Per Room */}
                    {purchasableServices.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-[#1E4752]/10">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#1E4752]/65 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-[#E8A700]" />
                          Mua thêm dịch vụ riêng theo từng phòng ({item.roomName})
                        </p>
                        <div className="space-y-2">
                          {purchasableServices.map((svc) => {
                            const sid = String(svc.serviceId ?? svc.id);
                            const mode = svc.offerMode || 'PAID_ADDON';
                            const unitPrice = Number(svc.effectiveUnitPrice ?? svc.basePrice ?? 0);
                            const incPerRoom =
                              mode === 'INCLUDED_QUOTA'
                                ? (svc.includedQuantity || 0) *
                                  (svc.quotaCycle === 'PER_STAY' ? 1 : nightsCount)
                                : 0;

                            return (
                              <div
                                key={sid}
                                className="rounded-xl border border-[#1E4752]/12 bg-[#F8FAFB] p-3 text-xs space-y-2 tabular-nums"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <strong className="text-[#1E4752]">{svc.name}</strong>
                                    {incPerRoom > 0 && (
                                      <span className="ml-2 text-[11px] text-emerald-700 font-semibold">
                                        (Mỗi phòng đã miễn phí {incPerRoom} {svc.unit || 'suất'})
                                      </span>
                                    )}
                                  </div>
                                  <span className="font-bold text-[#1E4752]">
                                    +{formatVND(unitPrice)} / {svc.unit || 'suất'} mua thêm
                                  </span>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                  {Array.from({ length: item.roomCount }, (_, rIdx) => {
                                    const desired =
                                      item.perRoomDesiredQuantities?.[sid]?.[rIdx] ?? incPerRoom;
                                    const extra = Math.max(0, desired - incPerRoom);
                                    return (
                                      <div
                                        key={rIdx}
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-[#1E4752]/15 px-2.5 py-1"
                                      >
                                        <span className="text-[11px] font-semibold text-[#1E4752]/75">
                                          Phòng {rIdx + 1}:
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleChangeExtraServiceForRoom(
                                              item.clientItemId,
                                              sid,
                                              rIdx,
                                              incPerRoom,
                                              extra - 1,
                                            )
                                          }
                                          disabled={extra <= 0}
                                          className="w-5 h-5 rounded border border-[#1E4752]/20 flex items-center justify-center disabled:opacity-35 cursor-pointer"
                                        >
                                          -
                                        </button>
                                        <strong className="w-5 text-center text-[#1E4752]">
                                          +{extra}
                                        </strong>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleChangeExtraServiceForRoom(
                                              item.clientItemId,
                                              sid,
                                              rIdx,
                                              incPerRoom,
                                              extra + 1,
                                            )
                                          }
                                          className="w-5 h-5 rounded border border-[#1E4752]/20 flex items-center justify-center cursor-pointer"
                                        >
                                          +
                                        </button>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Quick Add More Room Tiers from Same Hotel */}
            {!loadingCatalog && availableOtherRoomsToAdd.length > 0 && (
              <div className="rounded-2xl bg-white border border-dashed border-[#1E4752]/25 p-5 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#1E4752] flex items-center gap-1.5">
                  <Plus className="w-4 h-4 text-[#E8A700]" />
                  Thêm loại phòng khác hoặc thêm phòng cùng khách sạn vào chung 1 hóa đơn này
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {availableOtherRoomsToAdd.map((rm) => {
                    const inCart = cart.items.find((i) => String(i.roomId) === String(rm.id));
                    return (
                      <button
                        key={rm.id}
                        type="button"
                        onClick={() => handleAddAnotherRoomTier(rm)}
                        className="flex items-center justify-between gap-2 p-3 rounded-xl border border-[#1E4752]/15 hover:border-[#1E4752] bg-[#F8FAFB] hover:bg-white text-left transition-all cursor-pointer tabular-nums"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1E4752] truncate">{rm.name}</p>
                          <p className="text-[11px] text-[#1E4752]/70">
                            {formatVND(parseFloat(rm.pricePerNight) || 0)}/đêm
                            {inCart ? ` · Đã có ${inCart.roomCount} phòng` : ''}
                          </p>
                        </div>
                        <span className="shrink-0 px-2.5 py-1 rounded-lg bg-[#E8A700]/25 text-[11px] font-bold text-[#1E4752]">
                          + Thêm 1
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Representative Contact Info */}
            <div className="rounded-2xl bg-white border border-[#1E4752]/15 p-6 shadow-2xs space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-[#1E4752]/10">
                <User className="w-5 h-5 text-[#1E4752]" />
                <div>
                  <h2 className="font-display text-lg font-bold text-[#1E4752]">
                    Người đại diện thanh toán & nhận phòng cả đoàn
                  </h2>
                  <p className="text-xs text-[#1E4752]/70">
                    Người đại diện sẽ nhận bộ mã vé VE001..VE{String(totalRoomsInCart).padStart(3, '0')} và làm thủ tục check-in hàng loạt cho cả đoàn tại quầy.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-bold mb-1">Họ *</label>
                  <input
                    type="text"
                    value={surname}
                    onChange={(e) => setSurnameOverride(e.target.value)}
                    placeholder="Nguyễn"
                    className="w-full rounded-xl border border-[#1E4752]/20 px-3.5 py-2.5 text-sm focus:border-[#1E4752] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Tên đệm & Tên *</label>
                  <input
                    type="text"
                    value={givenName}
                    onChange={(e) => setGivenNameOverride(e.target.value)}
                    placeholder="Văn A"
                    className="w-full rounded-xl border border-[#1E4752]/20 px-3.5 py-2.5 text-sm focus:border-[#1E4752] focus:outline-none"
                  />
                </div>
                {formErrors.name && (
                  <p className="sm:col-span-2 text-xs text-rose-600 font-semibold">{formErrors.name}</p>
                )}

                <div>
                  <label className="block font-bold mb-1 flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5" />
                    Email nhận hóa đơn & bộ mã vé *
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmailOverride(e.target.value)}
                    className="w-full rounded-xl border border-[#1E4752]/20 px-3.5 py-2.5 text-sm focus:border-[#1E4752] focus:outline-none"
                  />
                  {formErrors.email && (
                    <p className="text-xs text-rose-600 font-semibold mt-1">{formErrors.email}</p>
                  )}
                </div>

                <div>
                  <label className="block font-bold mb-1">Số điện thoại liên hệ (+84) *</label>
                  <input
                    type="tel"
                    value={mobileNumber}
                    onChange={(e) => setMobileOverride(e.target.value)}
                    placeholder="901234567"
                    className="w-full rounded-xl border border-[#1E4752]/20 px-3.5 py-2.5 text-sm tabular-nums focus:border-[#1E4752] focus:outline-none"
                  />
                  {formErrors.phone && (
                    <p className="text-xs text-rose-600 font-semibold mt-1">{formErrors.phone}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold mb-1 flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5" />
                    Ghi chú đoàn (tùy chọn)
                  </label>
                  <textarea
                    rows={2}
                    value={specialNote}
                    onChange={(e) => setSpecialNote(e.target.value)}
                    placeholder="VD: Yêu cầu xếp các phòng gần nhau trên cùng tầng..."
                    className="w-full rounded-xl border border-[#1E4752]/20 px-3.5 py-2 text-sm focus:border-[#1E4752] focus:outline-none resize-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT 5 COLS: BẢNG TỔNG TIỀN 1 HÓA ĐƠN & PHÂN BỔ TỪNG MÃ VÉ VE001..VE00N */}
          <aside className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
            <div className="rounded-2xl bg-white border border-[#1E4752]/20 p-6 shadow-sm space-y-5 tabular-nums">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#1E4752]/10">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#1E4752]">
                    Bảng Tiền Hóa Đơn & Bộ Mã Vé
                  </h2>
                  <p className="text-xs text-[#1E4752]/65">
                    1 giao dịch thu gộp · Mỗi phòng 1 mã vé độc lập
                  </p>
                </div>
                {quoteLoading && (
                  <span className="text-xs font-semibold text-[#1E4752]/70 animate-pulse">
                    Đang tính giá...
                  </span>
                )}
              </div>

              {quoteError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <div>
                    <p className="font-bold">Chưa thể chốt báo giá hóa đơn</p>
                    <p className="mt-0.5">{quoteError}</p>
                  </div>
                </div>
              )}

              {/* Per-Ticket Allocation Table (VE001, VE002, VE003...) */}
              {serverQuote?.ticketLines && serverQuote.ticketLines.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#1E4752]/65 flex items-center gap-1.5">
                    <Ticket className="w-3.5 h-3.5 text-[#E8A700]" />
                    Chi tiết phân bổ {serverQuote.ticketLines.length} mã vé trong hóa đơn
                  </p>
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {serverQuote.ticketLines.map((tk) => (
                      <div
                        key={tk.ticketLabel}
                        className="rounded-xl border border-[#1E4752]/12 bg-[#F8FAFB] p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-bold text-[#1E4752]">
                            <span className="px-2 py-0.5 rounded-md bg-[#1E4752] text-[#E8A700] font-mono text-[11px]">
                              {tk.ticketLabel}
                            </span>
                            <span>{tk.roomTypeName}</span>
                          </span>
                          <strong className="text-[#1E4752]">
                            {formatVND(tk.allocatedPayableAmount)}
                          </strong>
                        </div>
                        <div className="text-[11px] text-[#1E4752]/70 flex flex-wrap justify-between gap-1">
                          <span>
                            Tiền thuê: {formatVND(tk.roomNetAmount)}
                            {tk.roomDiscountAmount > 0
                              ? ` (đã giảm ${formatVND(tk.roomDiscountAmount)})`
                              : ''}
                          </span>
                          {tk.serviceGrossAmount > 0 && (
                            <span>
                              DV mua thêm: {formatVND(tk.serviceNetAmount)}
                              {tk.serviceDiscountAmount > 0
                                ? ` (-${formatVND(tk.serviceDiscountAmount)})`
                                : ''}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Totals Summary */}
              {serverQuote && (
                <div className="space-y-2.5 pt-3 border-t border-[#1E4752]/12 text-xs sm:text-sm">
                  <div className="flex justify-between text-[#1E4752]/80">
                    <span>Tổng tiền phòng gốc ({totalRoomsInCart} phòng × {nightsCount} đêm)</span>
                    <span>{formatVND(serverQuote.roomBaseTotal || 0)}</span>
                  </div>
                  {(serverQuote.servicesGrossTotal || 0) > 0 && (
                    <div className="flex justify-between text-[#1E4752]/80">
                      <span>Dịch vụ mua thêm vượt định mức</span>
                      <span>{formatVND(serverQuote.servicesGrossTotal || 0)}</span>
                    </div>
                  )}
                  {serverQuote.discountTotal > 0 && (
                    <div className="flex justify-between text-emerald-700 font-bold">
                      <span>Ưu đãi giảm trực tiếp trên hóa đơn</span>
                      <span>-{formatVND(serverQuote.discountTotal)}</span>
                    </div>
                  )}
                  <div className="pt-3 border-t border-[#1E4752]/15 flex items-baseline justify-between">
                    <span className="font-bold text-base text-[#1E4752]">
                      Tổng thanh toán (1 Hóa đơn)
                    </span>
                    <span className="text-2xl font-extrabold text-[#1E4752]">
                      {formatVND(serverQuote.payableTotal)}
                    </span>
                  </div>
                  <WalletPaymentOption
                    wallet={wallet}
                    invoiceTotal={Number(serverQuote.payableTotal)}
                    checked={useWallet}
                    disabled={isSubmitting}
                    onChange={setUseWallet}
                  />
                  <p className="text-[11px] text-[#1E4752]/65 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    Giữ chỗ đồng thời toàn bộ {totalRoomsInCart} phòng trong 20 phút khi chuyển sang VNPay.
                  </p>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || quoteLoading || !serverQuote || Boolean(quoteError)}
                className="w-full py-3.5 px-6 rounded-xl bg-[#E8A700] hover:bg-[#d99b00] disabled:opacity-50 text-[#1E4752] font-extrabold text-sm flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? 'Đang khóa chỗ & tạo liên kết VNPay...'
                    : `Thanh toán 1 Hóa đơn (${totalRoomsInCart} phòng)`}
                </span>
              </button>

              <div className="flex items-start gap-2 text-[11px] text-[#1E4752]/70 bg-[#1E4752]/[0.03] p-3 rounded-xl">
                <ShieldCheck className="w-4 h-4 text-[#1E4752] shrink-0 mt-0.5" />
                <span>
                  Khi đến khách sạn, lễ tân chỉ cần mở mã hóa đơn chung để thực hiện <strong>Check-in hàng loạt</strong> cho toàn bộ các mã vé trong đoàn.
                </span>
              </div>
            </div>
          </aside>
        </form>
      </main>

      <FooterCommon />
    </div>
  );
}
