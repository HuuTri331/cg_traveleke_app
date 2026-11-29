'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, ShieldCheck, Clock, Building2 } from 'lucide-react';
import backgroundImage from '@/assets/image/background.png';

interface LuxuryHeroProps {
  onExploreClick?: () => void;
  bannerTitle?: string;
  bannerSubtitle?: string;
}

export default function LuxuryHero({
  bannerTitle,
  bannerSubtitle,
}: LuxuryHeroProps) {
  return (
    <section className="relative min-h-[540px] lg:min-h-[600px] flex items-center overflow-hidden bg-[#1E4752]">
      {/* Slow-Drifting Editorial Photograph with Deep Andaman Teal Scrim */}
      <div
        className="lux-photo-drift absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${backgroundImage.src})` }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-r from-[#122c34]/95 via-[#1E4752]/82 to-[#1E4752]/55"
        aria-hidden="true"
      />

      {/* Asymmetric Split Hero (Max 4 text elements, fits initial viewport cleanly) */}
      <div className="lux-fade-up relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-28 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
          <div className="lg:col-span-8 text-left">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08] text-white text-balance">
              {bannerTitle || 'Không gian nghỉ dưỡng tinh tuyển cho từng hành trình.'}
            </h1>

            <p className="mt-5 text-base sm:text-lg text-white/85 max-w-[54ch] leading-relaxed">
              {bannerSubtitle ||
                'Đặt phòng trực tiếp tại các khách sạn và khu nghỉ dưỡng được kiểm định chất lượng, minh bạch giá từng đêm và giữ chỗ tức thì.'}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/hotels_home"
                className="lux-press px-6 py-3.5 rounded-xl bg-[#E8A700] hover:bg-[#d69a00] text-[#1E4752] font-extrabold text-sm shadow-[0_12px_28px_-8px_rgba(232,167,0,0.45)] transition-all inline-flex items-center gap-2 group whitespace-nowrap"
              >
                <span>Khám phá khách sạn</span>
                <ArrowRight className="w-4 h-4 text-[#1E4752] group-hover:translate-x-0.5 transition-transform" />
              </Link>
              <a
                href="#luxury-intro"
                className="lux-press px-5 py-3.5 rounded-xl bg-white/12 hover:bg-white/20 text-white font-semibold text-sm border border-white/25 backdrop-blur-xs transition-all whitespace-nowrap"
              >
                Tiêu chuẩn phục vụ
              </a>
            </div>
          </div>

          {/* Right Architectural Assurance Ledger (Desktop) */}
          <div className="hidden lg:block lg:col-span-4">
            <div className="rounded-2xl border border-white/18 bg-[#122c34]/75 backdrop-blur-md p-5 text-white space-y-3.5">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#E8A700] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-white">Báo giá khóa mã băm từng đêm</p>
                  <p className="text-xs text-white/75 mt-0.5">
                    Tự động tính ưu đãi khách sạn & dịch vụ trước khi thanh toán.
                  </p>
                </div>
              </div>
              <div className="h-px bg-white/12" />
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-[#E8A700] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-white tabular-nums">Giữ phòng độc quyền 15 phút</p>
                  <p className="text-xs text-white/75 mt-0.5">
                    Chống đặt trùng ngay cả khi chỉ còn duy nhất 1 phòng trống.
                  </p>
                </div>
              </div>
              <div className="h-px bg-white/12" />
              <div className="flex items-start gap-3">
                <Building2 className="w-5 h-5 text-[#E8A700] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-white">Lễ tân phụ trách riêng</p>
                  <p className="text-xs text-white/75 mt-0.5">
                    Điều phối nhân sự tiếp đón từ lúc hoàn tất VNPay đến khi trả phòng.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
