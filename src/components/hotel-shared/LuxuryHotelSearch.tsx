'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { MapPin, Calendar, Users, Search, ChevronDown, Check, Minus, Plus } from 'lucide-react';
import {
  getDefaultBookingDates,
  buildBookingQueryString,
  BookingQueryParams,
} from './BookingContextQuery';

interface LuxuryHotelSearchProps {
  mode?: 'hero' | 'compact';
  hideKeyword?: boolean;
  initialKeyword?: string;
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialRoomCount?: number;
  initialGuests?: number;
  onSearch?: (params: BookingQueryParams) => void;
  className?: string;
}

export default function LuxuryHotelSearch({
  mode = 'hero',
  hideKeyword = false,
  initialKeyword = '',
  initialCheckIn,
  initialCheckOut,
  initialRoomCount = 1,
  initialGuests = 2,
  onSearch,
  className = '',
}: LuxuryHotelSearchProps) {
  const router = useRouter();
  const defaults = getDefaultBookingDates();

  const [keyword, setKeyword] = useState(initialKeyword);
  const [checkInDate, setCheckInDate] = useState(() => {
    if (initialCheckIn) {
      const d = new Date(initialCheckIn);
      if (!isNaN(d.getTime())) return d.toISOString().split('T')[0];
    }
    return defaults.checkInDateStr;
  });

  const [checkOutDate, setCheckOutDate] = useState(() => {
    if (initialCheckOut) {
      const d = new Date(initialCheckOut);
      if (!isNaN(d.getTime())) return d.toISOString().split('T')[0];
    }
    return defaults.checkOutDateStr;
  });

  const [roomCount, setRoomCount] = useState(initialRoomCount);
  const [totalGuests, setTotalGuests] = useState(initialGuests);
  const [isGuestMenuOpen, setIsGuestMenuOpen] = useState(false);
  const guestDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (guestDropdownRef.current && !guestDropdownRef.current.contains(e.target as Node)) {
        setIsGuestMenuOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setIsGuestMenuOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleDateChange = (type: 'in' | 'out', val: string) => {
    if (type === 'in') {
      setCheckInDate(val);
      if (new Date(val) >= new Date(checkOutDate)) {
        const next = new Date(val);
        next.setDate(next.getDate() + 1);
        setCheckOutDate(next.toISOString().split('T')[0]);
      }
    } else {
      if (new Date(val) <= new Date(checkInDate)) {
        const prev = new Date(val);
        prev.setDate(prev.getDate() - 1);
        setCheckInDate(prev.toISOString().split('T')[0]);
      }
      setCheckOutDate(val);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const inDateObj = new Date(checkInDate);
    inDateObj.setHours(14, 0, 0, 0);
    const outDateObj = new Date(checkOutDate);
    outDateObj.setHours(12, 0, 0, 0);

    const queryParams: BookingQueryParams = {
      keyword: keyword.trim() || undefined,
      checkInAt: inDateObj.toISOString(),
      checkOutAt: outDateObj.toISOString(),
      roomCount,
      totalGuests,
    };

    if (onSearch) {
      onSearch(queryParams);
    } else {
      const queryStr = buildBookingQueryString(queryParams);
      router.push(`/hotels_home${queryStr}`);
    }
  };

  const isHero = mode === 'hero';

  return (
    <form
      onSubmit={handleSubmit}
      className={`relative w-full rounded-2xl bg-white border border-[#1E4752]/15 transition-all ${
        isHero
          ? 'shadow-[0_24px_54px_-14px_rgba(30,71,82,0.16)] p-4 sm:p-6'
          : 'shadow-[0_10px_28px_-12px_rgba(30,71,82,0.10)] p-3.5 sm:p-4'
      } ${className}`}
    >
      <div className="grid gap-3.5 sm:gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-12 items-end">
        {/* 1. Destination / Keyword */}
        {!hideKeyword && (
          <div className={isHero ? 'lg:col-span-4' : 'lg:col-span-3'}>
            <label className="flex items-center gap-1.5 text-xs font-bold text-[#1E4752] mb-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#1E4752]" />
              <span>Điểm đến hoặc tên khách sạn</span>
            </label>
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Đà Nẵng, Phú Quốc, Hà Nội..."
              className="lux-input-field w-full h-11.5 px-3.5 bg-white border border-[#1E4752]/20 rounded-xl text-sm font-semibold text-[#1E4752] placeholder-[#1E4752]/55 focus:outline-none"
            />
          </div>
        )}

        {/* 2. Check-in Date */}
        <div className={hideKeyword ? 'lg:col-span-3' : 'lg:col-span-2'}>
          <label className="flex items-center gap-1.5 text-xs font-bold text-[#1E4752] mb-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#1E4752]" />
            <span>Nhận phòng</span>
          </label>
          <input
            type="date"
            value={checkInDate}
            min={new Date().toISOString().split('T')[0]}
            onChange={(e) => handleDateChange('in', e.target.value)}
            className="lux-input-field w-full h-11.5 px-3 bg-white border border-[#1E4752]/20 rounded-xl text-sm font-semibold tabular-nums text-[#1E4752] focus:outline-none cursor-pointer"
          />
        </div>

        {/* 3. Check-out Date */}
        <div className={hideKeyword ? 'lg:col-span-3' : 'lg:col-span-2'}>
          <label className="flex items-center gap-1.5 text-xs font-bold text-[#1E4752] mb-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#1E4752]" />
            <span>Trả phòng</span>
          </label>
          <input
            type="date"
            value={checkOutDate}
            min={checkInDate}
            onChange={(e) => handleDateChange('out', e.target.value)}
            className="lux-input-field w-full h-11.5 px-3 bg-white border border-[#1E4752]/20 rounded-xl text-sm font-semibold tabular-nums text-[#1E4752] focus:outline-none cursor-pointer"
          />
        </div>

        {/* 4. Guests & Rooms Selector */}
        <div
          className={`relative ${
            hideKeyword ? 'lg:col-span-3' : isHero ? 'lg:col-span-2' : 'lg:col-span-3'
          }`}
          ref={guestDropdownRef}
        >
          <label className="flex items-center gap-1.5 text-xs font-bold text-[#1E4752] mb-1.5">
            <Users className="w-3.5 h-3.5 text-[#1E4752]" />
            <span>Số khách & phòng</span>
          </label>
          <button
            type="button"
            onClick={() => setIsGuestMenuOpen(!isGuestMenuOpen)}
            className="lux-input-field w-full h-11.5 px-3.5 bg-white border border-[#1E4752]/20 rounded-xl text-sm font-semibold tabular-nums text-[#1E4752] flex items-center justify-between cursor-pointer"
          >
            <span className="truncate">
              {totalGuests} khách · {roomCount} phòng
            </span>
            <ChevronDown className="w-4 h-4 text-[#1E4752]/65 shrink-0 ml-1" />
          </button>

          {isGuestMenuOpen && (
            <div className="lux-scale-in absolute right-0 top-full mt-2 w-76 rounded-2xl bg-white border border-[#1E4752]/18 p-4 shadow-[0_20px_44px_-12px_rgba(30,71,82,0.2)] z-50">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-[#1E4752]">Số lượng khách</p>
                    <p className="text-xs text-[#1E4752]/70">Bao gồm người lớn & trẻ em</p>
                  </div>
                  <div className="flex items-center gap-2.5 tabular-nums">
                    <button
                      type="button"
                      disabled={totalGuests <= 1}
                      onClick={() => setTotalGuests((prev) => Math.max(1, prev - 1))}
                      aria-label="Giảm số khách"
                      className="w-9.5 h-9.5 rounded-xl border border-[#1E4752]/20 text-[#1E4752] hover:bg-[#1E4752]/6 disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-6 text-center text-sm font-extrabold text-[#1E4752]">
                      {totalGuests}
                    </span>
                    <button
                      type="button"
                      disabled={totalGuests >= 12}
                      onClick={() => setTotalGuests((prev) => Math.min(12, prev + 1))}
                      aria-label="Tăng số khách"
                      className="w-9.5 h-9.5 rounded-xl border border-[#1E4752]/20 text-[#1E4752] hover:bg-[#1E4752]/6 disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="h-px bg-[#1E4752]/10" />

                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-[#1E4752]">Số lượng phòng</p>
                    <p className="text-xs text-[#1E4752]/70">Số phòng muốn đặt</p>
                  </div>
                  <div className="flex items-center gap-2.5 tabular-nums">
                    <button
                      type="button"
                      disabled={roomCount <= 1}
                      onClick={() => setRoomCount((prev) => Math.max(1, prev - 1))}
                      aria-label="Giảm số phòng"
                      className="w-9.5 h-9.5 rounded-xl border border-[#1E4752]/20 text-[#1E4752] hover:bg-[#1E4752]/6 disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-6 text-center text-sm font-extrabold text-[#1E4752]">
                      {roomCount}
                    </span>
                    <button
                      type="button"
                      disabled={roomCount >= 8}
                      onClick={() => setRoomCount((prev) => Math.min(8, prev + 1))}
                      aria-label="Tăng số phòng"
                      className="w-9.5 h-9.5 rounded-xl border border-[#1E4752]/20 text-[#1E4752] hover:bg-[#1E4752]/6 disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsGuestMenuOpen(false)}
                  className="lux-press w-full py-2.5 bg-[#1E4752] hover:bg-[#173841] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5 text-[#E8A700]" />
                  <span>Xác nhận lựa chọn</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 5. Search Action CTA */}
        <div className={hideKeyword ? 'lg:col-span-3' : 'lg:col-span-2'}>
          <button
            type="submit"
            className="lux-press w-full h-11.5 rounded-xl bg-[#E8A700] hover:bg-[#d69a00] text-[#1E4752] font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_8px_20px_-6px_rgba(232,167,0,0.45)] transition-all cursor-pointer whitespace-nowrap"
          >
            <Search className="w-4 h-4 stroke-[2.4]" />
            <span>{hideKeyword ? 'Cập nhật lịch phòng' : 'Tìm phòng'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
