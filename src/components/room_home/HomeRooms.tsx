'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCustomerAuth } from '@/features/auth/context/CustomerAuthContext';

import Header from '@/components/common/HeaderCommon';
import Footer from '@/components/common/FooterCommon';
import {
  BedDouble,
  Check,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Star,
  User,
  Users,
} from 'lucide-react';

import { homeRoomApi } from '@/services/api/home-room.api';
import { Room, RoomSearchParams } from '@/types/room';

interface HomeRoomsProps {
  hotelId?: string;
}

interface RoomWithHotel extends Room {
  hotel?: {
    id?: string | number;
    name?: string;
    address?: string;
    starRating?: number;
    images?: { imageUrl?: string }[];
  };
}

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001';
const PLACEHOLDER_IMAGE = '/images/room-placeholder.png';
const DEFAULT_LIMIT = 12;

const getImageUrl = (url?: string | null) => {
  if (!url) return PLACEHOLDER_IMAGE;
  if (url.startsWith('http')) return url;
  return `${BACKEND_URL}${url}`;
};

export default function HomeRooms({ hotelId }: HomeRoomsProps) {
  const router = useRouter();
  const { isCustomerAuthenticated } = useCustomerAuth();

  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [keyword, setKeyword] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [maxAdults, setMaxAdults] = useState('');
  const [maxChildren, setMaxChildren] = useState('');
  const [bedType, setBedType] = useState('');
  const [minRating, setMinRating] = useState('');

  const [searchParams, setSearchParams] = useState<RoomSearchParams>({
    page: 1,
    limit: DEFAULT_LIMIT,
    status: 'AVAILABLE',
  });

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    const fetchRooms = async () => {
      try {
        setLoading(true);
        setError('');

        const params: RoomSearchParams = {
          ...searchParams,
          page,
          limit: DEFAULT_LIMIT,
          status: 'AVAILABLE',
        };

        if (hotelId) {
          params.hotelId = Number(hotelId);
        }

        const result = await homeRoomApi.searchRooms(params);
        setRooms(Array.isArray(result?.data) ? result.data : []);
        setTotal(result?.meta?.total ?? 0);
        setTotalPages(result?.meta?.totalPages ?? 0);
      } catch (err) {
        console.error('Lỗi tìm kiếm phòng:', err);
        setError('Không thể tải danh sách phòng.');
        setRooms([]);
        setTotal(0);
        setTotalPages(0);
      } finally {
        setLoading(false);
      }
    };

    void fetchRooms();
  }, [hotelId, page, searchParams]);

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
      setError('Giá tối thiểu không được lớn hơn giá tối đa.');
      return;
    }

    setError('');

    const params: RoomSearchParams = {
      keyword: keyword.trim() || undefined,
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      maxAdults: maxAdults ? Number(maxAdults) : undefined,
      maxChildren: maxChildren !== '' ? Number(maxChildren) : undefined,
      bedType: bedType.trim() || undefined,
      minRating: minRating ? Number(minRating) : undefined,
      status: 'AVAILABLE',
      page: 1,
      limit: DEFAULT_LIMIT,
    };

    setPage(1);
    setSearchParams(params);
  };

  const handleReset = () => {
    setKeyword('');
    setMinPrice('');
    setMaxPrice('');
    setMaxAdults('');
    setMaxChildren('');
    setBedType('');
    setMinRating('');
    setPage(1);
    setSearchParams({
      page: 1,
      limit: DEFAULT_LIMIT,
      status: 'AVAILABLE',
    });
    setError('');
  };

  const handlePreviousPage = () => {
    if (page > 1) {
      setPage((current) => current - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleNextPage = () => {
    if (page < totalPages) {
      setPage((current) => current + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBookRoom = (room: Room) => {
    const typedRoom = room as RoomWithHotel;
    const bookingData = {
      hotelId: room.hotelId || hotelId || null,
      hotelName: typedRoom.hotel?.name || 'Khách sạn',
      hotelAddress: typedRoom.hotel?.address || '',
      hotelStar: typedRoom.hotel?.starRating || 5,
      hotelImage:
        typedRoom.hotel?.images?.[0]?.imageUrl ||
        getImageUrl(room.images?.[0]?.imageUrl),
      roomId: room.id,
      roomName: room.name,
      roomPrice: room.pricePerNight,
      bedCount: room.bedCount || 1,
      bedType: room.bedType || 'Tiêu chuẩn',
      maxAdults: room.maxAdults || 2,
      maxChildren: room.maxChildren ?? 0,
      availableRooms: room.availableRooms || 1,
      checkInTime: '14:00:00',
      checkOutTime: '12:00:00',
    };

    if (typeof window !== 'undefined') {
      sessionStorage.setItem('traveleke_pending_order', JSON.stringify(bookingData));
    }

    const targetUrl = `/process-order?roomId=${room.id}${
      room.hotelId || hotelId ? `&hotelId=${room.hotelId || hotelId}` : ''
    }`;
    if (!isCustomerAuthenticated) {
      router.push(`/customer-login?redirect=${encodeURIComponent(targetUrl)}`);
    } else {
      router.push(targetUrl);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-[#1E4752]/20 bg-white px-3.5 py-2.5 text-sm font-medium text-[#1E4752] outline-none transition focus:border-[#1E4752] focus:ring-2 focus:ring-[#1E4752]/15';

  return (
    <div className="luxury-site flex flex-col min-h-dvh bg-white text-[#1E4752]">
      <Header />

      <main className="flex-1 bg-white">
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
          <div className="mb-8 border-b border-[#1E4752]/10 pb-6">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E4752]/75 mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E8A700]" />
              Bộ sưu tập hạng phòng tuyển chọn
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1E4752] tracking-tight">
              {hotelId
                ? 'Danh sách phòng của khách sạn'
                : 'Khám phá bộ sưu tập phòng nghỉ'}
            </h1>
            <p className="mt-1.5 text-sm text-[#1E4752]/75">
              Tìm hạng phòng phù hợp với nhu cầu lưu trú và ngân sách của quý khách.
            </p>
          </div>

          <form
            onSubmit={handleSearch}
            className="mb-10 rounded-2xl border border-[#1E4752]/12 bg-[#1E4752]/[0.02] p-5 sm:p-6 shadow-2xs"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#1E4752]/80">
                  Từ khóa
                </label>
                <input
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Tên phòng, loại giường..."
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#1E4752]/80">
                  Giá từ (₫)
                </label>
                <input
                  type="number"
                  min="0"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  placeholder="500000"
                  className={`tabular-nums ${inputCls}`}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#1E4752]/80">
                  Giá đến (₫)
                </label>
                <input
                  type="number"
                  min="0"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="3000000"
                  className={`tabular-nums ${inputCls}`}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#1E4752]/80">
                  Loại giường
                </label>
                <input
                  type="text"
                  value={bedType}
                  onChange={(e) => setBedType(e.target.value)}
                  placeholder="Giường đôi, King..."
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#1E4752]/80">
                  Người lớn
                </label>
                <input
                  type="number"
                  min="1"
                  value={maxAdults}
                  onChange={(e) => setMaxAdults(e.target.value)}
                  placeholder="2"
                  className={`tabular-nums ${inputCls}`}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#1E4752]/80">
                  Trẻ em
                </label>
                <input
                  type="number"
                  min="0"
                  value={maxChildren}
                  onChange={(e) => setMaxChildren(e.target.value)}
                  placeholder="0"
                  className={`tabular-nums ${inputCls}`}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#1E4752]/80">
                  Đánh giá tối thiểu
                </label>
                <select
                  value={minRating}
                  onChange={(e) => setMinRating(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Tất cả</option>
                  <option value="5">5 sao</option>
                  <option value="4">Từ 4 sao</option>
                  <option value="3">Từ 3 sao</option>
                  <option value="2">Từ 2 sao</option>
                  <option value="1">Từ 1 sao</option>
                </select>
              </div>

              <div className="flex items-end gap-2.5">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 rounded-xl bg-[#E8A700] hover:bg-[#d99b00] px-4 py-2.5 text-sm font-bold text-[#1E4752] active:scale-[0.985] transition disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer shadow-2xs"
                >
                  {loading ? 'Đang tìm...' : 'Tìm phòng'}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={loading}
                  className="rounded-xl border border-[#1E4752]/20 bg-white px-4 py-2.5 text-sm font-semibold text-[#1E4752] transition hover:bg-[#1E4752]/5 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                >
                  Đặt lại
                </button>
              </div>
            </div>
          </form>

          {!loading && !error && rooms.length > 0 && (
            <div className="mb-6 flex items-center justify-between">
              <p className="text-sm font-medium text-[#1E4752]/75">
                Tìm thấy{' '}
                <strong className="font-bold text-[#1E4752] tabular-nums">{total}</strong>{' '}
                phòng phù hợp
              </p>

              {totalPages > 0 && (
                <p className="text-xs font-semibold text-[#1E4752]/70 tabular-nums">
                  Trang {page} / {totalPages}
                </p>
              )}
            </div>
          )}

          {loading && (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-[#1E4752]/10 bg-white overflow-hidden"
                >
                  <div className="h-52 w-full lux-shimmer" />
                  <div className="p-5 space-y-3">
                    <div className="h-5 w-2/3 rounded lux-shimmer" />
                    <div className="h-4 w-full rounded lux-shimmer" />
                    <div className="h-8 w-1/2 rounded lux-shimmer mt-4" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loading && error && (
            <div className="rounded-2xl border border-[#1E4752]/20 bg-[#E8A700]/15 px-4 py-8 text-center text-sm font-semibold text-[#1E4752]">
              {error}
            </div>
          )}

          {!loading && !error && rooms.length === 0 && (
            <div className="rounded-2xl border border-[#1E4752]/12 bg-white py-16 text-center text-sm font-semibold text-[#1E4752]/75">
              Không tìm thấy phòng phù hợp với điều kiện tìm kiếm.
            </div>
          )}

          {!loading && !error && rooms.length > 0 && (
            <>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {rooms.map((room) => {
                  const priceNum = parseFloat(room.pricePerNight) || 0;
                  const ratingVal = Number(room.rating || 0);

                  return (
                    <article
                      key={room.id}
                      className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#1E4752]/12 bg-white shadow-2xs hover:shadow-md hover:border-[#1E4752]/30 transition-all"
                    >
                      <div className="relative h-56 w-full overflow-hidden bg-[#1E4752]/5">
                        <img
                          src={getImageUrl(room.coverImageUrl)}
                          alt={room.name}
                          className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                          onError={(e) => {
                            e.currentTarget.src = PLACEHOLDER_IMAGE;
                          }}
                        />

                        {room.roomSize ? (
                          <div className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-[#1E4752]/90 px-3 py-1 text-xs font-semibold text-white shadow-2xs tabular-nums">
                            <Maximize2 className="h-3.5 w-3.5 text-[#E8A700]" />
                            <span>{room.roomSize} m²</span>
                          </div>
                        ) : null}

                        {ratingVal > 0 ? (
                          <div className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-[#1E4752] shadow-2xs border border-[#1E4752]/10 tabular-nums">
                            <Star className="h-3.5 w-3.5 fill-[#E8A700] text-[#E8A700]" />
                            <span>{ratingVal.toFixed(1)}</span>
                          </div>
                        ) : null}
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-5">
                        <div>
                          <h2 className="font-display text-xl font-semibold text-[#1E4752] line-clamp-1">
                            {room.name}
                          </h2>

                          {room.description && (
                            <p className="mt-1 line-clamp-2 text-xs sm:text-sm leading-relaxed text-[#1E4752]/70">
                              {room.description}
                            </p>
                          )}

                          <div className="tabular-nums mt-3 flex flex-wrap items-center gap-1.5 text-xs text-[#1E4752]">
                            <span className="inline-flex items-center gap-1 rounded-lg border border-[#1E4752]/12 bg-[#1E4752]/[0.04] px-2.5 py-1 font-medium">
                              <BedDouble className="h-3.5 w-3.5 text-[#1E4752]/75" />
                              <span>{room.bedCount} {room.bedType || 'giường'}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-lg border border-[#1E4752]/12 bg-[#1E4752]/[0.04] px-2.5 py-1 font-medium">
                              <User className="h-3.5 w-3.5 text-[#1E4752]/75" />
                              <span>{room.maxAdults} người lớn</span>
                            </span>
                            {Number(room.maxChildren) > 0 && (
                              <span className="inline-flex items-center gap-1 rounded-lg border border-[#1E4752]/12 bg-[#1E4752]/[0.04] px-2.5 py-1 font-medium">
                                <Users className="h-3.5 w-3.5 text-[#1E4752]/75" />
                                <span>{room.maxChildren} trẻ em</span>
                              </span>
                            )}
                          </div>

                          <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-[#1E4752]">
                            <span className="w-4 h-4 rounded-full bg-[#1E4752] text-[#E8A700] flex items-center justify-center shrink-0">
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            </span>
                            <span>Hỗ trợ giữ phòng & thanh toán VNPay</span>
                          </p>
                        </div>

                        <div className="mt-5 border-t border-[#1E4752]/10 pt-3.5 flex items-end justify-between gap-2">
                          <div>
                            <div className="flex items-baseline gap-1 tabular-nums">
                              <span className="text-xl font-extrabold text-[#1E4752]">
                                {new Intl.NumberFormat('vi-VN').format(priceNum)} ₫
                              </span>
                            </div>
                            <p className="text-xs text-[#1E4752]/65">/ phòng / đêm</p>
                            {room.availableRooms <= 5 && room.availableRooms > 0 && (
                              <p className="tabular-nums text-xs font-bold text-[#1E4752] mt-0.5">
                                Chỉ còn {room.availableRooms} phòng
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleBookRoom(room)}
                            className="rounded-xl bg-[#E8A700] hover:bg-[#d99b00] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#1E4752] shadow-2xs active:scale-[0.985] transition-all cursor-pointer"
                          >
                            Đặt ngay
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handlePreviousPage}
                    disabled={page <= 1}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#1E4752]/20 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#1E4752] transition hover:bg-[#1E4752]/5 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Trang trước</span>
                  </button>

                  <span className="tabular-nums rounded-xl bg-[#1E4752] px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-2xs">
                    {page} / {totalPages}
                  </span>

                  <button
                    type="button"
                    onClick={handleNextPage}
                    disabled={page >= totalPages}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#1E4752]/20 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#1E4752] transition hover:bg-[#1E4752]/5 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    <span>Trang sau</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
