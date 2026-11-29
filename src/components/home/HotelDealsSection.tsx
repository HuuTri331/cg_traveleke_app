'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { MapPin, Star, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { hotelSearchApi } from '@/services/api/hotel-search.api';
import type { HotelSearchItem } from '@/types/hotel-search';
import LuxurySectionHeader from '@/components/hotel-shared/LuxurySectionHeader';

const BACKEND_URL = (process.env.NEXT_PUBLIC_API_BASE_URL || process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');
const PLACEHOLDER_IMAGE = '/images/hotel-placeholder.png';

const getImageUrl = (url?: string | null) => {
  if (!url) return PLACEHOLDER_IMAGE;
  if (url.startsWith('http')) return url;
  return `${BACKEND_URL}${url}`;
};

const formatVND = (amount: number) => {
  return (
    new Intl.NumberFormat('vi-VN', {
      style: 'decimal',
      maximumFractionDigits: 0,
    }).format(amount) + ' ₫'
  );
};

const getCityFromAddress = (address?: string | null): string => {
  if (!address) return 'Việt Nam';
  const lower = address.toLowerCase();
  if (lower.includes('hà nội') || lower.includes('ha noi')) return 'Hà Nội';
  if (lower.includes('đà nẵng') || lower.includes('da nang')) return 'Đà Nẵng';
  if (
    lower.includes('hồ chí minh') ||
    lower.includes('tp. hcm') ||
    lower.includes('sài gòn') ||
    lower.includes('quận 1')
  )
    return 'TP. Hồ Chí Minh';
  if (lower.includes('vũng tàu')) return 'Vũng Tàu';
  if (lower.includes('nha trang')) return 'Nha Trang';
  if (lower.includes('đà lạt')) return 'Đà Lạt';
  if (lower.includes('phú quốc')) return 'Phú Quốc';
  const parts = address.split(',').map((p) => p.trim());
  return parts[parts.length - 1] || parts[0];
};

export default function HotelDealsSection() {
  const [activeTab, setActiveTab] = useState('Tất cả');
  const [apiHotels, setApiHotels] = useState<HotelSearchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [scrollIndex, setScrollIndex] = useState(0);

  useEffect(() => {
    let active = true;
    hotelSearchApi
      .search({
        status: 'ACTIVE',
        page: 1,
        perPage: 20,
      })
      .then((res) => {
        if (active && res?.data && res.data.length > 0) {
          setApiHotels(res.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const tabs = useMemo(() => {
    const citySet = new Set<string>();
    apiHotels.forEach((h) => {
      const city = getCityFromAddress(h.address);
      if (city) citySet.add(city);
    });
    return ['Tất cả', ...Array.from(citySet)];
  }, [apiHotels]);

  const filteredHotels = useMemo(() => {
    if (activeTab === 'Tất cả') return apiHotels;
    return apiHotels.filter((h) => getCityFromAddress(h.address) === activeTab);
  }, [apiHotels, activeTab]);

  const itemsPerPage = 4;
  const canNext = scrollIndex + itemsPerPage < filteredHotels.length;
  const canPrev = scrollIndex > 0;

  const handleNext = () => {
    if (canNext) setScrollIndex((prev) => prev + 1);
    else setScrollIndex(0);
  };

  const handlePrev = () => {
    if (canPrev) setScrollIndex((prev) => prev - 1);
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18">
      <LuxurySectionHeader
        title="Khách sạn & khu nghỉ dưỡng tuyển chọn"
        subtitle="Danh mục cơ sở lưu trú đang mở đặt phòng trực tuyến với giá phòng minh bạch theo từng đêm."
        align="left"
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!canPrev}
              onClick={handlePrev}
              className="w-10 h-10 rounded-xl border border-[#1E4752]/20 text-[#1E4752] hover:bg-[#1E4752]/6 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Xem khách sạn trước"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              disabled={!canNext}
              onClick={handleNext}
              className="w-10 h-10 rounded-xl border border-[#1E4752]/20 text-[#1E4752] hover:bg-[#1E4752]/6 disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Xem khách sạn tiếp theo"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        }
      />

      {/* Dynamic Destination Filter Pills (Sentence-case, high contrast) */}
      {tabs.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-7 no-scrollbar">
          {tabs.map((tab) => {
            const isActive = tab === activeTab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setActiveTab(tab);
                  setScrollIndex(0);
                }}
                className={`shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#1E4752] text-white'
                    : 'bg-[#1E4752]/5 text-[#1E4752]/80 hover:bg-[#1E4752]/10 hover:text-[#1E4752]'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>
      )}

      {/* Shimmer Skeletons matching exact card geometry */}
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 py-2">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="rounded-2xl border border-[#1E4752]/12 overflow-hidden bg-white">
              <div className="h-54 lux-shimmer" />
              <div className="p-5 space-y-3">
                <div className="h-5 lux-shimmer rounded-md w-3/4" />
                <div className="h-3.5 lux-shimmer rounded-md w-1/2" />
                <div className="h-10 lux-shimmer rounded-xl mt-4" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && filteredHotels.length === 0 && (
        <div className="rounded-2xl border border-[#1E4752]/14 bg-[#1E4752]/[0.02] p-12 text-center">
          <p className="text-sm font-semibold text-[#1E4752]">
            Chưa có khách sạn đang mở bán tại điểm đến này.
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('Tất cả')}
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#1E4752] px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            Xem tất cả điểm đến
          </button>
        </div>
      )}

      {/* Hotel Cards Grid with Bottom-Aligned Footers & WCAG AA Contrast */}
      {!loading && filteredHotels.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filteredHotels.slice(scrollIndex, scrollIndex + itemsPerPage).map((hotel) => {
            const stars = hotel.starRating || 5;
            const minPrice = (hotel as HotelSearchItem & { minPricePerNight?: number }).minPricePerNight;

            return (
              <Link
                key={hotel.id}
                href={`/hotels_home/${hotel.id}`}
                className="lux-card-hover group flex flex-col h-full rounded-2xl bg-white border border-[#1E4752]/14 overflow-hidden"
              >
                <div className="relative h-54 w-full overflow-hidden bg-[#1E4752]/6">
                  <img
                    src={getImageUrl(hotel.coverImageUrl)}
                    alt={hotel.name}
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = PLACEHOLDER_IMAGE;
                    }}
                  />

                  <div className="absolute top-3 right-3 flex items-center gap-1 rounded-lg bg-[#1E4752]/92 backdrop-blur-xs px-2.5 py-1 text-xs font-bold text-[#E8A700] tabular-nums">
                    <Star className="w-3 h-3 text-[#E8A700] fill-[#E8A700]" />
                    <span>{stars} sao</span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="space-y-1.5">
                    <h3 className="font-bold text-[#1E4752] text-base leading-snug line-clamp-1 group-hover:underline">
                      {hotel.name}
                    </h3>

                    {hotel.address && (
                      <p className="line-clamp-1 text-xs text-[#1E4752]/75 flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#1E4752] shrink-0" />
                        <span>{hotel.address}</span>
                      </p>
                    )}

                    {hotel.description && (
                      <p className="line-clamp-2 text-xs text-[#1E4752]/70 pt-1 leading-relaxed">
                        {hotel.description}
                      </p>
                    )}
                  </div>

                  {/* Pinned Footer — identical vertical alignment across all cards */}
                  <div className="mt-auto pt-4 border-t border-[#1E4752]/10 flex items-end justify-between gap-2">
                    <div className="min-h-11 flex flex-col justify-end">
                      <span className="block text-xs text-[#1E4752]/70 font-medium">
                        {minPrice ? 'Giá mỗi đêm từ' : 'Bảng giá lưu trú'}
                      </span>
                      <span className="text-base font-extrabold text-[#1E4752] tabular-nums">
                        {minPrice ? formatVND(minPrice) : 'Theo ngày chọn'}
                      </span>
                    </div>

                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#E8A700]/18 px-3 py-1.5 text-xs font-bold text-[#1E4752] group-hover:bg-[#E8A700] transition-colors shrink-0">
                      <span>Xem phòng</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#1E4752]" />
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
