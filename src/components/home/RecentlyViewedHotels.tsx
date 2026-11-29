'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Star, MapPin, History, ArrowRight } from 'lucide-react';
import { analyticsApi, type RecentlyViewedHotel } from '@/services/api/analytics.api';
import LuxurySectionHeader from '@/components/hotel-shared/LuxurySectionHeader';

const BACKEND_URL = (process.env.NEXT_PUBLIC_API_BASE_URL || process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');
const PLACEHOLDER_IMAGE = '/images/hotel-placeholder.png';

const getImageUrl = (url?: string | null) => {
  if (!url) return PLACEHOLDER_IMAGE;
  if (url.startsWith('http')) return url;
  return `${BACKEND_URL}${url}`;
};

const formatVND = (amount?: number | null) => {
  if (!amount) return 'Xem báo giá';
  return (
    new Intl.NumberFormat('vi-VN', {
      style: 'decimal',
      maximumFractionDigits: 0,
    }).format(amount) + ' ₫'
  );
};

export default function RecentlyViewedHotels() {
  const [hotels, setHotels] = useState<RecentlyViewedHotel[]>([]);
  const [loading, setLoading] = useState(true);
  const [startIndex, setStartIndex] = useState(0);

  useEffect(() => {
    let active = true;
    const loadRecentlyViewed = async () => {
      try {
        const apiHotels = await analyticsApi.getRecentlyViewed(10);
        let localHotels: RecentlyViewedHotel[] = [];
        if (typeof window !== 'undefined') {
          const raw = localStorage.getItem('traveleke_recently_viewed');
          if (raw) {
            try {
              localHotels = JSON.parse(raw);
            } catch {
              localHotels = [];
            }
          }
        }

        const mergedMap = new Map<string, RecentlyViewedHotel>();
        localHotels.forEach((h) => mergedMap.set(String(h.hotelId), h));
        apiHotels.forEach((h) => mergedMap.set(String(h.hotelId), h));

        if (active) setHotels(Array.from(mergedMap.values()));
      } catch {
        // Ignore non-critical history error
      } finally {
        if (active) setLoading(false);
      }
    };

    loadRecentlyViewed();
    return () => {
      active = false;
    };
  }, []);

  if (!loading && hotels.length === 0) {
    return null;
  }

  const itemsPerPage = 4;
  const canNext = startIndex + itemsPerPage < hotels.length;
  const canPrev = startIndex > 0;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <LuxurySectionHeader
        title="Điểm lưu trú bạn vừa xem"
        subtitle="Tiếp tục xem hạng phòng và hoàn tất kế hoạch lưu trú đang dang dở."
        align="left"
        action={
          hotels.length > itemsPerPage ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!canPrev}
                onClick={() => canPrev && setStartIndex((prev) => prev - 1)}
                className="w-9.5 h-9.5 rounded-xl border border-[#1E4752]/20 bg-white text-[#1E4752] hover:bg-[#1E4752]/6 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Lịch sử trước"
              >
                <ChevronLeft className="w-4.5 h-4.5" />
              </button>
              <button
                type="button"
                disabled={!canNext}
                onClick={() => canNext && setStartIndex((prev) => prev + 1)}
                className="w-9.5 h-9.5 rounded-xl border border-[#1E4752]/20 bg-white text-[#1E4752] hover:bg-[#1E4752]/6 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Lịch sử sau"
              >
                <ChevronRight className="w-4.5 h-4.5" />
              </button>
            </div>
          ) : undefined
        }
      />

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 rounded-2xl lux-shimmer border border-[#1E4752]/10" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {hotels.slice(startIndex, startIndex + itemsPerPage).map((hotel) => {
            const stars = hotel.starRating || 5;

            return (
              <Link
                key={hotel.hotelId}
                href={`/hotels_home/${hotel.hotelId}`}
                className="lux-card-hover group flex items-center gap-3.5 rounded-2xl bg-white border border-[#1E4752]/14 p-3"
              >
                <div className="relative h-20 w-20 shrink-0 rounded-xl overflow-hidden bg-[#1E4752]/6">
                  <img
                    src={getImageUrl(hotel.coverImageUrl)}
                    alt={hotel.name}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = PLACEHOLDER_IMAGE;
                    }}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 text-xs font-semibold text-[#1E4752]/75 tabular-nums">
                    <History className="w-3 h-3 text-[#1E4752]" />
                    <span>{stars}</span>
                    <Star className="w-3 h-3 text-[#E8A700] fill-[#E8A700]" />
                  </div>
                  <h3 className="font-bold text-sm text-[#1E4752] truncate group-hover:underline mt-0.5">
                    {hotel.name}
                  </h3>
                  {hotel.address && (
                    <p className="truncate text-xs text-[#1E4752]/70 flex items-center gap-1 mt-0.5">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span className="truncate">{hotel.address}</span>
                    </p>
                  )}
                  <div className="mt-1.5 flex items-center justify-between text-xs font-extrabold text-[#1E4752] tabular-nums">
                    <span>{formatVND(hotel.minPricePerNight)}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#1E4752] group-hover:translate-x-0.5 transition-transform" />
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
