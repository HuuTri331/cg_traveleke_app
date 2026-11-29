'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Building2, ShieldAlert, ArrowRight } from 'lucide-react';

import Header from '@/components/common/HeaderCommon';
import Footer from '@/components/common/FooterCommon';
import { useCustomerAuth } from '@/features/auth/context/CustomerAuthContext';
import { apiClient } from '@/services/api/client';
import type { Room } from '@/types/room';

interface BookingFormProps {
  roomId: string;
}

export default function BookingForm({ roomId }: BookingFormProps) {
  const router = useRouter();
  const { isCustomerAuthenticated, isCustomerLoading } = useCustomerAuth();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isCustomerLoading) return;

    if (!isCustomerAuthenticated) {
      const targetRedirect = `/booking/${encodeURIComponent(roomId)}`;
      router.replace(`/customer-login?redirect=${encodeURIComponent(targetRedirect)}`);
      return;
    }

    if (!roomId || !roomId.trim()) {
      Promise.resolve().then(() => {
        setErrorMsg('Không tìm thấy mã loại phòng hợp lệ. Vui lòng chọn khách sạn và loại phòng trước khi đặt.');
      });
      return;
    }

    let cancelled = false;
    apiClient
      .get<{ data?: Room } | Room>(`/rooms/${encodeURIComponent(roomId.trim())}`)
      .then((res) => {
        if (cancelled) return;
        const payload = res.data as { data?: Room } & Partial<Room>;
        const room: Partial<Room> | undefined = payload?.data ?? payload;
        if (!room || !room.id || !room.hotelId) {
          setErrorMsg('Loại phòng này không tồn tại hoặc chưa gắn với khách sạn hợp lệ.');
          return;
        }
        router.replace(
          `/process-order?hotelId=${encodeURIComponent(String(room.hotelId))}&roomId=${encodeURIComponent(String(room.id))}`,
        );
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMsg('Không tìm thấy thông tin loại phòng đã chọn hoặc phòng đã ngừng phục vụ.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isCustomerLoading, isCustomerAuthenticated, roomId, router]);

  if (errorMsg) {
    return (
      <div className="luxury-site min-h-dvh bg-white text-[#1E4752] flex flex-col">
        <Header />
        <main className="flex-1 flex items-center justify-center px-4 py-16">
          <div className="max-w-lg w-full rounded-2xl border border-[#1E4752]/15 bg-white p-8 text-center shadow-sm">
            <div className="w-14 h-14 rounded-2xl bg-[#1E4752] text-[#E8A700] flex items-center justify-center mx-auto mb-4">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <h1 className="font-display text-2xl font-semibold text-[#1E4752] mb-2">
              Chưa thể mở trang thanh toán
            </h1>
            <p className="text-sm text-[#1E4752]/75 leading-relaxed mb-6">{errorMsg}</p>
            <Link
              href="/hotels_home"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E8A700] hover:bg-[#d99b00] px-6 py-3 text-sm font-bold text-[#1E4752] transition"
            >
              <Building2 className="w-4 h-4" />
              <span>Chọn khách sạn & loại phòng</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="luxury-site min-h-dvh bg-white text-[#1E4752] flex flex-col">
      <Header />
      <main className="flex-1 max-w-xl w-full mx-auto px-4 py-16 flex flex-col justify-center">
        <div className="rounded-2xl border border-[#1E4752]/12 bg-white p-8 space-y-4 text-center">
          <div className="w-14 h-14 rounded-2xl lux-shimmer mx-auto" />
          <div className="h-5 w-56 rounded lux-shimmer mx-auto" />
          <p className="text-xs font-medium text-[#1E4752]/70">
            Đang xác thực đăng nhập và thông tin hạng phòng...
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
