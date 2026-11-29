'use client';

import {
  FormEvent,
  useCallback,
  useEffect,
  useState,
} from 'react';
import Link from 'next/link';
import Header from '@/components/common/HeaderCommon';
import Footer from '@/components/common/FooterCommon';
import { hotelSearchApi } from '@/services/api/hotel-search.api';
import {
  HotelSearchItem,
  HotelSearchMeta,
} from '@/types/hotel-search';
import {
  ArrowRight,
  Building2,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
  Star,
} from 'lucide-react';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001';
const PLACEHOLDER_IMAGE = '/images/room-placeholder.png';

const getHotelImageUrl = (imageUrl: string | null) => {
  if (!imageUrl) return PLACEHOLDER_IMAGE;
  if (imageUrl.startsWith('http')) return imageUrl;
  return `${BACKEND_URL}${imageUrl}`;
};

export default function HotelSearchPage() {
  const [keyword, setKeyword] = useState('');
  const [starRating, setStarRating] = useState<number | undefined>();
  const [hotels, setHotels] = useState<HotelSearchItem[]>([]);
  const [meta, setMeta] = useState<HotelSearchMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const searchHotels = useCallback(
    async (
      searchKeyword = '',
      selectedStarRating?: number,
      page = 1,
    ) => {
      try {
        setLoading(true);
        setError('');

        const result = await hotelSearchApi.search({
          keyword: searchKeyword.trim() || undefined,
          starRating: selectedStarRating,
          status: 'ACTIVE',
          page,
          perPage: 10,
        });

        setHotels(result.data);
        setMeta(result.meta);
      } catch (err) {
        console.error('Lỗi search hotel:', err);
        setError(
          err instanceof Error
            ? err.message
            : 'Không thể tìm kiếm khách sạn.',
        );
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void Promise.resolve().then(() => searchHotels('', undefined, 1));
  }, [searchHotels]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void searchHotels(keyword, starRating, 1);
  };

  const handlePreviousPage = () => {
    if (!meta || meta.page <= 1) return;
    void searchHotels(keyword, starRating, meta.page - 1);
  };

  const handleNextPage = () => {
    if (!meta || meta.page >= meta.totalPages) return;
    void searchHotels(keyword, starRating, meta.page + 1);
  };

  return (
    <div className="luxury-site flex flex-col min-h-dvh bg-white text-[#1E4752]">
      <Header />

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <div className="mb-8 border-b border-[#1E4752]/10 pb-6">
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E4752]/75 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E8A700]" />
            Danh bạ lưu trú Traveleke
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1E4752] tracking-tight">
            Tìm kiếm khách sạn
          </h1>
          <p className="mt-1.5 text-sm text-[#1E4752]/75">
            Khám phá các khách sạn & khu nghỉ dưỡng tiêu chuẩn cao trên toàn quốc
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="mb-8 flex flex-col gap-3 rounded-2xl border border-[#1E4752]/15 bg-white p-4 sm:p-5 shadow-2xs md:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#1E4752]/50" />
            <input
              type="text"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="Nhập tên khách sạn hoặc địa chỉ..."
              className="w-full rounded-xl border border-[#1E4752]/20 bg-white pl-10 pr-4 py-2.5 text-sm font-medium text-[#1E4752] outline-none focus:border-[#1E4752] focus:ring-2 focus:ring-[#1E4752]/15 transition"
            />
          </div>

          <select
            value={starRating ?? ''}
            onChange={(event) => {
              const value = event.target.value;
              setStarRating(value ? Number(value) : undefined);
            }}
            aria-label="Hạng sao khách sạn"
            className="rounded-xl border border-[#1E4752]/20 bg-white px-4 py-2.5 text-sm font-semibold text-[#1E4752] outline-none focus:border-[#1E4752] focus:ring-2 focus:ring-[#1E4752]/15 transition"
          >
            <option value="">Tất cả hạng sao</option>
            <option value="5">5 sao</option>
            <option value="4">4 sao</option>
            <option value="3">3 sao</option>
            <option value="2">2 sao</option>
            <option value="1">1 sao</option>
          </select>

          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-[#E8A700] hover:bg-[#d99b00] px-6 py-2.5 text-sm font-bold text-[#1E4752] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer shadow-2xs transition"
          >
            {loading ? 'Đang tìm...' : 'Tìm kiếm'}
          </button>
        </form>

        {error && (
          <div className="mb-6 rounded-xl border border-[#1E4752]/20 bg-[#E8A700]/15 p-4 text-sm font-semibold text-[#1E4752]">
            {error}
          </div>
        )}

        {meta && !error && !loading && (
          <div className="mb-4 text-sm font-medium text-[#1E4752]/75">
            Tìm thấy{' '}
            <strong className="font-bold text-[#1E4752] tabular-nums">{meta.total}</strong>{' '}
            cơ sở lưu trú đang hoạt động
          </div>
        )}

        {loading && (
          <div className="space-y-4">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="flex flex-col md:flex-row gap-5 rounded-2xl border border-[#1E4752]/10 bg-white p-5"
              >
                <div className="h-48 w-full md:w-72 rounded-xl lux-shimmer shrink-0" />
                <div className="flex-1 space-y-3 py-2">
                  <div className="h-5 w-2/3 rounded-md lux-shimmer" />
                  <div className="h-4 w-1/2 rounded-md lux-shimmer" />
                  <div className="h-12 w-full rounded-md lux-shimmer" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && !error && hotels.length === 0 && (
          <div className="rounded-2xl border border-[#1E4752]/12 bg-white p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#1E4752]/[0.05] text-[#1E4752] flex items-center justify-center mx-auto">
              <Building2 className="w-6 h-6 opacity-60" />
            </div>
            <p className="text-sm font-bold text-[#1E4752]">
              Không tìm thấy khách sạn phù hợp
            </p>
            <p className="text-xs text-[#1E4752]/70">
              Vui lòng thử từ khóa khác hoặc bỏ lọc hạng sao.
            </p>
          </div>
        )}

        {!loading && hotels.length > 0 && (
          <div className="space-y-4">
            {hotels.map((hotel) => (
              <article
                key={hotel.id}
                className="group overflow-hidden rounded-2xl border border-[#1E4752]/12 bg-white shadow-2xs hover:shadow-md hover:border-[#1E4752]/30 transition-all md:flex"
              >
                <Link
                  href={`/hotels_home/${hotel.id}`}
                  className="h-56 w-full shrink-0 md:h-auto md:w-72 overflow-hidden bg-[#1E4752]/5 block"
                >
                  <img
                    src={getHotelImageUrl(hotel.coverImageUrl)}
                    alt={hotel.name}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    onError={(event) => {
                      event.currentTarget.src = PLACEHOLDER_IMAGE;
                    }}
                  />
                </Link>

                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    {hotel.starRating ? (
                      <div className="flex items-center gap-1.5 mb-2">
                        <div className="flex items-center gap-0.5 text-[#E8A700]">
                          {Array.from({ length: hotel.starRating }).map((_, i) => (
                            <Star key={i} className="h-3.5 w-3.5 fill-[#E8A700]" />
                          ))}
                        </div>
                        <span className="font-semibold text-xs text-[#1E4752]/75 tabular-nums">
                          {hotel.starRating} sao
                        </span>
                      </div>
                    ) : null}

                    <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1E4752]">
                      <Link href={`/hotels_home/${hotel.id}`} className="hover:underline underline-offset-4">
                        {hotel.name}
                      </Link>
                    </h2>

                    {hotel.address && (
                      <p className="mt-1.5 text-xs sm:text-sm text-[#1E4752]/75 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#1E4752]/60 shrink-0" />
                        <span>{hotel.address}</span>
                      </p>
                    )}

                    {hotel.description && (
                      <p className="mt-2.5 line-clamp-2 text-xs sm:text-sm text-[#1E4752]/70 leading-relaxed">
                        {hotel.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 pt-4 border-t border-[#1E4752]/10 flex items-center justify-between gap-3">
                    <span className="tabular-nums text-sm font-bold text-[#1E4752]">
                      {hotel.minPricePerNight
                        ? `Từ ${new Intl.NumberFormat('vi-VN').format(hotel.minPricePerNight)} ₫ / đêm`
                        : 'Xem bảng giá phòng'}
                    </span>

                    <Link
                      href={`/hotels_home/${hotel.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#E8A700] hover:bg-[#d99b00] px-4 py-2 text-xs sm:text-sm font-bold text-[#1E4752] transition"
                    >
                      <span>Xem chi tiết</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {meta && !error && meta.totalPages > 1 && (
          <div className="mt-8 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={handlePreviousPage}
              disabled={loading || meta.page <= 1}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#1E4752]/20 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#1E4752] hover:bg-[#1E4752]/5 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Trang trước</span>
            </button>

            <div className="tabular-nums rounded-xl bg-[#1E4752] px-4 py-2.5 text-xs sm:text-sm font-bold text-white">
              Trang {meta.page} / {meta.totalPages}
            </div>

            <button
              type="button"
              onClick={handleNextPage}
              disabled={loading || meta.page >= meta.totalPages}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#1E4752]/20 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#1E4752] hover:bg-[#1E4752]/5 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              <span>Trang sau</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
