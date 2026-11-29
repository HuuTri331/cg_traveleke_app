'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, ShieldCheck, Clock, Sparkles } from 'lucide-react';

export default function LuxuryIntroSection() {
  return (
    <section id="luxury-intro" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        {/* Left Column: Editorial Photograph */}
        <div className="lg:col-span-6 relative">
          <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-[#1E4752]/14 bg-[#1E4752]/6 shadow-[0_24px_48px_-16px_rgba(30,71,82,0.16)]">
            <img
              src="https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80"
              alt="Không gian nghỉ dưỡng tuyển chọn trên Traveleke"
              className="w-full h-full object-cover transition-transform duration-700 hover:scale-[1.03]"
              onError={(e) => {
                (e.target as HTMLImageElement).src = '/images/hotel-placeholder.png';
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1E4752]/45 via-transparent to-transparent pointer-events-none" />
            <div className="absolute bottom-4 left-4 right-4 sm:right-auto rounded-xl bg-[#1E4752]/92 backdrop-blur-xs border border-[#E8A700]/35 px-4 py-3 text-white">
              <p className="text-xs text-[#E8A700] font-semibold">Bảo chứng vận hành thực tế</p>
              <p className="text-sm font-bold text-white mt-0.5">
                Kiểm duyệt trực tiếp tiêu chuẩn phòng & đội ngũ lễ tân
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Editorial Copy + Divided Ledger (No 3-equal-card cliché) */}
        <div className="lg:col-span-6 space-y-6">
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#1E4752] leading-[1.12] tracking-tight text-balance">
            Nghỉ dưỡng trọn vẹn bắt đầu từ sự minh bạch trong từng chi tiết.
          </h2>

          <p className="text-sm sm:text-base text-[#1E4752]/80 leading-relaxed max-w-[62ch]">
            Mỗi điểm lưu trú trên Traveleke được kết nối trực tiếp với hệ thống quản trị buồng phòng và quầy lễ tân tại khách sạn — đảm bảo tình trạng phòng trống chuẩn xác theo thời gian thực, giá ưu đãi rõ ràng và nhân sự sẵn sàng đón tiếp khi bạn đến nơi.
          </p>

          <div className="divide-y divide-[#1E4752]/12 border-y border-[#1E4752]/12">
            <div className="py-3.5 flex items-start gap-3.5">
              <Sparkles className="w-4.5 h-4.5 text-[#1E4752] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-[#1E4752]">Tuyển chọn cơ sở lưu trú khắt khe</h3>
                <p className="text-xs sm:text-sm text-[#1E4752]/75 mt-0.5">
                  Hình ảnh, diện tích, sức chứa người lớn và trẻ em được đối chiếu đúng thực tế hạng phòng.
                </p>
              </div>
            </div>

            <div className="py-3.5 flex items-start gap-3.5">
              <ShieldCheck className="w-4.5 h-4.5 text-[#1E4752] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-[#1E4752]">Đối soát thanh toán VNPay một chiều</h3>
                <p className="text-xs sm:text-sm text-[#1E4752]/75 mt-0.5">
                  Tự động khóa chống thanh toán lặp lại ngay khi đơn hàng được xác nhận thành công.
                </p>
              </div>
            </div>

            <div className="py-3.5 flex items-start gap-3.5">
              <Clock className="w-4.5 h-4.5 text-[#1E4752] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-[#1E4752]">Đồng hành xuyên suốt kỳ nghỉ</h3>
                <p className="text-xs sm:text-sm text-[#1E4752]/75 mt-0.5">
                  Hỗ trợ báo đến muộn, yêu cầu dịch vụ tại phòng và đánh giá chất lượng phục vụ minh bạch.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-1">
            <Link
              href="/hotels_home"
              className="lux-press inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1E4752] hover:bg-[#173841] text-white font-bold text-sm transition-all group"
            >
              <span>Xem toàn bộ khách sạn</span>
              <ArrowRight className="w-4 h-4 text-[#E8A700] group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
