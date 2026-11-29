'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Star, MapPin, ChevronLeft, ChevronRight, ArrowUpRight } from 'lucide-react';
import { analyticsApi, type TopHotelOfMonth } from '@/services/api/analytics.api';
import LuxurySectionHeader from '@/components/hotel-shared/LuxurySectionHeader';

const BACKEND_URL = (process.env.NEXT_PUBLIC_API_BASE_URL || process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');
const PLACEHOLDER_IMAGE = '/images/hotel-placeholder.png';

const getImageUrl = (url?: string | null) => {
  if (!url) return PLACEHOLDER_IMAGE;
  if (url.startsWith('http')) return url;
  return `${BACKEND_URL}${url}`;
};

const formatVND = (amount?: number | null) => {
  if (!amount) return 'Xem theo ngày';
  return (
    new Intl.NumberFormat('vi-VN', {
      style: 'decimal',
      maximumFractionDigits: 0,
    }).format(amount) + ' ₫'
  );
};

export default function TopMonthHotelsSection() {
  const [hotels, setHotels] = useState<TopHotelOfMonth[]>([]);
  const [loading, setLoading] = useState(true);
  const [startIndex, setStartIndex] = useState(0);

  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    let active = true;
    analyticsApi
      .getTopHotelsOfMonth(currentMonth, currentYear, 8)
      .then((data) => {
        if (active) setHotels(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [currentMonth, currentYear]);

  if (!loading && hotels.length === 0) {
    return null;
  }

  const itemsPerPage = 4;
  const canNext = startIndex + itemsPerPage < hotels.length;
  const canPrev = startIndex > 0;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18">
      <LuxurySectionHeader
        eyebrow={`Thống kê tháng ${currentMonth}/${currentYear}`}
        title="Điểm lưu trú được du khách lựa chọn nhiều nhất"
        subtitle="Xếp hạng thực tế dựa trên tần suất tìm kiếm và đặt phòng trong tháng."
        align="left"
        action={
          hotels.length > itemsPerPage ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!canPrev}
                onClick={() => canPrev && setStartIndex((prev) => prev - 1)}
                className="w-10 h-10 rounded-xl border border-[#1E4752]/20 bg-white text-[#1E4752] hover:bg-[#1E4752]/6 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Trang xếp hạng trước"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                disabled={!canNext}
                onClick={() => (canNext ? setStartIndex((prev) => prev + 1) : setStartIndex(0))}
                className="w-10 h-10 rounded-xl border border-[#1E4752]/20 bg-white text-[#1E4752] hover:bg-[#1E4752]/6 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Trang xếp hạng sau"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          ) : undefined
        }
      />

      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-36 rounded-2xl lux-shimmer border border-[#1E4752]/10" />
          ))}
        </div>
      )}

      {/* Distinct 2-Column Editorial Horizontal Ranked Cards (Avoids repeating 4-col vertical grid) */}
      {!loading && hotels.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {hotels.slice(startIndex, startIndex + itemsPerPage).map((hotel, idx) => {
            const rank = startIndex + idx + 1;
            const stars = hotel.starRating || 5;

            return (
              <Link
                key={hotel.hotelId}
                href={`/hotels_home/${hotel.hotelId}`}
                className="lux-card-hover group flex flex-col sm:flex-row rounded-2xl bg-white border border-[#1E4752]/14 overflow-hidden"
              >
                <div className="relative sm:w-48 h-44 sm:h-auto shrink-0 overflow-hidden bg-[#1E4752]/6">
                  <img
                    src={getImageUrl(hotel.coverImageUrl)}
                    alt={hotel.name}
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = PLACEHOLDER_IMAGE;
                    }}
                  />
                  <div className="absolute top-3 left-3 h-8 min-w-8 px-2 rounded-lg bg-[#1E4752] text-[#E8A700] flex items-center justify-center font-mono font-bold text-xs tabular-nums">
                    #{rank}
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-5 justify-between">
                  <div>
                    <div className="flex items-center gap-1 text-xs font-bold text-[#1E4752] tabular-nums mb-1">
                      <Star className="w-3.5 h-3.5 text-[#E8A700] fill-[#E8A700]" />
                      <span>{stars} sao</span>
                    </div>
                    <h3 className="font-bold text-base text-[#1E4752] line-clamp-1 group-hover:underline">
                      {hotel.name}
                    </h3>
                    {hotel.address && (
                      <p className="mt-1 line-clamp-1 text-xs text-[#1E4752]/75 flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#1E4752] shrink-0" />
                        <span>{hotel.address}</span>
                      </p>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#1E4752]/10 flex items-center justify-between">
                    <div>
                      <span className="text-xs text-[#1E4752]/70 block">Giá tham khảo</span>
                      <span className="text-sm font-extrabold text-[#1E4752] tabular-nums">
                        {formatVND(hotel.minPricePerNight)}
                        {hotel.minPricePerNight ? <span className="font-normal text-xs text-[#1E4752]/70"> / đêm</span> : null}
                      </span>
                    </div>

                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1E4752] group-hover:translate-x-0.5 transition-transform">
                      <span>Khám phá</span>
                      <ArrowUpRight className="w-4 h-4 text-[#1E4752]" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
